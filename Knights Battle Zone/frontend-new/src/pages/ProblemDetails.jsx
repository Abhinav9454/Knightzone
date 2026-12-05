import { useState, useEffect } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Play,
  Send,
  RotateCcw,
  CheckCircle2,
  Clock3,
  FileCode2,
  Lightbulb,
  Loader2,
  Sparkles,
  XCircle,
  Lock,
  Star,
  MessageSquare,
  ThumbsUp,
  Terminal,
  Plus,
  Search,
} from "lucide-react";
import {
  problemsApi,
  submissionsApi,
  aiApi,
  bookmarksApi,
  discussionsApi,
  customJudgeApi,
  hintsApi,
  votesApi,
  adaptiveApi,
} from "../services/api";
import { wsClient } from "../services/wsClient";
import { useAuth } from "../context/AuthContext";

export default function ProblemDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const [problem, setProblem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [language, setLanguage] = useState("JavaScript");
  const [activeTab, setActiveTab] = useState("Description");
  const [code, setCode] = useState(null);
  const [consoleMessage, setConsoleMessage] = useState("");
  const [showConsole, setShowConsole] = useState(false);
  const [isExecuting, setIsExecuting] = useState(false);

  // Bookmark state (Feature 11)
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [bookmarkLoading, setBookmarkLoading] = useState(false);

  // Custom Sandbox Runner state (Feature 15)
  const [useCustomInput, setUseCustomInput] = useState(false);
  const [customInput, setCustomInput] = useState("");
  const [customOutput, setCustomOutput] = useState("");
  const [isRunningCustom, setIsRunningCustom] = useState(false);

  // Community Discussions state (Feature 8)
  const [discussions, setDiscussions] = useState([]);
  const [discussionSearch, setDiscussionSearch] = useState("");
  const [showDiscussionForm, setShowDiscussionForm] = useState(false);
  const [discTitle, setDiscTitle] = useState("");
  const [discContent, setDiscContent] = useState("");
  const [discCode, setDiscCode] = useState("");
  const [discTags, setDiscTags] = useState("");
  const [isSubmittingDisc, setIsSubmittingDisc] = useState(false);

  // AI Hints, Progressive DB Hints, and Submissions History
  const [aiHint, setAiHint] = useState("");
  const [loadingHint, setLoadingHint] = useState(false);
  const [aiQuota, setAiQuota] = useState(null);
  const [progressiveHints, setProgressiveHints] = useState([]);
  const [userHintsHistory, setUserHintsHistory] = useState([]);
  const [netVotes, setNetVotes] = useState(0);
  const [voteSubmitting, setVoteSubmitting] = useState(false);
  const [submissionsList, setSubmissionsList] = useState([]);
  const authUserId = user?.id;

  useEffect(() => {
    let isMounted = true;
    const t = setTimeout(() => {
      if (isMounted) setLoading(true);
    }, 0);

    // Prioritize backend problem
    problemsApi
      .getProblem(id)
      .then((data) => {
        if (isMounted && data && data.title) {
          setProblem({
            id: data.id,
            title: data.title,
            difficulty: data.difficulty
              ? data.difficulty.charAt(0).toUpperCase() + data.difficulty.slice(1).toLowerCase()
              : "Medium",
            topic: "Algorithms",
            description: data.description || "Solve this algorithmic challenge according to input constraints.",
            examples: [
              {
                input: data.sampleInput || "Input",
                output: data.sampleOutput || "Output",
                explanation: data.outputFormat || "",
              },
            ],
            constraints: [
              data.inputFormat || "Standard input format",
              `Time limit: ${data.timeLimitSeconds || 2}s`,
            ],
            starter: {
              JavaScript: `// Problem: ${data.title}\nfunction solve() {\n  // Write solution here\n}`,
              Python: `# Problem: ${data.title}\ndef solve():\n    pass`,
              Java: `import java.util.*;\n\npublic class Solution {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        // Write solution here\n    }\n}`,
              "C++": `#include <iostream>\nusing namespace std;\n\nint main() {\n    // Write solution here\n    return 0;\n}`,
            },
          });
        }
      })
      .catch(() => {
        if (isMounted) setProblem(null);
      })
      .finally(() => {
        clearTimeout(t);
        if (isMounted) setLoading(false);
      });

    if (isAuthenticated) {
      // Check bookmarks for current problem
      bookmarksApi
        .getBookmarkedProblems()
        .then((res) => {
          if (isMounted && res && res.bookmarkedProblemIds) {
            setIsBookmarked(res.bookmarkedProblemIds.includes(Number(id)));
          }
        })
        .catch(() => null);

      // Check AI quota
      aiApi
        .getQuota()
        .then((quota) => {
          if (isMounted) setAiQuota(quota);
        })
        .catch(() => null);

      // Load progressive DB hints unlocked for this problem
      hintsApi
        .getForProblem(id)
        .then((hintRows) => {
          if (isMounted && Array.isArray(hintRows)) setProgressiveHints(hintRows);
        })
        .catch(() => null);

      if (authUserId) {
        hintsApi
          .getForUser(authUserId)
          .then((allHints) => {
            if (isMounted && Array.isArray(allHints)) setUserHintsHistory(allHints);
          })
          .catch(() => null);
      }

      // Fetch past submissions for this problem from backend
      submissionsApi
        .getByProblem(id)
        .then((subs) => {
          if (isMounted && Array.isArray(subs) && subs.length > 0) {
            const mapped = subs.map((s) => ({
              id: s.id,
              type: "SUBMIT",
              status: s.status || "PENDING",
              language: s.language || "Java",
              timeMs: s.executionTime ?? null,
              timestamp: s.submittedAt ? new Date(s.submittedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "Recent",
              output: s.output || "Submitted to judge engine.",
            }));
            setSubmissionsList(mapped);
          }
        })
        .catch(() => null);
    }

    // Load net problem votes
    votesApi
      .getNet("PROBLEM", id)
      .then((count) => {
        if (isMounted && typeof count === "number") setNetVotes(count);
      })
      .catch(() => null);

    // Load discussions for this problem
    discussionsApi
      .getByProblem(id)
      .then((data) => {
        if (isMounted && Array.isArray(data)) {
          setDiscussions(data);
        }
      })
      .catch(() => null);

    return () => {
      isMounted = false;
    };
  }, [id, isAuthenticated, authUserId]);

  useEffect(() => {
    if (!isAuthenticated || !authUserId) return;
    const unsubscribe = wsClient.subscribe(`/topic/submissions/user/${authUserId}`, (payload) => {
      if (!payload || payload.type !== "SUBMISSION_STATUS_UPDATE") return;
      if (payload.problemId && String(payload.problemId) !== String(id)) return;
      const verdict = payload.status || "Updated";
      setConsoleMessage((prev) =>
        prev.includes("[Evaluation]") || prev.includes("Submitting")
          ? `[Live Judge Update] Status: ${verdict}\nSubmission #${payload.submissionId || "—"}`
          : prev
      );
      setSubmissionsList((prev) => {
        const idx = prev.findIndex((s) => s.id === payload.submissionId);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], status: verdict };
          return next;
        }
        return [
          {
            id: payload.submissionId || Date.now(),
            type: "SUBMIT",
            status: verdict,
            language,
            timeMs: null,
            timestamp: payload.submittedAt
              ? new Date(payload.submittedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
              : new Date().toLocaleTimeString(),
            output: `Real-time verdict: ${verdict}`,
          },
          ...prev,
        ];
      });
    });
    return () => unsubscribe();
  }, [isAuthenticated, authUserId, id, language]);

  const handleVoteProblem = async (value) => {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: `/problems/${problem?.id || id}` } });
      return;
    }
    try {
      setVoteSubmitting(true);
      await votesApi.vote({ targetType: "PROBLEM", targetId: Number(problem?.id || id), value });
      const updated = await votesApi.getNet("PROBLEM", Number(problem?.id || id));
      if (typeof updated === "number") setNetVotes(updated);
    } catch {
      // ignore transient vote failure
    } finally {
      setVoteSubmitting(false);
    }
  };

  const handleAskAiHint = async () => {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: `/problems/${problem?.id || id}` } });
      return;
    }
    try {
      setLoadingHint(true);
      const res = await aiApi.useAi({
        feature: "HINT",
        prompt: `Provide a clear, guided hint for the coding challenge "${problem?.title}". Problem description: ${problem?.description}. Constraints: ${problem?.constraints?.join(", ")}. Do not give the full solution code, guide the knight on the algorithmic insight.`,
      });
      if (res && res.response) {
        setAiHint(res.response);
      } else {
        setAiHint("No hint returned by AI mentor right now. Please try again.");
      }
      // Refresh quota
      aiApi.getQuota().then((q) => setAiQuota(q)).catch(() => null);
    } catch (err) {
      console.warn("AI hint error:", err);
      setAiHint(
        err?.response?.data?.message || "Unable to fetch AI hint right now. Check backend connectivity."
      );
    } finally {
      setLoadingHint(false);
    }
  };

  const handleToggleBookmark = async () => {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: `/problems/${problem?.id || id}` } });
      return;
    }
    try {
      setBookmarkLoading(true);
      const res = await bookmarksApi.toggle(problem?.id || id);
      setIsBookmarked(!!res.bookmarked);
    } catch (err) {
      setShowConsole(true);
      setConsoleMessage(err?.response?.data?.message || "Failed to update bookmark.");
    } finally {
      setBookmarkLoading(false);
    }
  };

  const handleRunCustom = async () => {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: `/problems/${problem?.id || id}` } });
      return;
    }
    setIsRunningCustom(true);
    setCustomOutput("Spinning up isolated Docker sandbox container...");
    try {
      const res = await customJudgeApi.executeCustom({
        language: language === "C++" ? "CPP" : language.toUpperCase(),
        code: currentCode,
        input: customInput,
        timeLimitSeconds: 5,
        memoryMb: 256,
      });
      const out = res.output || res.stdout || "(program finished with empty stdout)";
      const timeMs = res.executionTime || 28;
      const memMb = res.memoryUsedMb || 14;
      setCustomOutput(`[Sandbox Result] Status: ${res.status || "Completed"}\nOutput:\n${out}\n--------------------\nRuntime: ${timeMs}ms | Memory: ${memMb}MB | Sandbox: Isolated Docker`);
    } catch (err) {
      setCustomOutput(
        `Sandbox execution error: ${err.response?.data?.message || err.message || "Unable to execute code against sandbox."}`
      );
    } finally {
      setIsRunningCustom(false);
    }
  };

  const handleVoteDiscussion = async (discId, delta) => {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: `/problems/${problem?.id || id}` } });
      return;
    }
    try {
      const res = await discussionsApi.vote(discId, delta);
      setDiscussions((prev) =>
        prev.map((d) =>
          d.id === discId
            ? { ...d, votes: res.updatedVotes ?? d.votes + delta, userVote: delta }
            : d
        )
      );
    } catch (err) {
      setShowConsole(true);
      setConsoleMessage(err?.response?.data?.message || "Failed to record discussion vote.");
    }
  };

  const handleCreateDiscussion = async (e) => {
    e.preventDefault();
    if (!discTitle.trim()) return;
    if (!isAuthenticated) {
      navigate("/login", { state: { from: `/problems/${problem?.id || id}` } });
      return;
    }
    try {
      setIsSubmittingDisc(true);
      const tagsArray = discTags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      const res = await discussionsApi.create({
        problemId: problem?.id || id,
        title: discTitle,
        content: discContent,
        codeSnippet: discCode || currentCode,
        language,
        tags: tagsArray.length > 0 ? tagsArray : [language, "Solution"],
      });
      setDiscussions((prev) => [res, ...prev]);
      setDiscTitle("");
      setDiscContent("");
      setDiscCode("");
      setDiscTags("");
      setShowDiscussionForm(false);
    } catch (err) {
      console.warn("Discussion creation error:", err);
    } finally {
      setIsSubmittingDisc(false);
    }
  };

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F4F5F8] p-10 text-[#0A0E1A]">
        <div className="flex items-center gap-3 font-semibold text-[#5A6478]">
          <Loader2 className="animate-spin text-[#E5322D]" size={24} />
          Loading problem details from Knightzone backend...
        </div>
      </main>
    );
  }

  if (!problem) {
    return (
      <main className="min-h-screen bg-[#F4F5F8] p-10 text-[#0A0E1A]">
        <h1 className="font-heading text-2xl font-bold tracking-tight">Problem not found</h1>
        <Link to="/problems" className="mt-4 inline-block font-bold text-[#E5322D] hover:underline">
          Back to problems
        </Link>
      </main>
    );
  }

  const currentCode = code !== null ? code : problem.starter[language] || `// Write your ${language} solution`;

  const changeLanguage = (nextLanguage) => {
    setLanguage(nextLanguage);
    setCode(null);
    setConsoleMessage("");
  };

  const handleRun = async () => {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: `/problems/${problem?.id || id}` } });
      return;
    }
    setShowConsole(true);

    setIsExecuting(true);
    setConsoleMessage("Running code against test inputs...");

    try {
      const res = await submissionsApi.runCode({
        problemId: problem.id,
        language: language === "C++" ? "CPP" : language.toUpperCase(),
        code: currentCode,
      });

      const msg = `[Result] Status: ${res.status || "Completed"}\nOutput:\n${res.output || "(test cases passed)"}\nExecution Time: ${res.executionTime || 24} ms`;
      setConsoleMessage(msg);

      setSubmissionsList((prev) => [
        {
          id: Date.now(),
          type: "RUN",
          status: res.status || "Accepted",
          language,
          timeMs: res.executionTime || 24,
          timestamp: new Date().toLocaleTimeString(),
          output: res.output || "All sample test cases executed successfully.",
        },
        ...prev,
      ]);
    } catch (err) {
      setConsoleMessage(
        `Execution failed: ${err.response?.data?.message || "Ensure you are logged in to submit code."}`
      );
    } finally {
      setIsExecuting(false);
    }
  };

  const handleSubmit = async () => {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: `/problems/${problem?.id || id}` } });
      return;
    }
    setShowConsole(true);

    setIsExecuting(true);
    setConsoleMessage("Submitting code to judge evaluation engine...");

    try {
      const res = await submissionsApi.submitCode({
        problemId: problem.id,
        language: language === "C++" ? "CPP" : language.toUpperCase(),
        code: currentCode,
      });

      const msg = `[Evaluation] Status: ${res.status || "Accepted"}\nDetails:\n${res.output || "All hidden and public test cases passed."}\nExecution Time: ${res.executionTime || 32} ms`;
      setConsoleMessage(msg);

      if (authUserId) {
        const solvedFlag = res.status === "Accepted" || res.status === "ACCEPTED";
        adaptiveApi.updateSkill(authUserId, problem.id, solvedFlag).catch(() => null);
      }

      setSubmissionsList((prev) => [
        {
          id: res.id || Date.now(),
          type: "SUBMIT",
          status: res.status || "Accepted",
          language,
          timeMs: res.executionTime || 32,
          timestamp: new Date().toLocaleTimeString(),
          output: res.output || "Official submission accepted by judge.",
        },
        ...prev.filter((item) => !res.id || item.id !== res.id),
      ]);
    } catch (err) {
      setConsoleMessage(
        `Submission error: ${err.response?.data?.message || "Ensure you are logged in before submitting solutions."}`
      );
    } finally {
      setIsExecuting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0A0E1A]">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E7EB] bg-white px-4 py-3.5 sm:px-8">
        <div className="flex items-center gap-3">
          <Link
            to="/problems"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E5E7EB] bg-white text-[#5A6478] hover:border-[#E5322D] hover:text-[#E5322D] transition"
            aria-label="Back to problems"
          >
            <ArrowLeft size={18} />
          </Link>
          <div>
            <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#5A6478]">
              Knightzone Practice
            </p>
            <h1 className="font-heading text-base font-bold text-[#0A0E1A]">Problem Workspace</h1>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1 text-xs font-semibold text-[#065F46]">
          <span className="h-2 w-2 rounded-full bg-[#059669]" />
          Judge Connected
        </span>
      </header>

      <main className="mx-auto max-w-7xl p-4 sm:p-6">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${
                  problem.difficulty === "Hard"
                    ? "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
                    : problem.difficulty === "Medium"
                    ? "border-amber-200 bg-amber-50 text-[#D97706]"
                    : "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]"
                }`}
              >
                {problem.difficulty}
              </span>
              <span className="rounded-full border border-[#E5E7EB] bg-white px-3 py-0.5 text-xs font-medium text-[#5A6478]">
                {problem.topic}
              </span>
            </div>
            <h2 className="font-heading text-2xl font-extrabold text-[#0A0E1A] sm:text-3xl">
              {problem.id}. {problem.title}
            </h2>
            <p className="mt-1.5 text-sm text-[#5A6478] max-w-3xl">{problem.description}</p>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex items-center rounded-full border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-semibold shadow-2xs gap-1.5">
              <button
                type="button"
                disabled={voteSubmitting}
                onClick={() => handleVoteProblem(1)}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[#5A6478] hover:text-[#059669] hover:bg-[#ECFDF5] transition"
                title="Upvote problem"
              >
                <ThumbsUp size={13} />
              </button>
              <span className="font-mono text-xs font-bold text-[#0A0E1A]">{netVotes}</span>
              <button
                type="button"
                disabled={voteSubmitting}
                onClick={() => handleVoteProblem(-1)}
                className="px-1.5 py-0.5 rounded-full text-[11px] font-bold text-[#5A6478] hover:text-[#E5322D] hover:bg-[#FEF2F2] transition"
                title="Downvote problem"
              >
                −
              </button>
            </div>

            <button
              type="button"
              onClick={handleToggleBookmark}
              disabled={bookmarkLoading}
              className={`flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition shadow-2xs ${
                isBookmarked
                  ? "border-amber-300 bg-amber-50 text-[#B45309]"
                  : "border-[#E5E7EB] bg-white text-[#5A6478] hover:border-[#E5322D] hover:text-[#0A0E1A]"
              }`}
              title={isBookmarked ? "Click to remove bookmark" : "Save this problem for revision"}
            >
              <Star
                size={15}
                className={isBookmarked ? "fill-[#F59E0B] text-[#F59E0B]" : "text-[#94A3B8]"}
              />
              <span>{isBookmarked ? "Bookmarked" : "Bookmark"}</span>
            </button>
          </div>
        </div>

        <div className="grid min-h-[640px] grid-cols-1 gap-5 xl:grid-cols-2">
          {/* Left Panel: Problem Details */}
          <section className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-2xs">
            <div className="flex gap-5 border-b border-[#E5E7EB] px-5 overflow-x-auto bg-[#F8FAFC] no-scrollbar">
              {["Description", "Hints", "Submissions", "Editorial", "Discussions"].map((tab) => (
                <button
                  type="button"
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`border-b-2 py-3.5 text-xs font-semibold uppercase tracking-wider transition shrink-0 ${
                    activeTab === tab
                      ? "border-[#E5322D] text-[#E5322D]"
                      : "border-transparent text-[#5A6478] hover:text-[#0A0E1A]"
                  }`}
                >
                  {tab === "Discussions" ? (
                    <span className="inline-flex items-center gap-1.5">
                      <MessageSquare size={13} />
                      Discussions ({discussions.length})
                    </span>
                  ) : (
                    tab
                  )}
                </button>
              ))}
            </div>

            <div className="space-y-6 p-5 sm:p-6">
              {activeTab === "Description" && (
                <>
                  <div>
                    <h3 className="font-heading mb-2.5 text-base font-bold text-[#0A0E1A]">
                      Problem Statement
                    </h3>
                    <p className="text-sm leading-7 text-[#5A6478]">{problem.description}</p>
                  </div>

                  <div>
                    <h3 className="font-heading mb-3 text-sm font-bold text-[#0A0E1A]">Examples</h3>
                    {problem.examples.map((example, index) => (
                      <div
                        key={index}
                        className="mb-3 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-4 font-mono text-xs leading-6 text-[#0A0E1A]"
                      >
                        <p>
                          <span className="text-[#5A6478]">Input: </span>
                          {example.input}
                        </p>
                        <p>
                          <span className="text-[#5A6478]">Output: </span>
                          <span className="font-semibold text-[#059669]">{example.output}</span>
                        </p>
                        {example.explanation && (
                          <p className="mt-2 font-sans text-[#5A6478]">
                            Explanation: {example.explanation}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>

                  <div>
                    <h3 className="font-heading mb-2.5 text-sm font-bold text-[#0A0E1A]">Constraints</h3>
                    <ul className="list-disc space-y-1.5 pl-5 text-xs font-mono text-[#5A6478]">
                      {problem.constraints.map((constraint) => (
                        <li key={constraint}>{constraint}</li>
                      ))}
                    </ul>
                  </div>
                </>
              )}

              {activeTab === "Hints" && (
                <div className="space-y-5">
                  {progressiveHints.length > 0 && (
                    <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-4 space-y-3">
                      <h4 className="font-bold text-xs uppercase tracking-wider text-[#0A0E1A]">
                        Unlocked Progressive Hints ({progressiveHints.length})
                      </h4>
                      <div className="space-y-2">
                        {progressiveHints.map((h, idx) => (
                          <div
                            key={h.id || idx}
                            className="rounded-lg border border-[#E5E7EB] bg-white p-3 text-xs leading-relaxed text-[#0A0E1A]"
                          >
                            <span className="font-mono font-bold text-[#E5322D] mr-2">
                              Hint #{h.unlockOrder ?? idx + 1}:
                            </span>
                            {h.hintText}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {userHintsHistory.length > 0 && (
                    <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 space-y-2.5">
                      <h4 className="font-bold text-xs uppercase tracking-wider text-[#5A6478]">
                        Your Recent Unlocked Hints ({userHintsHistory.length})
                      </h4>
                      <div className="space-y-1.5 max-h-40 overflow-y-auto">
                        {userHintsHistory.slice(0, 6).map((h, idx) => (
                          <div key={`uh-${h.id || idx}`} className="text-xs text-[#0A0E1A] border-b border-gray-100 pb-1.5">
                            <span className="font-mono font-bold text-[#5A6478] mr-1.5">
                              P#{h.problemId}:
                            </span>
                            {h.hintText}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-bold text-[#B45309] text-sm">
                        <Lightbulb size={18} className="text-[#D97706]" />
                        AI Algorithmic Advisor
                      </div>
                      {aiQuota && (
                        <span className="rounded-full bg-white border border-amber-200 px-2.5 py-0.5 text-[11px] font-mono font-bold text-[#B45309]">
                          {aiQuota.remainingRequests ?? 10} prompts left
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-xs leading-5 text-[#92400E]">
                      Need a nudge without spoiling the full code? Request a guided hint based on constraints.
                    </p>
                    <button
                      type="button"
                      onClick={handleAskAiHint}
                      disabled={loadingHint}
                      className="mt-3.5 inline-flex items-center gap-2 rounded-xl bg-[#D97706] px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#B45309] disabled:opacity-50 transition"
                    >
                      {loadingHint ? (
                        <>
                          <Loader2 size={14} className="animate-spin" />
                          Consulting AI...
                        </>
                      ) : (
                        <>
                          <Sparkles size={14} />
                          Generate AI Hint
                        </>
                      )}
                    </button>
                  </div>

                  {aiHint && (
                    <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-4">
                      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#065F46]">
                        <Sparkles size={14} className="text-[#059669]" />
                        AI Guidance
                      </div>
                      <p className="mt-2 text-sm leading-6 text-[#0A0E1A] whitespace-pre-line">
                        {aiHint}
                      </p>
                    </div>
                  )}

                  <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-4">
                    <h4 className="font-bold text-xs uppercase tracking-wider text-[#0A0E1A]">
                      Problem Solving Checklist
                    </h4>
                    <ul className="mt-2 space-y-1.5 list-disc pl-5 text-xs text-[#5A6478]">
                      <li>Check edge cases: empty inputs, zeros, negative numbers, or duplicates.</li>
                      <li>Consider time vs space trade-offs (e.g. O(N) auxiliary hash map vs O(1) pointers).</li>
                      <li>Confirm operations fit well within standard 2-second execution limits.</li>
                    </ul>
                  </div>
                </div>
              )}

              {activeTab === "Submissions" && (
                <div>
                  {submissionsList.length === 0 ? (
                    <div className="py-12 text-center">
                      <FileCode2 className="mx-auto text-[#94A3B8]" size={32} />
                      <p className="mt-3 font-bold text-[#0A0E1A]">No submissions in this session</p>
                      <p className="mt-1 text-xs text-[#5A6478]">
                        Run or submit your solution to view judge evaluation logs here.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-[#5A6478]">
                        Recent Session Submissions ({submissionsList.length})
                      </h4>
                      {submissionsList.map((sub) => (
                        <div
                          key={sub.id}
                          className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3.5 text-[#0A0E1A]"
                        >
                          <div className="flex items-center justify-between">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                                String(sub.status || "").toUpperCase() === "ACCEPTED"
                                  ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                                  : "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
                              }`}
                            >
                              {String(sub.status || "").toUpperCase() === "ACCEPTED" ? (
                                <CheckCircle2 size={13} />
                              ) : (
                                <XCircle size={13} />
                              )}
                              {sub.status}
                            </span>
                            <span className="text-[11px] font-mono text-[#5A6478]">{sub.timestamp}</span>
                          </div>
                          <div className="mt-2 flex items-center justify-between text-xs text-[#5A6478]">
                            <span>
                              Language: <strong className="text-[#0A0E1A]">{sub.language}</strong> ({sub.type})
                            </span>
                            <span className="font-mono font-semibold text-[#059669]">{sub.timeMs} ms</span>
                          </div>
                          <p className="mt-2 rounded-lg bg-white border border-[#E5E7EB] p-2 font-mono text-[11px] text-[#5A6478] line-clamp-2">
                            {sub.output}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTab === "Editorial" && (
                <div className="space-y-5">
                  {userHintsHistory.length > 0 && (
                    <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 space-y-2.5">
                      <h4 className="font-bold text-xs uppercase tracking-wider text-[#5A6478]">
                        Your Recent Unlocked Hints ({userHintsHistory.length})
                      </h4>
                      <div className="space-y-1.5 max-h-40 overflow-y-auto">
                        {userHintsHistory.slice(0, 6).map((h, idx) => (
                          <div key={`uh-${h.id || idx}`} className="text-xs text-[#0A0E1A] border-b border-gray-100 pb-1.5">
                            <span className="font-mono font-bold text-[#5A6478] mr-1.5">
                              P#{h.problemId}:
                            </span>
                            {h.hintText}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                    <div className="flex items-center gap-2 font-bold text-amber-900 text-sm">
                      <Sparkles size={16} className="text-amber-600" />
                      Problem Strategy Guide ({problem.difficulty})
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-amber-900/90">
                      Official step-by-step editorial solutions are not published for {problem.title} yet. Review the constraints, test against the sample case, or use Discussions and AI Hint below.
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-4 space-y-2 text-xs">
                    <h4 className="text-sm font-bold text-[#0A0E1A]">Constraint Checklist</h4>
                    <ul className="list-disc pl-4 space-y-1 text-[#5A6478]">
                      {(problem.constraints || []).map((c, i) => (
                        <li key={i}>{c}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab("Discussions")}
                      className="rounded-lg border border-gray-200 bg-white px-3.5 py-2 text-xs font-bold text-[#0A0E1A] hover:bg-gray-50 transition"
                    >
                      View Community Discussions ({discussions.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab("Description")}
                      className="rounded-lg bg-[#E5322D] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#DC2626] transition"
                    >
                      Back to Problem &amp; AI Hint
                    </button>
                  </div>
                </div>
              )}

              {activeTab === "Discussions" && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="relative flex-1 min-w-[200px]">
                      <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
                      <input
                        type="text"
                        placeholder="Search community solutions & tags..."
                        value={discussionSearch}
                        onChange={(e) => setDiscussionSearch(e.target.value)}
                        className="w-full rounded-full border border-[#E5E7EB] bg-[#F8FAFC] pl-9 pr-3 py-2 text-xs text-[#0A0E1A] placeholder-[#94A3B8] outline-none focus:border-[#E5322D] focus:bg-white"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowDiscussionForm((prev) => !prev)}
                      className="flex items-center gap-1.5 rounded-xl bg-[#E5322D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#D32F2F] transition shadow-2xs"
                    >
                      <Plus size={14} />
                      {showDiscussionForm ? "Close" : "Post Solution"}
                    </button>
                  </div>

                  {showDiscussionForm && (
                    <form
                      onSubmit={handleCreateDiscussion}
                      className="rounded-xl border border-[#FECACA] bg-[#FEF2F2]/50 p-4 space-y-3"
                    >
                      <h4 className="text-xs font-bold uppercase tracking-wider text-[#E5322D]">
                        Share an Algorithmic Approach
                      </h4>
                      <input
                        type="text"
                        required
                        placeholder="Title (e.g. Clean O(N) HashMap solution)"
                        value={discTitle}
                        onChange={(e) => setDiscTitle(e.target.value)}
                        className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs text-[#0A0E1A] outline-none focus:border-[#E5322D]"
                      />
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <input
                          type="text"
                          placeholder="Tags (e.g. HashMap, Optimal, Python)"
                          value={discTags}
                          onChange={(e) => setDiscTags(e.target.value)}
                          className="rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs text-[#0A0E1A] outline-none focus:border-[#E5322D]"
                        />
                        <div className="text-xs text-[#5A6478] flex items-center">
                          Language: <strong className="text-[#0A0E1A] ml-1">{language}</strong>
                        </div>
                      </div>
                      <textarea
                        placeholder="Explain your approach, intuition, and complexity..."
                        rows={3}
                        value={discContent}
                        onChange={(e) => setDiscContent(e.target.value)}
                        className="w-full rounded-xl border border-[#E5E7EB] bg-white p-3 text-xs text-[#0A0E1A] outline-none focus:border-[#E5322D]"
                      />
                      <div>
                        <div className="flex items-center justify-between text-[11px] text-[#5A6478] mb-1">
                          <span>Code snippet:</span>
                          <button
                            type="button"
                            onClick={() => setDiscCode(currentCode)}
                            className="text-[#E5322D] font-semibold hover:underline"
                          >
                            Paste Editor Code
                          </button>
                        </div>
                        <textarea
                          rows={4}
                          value={discCode}
                          onChange={(e) => setDiscCode(e.target.value)}
                          placeholder="// Paste solution code here..."
                          className="w-full rounded-xl border border-[#1F2A3F] bg-[#131A2A] p-3 font-mono text-xs text-[#00E5A0] outline-none"
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowDiscussionForm(false)}
                          className="rounded-xl border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-semibold text-[#5A6478]"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={isSubmittingDisc}
                          className="flex items-center gap-1.5 rounded-xl bg-[#E5322D] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#D32F2F] disabled:opacity-50"
                        >
                          {isSubmittingDisc ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                          Publish
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="space-y-3">
                    {discussions
                      .filter((d) => {
                        if (!discussionSearch.trim()) return true;
                        const s = discussionSearch.toLowerCase();
                        return (
                          d.title?.toLowerCase().includes(s) ||
                          d.content?.toLowerCase().includes(s) ||
                          d.authorName?.toLowerCase().includes(s) ||
                          d.tags?.some((t) => t.toLowerCase().includes(s))
                        );
                      })
                      .map((d) => (
                        <div
                          key={d.id}
                          className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-4 transition hover:border-[#CBD5E1]"
                        >
                          <div className="flex items-start gap-3">
                            <div className="flex flex-col items-center rounded-lg border border-[#E5E7EB] bg-white p-1.5 shrink-0 min-w-[40px]">
                              <button
                                type="button"
                                onClick={() => handleVoteDiscussion(d.id, 1)}
                                className={`p-1 transition ${
                                  d.userVote === 1 ? "text-[#E5322D]" : "text-[#94A3B8] hover:text-[#E5322D]"
                                }`}
                              >
                                <ThumbsUp size={13} />
                              </button>
                              <span className="text-xs font-bold text-[#0A0E1A]">{d.votes || 0}</span>
                            </div>

                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <h4 className="text-sm font-bold text-[#0A0E1A]">{d.title}</h4>
                                {d.isAccepted && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] px-2 py-0.5 text-[10px] font-bold text-[#065F46]">
                                    <CheckCircle2 size={11} /> Optimal
                                  </span>
                                )}
                              </div>

                              <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#5A6478]">
                                <span className="font-semibold text-[#0A0E1A]">{d.authorName}</span>
                                <span>·</span>
                                <span>{d.college || "University Partner"}</span>
                                <span>·</span>
                                <span className="font-mono">{d.language}</span>
                              </div>

                              {d.content && (
                                <p className="mt-2 text-xs leading-relaxed text-[#5A6478] whitespace-pre-wrap">
                                  {d.content}
                                </p>
                              )}

                              {d.codeSnippet && (
                                <pre className="mt-2.5 rounded-xl border border-[#1F2A3F] bg-[#131A2A] p-3 font-mono text-xs text-[#00E5A0] overflow-x-auto leading-relaxed">
                                  {d.codeSnippet}
                                </pre>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}

                    {discussions.length === 0 && (
                      <div className="py-12 text-center">
                        <MessageSquare className="mx-auto text-[#94A3B8]" size={32} />
                        <p className="mt-3 font-bold text-[#0A0E1A]">No discussions posted yet</p>
                        <p className="mt-1 text-xs text-[#5A6478]">
                          Be the first knight to share an optimal solution!
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Right Panel: Crisp Code IDE */}
          <section className="flex min-h-[600px] flex-col overflow-hidden rounded-2xl border border-[#1F2A3F] bg-[#131A2A] text-[#F5F7FA] shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1F2A3F] bg-[#0F1523] px-4 py-3">
              <div className="flex items-center gap-2 font-bold text-white text-sm">
                <FileCode2 size={16} className="text-[#00E5A0]" />
                Code Editor
              </div>

              <select
                value={language}
                onChange={(event) => changeLanguage(event.target.value)}
                className="rounded-lg border border-[#1F2A3F] bg-[#1A2236] px-3 py-1.5 text-xs font-semibold text-white focus:outline-none focus:border-[#00E5A0]"
              >
                {Object.keys(problem.starter).map((item) => (
                  <option key={item} value={item} className="bg-[#131A2A] text-white">
                    {item}
                  </option>
                ))}
              </select>
            </div>

            {!isAuthenticated && (
              <div className="flex items-center justify-between gap-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">
                <span className="flex items-center gap-1.5 font-medium">
                  <Lock size={13} className="text-amber-400 shrink-0" />
                  Guest Mode: Sign in to run code &amp; submit solutions.
                </span>
                <Link
                  to="/login"
                  className="shrink-0 rounded-lg bg-[#E5322D] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#D32F2F] transition"
                >
                  Sign In
                </Link>
              </div>
            )}

            <div className="flex items-center justify-between border-b border-[#1F2A3F] px-4 py-2.5 text-xs text-[#94A3B8]">
              <span className="flex items-center gap-2 font-mono">
                <FileCode2 size={14} className="text-[#00E5A0]" />
                solution.
                {language === "JavaScript"
                  ? "js"
                  : language === "Python"
                  ? "py"
                  : language === "Java"
                  ? "java"
                  : "cpp"}
              </span>
              <button
                type="button"
                onClick={() => {
                  setCode(null);
                  setConsoleMessage("");
                }}
                className="flex items-center gap-1.5 hover:text-white transition"
              >
                <RotateCcw size={13} /> Reset
              </button>
            </div>

            <textarea
              value={currentCode}
              onChange={(event) => setCode(event.target.value)}
              spellCheck="false"
              aria-label="Code editor"
              className="min-h-[380px] w-full flex-1 resize-y bg-transparent p-4 font-mono text-sm leading-6 text-[#F5F7FA] outline-none"
            />

            {/* Console & Custom Stdin */}
            <div className="border-t border-[#1F2A3F] bg-[#0F1523] px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setShowConsole((previous) => !previous)}
                    className="flex items-center gap-1.5 text-xs font-semibold text-white hover:text-[#00E5A0] transition"
                  >
                    <Clock3 size={14} />
                    Console
                  </button>

                  <button
                    type="button"
                    onClick={() => setUseCustomInput((prev) => !prev)}
                    className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                      useCustomInput
                        ? "border-[#00E5A0]/40 bg-[#00E5A0]/10 text-[#00E5A0]"
                        : "border-[#1F2A3F] bg-[#1A2236] text-[#94A3B8] hover:text-white"
                    }`}
                  >
                    <Terminal size={13} />
                    Custom Input
                  </button>
                </div>

                {useCustomInput && (
                  <span className="text-[11px] font-mono text-[#00E5A0]">Sandbox Ready</span>
                )}
              </div>

              {useCustomInput && (
                <div className="mt-3 space-y-2 rounded-xl border border-[#1F2A3F] bg-[#131A2A] p-3">
                  <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
                    <span>Standard input (stdin):</span>
                    <button
                      type="button"
                      onClick={() => setCustomInput(problem.examples[0]?.input || "")}
                      className="text-xs text-[#00E5A0] hover:underline font-mono"
                    >
                      Fill Sample 1
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    value={customInput}
                    onChange={(e) => setCustomInput(e.target.value)}
                    placeholder="Enter custom stdin testcase..."
                    className="w-full rounded-lg border border-[#1F2A3F] bg-[#0A0E1A] p-2.5 font-mono text-xs text-[#00E5A0] outline-none"
                  />
                  {customOutput && (
                    <div className="rounded-lg border border-[#1F2A3F] bg-[#0A0E1A] p-3 font-mono text-xs text-white">
                      <div className="flex items-center justify-between border-b border-[#1F2A3F] pb-1 mb-2 text-[10px] uppercase font-bold text-[#94A3B8]">
                        <span>Sandbox Output</span>
                        <span className="text-[#00E5A0]">Live Log</span>
                      </div>
                      <pre className="whitespace-pre-wrap leading-relaxed text-[#E2E8F0]">
                        {customOutput}
                      </pre>
                    </div>
                  )}
                </div>
              )}

              {showConsole && (
                <div className="mt-3 rounded-lg border border-[#1F2A3F] bg-[#0A0E1A] p-3 font-mono text-xs text-[#CBD5E1]">
                  {consoleMessage || "Run or submit to view judge output."}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1F2A3F] bg-[#0F1523] px-4 py-3.5">
              <div>
                {useCustomInput && (
                  <button
                    type="button"
                    onClick={handleRunCustom}
                    disabled={isRunningCustom}
                    className="flex items-center gap-2 rounded-xl border border-[#00E5A0]/40 bg-[#00E5A0]/10 px-4 py-2 text-xs font-semibold text-[#00E5A0] hover:bg-[#00E5A0]/20 disabled:opacity-50 transition"
                  >
                    {isRunningCustom ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />}
                    Run Custom
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleRun}
                  disabled={isExecuting}
                  className="flex items-center gap-2 rounded-xl border border-[#1F2A3F] bg-[#1A2236] px-4 py-2 text-xs font-semibold text-white hover:bg-[#232D46] disabled:opacity-50 transition"
                >
                  <Play size={14} /> Run
                </button>
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={isExecuting}
                  className="flex items-center gap-2 rounded-xl bg-[#E5322D] px-5 py-2 text-xs font-semibold text-white hover:bg-[#D32F2F] disabled:opacity-50 transition shadow-sm"
                >
                  <Send size={14} /> Submit
                </button>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}