import { useMemo, useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Search,
  SlidersHorizontal,
  ArrowUpRight,
  Check,
  Bookmark,
  Code2,
  ChevronDown,
  RotateCcw,
} from "lucide-react";
import { problemsApi, submissionsApi, bookmarksApi, adaptiveApi } from "../services/api";
import { useAuth } from "../context/AuthContext";

const difficultyStyles = {
  Easy: "bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]",
  Medium: "bg-amber-50 text-[#D97706] border border-amber-200",
  Hard: "bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]",
};

export default function Problems() {
  const { user, isAuthenticated } = useAuth();
  const [search, setSearch] = useState("");
  const [difficulty, setDifficulty] = useState("All");
  const [topic, setTopic] = useState("All");
  const [status, setStatus] = useState("All");
  const [bookmarks, setBookmarks] = useState([]);
  const [solvedIds, setSolvedIds] = useState(new Set());
  const [backendProblems, setBackendProblems] = useState([]);
  const [adaptiveSkill, setAdaptiveSkill] = useState(null);
  const [skillHistory, setSkillHistory] = useState([]);
  const [problemSetContestId, setProblemSetContestId] = useState(null);
  const [recommendedProblem, setRecommendedProblem] = useState(null);

  useEffect(() => {
    problemsApi
      .getMeta()
      .then((meta) => {
        if (meta?.contestId) setProblemSetContestId(meta.contestId);
      })
      .catch(() => null);
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      submissionsApi
        .getMySubmissions()
        .then((subs) => {
          if (Array.isArray(subs)) {
            const accepted = new Set(
              subs
                .filter((s) => s.status === "Accepted" || s.status === "ACCEPTED")
                .map((s) => s.problemId)
            );
            setSolvedIds(accepted);
          }
        })
        .catch(() => null);

      bookmarksApi
        .getBookmarkedProblems()
        .then((res) => {
          if (res?.bookmarkedProblemIds) {
            setBookmarks(res.bookmarkedProblemIds);
          }
        })
        .catch(() => null);

      if (user?.id) {
        adaptiveApi
          .getUserSkill(user.id)
          .then((score) => {
            if (typeof score === "number") setAdaptiveSkill(Math.round(score));
          })
          .catch(() => null);

        adaptiveApi
          .recommendProblem(user.id)
          .then((rec) => {
            if (rec && rec.id) setRecommendedProblem(rec);
          })
          .catch(() => null);

        adaptiveApi
          .getSkillHistory(user.id, 6)
          .then((hist) => {
            if (Array.isArray(hist)) setSkillHistory(hist);
          })
          .catch(() => null);
      }
    } else {
      Promise.resolve().then(() => {
        setSolvedIds(new Set());
        setSkillHistory([]);
      });
    }
  }, [isAuthenticated, user?.id]);

  useEffect(() => {
    let isMounted = true;
    const timer = setTimeout(() => {
      problemsApi
        .getProblemSet({
          page: 0,
          size: 100,
          q: search.trim() || undefined,
          difficulty: difficulty !== "All" ? difficulty : undefined,
        })
        .then((data) => {
          if (isMounted && data?.content && data.content.length > 0) {
            const mapped = data.content.map((p) => {
              const diff = p.difficulty
                ? p.difficulty.charAt(0).toUpperCase() + p.difficulty.slice(1).toLowerCase()
                : "Medium";
              return {
                id: p.id,
                title: p.title,
                difficulty: diff,
                topic: p.topic || (diff === "Hard" ? "Dynamic Programming" : diff === "Medium" ? "Algorithms" : "Array & Math"),
                acceptance: p.acceptanceRate ? `${p.acceptanceRate}%` : "—",
                points: p.points || 100,
                solved: solvedIds.has(p.id),
              };
            });
            setBackendProblems(mapped);
          } else if (isMounted) {
            setBackendProblems([]);
          }
        })
        .catch(() => {
          if (isMounted) setBackendProblems([]);
        });
    }, 250);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [search, difficulty, solvedIds]);

  const problemList = backendProblems;

  const topics = useMemo(
    () => ["All", ...new Set(problemList.map((problem) => problem.topic))],
    [problemList]
  );

  const filteredProblems = useMemo(() => {
    const query = search.trim().toLowerCase();
    return problemList.filter((problem) => {
      const matchesSearch =
        problem.title.toLowerCase().includes(query) ||
        problem.topic.toLowerCase().includes(query);
      const matchesDifficulty = difficulty === "All" || problem.difficulty === difficulty;
      const matchesTopic = topic === "All" || problem.topic === topic;
      const matchesStatus =
        status === "All" ||
        (status === "Solved" && problem.solved) ||
        (status === "Unsolved" && !problem.solved) ||
        (status === "Bookmarked" && bookmarks.includes(problem.id));

      return matchesSearch && matchesDifficulty && matchesTopic && matchesStatus;
    });
  }, [problemList, search, difficulty, topic, status, bookmarks]);

  const solvedCount = problemList.filter((problem) => problem.solved).length;
  const progressPercent = problemList.length > 0 ? Math.round((solvedCount / problemList.length) * 100) : 0;

  const resetFilters = () => {
    setSearch("");
    setDifficulty("All");
    setTopic("All");
    setStatus("All");
  };

  const toggleBookmark = async (id) => {
    try {
      const res = await bookmarksApi.toggle(id);
      if (typeof res?.bookmarked === "boolean") {
        setBookmarks((current) =>
          res.bookmarked ? [...new Set([...current, id])] : current.filter((item) => item !== id)
        );
      } else {
        setBookmarks((current) =>
          current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
        );
      }
    } catch {
      // ignore if unauthenticated or offline
    }
  };

  return (
    <main className="min-h-screen bg-[#F8FAFC] px-4 pb-12 pt-8 text-[#0A0E1A] sm:px-8">
      <div className="mx-auto max-w-6xl">
        {/* Top Bar */}
        <motion.header
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8 flex flex-col justify-between gap-5 border-b border-[#E5E7EB] pb-6 md:flex-row md:items-end"
        >
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#FECACA] bg-[#FEF2F2] text-[#E5322D]">
              <Code2 size={22} />
            </div>
            <div>
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#E5322D]">
                Practice Workspace
              </span>
              <h1 className="font-heading text-2xl font-extrabold tracking-tight text-[#0A0E1A] sm:text-3xl">
                Algorithmic Problem Catalog
              </h1>
              <p className="mt-1 text-sm text-[#5A6478]">
                Build consistency, sharpen your logic, and solve curated challenges one at a time.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-[#E5E7EB] bg-white px-4 py-3 shadow-2xs">
            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]">
              <Check size={18} strokeWidth={2.5} />
            </div>
            <div>
              <p className="font-heading text-lg font-extrabold text-[#0A0E1A]">
                {solvedCount}
                <span className="ml-1 text-xs font-normal text-[#5A6478]">
                  / {problemList.length}
                </span>
              </p>
              <p className="text-xs text-[#5A6478]">Problems solved</p>
            </div>
          </div>
        </motion.header>

        {/* Progress & Next Step */}
        <section className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-[1.4fr_1fr]">
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-2xs">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-mono font-semibold uppercase tracking-wider text-[#5A6478]">
                  Practice Progress
                </p>
                <h2 className="font-heading mt-1 text-xl font-bold text-[#0A0E1A]">
                  Keep the momentum going
                </h2>
              </div>

              <span className="rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1 text-xs font-mono font-bold text-[#065F46]">
                {progressPercent}%
              </span>
            </div>

            <div className="mt-5 h-2 overflow-hidden rounded-full bg-[#F4F5F8] border border-[#E5E7EB]">
              <div
                className="h-full rounded-full bg-[#059669] transition-all"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            <p className="mt-3 text-xs text-[#5A6478]">
              Track your solved problems across Data Structures, Graphs, and Dynamic Programming.
            </p>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-2xs">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#E5322D]">
                  Adaptive Recommendation
                </span>
                {problemSetContestId && (
                  <span className="rounded-full bg-[#F8FAFC] border border-[#E5E7EB] px-2 py-0.5 text-[10px] font-mono text-[#5A6478]">
                    Set #{problemSetContestId}
                  </span>
                )}
                {adaptiveSkill != null && (
                  <span className="rounded-full bg-[#F8FAFC] border border-[#E5E7EB] px-2.5 py-0.5 text-[11px] font-mono font-bold text-[#0A0E1A]">
                    Skill {adaptiveSkill}
                  </span>
                )}
              </div>
              <h2 className="font-heading mt-2 text-lg font-bold text-[#0A0E1A]">
                {recommendedProblem ? recommendedProblem.title : "View your topic mastery"}
              </h2>
              <p className="mt-1.5 text-xs leading-5 text-[#5A6478]">
                {recommendedProblem
                  ? `Matched to your current adaptive rating (${recommendedProblem.difficulty || "MEDIUM"} · ${recommendedProblem.points || 100} pts).`
                  : "Check daily goals, streak shields, and rating progression on your dashboard."}
              </p>
              {skillHistory.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#5A6478] mr-1">
                    Skill Trajectory:
                  </span>
                  {skillHistory
                    .slice()
                    .reverse()
                    .map((entry, idx) => (
                      <span
                        key={`${entry.problemId || "s"}-${idx}`}
                        title={entry.updatedAt ? new Date(entry.updatedAt).toLocaleString() : ""}
                        className={`rounded-md border px-1.5 py-0.5 text-[10px] font-mono font-bold ${
                          entry.solved
                            ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]"
                            : "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
                        }`}
                      >
                        {Math.round(entry.skillLevel)}
                      </span>
                    ))}
                </div>
              )}
            </div>

            <Link
              to={recommendedProblem ? `/problems/${recommendedProblem.id}` : "/dashboard"}
              className="mt-4 inline-flex w-fit items-center gap-1.5 text-xs font-semibold text-[#E5322D] hover:underline"
            >
              {recommendedProblem ? "Solve recommended challenge" : "Open dashboard"} <ArrowUpRight size={15} />
            </Link>
          </div>
        </section>

        {/* Problems Table & Filters */}
        <section className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
          <div className="border-b border-[#E5E7EB] p-4 sm:p-5">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
              <div>
                <h2 className="font-heading text-lg font-bold text-[#0A0E1A]">
                  All Problems
                </h2>
                <p className="mt-0.5 text-xs text-[#5A6478]">
                  Showing {filteredProblems.length} of {problemList.length} challenges
                </p>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
                <div className="relative min-w-0 sm:w-64">
                  <Search
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8]"
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search problems or topics"
                    aria-label="Search problems or topics"
                    className="w-full rounded-full border border-[#E5E7EB] bg-[#F8FAFC] py-2 pl-10 pr-4 text-xs text-[#0A0E1A] outline-none transition placeholder:text-[#94A3B8] focus:border-[#E5322D] focus:bg-white"
                  />
                </div>

                <label className="relative">
                  <SlidersHorizontal
                    size={14}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]"
                  />
                  <select
                    value={difficulty}
                    onChange={(event) => setDifficulty(event.target.value)}
                    aria-label="Filter by difficulty"
                    className="w-full appearance-none rounded-xl border border-[#E5E7EB] bg-white text-[#0A0E1A] py-2 pl-8 pr-8 text-xs font-medium outline-none focus:border-[#E5322D] sm:w-auto"
                  >
                    <option value="All">All difficulties</option>
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Hard">Hard</option>
                  </select>
                  <ChevronDown
                    size={14}
                    className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8]"
                  />
                </label>

                <label className="relative">
                  <select
                    value={topic}
                    onChange={(event) => setTopic(event.target.value)}
                    aria-label="Filter by topic"
                    className="w-full appearance-none rounded-xl border border-[#E5E7EB] bg-white text-[#0A0E1A] py-2 pl-3 pr-8 text-xs font-medium outline-none focus:border-[#E5322D] sm:w-auto"
                  >
                    {topics.map((item) => (
                      <option key={item} value={item}>
                        {item === "All" ? "All topics" : item}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={14}
                    className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8]"
                  />
                </label>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {["All", "Solved", "Unsolved", "Bookmarked"].map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setStatus(item)}
                  aria-pressed={status === item}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    status === item
                      ? "bg-[#E5322D] text-white"
                      : "border border-[#E5E7EB] bg-[#F8FAFC] text-[#5A6478] hover:text-[#0A0E1A]"
                  }`}
                >
                  {item}
                  {item === "Bookmarked" && bookmarks.length > 0 ? ` (${bookmarks.length})` : ""}
                </button>
              ))}

              <button
                type="button"
                onClick={resetFilters}
                className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-[#5A6478] hover:text-[#E5322D] transition"
              >
                <RotateCcw size={13} />
                Reset filters
              </button>
            </div>
          </div>

          {/* Desktop Table */}
          <div className="hidden w-full overflow-x-auto md:block">
            <table className="w-full min-w-[720px] text-left">
              <thead className="border-b border-[#E5E7EB] bg-[#F8FAFC] text-[11px] font-mono font-bold uppercase tracking-wider text-[#5A6478]">
                <tr>
                  <th className="w-14 px-5 py-3.5">Status</th>
                  <th className="px-3 py-3.5">Problem</th>
                  <th className="px-3 py-3.5">Difficulty</th>
                  <th className="px-3 py-3.5">Topic</th>
                  <th className="px-3 py-3.5">Acceptance</th>
                  <th className="px-3 py-3.5 text-right">Points</th>
                  <th className="w-14 px-5 py-3.5">
                    <span className="sr-only">Bookmark</span>
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#E5E7EB]">
                {filteredProblems.map((problem) => {
                  const isBookmarked = bookmarks.includes(problem.id);
                  return (
                    <tr key={problem.id} className="group transition hover:bg-[#F8FAFC]">
                      <td className="px-5 py-4">
                        <div
                          className={`flex h-6 w-6 items-center justify-center rounded-full ${
                            problem.solved
                              ? "bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]"
                              : "border border-[#CBD5E1] text-transparent"
                          }`}
                        >
                          {problem.solved && <Check size={13} />}
                        </div>
                      </td>

                      <td className="px-3 py-4">
                        <Link
                          to={`/problems/${problem.id}`}
                          className="font-semibold text-[#0A0E1A] group-hover:text-[#E5322D] transition"
                        >
                          {problem.title}
                        </Link>
                        <div className="mt-0.5 text-[11px] font-mono text-[#5A6478]">
                          KN-{String(problem.id).padStart(3, "0")}
                        </div>
                      </td>

                      <td className="px-3 py-4">
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${difficultyStyles[problem.difficulty]}`}>
                          {problem.difficulty}
                        </span>
                      </td>

                      <td className="px-3 py-4 text-xs text-[#5A6478]">{problem.topic}</td>

                      <td className="px-3 py-4 text-xs font-mono tabular-nums text-[#5A6478]">
                        {problem.acceptance}
                      </td>

                      <td className="px-3 py-4 text-right text-xs font-mono font-bold tabular-nums text-[#0A0E1A]">
                        {problem.points} pts
                      </td>

                      <td className="px-5 py-4">
                        <button
                          type="button"
                          onClick={() => toggleBookmark(problem.id)}
                          aria-label={isBookmarked ? `Remove bookmark for ${problem.title}` : `Bookmark ${problem.title}`}
                          aria-pressed={isBookmarked}
                          className={`rounded-lg p-2 transition ${
                            isBookmarked
                              ? "bg-[#FEF2F2] text-[#E5322D]"
                              : "text-[#94A3B8] hover:bg-[#F4F5F8] hover:text-[#0A0E1A]"
                          }`}
                        >
                          <Bookmark size={16} fill={isBookmarked ? "currentColor" : "none"} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile list */}
          <div className="divide-y divide-[#E5E7EB] md:hidden">
            {filteredProblems.map((problem) => {
              const isBookmarked = bookmarks.includes(problem.id);
              return (
                <div key={problem.id} className="p-4">
                  <div className="flex items-start gap-3">
                    <div
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                        problem.solved
                          ? "bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]"
                          : "border border-[#CBD5E1]"
                      }`}
                    >
                      {problem.solved && <Check size={13} />}
                    </div>

                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/problems/${problem.id}`}
                        className="font-semibold text-[#0A0E1A] hover:text-[#E5322D] transition"
                      >
                        {problem.title}
                      </Link>

                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${difficultyStyles[problem.difficulty]}`}>
                          {problem.difficulty}
                        </span>
                        <span className="text-xs text-[#5A6478]">{problem.topic}</span>
                        <span className="text-xs font-mono text-[#0A0E1A] font-semibold">{problem.points} pts</span>
                      </div>

                      <p className="mt-1.5 text-[11px] font-mono text-[#5A6478]">
                        KN-{String(problem.id).padStart(3, "0")} · Acceptance {problem.acceptance}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleBookmark(problem.id)}
                      aria-label={isBookmarked ? `Remove bookmark for ${problem.title}` : `Bookmark ${problem.title}`}
                      className={`flex h-10 w-10 items-center justify-center rounded-lg transition ${
                        isBookmarked ? "text-[#E5322D]" : "text-[#94A3B8] hover:text-[#0A0E1A]"
                      }`}
                    >
                      <Bookmark size={17} fill={isBookmarked ? "currentColor" : "none"} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {filteredProblems.length === 0 && (
            <div className="px-6 py-16 text-center">
              <Search className="mx-auto text-[#94A3B8]" size={28} />
              <h3 className="font-heading mt-4 font-bold text-[#0A0E1A]">No problems found</h3>
              <p className="mt-1 text-sm text-[#5A6478]">
                Try another search query or reset your filters.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 rounded-xl bg-[#E5322D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#D32F2F] transition"
              >
                Clear filters
              </button>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
