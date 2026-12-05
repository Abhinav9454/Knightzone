import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Trophy,
  Clock,
  Calendar,
  Code2,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  Flame,
  Award,
  Zap,
  Play,
  Send,
  RotateCcw,
  Loader2,
  RefreshCw,
  X,
  Check,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  XCircle,
  Maximize2,
  Copy,
  Terminal,
  ChevronRight,
} from "lucide-react";
import { contestsApi, submissionsApi, adminApi, certificatesApi, proctoringApi, shadowRankingsApi } from "../services/api";
import { wsClient } from "../services/wsClient";
import { toLocalDateTimeIso } from "../utils/dateUtils";
import { useAuth } from "../context/AuthContext";
import { TrophyIllustration } from "../components/svg";

const currentEpochMs = () => Date.now();

export default function ContestDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated, isAdmin } = useAuth();

  const [contest, setContest] = useState(null);
  const [problems, setProblems] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [firstSolvers, setFirstSolvers] = useState([]);
  const [shadowRankings, setShadowRankings] = useState([]);
  const [myShadowRank, setMyShadowRank] = useState(null);
  const [computingShadow, setComputingShadow] = useState(false);
  const [activeTab, setActiveTab] = useState("problems"); // "problems" | "leaderboard" | "firstSolvers" | "shadow"
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [registered, setRegistered] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [generatingCert, setGeneratingCert] = useState(false);
  const [notice, setNotice] = useState(null);

  const handleClaimCertificate = async () => {
    try {
      setGeneratingCert(true);
      const cert = await certificatesApi.generate(id);
      if (cert?.uuid) {
        navigate(`/verify-cert/${cert.uuid}`);
      } else {
        setNotice({ type: "error", text: "Certificate has not been issued for this contest yet." });
      }
    } catch (err) {
      console.warn("Certificate generation error:", err);
      setNotice({ type: "error", text: err?.response?.data?.message || "Unable to issue contest certificate right now." });
    } finally {
      setGeneratingCert(false);
    }
  };

  // Live Timer
  const [remainingSeconds, setRemainingSeconds] = useState(null);
  const timerRef = useRef(null);

  // Embedded Contest Workspace (Modal / Solver View)
  const [activeProblem, setActiveProblem] = useState(null);
  const [code, setCode] = useState("");
  const [language, setLanguage] = useState("JavaScript");
  const [executing, setExecuting] = useState(false);
  const [consoleOutput, setConsoleOutput] = useState("");
  const [solvedProblemIds, setSolvedProblemIds] = useState(new Set());

  // Anti-Cheat & Fullscreen Proctoring State
  const [pendingProblemForFullscreen, setPendingProblemForFullscreen] = useState(null);
  const [strikeCount, setStrikeCount] = useState(0);
  const [showWarningModal, setShowWarningModal] = useState(false);
  const [isDisqualified, setIsDisqualified] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [submissionResult, setSubmissionResult] = useState(null);
  const [, setActiveConsoleTab] = useState("tests"); // "tests" | "output"
  const [nowMs, setNowMs] = useState(() => Date.now());
  const editorRef = useRef(null);
  const lastViolationRef = useRef(0);
  const isTransitioningFullscreenRef = useRef(false);
  const strikeCountRef = useRef(0);
  const hasTimerRef = useRef(false);

  const exitFullscreenSafely = () => {
    try {
      if (
        document.fullscreenElement ||
        document.webkitFullscreenElement ||
        document.mozFullScreenElement ||
        document.msFullscreenElement
      ) {
        if (document.exitFullscreen) document.exitFullscreen();
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        else if (document.mozCancelFullScreen) document.mozCancelFullScreen();
        else if (document.msExitFullscreen) document.msExitFullscreen();
      }
    } catch (e) {
      console.warn("Fullscreen exit handled", e);
    }
  };

  const handleProctoringViolation = useCallback((reason = "Focus Lost") => {
    if (
      !activeProblem ||
      isDisqualified ||
      isTransitioningFullscreenRef.current ||
      showWarningModal
    ) {
      return;
    }
    const now = Date.now();
    if (now - lastViolationRef.current < 2000) return;
    lastViolationRef.current = now;

    const nextStrike = strikeCountRef.current + 1;
    strikeCountRef.current = nextStrike;
    setStrikeCount(nextStrike);

    if (nextStrike > 3) {
      setIsDisqualified(true);
      setActiveProblem(null);
      exitFullscreenSafely();
    } else {
      setShowWarningModal(true);
    }

    if (isAuthenticated && id) {
      proctoringApi
        .logEvent({ contestId: Number(id), reason })
        .then((res) => {
          if (typeof res?.strikes === "number") {
            strikeCountRef.current = res.strikes;
            setStrikeCount(res.strikes);
          }
          if (res?.disqualified) {
            setIsDisqualified(true);
            setShowWarningModal(false);
            setActiveProblem(null);
            exitFullscreenSafely();
          }
        })
        .catch(() => null);
    }
  }, [activeProblem, isDisqualified, showWarningModal, isAuthenticated, id]);

  const handleResumeFullscreen = async () => {
    isTransitioningFullscreenRef.current = true;
    setShowWarningModal(false);
    try {
      const elem = document.documentElement;
      if (
        !document.fullscreenElement &&
        !document.webkitFullscreenElement &&
        !document.mozFullScreenElement &&
        !document.msFullscreenElement
      ) {
        if (elem.requestFullscreen) await elem.requestFullscreen();
        else if (elem.webkitRequestFullscreen) await elem.webkitRequestFullscreen();
        else if (elem.mozRequestFullScreen) await elem.mozRequestFullScreen();
        else if (elem.msRequestFullscreen) await elem.msRequestFullscreen();
      }
    } catch (e) {
      console.warn("Fullscreen resume failed", e);
    }
    setTimeout(() => {
      isTransitioningFullscreenRef.current = false;
    }, 1200);
  };

  // Fullscreen and Anti-Cheat Event Listeners during solver session
  useEffect(() => {
    if (!activeProblem || isDisqualified) return;

    const handleFsChange = () => {
      if (isTransitioningFullscreenRef.current) return;
      if (
        !document.fullscreenElement &&
        !document.webkitFullscreenElement &&
        !document.mozFullScreenElement &&
        !document.msFullscreenElement
      ) {
        handleProctoringViolation("Exited Fullscreen");
      }
    };

    const handleVisibility = () => {
      if (isTransitioningFullscreenRef.current) return;
      if (document.hidden) {
        handleProctoringViolation("Switched Tab / Minimized");
      }
    };

    const handleWindowBlur = () => {
      if (isTransitioningFullscreenRef.current) return;
      setTimeout(() => {
        if (document.hidden || (!document.hasFocus() && activeProblem && !showWarningModal)) {
          handleProctoringViolation("Window Lost Focus / Switched Application");
        }
      }, 600);
    };

    const handleKeyDown = (e) => {
      if (
        e.key === "F12" ||
        (e.ctrlKey && e.shiftKey && ["I", "i", "J", "j", "C", "c"].includes(e.key)) ||
        (e.ctrlKey && ["u", "U"].includes(e.key))
      ) {
        e.preventDefault();
        e.stopPropagation();
        handleProctoringViolation("Developer Tools Shortcut Attempt");
      }
    };

    const handleContextMenu = (e) => {
      e.preventDefault();
    };

    document.addEventListener("fullscreenchange", handleFsChange);
    document.addEventListener("webkitfullscreenchange", handleFsChange);
    document.addEventListener("mozfullscreenchange", handleFsChange);
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("blur", handleWindowBlur);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("contextmenu", handleContextMenu);

    return () => {
      document.removeEventListener("fullscreenchange", handleFsChange);
      document.removeEventListener("webkitfullscreenchange", handleFsChange);
      document.removeEventListener("mozfullscreenchange", handleFsChange);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("blur", handleWindowBlur);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("contextmenu", handleContextMenu);
    };
  }, [activeProblem, isDisqualified, showWarningModal, handleProctoringViolation]);

  const startTimer = useCallback((seconds) => {
    if (timerRef.current) clearInterval(timerRef.current);
    hasTimerRef.current = true;
    setRemainingSeconds(seconds);

    timerRef.current = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, []);

  const userId = user?.id;

  const loadSubResources = useCallback(async () => {
    try {
      const requests = [
        contestsApi.getProblems(id),
        contestsApi.getLeaderboard(id),
        contestsApi.getFirstSolvers(id),
        shadowRankingsApi.getLeaderboard(id),
      ];
      if (isAuthenticated) {
        requests.push(submissionsApi.getMySubmissions());
        if (userId) {
          requests.push(shadowRankingsApi.getMyRank(id, userId));
        }
      }

      const [probRes, leadRes, firstRes, shadowRes, mySubsRes, myShadowRes] = await Promise.allSettled(requests);

      if (probRes.status === "fulfilled" && Array.isArray(probRes.value)) {
        setProblems(probRes.value);
      }
      if (leadRes.status === "fulfilled" && Array.isArray(leadRes.value)) {
        setLeaderboard(leadRes.value);
      }
      if (firstRes.status === "fulfilled" && Array.isArray(firstRes.value)) {
        setFirstSolvers(firstRes.value);
      }
      if (shadowRes.status === "fulfilled" && Array.isArray(shadowRes.value)) {
        setShadowRankings(shadowRes.value);
      }
      if (myShadowRes && myShadowRes.status === "fulfilled" && myShadowRes.value) {
        setMyShadowRank(myShadowRes.value);
      }
      if (mySubsRes && mySubsRes.status === "fulfilled" && Array.isArray(mySubsRes.value)) {
        const acceptedIds = new Set(
          mySubsRes.value
            .filter((s) => String(s.status || "").toUpperCase() === "ACCEPTED")
            .map((s) => s.problemId)
            .filter(Boolean)
        );
        if (acceptedIds.size > 0) {
          setSolvedProblemIds(acceptedIds);
        }
      }
    } catch (subErr) {
      console.warn("Sub-resources error:", subErr);
    }
  }, [id, isAuthenticated, userId]);

  const handleComputeShadowRankings = async () => {
    try {
      setComputingShadow(true);
      await shadowRankingsApi.compute(id);
      await loadSubResources();
      setNotice({ type: "success", text: "Shadow rankings recomputed." });
    } catch (err) {
      setNotice({ type: "error", text: err?.response?.data?.message || "Failed to compute shadow rankings." });
    } finally {
      setComputingShadow(false);
    }
  };

  const loadContestData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const contestData = await contestsApi.getContest(id);
      setContest(contestData);

      // Check registration, remaining timer, and prior proctoring strikes
      if (isAuthenticated) {
        try {
          const access = await contestsApi.getAccess(id);
          if (access && access.registered) {
            setRegistered(true);
            if (access.remainingSeconds != null && access.remainingSeconds > 0) {
              startTimer(access.remainingSeconds);
            }
          }
        } catch {
          // not registered yet
        }

        proctoringApi
          .getTabSwitchCount(id)
          .then((count) => {
            if (typeof count === "number") {
              strikeCountRef.current = count;
              setStrikeCount(count);
              if (count >= 3) {
                setIsDisqualified(true);
              }
            }
          })
          .catch(() => null);
      }

      // If timer hasn't started from access, calculate from contest endTime
      if (contestData.endTime) {
        const nowTime = Date.now();
        const diffSecs = Math.max(0, Math.floor((new Date(contestData.endTime).getTime() - nowTime) / 1000));
        const hasStarted = new Date(contestData.startTime).getTime() <= nowTime;
        if (hasStarted && diffSecs > 0 && !hasTimerRef.current) {
          startTimer(diffSecs);
        }
      }

      // Load problems, leaderboard, and first solvers
      await loadSubResources();
    } catch (err) {
      console.error("Failed to load contest details:", err);
      setError("Contest details could not be loaded. Please verify connection.");
    } finally {
      setLoading(false);
    }
  }, [id, isAuthenticated, startTimer, loadSubResources]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadContestData();
    }, 0);
    const clock = setInterval(() => setNowMs(Date.now()), 60000);
    return () => {
      clearTimeout(t);
      clearInterval(clock);
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [loadContestData]);

  const handleAdminMakeLive = async (minutes = 120) => {
    try {
      const now = currentEpochMs();
      const startTime = toLocalDateTimeIso(now - 60000);
      const endTime = toLocalDateTimeIso(now + minutes * 60000);
      await adminApi.updateContest(id, {
        title: contest.title,
        description: contest.description || "",
        startTime,
        endTime,
        durationMinutes: minutes,
      });
      setNotice({ type: "success", text: `Contest revived! Now actively LIVE for ${minutes} minutes.` });
      await loadContestData();
    } catch (err) {
      setNotice({ type: "error", text: "Failed to make contest live: " + (err.response?.data?.message || err.message) });
    }
  };

  const authUserId = user?.id;
  useEffect(() => {
    if (!isAuthenticated || !authUserId) return;
    const unsubscribe = wsClient.subscribe(`/topic/submissions/user/${authUserId}`, (payload) => {
      if (!payload || payload.type !== "SUBMISSION_STATUS_UPDATE") return;
      const verdict = payload.status || "Updated";
      const isAccepted = verdict === "Accepted" || verdict === "ACCEPTED";
      if (payload.problemId && isAccepted) {
        setSolvedProblemIds((prev) => new Set([...prev, payload.problemId]));
      }
      if (activeProblem && payload.problemId && Number(payload.problemId) === Number(activeProblem.id)) {
        setConsoleOutput((prev) =>
          `${prev ? prev + "\n" : ""}[Live Judge Push] Verdict: ${verdict}`
        );
        setSubmissionResult((prev) =>
          prev
            ? {
                ...prev,
                status: verdict,
                score: isAccepted ? (activeProblem.points ?? prev.score) : prev.score,
                isAccepted,
              }
            : prev
        );
      }
      loadSubResources();
    });
    return () => unsubscribe();
  }, [isAuthenticated, authUserId, activeProblem, loadSubResources]);

  const handleRegister = async () => {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: `/contests/${id}` } });
      return;
    }

    try {
      setRegistering(true);
      const access = await contestsApi.registerForContest(id);
      setRegistered(true);
      if (access && access.remainingSeconds) {
        startTimer(access.remainingSeconds);
      }
      setNotice({ type: "success", text: "Successfully registered for contest! Your timer is live." });
      loadContestData();
    } catch (err) {
      console.error("Registration failed:", err);
      setNotice({ type: "error", text: err.response?.data?.message || "Failed to register for contest." });
    } finally {
      setRegistering(false);
    }
  };

  const formatTimerDisplay = (secs) => {
    if (secs == null) return "--:--:--";
    const hrs = Math.floor(secs / 3600);
    const mins = Math.floor((secs % 3600) / 60);
    const rem = secs % 60;
    return `${hrs.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")}:${rem
      .toString()
      .padStart(2, "0")}`;
  };

  const openProblemSolver = (problem) => {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: `/contests/${id}` } });
      return;
    }
    if (isDisqualified) {
      setNotice({ type: "error", text: "You have been disqualified from this live contest due to proctoring violations." });
      return;
    }

    if (!document.fullscreenElement) {
      setPendingProblemForFullscreen(problem);
      return;
    }

    startSolvingProblem(problem);
  };

  const startSolvingProblem = (problem) => {
    setActiveProblem(problem);
    setPendingProblemForFullscreen(null);
    setConsoleOutput("");
    setSubmissionResult(null);
    setShowExitConfirm(false);
    setActiveConsoleTab("tests");
    const starterTemplates = {
      JavaScript: `// Contest: ${contest?.title || "Knights Arena"}\n// Problem: ${problem.title}\nfunction solve() {\n  // Write optimal solution here\n  \n}\n`,
      Python: `# Contest: ${contest?.title || "Knights Arena"}\n# Problem: ${problem.title}\ndef solve():\n    # Write optimal solution here\n    pass\n`,
      Java: `import java.util.*;\n\npublic class Solution {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        // Write optimal solution here\n    }\n}\n`,
      "C++": `#include <iostream>\n#include <vector>\nusing namespace std;\n\nint main() {\n    ios_base::sync_with_stdio(false);\n    cin.tie(NULL);\n    // Write optimal solution here\n    return 0;\n}\n`,
    };
    setCode(starterTemplates[language] || starterTemplates.JavaScript);
  };

  const handleEnterFullscreenAndSolve = async () => {
    isTransitioningFullscreenRef.current = true;
    try {
      const elem = document.documentElement;
      if (elem.requestFullscreen) await elem.requestFullscreen();
      else if (elem.webkitRequestFullscreen) await elem.webkitRequestFullscreen();
      else if (elem.mozRequestFullScreen) await elem.mozRequestFullScreen();
      else if (elem.msRequestFullscreen) await elem.msRequestFullscreen();
    } catch (e) {
      console.warn("Fullscreen request error:", e);
    }
    setTimeout(() => {
      isTransitioningFullscreenRef.current = false;
    }, 1200);

    if (pendingProblemForFullscreen) {
      startSolvingProblem(pendingProblemForFullscreen);
    }
  };

  const handleEditorKeyDown = (e) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const start = e.target.selectionStart;
      const end = e.target.selectionEnd;
      const val = e.target.value;
      const newVal = val.substring(0, start) + "  " + val.substring(end);
      setCode(newVal);
      setTimeout(() => {
        if (editorRef.current) {
          editorRef.current.selectionStart = editorRef.current.selectionEnd = start + 2;
        }
      }, 0);
    }
  };

  const handleCopySample = (text) => {
    if (!text) return;
    try {
      navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback
    }
  };

  const handleExitSolver = () => {
    exitFullscreenSafely();
    setActiveProblem(null);
    setSubmissionResult(null);
    setShowExitConfirm(false);
  };

  const handleSolveNextProblem = () => {
    setSubmissionResult(null);
    const currentIndex = problems.findIndex((p) => p.id === activeProblem?.id);
    const nextUnsolved =
      problems.find((p, i) => i > currentIndex && !solvedProblemIds.has(p.id)) ||
      problems.find((p) => !solvedProblemIds.has(p.id) && p.id !== activeProblem?.id);
    if (nextUnsolved) {
      startSolvingProblem(nextUnsolved);
    } else {
      exitFullscreenSafely();
      setActiveProblem(null);
    }
  };

  const handleRunTests = async () => {
    if (!activeProblem) return;
    setExecuting(true);
    setActiveConsoleTab("output");
    setConsoleOutput("Testing solution against sample cases in contest sandbox...");

    try {
      const res = await submissionsApi.runCode({
        problemId: activeProblem.id,
        language: language === "C++" ? "CPP" : language.toUpperCase(),
        code,
      });

      setConsoleOutput(
        `Test Run Result: ${res.status || "Completed"}\nOutput:\n${res.output || "(empty stdout)"}\nExecution Time: ${res.executionTime ?? 0} ms`
      );
    } catch (err) {
      setConsoleOutput(
        `Execution failed: ${err?.response?.data?.message || err.message || "Unable to reach contest judge sandbox."}`
      );
    } finally {
      setExecuting(false);
    }
  };

  const handleSubmitSolution = async () => {
    if (!activeProblem) return;
    setExecuting(true);
    setActiveConsoleTab("output");
    setConsoleOutput("Submitting solution to contest judge evaluation engine...");

    try {
      const res = await submissionsApi.submitCode({
        problemId: activeProblem.id,
        language: language === "C++" ? "CPP" : language.toUpperCase(),
        code,
      });

      const isAccepted = Boolean(res && (res.status === "Accepted" || res.status === "ACCEPTED"));
      const outText = `[Contest Evaluation Result]\nStatus: ${res?.status || "Evaluated"}\nOutput:\n${res?.output || "(no stdout)"}\nExecution Time: ${res?.executionTime ?? 0} ms`;
      setConsoleOutput(outText);

      if (isAccepted) {
        setSolvedProblemIds((prev) => new Set([...prev, activeProblem.id]));
      }
      loadSubResources(); // refresh live leaderboard & first solvers

      setSubmissionResult({
        status: res?.status || "Submitted",
        score: isAccepted ? (activeProblem.points ?? 0) : 0,
        output: res?.output || "",
        executionTime: res?.executionTime ?? 0,
        problemTitle: activeProblem.title,
        problemId: activeProblem.id,
        isAccepted,
      });
    } catch (err) {
      const errMsg = err?.response?.data?.message || err.message || "Contest submission failed.";
      setConsoleOutput(`Submission error: ${errMsg}`);
      setSubmissionResult({
        status: "Submission Error",
        score: 0,
        output: errMsg,
        executionTime: 0,
        problemTitle: activeProblem.title,
        problemId: activeProblem.id,
        isAccepted: false,
      });
    } finally {
      setExecuting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center gap-3">
        <Loader2 className="h-9 w-9 animate-spin text-[#E5322D]" />
        <p className="text-sm font-semibold text-[#5A6478]">
          Loading contest battlefield...
        </p>
      </div>
    );
  }

  if (error || !contest) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-6 text-center">
        <AlertCircle className="h-12 w-12 text-[#E5322D] mb-3" />
        <h2 className="font-heading text-xl font-bold text-[#0A0E1A]">Contest Not Found</h2>
        <p className="text-sm text-[#5A6478] max-w-md mt-1 mb-6">{error}</p>
        <button
          type="button"
          onClick={() => navigate("/contests")}
          className="px-5 py-2.5 rounded-xl bg-[#E5322D] text-xs font-semibold text-white hover:bg-[#D32F2F] transition"
        >
          Return to Contests
        </button>
      </div>
    );
  }

  const isLive =
    new Date(contest.startTime).getTime() <= nowMs &&
    new Date(contest.endTime).getTime() >= nowMs;
  const isUpcoming = new Date(contest.startTime).getTime() > nowMs;
  const isCompleted = new Date(contest.endTime).getTime() < nowMs;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0A0E1A] pb-16">
      {/* Contest Banner */}
      <div className="border-b border-[#E5E7EB] bg-white py-8 px-4 sm:px-8">
        <div className="max-w-6xl mx-auto">
          <button
            type="button"
            onClick={() => navigate("/contests")}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5A6478] hover:text-[#E5322D] mb-4 transition"
          >
            <ArrowLeft size={14} />
            Back to Contests
          </button>

          {notice && (
            <div
              className={`mb-4 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium ${
                notice.type === "success"
                  ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]"
                  : "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
              }`}
            >
              <span>{notice.text}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="font-bold hover:underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-mono font-bold uppercase tracking-wider border ${
                    isLive
                      ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                      : isUpcoming
                      ? "bg-[#FEF2F2] text-[#E5322D] border-[#FECACA]"
                      : "bg-[#F4F5F8] text-[#5A6478] border-[#E5E7EB]"
                  }`}
                >
                  <span className="h-2 w-2 rounded-full bg-current" />
                  {isLive ? "LIVE NOW" : isUpcoming ? "UPCOMING" : "COMPLETED"}
                </span>

                <span className="text-xs font-mono font-semibold text-[#5A6478]">
                  {contest.durationMinutes || 90} Minutes
                </span>
              </div>

              <h1 className="font-heading text-2xl sm:text-4xl font-extrabold text-[#0A0E1A]">
                {contest.title}
              </h1>

              <p className="mt-2 text-xs sm:text-sm text-[#5A6478] max-w-2xl leading-relaxed">
                {contest.description ||
                  "Compete against fellow developers in an intense algorithmic contest. Solve problems quickly with minimum penalties to climb the rating ladder."}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-4 text-xs font-mono font-medium text-[#5A6478]">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar size={14} className="text-[#E5322D]" />
                  {contest.startTime
                    ? new Date(contest.startTime).toLocaleString([], {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })
                    : "Scheduled"}
                </span>

                <span className="inline-flex items-center gap-1.5">
                  <Code2 size={14} className="text-[#2563EB]" />
                  {problems.length} Problem{problems.length !== 1 ? "s" : ""}
                </span>
              </div>
            </div>

            {/* Action & Live Countdown Card */}
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC] p-5 text-center min-w-[220px]">
              <TrophyIllustration className="h-14 w-14" />

              {remainingSeconds != null && (
                <div className="rounded-xl bg-white border border-[#E5E7EB] p-2.5 w-full text-center">
                  <p className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#5A6478] flex items-center justify-center gap-1">
                    <Clock size={12} className="text-[#E5322D]" />
                    Time Remaining
                  </p>
                  <p className="font-mono text-lg font-extrabold text-[#E5322D]">
                    {formatTimerDisplay(remainingSeconds)}
                  </p>
                </div>
              )}

              {registered ? (
                <div className="w-full">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] px-3.5 py-2 rounded-xl w-full justify-center">
                    <CheckCircle2 size={15} className="text-[#059669]" />
                    Registered &amp; Ready
                  </span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleRegister}
                  disabled={registering || isCompleted}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#E5322D] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#D32F2F] transition shadow-sm disabled:opacity-50"
                >
                  <Zap size={14} />
                  {registering
                    ? "Registering..."
                    : isCompleted
                    ? "Contest Ended"
                    : "Register for Contest"}
                </button>
              )}
            </div>
          </div>

          {/* Admin Live Controls Banner */}
          {isAdmin && (
            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#B45309] flex items-center gap-1.5">
                  <Zap size={14} />
                  Admin Controls: {isCompleted ? "Contest Ended (Revive Event)" : "Tournament Extension"}
                </p>
                <p className="text-xs text-[#92400E] mt-0.5">
                  {isCompleted
                    ? "Set duration from now to make this contest immediately LIVE:"
                    : "Extend active tournament duration:"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { mins: 30, label: "+30m" },
                  { mins: 60, label: "+1h" },
                  { mins: 120, label: "+2h", primary: true },
                  { mins: 1440, label: "+24h" },
                ].map((opt) => (
                  <button
                    key={opt.mins}
                    type="button"
                    onClick={() => handleAdminMakeLive(opt.mins)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      opt.primary
                        ? "bg-[#E5322D] text-white hover:bg-[#D32F2F]"
                        : "border border-amber-300 bg-white text-[#B45309] hover:bg-amber-100"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Disqualification Banner */}
          {isDisqualified && (
            <div className="mt-6 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-5 text-[#B91C1C] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <ShieldAlert size={26} className="text-[#E5322D] shrink-0" />
                <div>
                  <h4 className="font-bold text-sm text-[#991B1B]">DISQUALIFIED FROM LIVE CONTEST</h4>
                  <p className="text-xs text-[#B91C1C] mt-0.5">
                    You exceeded 3 proctoring warnings (tab switch, window minimize, or full-screen exit).
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-white border border-[#FECACA] px-3 py-1 font-mono text-xs font-bold text-[#B91C1C] shrink-0">
                VIOLATIONS: 4 / 3
              </span>
            </div>
          )}

          {/* TABS */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB]">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setActiveTab("problems")}
                className={`inline-flex items-center gap-2 pb-3 px-3 text-xs font-semibold transition border-b-2 shrink-0 ${
                  activeTab === "problems"
                    ? "border-[#E5322D] text-[#E5322D]"
                    : "border-transparent text-[#5A6478] hover:text-[#0A0E1A]"
                }`}
              >
                <Code2 size={14} />
                Challenges ({problems.length})
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("leaderboard")}
                className={`inline-flex items-center gap-2 pb-3 px-3 text-xs font-semibold transition border-b-2 shrink-0 ${
                  activeTab === "leaderboard"
                    ? "border-[#E5322D] text-[#E5322D]"
                    : "border-transparent text-[#5A6478] hover:text-[#0A0E1A]"
                }`}
              >
                <Trophy size={14} />
                Live Standings ({leaderboard.length})
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("firstSolvers")}
                className={`inline-flex items-center gap-2 pb-3 px-3 text-xs font-semibold transition border-b-2 shrink-0 ${
                  activeTab === "firstSolvers"
                    ? "border-[#E5322D] text-[#E5322D]"
                    : "border-transparent text-[#5A6478] hover:text-[#0A0E1A]"
                }`}
              >
                <Award size={14} />
                First Blood ({firstSolvers.length})
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("shadow")}
                className={`inline-flex items-center gap-2 pb-3 px-3 text-xs font-semibold transition border-b-2 shrink-0 ${
                  activeTab === "shadow"
                    ? "border-[#E5322D] text-[#E5322D]"
                    : "border-transparent text-[#5A6478] hover:text-[#0A0E1A]"
                }`}
              >
                <Zap size={14} />
                Shadow Rankings ({shadowRankings.length})
              </button>
            </div>

            <button
              type="button"
              onClick={loadSubResources}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5A6478] hover:text-[#E5322D] pb-2"
            >
              <RefreshCw size={12} /> Refresh Standings
            </button>
          </div>
        </div>
      </div>

      {/* Main Tab Panels */}
      <div className="max-w-6xl mx-auto px-4 sm:px-8 mt-8">
        {activeTab === "problems" ? (
          problems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-12 text-center">
              <Code2 className="mx-auto h-10 w-10 text-[#94A3B8] mb-3" />
              <h3 className="font-heading text-base font-bold text-[#0A0E1A]">
                Problems will unlock when the contest starts
              </h3>
              <p className="text-xs text-[#5A6478] mt-1">
                Register early so you are ready to code as soon as the battle begins.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {problems.map((prob, idx) => {
                const isSolved = solvedProblemIds.has(prob.id);

                return (
                  <div
                    key={prob.id || idx}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border p-5 shadow-2xs transition ${
                      isSolved
                        ? "border-[#A7F3D0] bg-[#ECFDF5]/60"
                        : "border-[#E5E7EB] bg-white hover:border-[#E5322D]"
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                          isSolved
                            ? "bg-[#059669] text-white"
                            : "bg-[#FEF2F2] text-[#E5322D] border border-[#FECACA]"
                        }`}
                      >
                        {isSolved ? <Check size={16} /> : String.fromCharCode(65 + idx)}
                      </span>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-heading text-base font-bold text-[#0A0E1A]">
                            {prob.title}
                          </h4>
                          {isSolved && (
                            <span className="rounded-full bg-[#ECFDF5] border border-[#A7F3D0] px-2.5 py-0.5 text-[10px] font-bold text-[#065F46]">
                              Solved
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-mono text-[#5A6478] mt-0.5">
                          Points: {prob.points || 100} · Time limit: {prob.timeLimitSeconds || 2}s
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          prob.difficulty === "HARD"
                            ? "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
                            : prob.difficulty === "MEDIUM"
                            ? "bg-amber-50 text-[#D97706] border-amber-200"
                            : "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                        }`}
                      >
                        {prob.difficulty || "MEDIUM"}
                      </span>

                      <button
                        type="button"
                        onClick={() => openProblemSolver(prob)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#E5322D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#D32F2F] transition shadow-2xs"
                      >
                        {isSolved ? "Review Code" : "Solve Challenge"}
                        <ArrowRight size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : activeTab === "leaderboard" ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#A7F3D0] bg-white text-[#059669]">
                  <Award size={21} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-white border border-[#A7F3D0] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#065F46]">
                      Accreditation Ready
                    </span>
                    <span className="text-xs font-mono text-[#065F46]/80">SHA-256 Validated</span>
                  </div>
                  <h4 className="font-heading text-sm font-bold text-[#065F46] mt-1">
                    Claim Your Cryptographic Contest Certificate
                  </h4>
                  <p className="text-xs text-[#065F46]/80">
                    Generate your officially signed achievement certificate with verifiable hash for LinkedIn &amp; resumes.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClaimCertificate}
                disabled={generatingCert}
                className="inline-flex items-center gap-2 rounded-xl bg-[#059669] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#047857] transition shrink-0"
              >
                <Award size={15} />
                {generatingCert ? "Generating Hash..." : "Generate Certificate"}
              </button>
            </div>

            {leaderboard.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-12 text-center">
                <TrophyIllustration className="mx-auto h-16 w-16 mb-3" />
                <h3 className="font-heading text-base font-bold text-[#0A0E1A]">No submissions recorded yet</h3>
                <p className="text-xs text-[#5A6478] mt-1">
                  Be the first to solve a problem and claim rank #1!
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden shadow-2xs">
                <div className="w-full overflow-x-auto">
                  <table className="w-full min-w-[600px] text-left text-xs">
                    <thead className="bg-[#F8FAFC] text-[#5A6478] font-mono uppercase tracking-wider text-[11px] border-b border-[#E5E7EB]">
                      <tr>
                        <th className="py-3.5 px-5">Rank</th>
                        <th className="py-3.5 px-5">Knight</th>
                        <th className="py-3.5 px-5">College</th>
                        <th className="py-3.5 px-5 text-center">Solved</th>
                        <th className="py-3.5 px-5 text-right">Score</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]">
                      {leaderboard.map((entry, idx) => (
                        <tr key={entry.userId || idx} className="hover:bg-[#F8FAFC] transition">
                          <td className="py-3.5 px-5 font-bold font-mono text-[#E5322D]">
                            #{idx + 1}
                          </td>
                          <td className="py-3.5 px-5 font-semibold text-[#0A0E1A]">
                            {entry.name || `Knight #${entry.userId}`}
                          </td>
                          <td className="py-3.5 px-5 text-[#5A6478]">
                            {entry.college || "Independent Knight"}
                          </td>
                          <td className="py-3.5 px-5 text-center font-bold text-[#059669]">
                            {entry.solved ?? entry.solvedCount ?? entry.problemsSolved ?? 0}
                          </td>
                          <td className="py-3.5 px-5 text-right font-mono font-bold text-[#0A0E1A]">
                            {entry.totalPoints ?? entry.score ?? entry.totalScore ?? 0} pts
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        ) : activeTab === "firstSolvers" ? (
          firstSolvers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-12 text-center">
              <Award className="mx-auto h-12 w-12 text-[#94A3B8] mb-3" />
              <h3 className="font-heading text-base font-bold text-[#0A0E1A]">First Blood awaits!</h3>
              <p className="text-xs text-[#5A6478] mt-1">
                No solvers have claimed First Blood on these problems yet.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {firstSolvers.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-amber-200 bg-white p-5 flex items-center justify-between shadow-2xs"
                >
                  <div>
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#B45309] bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full">
                      First Blood
                    </span>
                    <h4 className="font-heading text-sm font-bold text-[#0A0E1A] mt-2">
                      {item.problemTitle || `Problem #${item.problemId}`}
                    </h4>
                    <p className="text-xs text-[#5A6478] mt-0.5">
                      Solved by: <span className="font-bold text-[#E5322D]">{item.userName || "Champion Knight"}</span>
                    </p>
                  </div>
                  <Flame size={26} className="text-[#D97706]" />
                </div>
              ))}
            </div>
          )
        ) : (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-2xs">
              <div>
                <h3 className="font-heading text-base font-bold text-[#0A0E1A]">
                  Shadow Efficiency Standings
                </h3>
                <p className="text-xs text-[#5A6478] mt-0.5">
                  {myShadowRank
                    ? `Your Shadow Rank: #${myShadowRank.shadowRank} (Metric ${myShadowRank.metricValue?.toFixed?.(2) ?? myShadowRank.metricValue})`
                    : "Alternative efficiency ranking metric computed across contest submissions."}
                </p>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  disabled={computingShadow}
                  onClick={handleComputeShadowRankings}
                  className="rounded-xl bg-[#0A0E1A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E5322D] disabled:opacity-50 transition shrink-0"
                >
                  {computingShadow ? "Computing..." : "Recompute Shadow Ranks"}
                </button>
              )}
            </div>

            {shadowRankings.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-12 text-center text-xs text-[#5A6478]">
                No shadow rankings computed for this contest yet.
              </div>
            ) : (
              <div className="rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden shadow-2xs">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8FAFC] border-b border-[#E5E7EB] font-mono text-[11px] uppercase text-[#5A6478]">
                    <tr>
                      <th className="py-3.5 px-5">Shadow Rank</th>
                      <th className="py-3.5 px-5">Knight</th>
                      <th className="py-3.5 px-5 text-right">Metric Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {shadowRankings.map((sr, idx) => (
                      <tr key={sr.userId || idx} className="hover:bg-[#F8FAFC]">
                        <td className="py-3.5 px-5 font-mono font-bold text-[#E5322D]">#{sr.shadowRank ?? idx + 1}</td>
                        <td className="py-3.5 px-5 font-semibold text-[#0A0E1A]">{sr.username || `Knight #${sr.userId}`}</td>
                        <td className="py-3.5 px-5 text-right font-mono font-bold text-[#059669]">
                          {typeof sr.metricValue === "number" ? sr.metricValue.toFixed(2) : sr.metricValue}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ==================== FULL-SCREEN PROCTORED CONTEST SOLVER (HIGH CONTRAST WHITE THEME) ==================== */}
      {activeProblem && (
        <div className="fixed inset-0 z-50 flex flex-col bg-white text-slate-900 overflow-hidden font-sans select-none animate-in fade-in duration-200">
          {/* TOP HUD PROCTORING HEADER */}
          <header className="flex h-16 shrink-0 items-center justify-between border-b-2 border-slate-900 bg-white px-5 sm:px-8 shadow-xs">
            {/* Left: Branding & Contest Info */}
            <div className="flex items-center gap-3.5 min-w-0">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-black text-white shadow-xs">
                <Code2 size={18} />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-black px-2 py-0.5 font-mono text-[10px] font-black tracking-wider text-white uppercase">
                    Official Contest
                  </span>
                  <h2 className="truncate text-sm sm:text-base font-black text-black">
                    {activeProblem.title}
                  </h2>
                </div>
                <p className="truncate text-xs font-semibold text-slate-600">
                  {contest.title} • Points: <strong className="text-black">{activeProblem.points || 100}</strong>
                </p>
              </div>
            </div>

            {/* Center: Proctoring Security Pill & Timer */}
            <div className="hidden md:flex items-center gap-3">
              <div className="flex items-center gap-2 rounded-xl border-2 border-slate-900 bg-slate-50 px-3.5 py-1.5 text-xs font-bold text-slate-900 shadow-xs">
                <ShieldCheck size={16} className={strikeCount === 0 ? "text-emerald-600" : "text-amber-600"} />
                <span className="font-black tracking-wide uppercase text-[11px]">
                  {strikeCount === 0 ? "Fullscreen Proctoring Active" : `Warnings: ${strikeCount}/3`}
                </span>
                <span className="flex items-center gap-1 border-l-2 border-slate-300 pl-2">
                  <span
                    className={`inline-block h-2.5 w-2.5 rounded-full border border-black/20 ${
                      strikeCount >= 1 ? "bg-rose-500 ring-2 ring-rose-200" : "bg-emerald-500"
                    }`}
                    title="Strike 1"
                  />
                  <span
                    className={`inline-block h-2.5 w-2.5 rounded-full border border-black/20 ${
                      strikeCount >= 2 ? "bg-rose-500 ring-2 ring-rose-200" : "bg-emerald-500"
                    }`}
                    title="Strike 2"
                  />
                  <span
                    className={`inline-block h-2.5 w-2.5 rounded-full border border-black/20 ${
                      strikeCount >= 3 ? "bg-rose-500 ring-2 ring-rose-200" : "bg-emerald-500"
                    }`}
                    title="Strike 3"
                  />
                </span>
              </div>

              {remainingSeconds != null && (
                <div className="flex items-center gap-2 rounded-xl border-2 border-slate-900 bg-amber-50 px-3.5 py-1.5 font-mono text-xs font-black text-slate-900 shadow-xs">
                  <Clock size={15} className="text-amber-600 animate-pulse" />
                  <span>{formatTimerDisplay(remainingSeconds)}</span>
                </div>
              )}
            </div>

            {/* Right: Language Selector & Safe Exit */}
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <span className="hidden sm:inline text-xs font-bold text-slate-700">Lang:</span>
                <select
                  value={language}
                  onChange={(e) => {
                    const newLang = e.target.value;
                    setLanguage(newLang);
                    const starter = {
                      JavaScript: `// Contest: ${contest?.title || "Knights Arena"}\n// Problem: ${activeProblem?.title}\nfunction solve() {\n  // Write optimal solution here\n  \n}\n`,
                      Python: `# Contest: ${contest?.title || "Knights Arena"}\n# Problem: ${activeProblem?.title}\ndef solve():\n    # Write optimal solution here\n    pass\n`,
                      Java: `import java.util.*;\n\npublic class Solution {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        // Write optimal solution here\n    }\n}\n`,
                      "C++": `#include <iostream>\n#include <vector>\nusing namespace std;\n\nint main() {\n    ios_base::sync_with_stdio(false);\n    cin.tie(NULL);\n    // Write optimal solution here\n    return 0;\n}\n`,
                    };
                    setCode(starter[newLang] || starter.JavaScript);
                  }}
                  className="rounded-xl border-2 border-slate-900 bg-white px-3 py-1.5 text-xs font-black text-slate-900 focus:outline-none focus:ring-2 focus:ring-black shadow-xs"
                >
                  <option value="JavaScript">JavaScript (Node)</option>
                  <option value="Python">Python 3</option>
                  <option value="Java">Java 17</option>
                  <option value="C++">C++ 20</option>
                </select>
              </div>

              <button
                onClick={() => setShowExitConfirm(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border-2 border-slate-300 bg-white px-3.5 py-1.5 text-xs font-black text-slate-700 hover:border-black hover:text-black hover:bg-slate-100 transition shadow-xs"
                title="Exit solver and leave fullscreen"
              >
                <X size={15} />
                <span className="hidden sm:inline">Exit Solver</span>
              </button>
            </div>
          </header>

          {/* TWO-PANE MAIN WORKSPACE */}
          <div className="flex flex-1 overflow-hidden flex-col lg:flex-row">
            {/* LEFT PANE: Problem Statement, Specs, and Sample Test Cases */}
            <div className="w-full lg:w-1/2 flex flex-col bg-white border-b lg:border-b-0 lg:border-r-2 border-slate-200 overflow-y-auto p-6 sm:p-8 space-y-6">
              {/* Problem Metadata Header */}
              <div className="space-y-3 pb-5 border-b border-slate-200">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded-lg px-2.5 py-1 text-xs font-black uppercase tracking-wider ${
                      activeProblem.difficulty === "HARD"
                        ? "bg-rose-100 text-rose-800 border border-rose-300"
                        : activeProblem.difficulty === "MEDIUM"
                        ? "bg-amber-100 text-amber-900 border border-amber-300"
                        : "bg-emerald-100 text-emerald-900 border border-emerald-300"
                    }`}
                  >
                    {activeProblem.difficulty || "MEDIUM"}
                  </span>
                  <span className="rounded-lg bg-slate-100 border border-slate-300 px-2.5 py-1 text-xs font-bold text-slate-700">
                    Max Score: {activeProblem.points || 100} pts
                  </span>
                  <span className="rounded-lg bg-slate-100 border border-slate-300 px-2.5 py-1 text-xs font-bold text-slate-700">
                    Time Limit: {activeProblem.timeLimitSeconds || 2}s
                  </span>
                  <span className="rounded-lg bg-slate-100 border border-slate-300 px-2.5 py-1 text-xs font-bold text-slate-700">
                    Memory Limit: 256 MB
                  </span>
                </div>

                <h1 className="text-2xl sm:text-3xl font-black text-black tracking-tight">
                  {activeProblem.title}
                </h1>
              </div>

              {/* Description */}
              <div className="space-y-2">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
                  Problem Description
                </h3>
                <div className="text-sm text-slate-800 leading-relaxed whitespace-pre-line font-normal">
                  {activeProblem.description ||
                    "Design and implement an optimal algorithm that computes the required result while satisfying all time and memory bounds."}
                </div>
              </div>

              {/* Input & Output Format */}
              {(activeProblem.inputFormat || activeProblem.outputFormat) && (
                <div className="grid gap-4 sm:grid-cols-2">
                  {activeProblem.inputFormat && (
                    <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-4 space-y-1.5">
                      <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-600">
                        Input Format
                      </h4>
                      <p className="text-xs text-slate-800 leading-relaxed font-mono">
                        {activeProblem.inputFormat}
                      </p>
                    </div>
                  )}
                  {activeProblem.outputFormat && (
                    <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-4 space-y-1.5">
                      <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-600">
                        Output Format
                      </h4>
                      <p className="text-xs text-slate-800 leading-relaxed font-mono">
                        {activeProblem.outputFormat}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Sample Test Cases */}
              <div className="space-y-4 pt-2">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
                  Sample Test Cases
                </h3>

                {activeProblem.sampleInput && (
                  <div className="rounded-2xl border-2 border-slate-300 bg-white overflow-hidden shadow-xs">
                    <div className="flex items-center justify-between border-b border-slate-200 bg-slate-100 px-4 py-2">
                      <span className="text-[11px] font-black uppercase tracking-wider text-slate-700">
                        Sample Input 1
                      </span>
                      <button
                        onClick={() => handleCopySample(activeProblem.sampleInput)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:text-black transition"
                      >
                        {copied ? (
                          <>
                            <Check size={12} className="text-emerald-600" />
                            <span className="text-emerald-700">Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy size={12} />
                            <span>Copy Input</span>
                          </>
                        )}
                      </button>
                    </div>
                    <pre className="p-4 font-mono text-xs text-slate-900 bg-slate-50/50 overflow-x-auto whitespace-pre leading-relaxed">
                      {activeProblem.sampleInput}
                    </pre>
                  </div>
                )}

                {activeProblem.sampleOutput && (
                  <div className="rounded-2xl border-2 border-slate-300 bg-white overflow-hidden shadow-xs">
                    <div className="flex items-center justify-between border-b border-slate-200 bg-slate-100 px-4 py-2">
                      <span className="text-[11px] font-black uppercase tracking-wider text-slate-700">
                        Sample Output 1
                      </span>
                    </div>
                    <pre className="p-4 font-mono text-xs text-slate-900 bg-slate-50/50 overflow-x-auto whitespace-pre leading-relaxed font-bold">
                      {activeProblem.sampleOutput}
                    </pre>
                  </div>
                )}
              </div>

              {/* Constraints Box */}
              <div className="rounded-2xl border border-slate-300 bg-slate-50 p-4 space-y-1.5 text-xs text-slate-700">
                <h4 className="font-black text-black uppercase tracking-wider text-[11px]">
                  Contest Constraints:
                </h4>
                <ul className="list-disc list-inside space-y-1 text-slate-600">
                  <li>Your solution must execute within the {activeProblem.timeLimitSeconds || 2} second limit per test case.</li>
                  <li>Standard I/O is used. Read from STDIN and output to STDOUT.</li>
                  <li>Proctoring engine validates against official hidden test suites upon submission.</li>
                </ul>
              </div>
            </div>

            {/* RIGHT PANE: Code Editor, Test Runner & Output Console */}
            <div className="w-full lg:w-1/2 flex flex-col bg-white overflow-hidden">
              {/* Editor Sub-Header Toolbar */}
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  <span className="font-mono text-xs font-bold text-slate-700">
                    Solution.{language === "JavaScript" ? "js" : language === "Python" ? "py" : language === "Java" ? "java" : "cpp"}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <span className="hidden sm:inline text-[11px] text-slate-500 font-semibold">
                    Press <kbd className="rounded border border-slate-300 bg-white px-1 font-mono text-[10px] text-slate-800">Tab</kbd> to indent
                  </span>
                  <button
                    onClick={() => {
                      const starter = {
                        JavaScript: `// Contest: ${contest?.title || "Knights Arena"}\n// Problem: ${activeProblem?.title}\nfunction solve() {\n  // Write optimal solution here\n  \n}\n`,
                        Python: `# Contest: ${contest?.title || "Knights Arena"}\n# Problem: ${activeProblem?.title}\ndef solve():\n    # Write optimal solution here\n    pass\n`,
                        Java: `import java.util.*;\n\npublic class Solution {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        // Write optimal solution here\n    }\n}\n`,
                        "C++": `#include <iostream>\n#include <vector>\nusing namespace std;\n\nint main() {\n    ios_base::sync_with_stdio(false);\n    cin.tie(NULL);\n    // Write optimal solution here\n    return 0;\n}\n`,
                      };
                      setCode(starter[language] || starter.JavaScript);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-black transition"
                    title="Reset to starter template"
                  >
                    <RotateCcw size={12} />
                    <span>Reset</span>
                  </button>
                </div>
              </div>

              {/* Code Editor Area with Line Numbers */}
              <div className="flex-1 flex overflow-hidden bg-white">
                {/* Line Numbers Gutter */}
                <div className="select-none bg-slate-100/70 border-r border-slate-200 py-4 px-3 text-right font-mono text-xs text-slate-400 leading-6 min-w-[42px] overflow-hidden">
                  {Array.from(
                    { length: Math.max(1, (code || "").split("\n").length) },
                    (_, i) => (
                      <div key={i + 1}>{i + 1}</div>
                    )
                  )}
                </div>

                {/* Textarea Editor */}
                <textarea
                  ref={editorRef}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  onKeyDown={handleEditorKeyDown}
                  spellCheck={false}
                  autoCapitalize="off"
                  autoComplete="off"
                  autoCorrect="off"
                  className="flex-1 resize-none bg-white p-4 font-mono text-xs leading-6 text-slate-900 focus:outline-none focus:ring-0 whitespace-pre overflow-x-auto border-none selection:bg-slate-200"
                  placeholder="// Implement your solution here..."
                />
              </div>

              {/* Console & Test Output Drawer */}
              <div className="border-t-2 border-slate-900 bg-slate-50">
                <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-2">
                  <div className="flex items-center gap-2">
                    <Terminal size={14} className="text-slate-700" />
                    <span className="text-xs font-black uppercase tracking-wider text-slate-800">
                      Execution Console &amp; Test Output
                    </span>
                  </div>
                  {consoleOutput && (
                    <button
                      onClick={() => setConsoleOutput("")}
                      className="text-[11px] font-bold text-slate-500 hover:text-black"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="p-4">
                  {consoleOutput ? (
                    <pre className="rounded-xl border border-slate-300 bg-white p-3.5 font-mono text-xs text-slate-900 whitespace-pre-wrap max-h-36 overflow-y-auto leading-relaxed shadow-inner">
                      {consoleOutput}
                    </pre>
                  ) : (
                    <div className="py-4 text-center text-xs text-slate-500 font-medium">
                      Run sample tests or submit solution to view live judge evaluation results.
                    </div>
                  )}
                </div>
              </div>

              {/* Action Bar Footer */}
              <footer className="flex items-center justify-between border-t-2 border-slate-900 bg-white px-5 py-3.5 shadow-md">
                <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
                  <ShieldCheck size={14} className="text-emerald-600" />
                  <span>Proctoring status: <strong className="text-black">{strikeCount === 0 ? "Active (0/3 strikes)" : `Active (${strikeCount}/3 strikes)`}</strong></span>
                </div>

                <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
                  <button
                    onClick={handleRunTests}
                    disabled={executing}
                    className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-xl border-2 border-black bg-white px-5 py-2.5 text-xs font-black uppercase text-black hover:bg-slate-100 transition shadow-xs disabled:opacity-50"
                  >
                    <Play size={14} />
                    <span>{executing ? "Running..." : "Run Sample Tests"}</span>
                  </button>

                  <button
                    onClick={handleSubmitSolution}
                    disabled={executing}
                    className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-xl bg-black px-6 py-2.5 text-xs font-black uppercase text-white hover:bg-slate-800 transition shadow-md hover:shadow-lg disabled:opacity-50"
                  >
                    <Send size={14} />
                    <span>{executing ? "Judging..." : "Submit to Contest"}</span>
                  </button>
                </div>
              </footer>
            </div>
          </div>
        </div>
      )}

      {/* FULLSCREEN GATEKEEPER MODAL BEFORE CONTEST SOLVING (WHITE & BLACK DESIGN) */}
      {pendingProblemForFullscreen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-3xl border-2 border-slate-900 bg-white p-7 text-center shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-black text-white mb-4 shadow-md">
              <ShieldCheck size={36} />
            </div>
            <span className="rounded-full bg-slate-100 border border-slate-300 px-3 py-1 font-mono text-[10px] font-black uppercase tracking-wider text-slate-800">
              Proctored Challenge Assessment
            </span>
            <h3 className="text-2xl font-black text-black mt-2">
              Enter Contest Full-Screen Mode
            </h3>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              Official live contest problem solving for <strong>&quot;{pendingProblemForFullscreen.title}&quot;</strong> requires dedicated Full-Screen Mode to maintain tournament fairness.
            </p>

            <div className="my-5 rounded-2xl border-2 border-slate-200 bg-slate-50 p-4 text-left text-xs text-slate-800 space-y-2">
              <div className="font-black flex items-center gap-2 text-black">
                <AlertTriangle size={15} className="text-amber-600" /> Strict Anti-Cheat &amp; Fair Play Rules:
              </div>
              <div className="flex items-start gap-2 text-slate-700">
                <span className="font-bold text-black">•</span>
                <span>Switching tabs, minimizing the browser, or exiting full-screen triggers a strike.</span>
              </div>
              <div className="flex items-start gap-2 text-slate-700">
                <span className="font-bold text-black">•</span>
                <span><strong>Maximum 3 strikes allowed</strong>. A 4th violation permanently disqualifies your tournament entry.</span>
              </div>
              <div className="flex items-start gap-2 text-slate-700">
                <span className="font-bold text-black">•</span>
                <span>Developer tools (F12, Ctrl+Shift+I) and context menu right-clicks are disabled.</span>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setPendingProblemForFullscreen(null)}
                className="flex-1 rounded-xl border-2 border-slate-300 bg-white py-3 text-xs font-bold text-slate-700 hover:border-black hover:text-black hover:bg-slate-100 transition"
              >
                Cancel
              </button>
              <button
                onClick={handleEnterFullscreenAndSolve}
                className="flex-[1.5] rounded-xl bg-black py-3 text-xs font-black text-white hover:bg-slate-800 transition shadow-xl flex items-center justify-center gap-2 uppercase tracking-wide"
              >
                <Maximize2 size={15} /> Allow &amp; Enter Fullscreen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STRIKE WARNING MODAL (WHITE & BLACK WITH AMBER ALERT) */}
      {showWarningModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-3xl border-2 border-amber-500 bg-white p-7 text-center shadow-2xl animate-in fade-in zoom-in-95 duration-150 text-slate-900">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 border-2 border-amber-300 text-amber-700 mb-3 shadow-inner">
              <AlertTriangle size={34} />
            </div>
            <span className="rounded-full bg-amber-500 text-white px-3.5 py-1 font-mono text-[11px] font-black uppercase tracking-wider inline-block">
              Warning {strikeCount} of 3
            </span>
            <h3 className="text-xl font-black text-black mt-2">
              Proctoring Alert: Focus Lost
            </h3>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              You exited full-screen mode, minimized the window, or switched browser tabs during the live contest.
            </p>

            <div className="my-4 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs font-semibold text-amber-900">
              <strong>{Math.max(0, 3 - strikeCount)} warnings remaining</strong> before automatic disqualification.
            </div>

            <button
              onClick={handleResumeFullscreen}
              className="w-full rounded-xl bg-black py-3.5 text-xs font-black uppercase text-white hover:bg-slate-800 transition shadow-xl tracking-wide flex items-center justify-center gap-2"
            >
              <Maximize2 size={15} />
              Resume Fullscreen Assessment
            </button>
          </div>
        </div>
      )}

      {/* SUBMISSION RESULT & SCORE SUMMARY MODAL */}
      {submissionResult && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-3xl border-2 border-slate-900 bg-white p-8 text-center shadow-2xl animate-in fade-in zoom-in-95 duration-150 text-slate-900">
            <div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl mb-4 shadow-md ${
              submissionResult.isAccepted ? "bg-black text-white" : "bg-[#FEF2F2] border border-[#FECACA] text-[#E5322D]"
            }`}>
              {submissionResult.isAccepted ? (
                <CheckCircle2 size={36} className="text-emerald-400" />
              ) : (
                <XCircle size={36} className="text-[#E5322D]" />
              )}
            </div>

            <span className={`rounded-full border px-3.5 py-1 font-mono text-xs font-black uppercase tracking-wider inline-block ${
              submissionResult.isAccepted
                ? "bg-emerald-100 border-emerald-400 text-emerald-900"
                : "bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]"
            }`}>
              {submissionResult.status}
            </span>

            <h3 className="text-2xl font-black text-black mt-2">
              {submissionResult.isAccepted ? "Solution Accepted!" : "Submission Evaluated"}
            </h3>
            <p className="text-xs text-slate-600 mt-1">
              {submissionResult.problemTitle}
            </p>

            <div className="my-5 grid grid-cols-3 gap-3 rounded-2xl border-2 border-slate-200 bg-slate-50 p-4">
              <div className="text-center">
                <span className="text-[10px] font-black uppercase text-slate-500">Points</span>
                <p className="text-xl font-black text-black mt-0.5">+{submissionResult.score}</p>
              </div>
              <div className="text-center border-x-2 border-slate-200">
                <span className="text-[10px] font-black uppercase text-slate-500">Runtime</span>
                <p className="text-xl font-black text-black mt-0.5">{submissionResult.executionTime} ms</p>
              </div>
              <div className="text-center">
                <span className="text-[10px] font-black uppercase text-slate-500">Verdict</span>
                <p className={`text-xl font-black mt-0.5 ${
                  submissionResult.isAccepted ? "text-emerald-600" : "text-[#E5322D]"
                }`}>
                  {submissionResult.isAccepted ? "PASSED" : (submissionResult.status || "FAILED")}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                onClick={handleExitSolver}
                className="flex-1 rounded-xl border-2 border-slate-300 bg-white py-3 text-xs font-black text-slate-700 hover:border-black hover:text-black hover:bg-slate-100 transition uppercase tracking-wide"
              >
                Exit Fullscreen &amp; Return
              </button>
              <button
                onClick={handleSolveNextProblem}
                className="flex-1 rounded-xl bg-black py-3 text-xs font-black text-white hover:bg-slate-800 transition shadow-xl uppercase tracking-wide flex items-center justify-center gap-1.5"
              >
                <span>Solve Next Problem</span>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SAFE EXIT CONFIRMATION MODAL */}
      {showExitConfirm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-3xl border-2 border-slate-900 bg-white p-7 text-center shadow-2xl animate-in fade-in zoom-in-95 duration-150 text-slate-900">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 border border-slate-300 text-slate-800 mb-3">
              <AlertCircle size={28} />
            </div>
            <h3 className="text-lg font-black text-black">Exit Contest Problem Solver?</h3>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              Exiting will leave full-screen mode and return you to the contest overview. Your registered score is preserved.
            </p>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowExitConfirm(false)}
                className="flex-1 rounded-xl bg-black py-2.5 text-xs font-black text-white hover:bg-slate-800 transition"
              >
                Stay &amp; Keep Coding
              </button>
              <button
                onClick={handleExitSolver}
                className="flex-1 rounded-xl border-2 border-slate-300 bg-white py-2.5 text-xs font-black text-slate-700 hover:border-black hover:text-black hover:bg-slate-100 transition"
              >
                Exit Solver
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
