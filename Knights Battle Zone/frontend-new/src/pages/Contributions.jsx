import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  GitPullRequest,
  Trophy,
  Plus,
  CheckCircle2,
  Code2,
  ChevronRight,
  Send,
} from "lucide-react";
import { contributionsApi } from "../services/api";
import { useAuth } from "../context/AuthContext";

const CONTRIBUTION_TYPES = [
  {
    type: "PROBLEM_SUBMISSION",
    name: "Original Problem Authoring",
    points: "+100 pts",
    desc: "Craft an algorithmic problem with test cases, edge cases, and constraints.",
  },
  {
    type: "EDITORIAL_SOLUTION",
    name: "Official Editorial Write-up",
    points: "+50 pts",
    desc: "Write detailed mathematical proofs, intuition, and optimal code implementations.",
  },
  {
    type: "HINT_CONTRIBUTION",
    name: "Progressive Hint Creator",
    points: "+25 pts",
    desc: "Provide intuitive milestone hints that guide struggling coders without spoiling answers.",
  },
  {
    type: "TEST_CASE_REPORT",
    name: "Edge-case Bug Bounty",
    points: "+30 pts",
    desc: "Submit corner test cases that break accepted or sub-optimal O(N²) submissions.",
  },
];

export default function Contributions() {
  const { user } = useAuth();
  const [leaderboard, setLeaderboard] = useState([]);
  const [activeTab, setActiveTab] = useState("overview");

  const [problemTitle, setProblemTitle] = useState("");
  const [difficulty, setDifficulty] = useState("Medium");
  const [category, setCategory] = useState("Dynamic Programming");
  const [description, setDescription] = useState("");
  const [constraints, setConstraints] = useState("");
  const [sampleInput, setSampleInput] = useState("");
  const [sampleOutput, setSampleOutput] = useState("");
  const [solutionCode, setSolutionCode] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState(false);

  const [myContributions, setMyContributions] = useState([]);
  const [contributionTypes, setContributionTypes] = useState([]);
  const [userSummary, setUserSummary] = useState(null);

  const userId = user?.id;

  const refreshContributionsData = useCallback(() => {
    contributionsApi
      .getLeaderboard(10)
      .then((data) => {
        if (Array.isArray(data)) {
          setLeaderboard(
            data.map((d, i) => ({
              rank: i + 1,
              name: d.username || d.userName || d.name || `Knight #${i + 1}`,
              points: d.totalPoints ?? d.points ?? 0,
              approvedCount: d.contributionsCount ?? d.approvedCount ?? 0,
            }))
          );
        }
      })
      .catch(() => setLeaderboard([]));

    contributionsApi
      .getTypes()
      .then((types) => {
        if (Array.isArray(types)) setContributionTypes(types);
      })
      .catch(() => null);

    if (userId) {
      contributionsApi
        .getUserHistory(userId)
        .then((hist) => {
          if (Array.isArray(hist)) setMyContributions(hist);
        })
        .catch(() => setMyContributions([]));

      contributionsApi
        .getUserSummary(userId)
        .then((sum) => setUserSummary(sum || null))
        .catch(() => null);
    }
  }, [userId]);

  useEffect(() => {
    refreshContributionsData();
  }, [refreshContributionsData]);

  const handleSubmitProblem = async (e) => {
    e.preventDefault();
    if (!problemTitle.trim() || !description.trim()) return;

    try {
      setIsSubmitting(true);
      setSubmitError("");
      const created = await contributionsApi.addContribution({
        userId: user?.id,
        type: "PROBLEM_SUBMISSION",
        title: problemTitle.trim(),
        difficulty,
        category,
        description: description.trim(),
        constraints,
        sampleInput,
        sampleOutput,
        solutionCode,
      });

      setSubmitSuccess(true);
      if (created && created.id) {
        setMyContributions((prev) => [created, ...prev]);
      }
      refreshContributionsData();

      setTimeout(() => {
        setSubmitSuccess(false);
        setActiveTab("history");
        setProblemTitle("");
        setDescription("");
        setConstraints("");
        setSampleInput("");
        setSampleOutput("");
        setSolutionCode("");
      }, 1400);
    } catch (err) {
      setSubmitError(err?.response?.data?.message || "Failed to submit challenge to backend.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F5F8] px-4 py-8 text-[#0A0E1A] sm:px-8">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-[#E5E7EB] pb-6">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#E5E7EB] bg-white text-[#2C3E50]">
              <GitPullRequest size={22} />
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FECACA] bg-[#FEF2F2] px-3 py-0.5 text-[11px] font-mono font-bold uppercase tracking-wider text-[#E5322D]">
                Community Problem Studio
              </span>
              <h1 className="font-heading mt-2 text-2xl sm:text-4xl font-extrabold tracking-tight text-[#0A0E1A]">
                Community Contributions
              </h1>
              <p className="mt-1 text-sm text-[#5A6478]">
                Author contest problems, write verified editorials, submit edge test cases, and earn author reputation.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setActiveTab("submit")}
              className="inline-flex items-center gap-2 rounded-xl bg-[#E5322D] px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#D32F2F] transition"
            >
              <Plus size={15} /> Author a Problem
            </button>
            <Link
              to="/problems"
              className="inline-flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-4 py-2.5 text-xs font-semibold text-[#0A0E1A] hover:border-[#E5322D] transition"
            >
              <Code2 size={14} className="text-[#2980B9]" /> Browse Problems
            </Link>
          </div>
        </header>

        {/* Tabs */}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          {[
            { id: "overview", label: "Overview & Reputation" },
            { id: "submit", label: "Author New Challenge" },
            { id: "history", label: `My Submissions (${myContributions.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                activeTab === tab.id
                  ? "bg-[#E5322D] text-white shadow-2xs"
                  : "border border-[#E5E7EB] bg-white text-[#5A6478] hover:text-[#0A0E1A]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* TAB 1: OVERVIEW */}
        {activeTab === "overview" && (
          <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-6">
              {userSummary && (
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
                    <span className="text-[10px] font-mono uppercase text-[#5A6478]">My Points</span>
                    <p className="font-heading text-xl font-extrabold text-[#059669]">{userSummary.totalPoints ?? 0}</p>
                  </div>
                  <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
                    <span className="text-[10px] font-mono uppercase text-[#5A6478]">Streak</span>
                    <p className="font-heading text-xl font-extrabold text-[#E5322D]">{userSummary.currentStreakDays ?? 0}d</p>
                  </div>
                  <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
                    <span className="text-[10px] font-mono uppercase text-[#5A6478]">Tier</span>
                    <p className="font-heading text-sm font-bold text-[#0A0E1A] mt-1">{userSummary.badgeLevel || "New Contributor"}</p>
                  </div>
                </div>
              )}

              <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-2xs">
                <h3 className="font-heading text-base font-bold text-[#0A0E1A] mb-1">
                  Contribution Perks &amp; Bounty Tiers
                </h3>
                <p className="text-xs text-[#5A6478] mb-5">
                  Accepted contributions earn verified author credits, reputation points, and profile badges.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {(contributionTypes.length > 0
                    ? contributionTypes.map((ct) => ({
                        type: ct.key,
                        name: ct.label,
                        points: `+${ct.points} pts`,
                        desc: ct.description,
                      }))
                    : CONTRIBUTION_TYPES
                  ).map((type) => (
                    <div
                      key={type.type}
                      className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-4 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-xs font-bold text-[#0A0E1A]">{type.name}</span>
                          <span className="text-[10px] font-mono font-bold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] px-2 py-0.5 rounded-full shrink-0">
                            {type.points}
                          </span>
                        </div>
                        <p className="text-xs text-[#5A6478] leading-relaxed">{type.desc}</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setActiveTab("submit")}
                        className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#E5322D] hover:underline"
                      >
                        Contribute <ChevronRight size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-2xs">
                <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-[#D97706] mb-1">
                  <Trophy size={14} /> Top Authors &amp; Architects
                </div>
                <h3 className="font-heading text-base font-bold text-[#0A0E1A] mb-4">
                  Community Honor Roll
                </h3>

                <div className="divide-y divide-[#E5E7EB]">
                  {leaderboard.length === 0 ? (
                    <p className="py-8 text-center text-xs text-[#5A6478]">
                      No contributor rankings recorded yet.
                    </p>
                  ) : (
                    leaderboard.map((author) => (
                      <div key={author.rank} className="py-3 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span
                            className={`flex h-7 w-7 items-center justify-center rounded-lg text-xs font-mono font-bold ${
                              author.rank === 1
                                ? "bg-[#D97706] text-white"
                                : author.rank === 2
                                ? "bg-[#64748B] text-white"
                                : "bg-[#F4F5F8] text-[#0A0E1A]"
                            }`}
                          >
                            #{author.rank}
                          </span>

                          <div>
                            <span className="text-xs font-bold text-[#0A0E1A] block">{author.name}</span>
                            <span className="text-[11px] text-[#5A6478]">
                              {author.approvedCount} contributions
                            </span>
                          </div>
                        </div>

                        <span className="font-mono text-xs font-bold text-[#059669]">
                          {author.points} pts
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: AUTHOR NEW PROBLEM */}
        {activeTab === "submit" && (
          <div className="mt-6 rounded-2xl border border-[#E5E7EB] bg-white p-6 sm:p-8 shadow-2xs max-w-4xl">
            <div className="border-b border-[#E5E7EB] pb-4 mb-6">
              <h2 className="font-heading text-lg font-bold text-[#0A0E1A]">
                Author a New Algorithmic Challenge
              </h2>
              <p className="text-xs text-[#5A6478]">
                Submit a complete problem with test cases for editorial review.
              </p>
            </div>

            {submitSuccess ? (
              <div className="text-center py-12 space-y-3">
                <CheckCircle2 size={44} className="mx-auto text-[#059669]" />
                <h3 className="font-heading text-xl font-bold text-[#0A0E1A]">
                  Problem Submitted Successfully!
                </h3>
                <p className="text-xs text-[#5A6478]">
                  Our editorial panel will review your challenge within 48 hours.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmitProblem} className="space-y-4 text-xs">
                {submitError && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#B91C1C]">
                    <span>{submitError}</span>
                    <button
                      type="button"
                      onClick={() => setSubmitError("")}
                      className="font-bold hover:underline shrink-0"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
                <div>
                  <label className="text-[#0A0E1A] font-semibold block mb-1.5">Challenge Title</label>
                  <input
                    type="text"
                    required
                    value={problemTitle}
                    onChange={(e) => setProblemTitle(e.target.value)}
                    placeholder="e.g. Subarray XOR Minimum Operations"
                    className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-2.5 text-[#0A0E1A] focus:border-[#E5322D] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-[#0A0E1A] font-semibold block mb-1.5">Difficulty</label>
                    <select
                      value={difficulty}
                      onChange={(e) => setDifficulty(e.target.value)}
                      className="w-full rounded-xl border border-[#E5E7EB] bg-white p-2.5 text-[#0A0E1A] focus:border-[#E5322D] focus:outline-none"
                    >
                      <option value="Easy">Easy (800 - 1200 ELO)</option>
                      <option value="Medium">Medium (1300 - 1800 ELO)</option>
                      <option value="Hard">Hard (1900 - 2400 ELO)</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[#0A0E1A] font-semibold block mb-1.5">Algorithmic Category</label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full rounded-xl border border-[#E5E7EB] bg-white p-2.5 text-[#0A0E1A] focus:border-[#E5322D] focus:outline-none"
                    >
                      <option value="Dynamic Programming">Dynamic Programming</option>
                      <option value="Graph Theory & Trees">Graph Theory &amp; Trees</option>
                      <option value="Arrays & Two Pointers">Arrays &amp; Two Pointers</option>
                      <option value="Bit Manipulation">Bit Manipulation</option>
                      <option value="Strings & Tries">Strings &amp; Tries</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-[#0A0E1A] font-semibold block mb-1.5">
                    Problem Statement (Markdown)
                  </label>
                  <textarea
                    rows={5}
                    required
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe the problem, input format, output format..."
                    className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3 text-[#0A0E1A] focus:border-[#E5322D] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[#0A0E1A] font-semibold block mb-1.5">Constraints</label>
                  <textarea
                    rows={2}
                    value={constraints}
                    onChange={(e) => setConstraints(e.target.value)}
                    className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-2.5 font-mono text-[#0A0E1A] focus:border-[#E5322D] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 font-mono">
                  <div>
                    <label className="text-[#0A0E1A] font-semibold block mb-1.5 font-sans">Sample Input 0</label>
                    <textarea
                      rows={3}
                      value={sampleInput}
                      onChange={(e) => setSampleInput(e.target.value)}
                      className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-2.5 text-[#0A0E1A] focus:border-[#E5322D] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[#0A0E1A] font-semibold block mb-1.5 font-sans">Sample Output 0</label>
                    <textarea
                      rows={3}
                      value={sampleOutput}
                      onChange={(e) => setSampleOutput(e.target.value)}
                      className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-2.5 text-[#0A0E1A] focus:border-[#E5322D] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[#0A0E1A] font-semibold block mb-1.5">
                    Reference Solution (C++ / Java / Python)
                  </label>
                  <textarea
                    rows={5}
                    value={solutionCode}
                    onChange={(e) => setSolutionCode(e.target.value)}
                    placeholder="// Paste your optimal reference solution here..."
                    className="w-full rounded-xl border border-[#1F2A3F] bg-[#131A2A] p-3 font-mono text-[#00E5A0] focus:outline-none"
                  />
                </div>

                <div className="pt-3 flex justify-end">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#E5322D] px-6 py-2.5 font-semibold text-white hover:bg-[#D32F2F] disabled:opacity-50 transition"
                  >
                    <Send size={14} />
                    {isSubmitting ? "Submitting..." : "Submit to Review Queue"}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* TAB 3: HISTORY */}
        {activeTab === "history" && (
          <div className="mt-6 rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-2xs">
            <h2 className="font-heading text-lg font-bold text-[#0A0E1A] mb-4">
              My Community Submissions &amp; Status
            </h2>

            <div className="divide-y divide-[#E5E7EB]">
              {myContributions.length === 0 ? (
                <p className="py-10 text-center text-xs text-[#5A6478]">
                  You have not submitted any community challenges yet.
                </p>
              ) : (
                myContributions.map((item) => {
                  const formattedDate =
                    item.date ||
                    (item.createdAt
                      ? new Date(item.createdAt).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })
                      : "Recently");
                  const statusText = item.status || "RECORDED";
                  return (
                    <div key={item.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-[#0A0E1A]">
                            {item.title || item.label || item.type}
                          </span>
                          <span className="rounded-full bg-[#F4F5F8] border border-[#E5E7EB] px-2.5 py-0.5 text-[10px] font-medium text-[#5A6478]">
                            {item.label || item.type}
                          </span>
                        </div>
                        <span className="text-[11px] text-[#5A6478]">Submitted {formattedDate}</span>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="font-mono text-xs font-bold text-[#059669]">+{item.points ?? 0} pts</span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                            statusText === "APPROVED" || statusText === "RECORDED"
                              ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                              : "bg-amber-50 text-[#B45309] border-amber-200"
                          }`}
                        >
                          {statusText}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
