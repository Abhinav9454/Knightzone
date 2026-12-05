import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Code2,
  Swords,
  Trophy,
  Flame,
  Target,
  TrendingUp,
  ArrowRight,
  Clock,
  CheckCircle2,
  XCircle,
  CalendarDays,
  Loader2,
  HelpCircle,
  Users,
  Video,
  Briefcase,
  Check,
  Zap,
  Shield,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { dashboardApi, placementApi, contestsApi, streaksApi } from "../services/api";
import { RankBadge } from "../components/svg";

export default function DashboardPage() {
  const { user, role, isAdmin, isAuthenticated } = useAuth();
  const [summary, setSummary] = useState(null);
  const [topics, setTopics] = useState([]);
  const [upcomingContests, setUpcomingContests] = useState([]);

  const [streakData, setStreakData] = useState(null);
  const [activatingFreeze, setActivatingFreeze] = useState(false);
  const [freezeMessage, setFreezeMessage] = useState("");
  const [hoveredDay, setHoveredDay] = useState(null);

  useEffect(() => {
    let isMounted = true;

    Promise.allSettled([
      isAuthenticated ? dashboardApi.getSummary() : Promise.resolve(null),
      isAuthenticated ? placementApi.getReadiness() : Promise.resolve(null),
      contestsApi.getAll(0, 6),
      isAuthenticated ? streaksApi.getMy() : Promise.resolve(null),
    ])
      .then(([summaryRes, readinessRes, contestsRes, streakRes]) => {
        if (!isMounted) return;

        if (summaryRes.status === "fulfilled" && summaryRes.value) {
          setSummary(summaryRes.value);
        }

        if (readinessRes.status === "fulfilled" && readinessRes.value?.topics) {
          const colors = [
            "bg-[#2563EB]",
            "bg-[#059669]",
            "bg-[#D97706]",
            "bg-[#0F766E]",
            "bg-[#8E44AD]",
          ];
          const mappedTopics = readinessRes.value.topics.map((t, idx) => ({
            name: t.name,
            mastery: t.mastery ?? 40,
            color: colors[idx % colors.length],
          }));
          setTopics(mappedTopics);
        }

        if (contestsRes.status === "fulfilled" && contestsRes.value) {
          const list = Array.isArray(contestsRes.value)
            ? contestsRes.value
            : contestsRes.value?.content || [];
          const now = new Date();
          const upcoming = list
            .filter((c) => {
              const end = c.endTime ? new Date(c.endTime) : new Date(now.getTime() + 86400000);
              return end >= now;
            })
            .slice(0, 2)
            .map((c) => {
              const start = c.startTime ? new Date(c.startTime) : now;
              return {
                id: c.id,
                title: c.title || "Weekly Contest Challenge",
                date: start.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" }),
                time: start.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
                type: c.durationMinutes && c.durationMinutes <= 60 ? "Speed Contest" : "Rated Championship",
              };
            });
          setUpcomingContests(upcoming);
        }

        if (streakRes.status === "fulfilled" && streakRes.value) {
          setStreakData(streakRes.value);
        }
      })
      .catch((err) => {
        console.warn("Dashboard data fetch issue:", err);
      });

    return () => {
      isMounted = false;
    };
  }, [isAuthenticated]);

  const liveMilestones = [
    {
      id: "daily_solve",
      label: "Complete today's verified judge submission",
      done: Boolean(streakData?.todayCompleted),
    },
    {
      id: "solve_five",
      label: "Reach 5+ accepted algorithmic solutions",
      done: (summary?.problemsSolved ?? 0) >= 5,
    },
    {
      id: "join_contest",
      label: "Participate in a rated contest",
      done: (summary?.contestsParticipated ?? 0) >= 1,
    },
    {
      id: "streak_three",
      label: "Build a 3-day continuous coding streak",
      done: (streakData?.currentStreak ?? 0) >= 3,
    },
  ];
  const completedMilestoneCount = liveMilestones.filter((m) => m.done).length;

  const handleActivateFreeze = async () => {
    try {
      setActivatingFreeze(true);
      const res = await streaksApi.activateFreeze();
      setFreezeMessage(res.message || "Streak freeze shield activated!");
      setStreakData((prev) => ({
        ...prev,
        freezeCount: res.remainingFreezes ?? Math.max(0, (prev?.freezeCount || 1) - 1),
        freezeActiveToday: true,
      }));
    } catch (err) {
      setFreezeMessage(err.response?.data?.message || "Failed to activate streak freeze.");
    } finally {
      setActivatingFreeze(false);
      setTimeout(() => setFreezeMessage(""), 4000);
    }
  };

  const displayName = user?.name || user?.email?.split("@")[0] || "Knight";
  const currentRating = summary?.currentRating ?? 1000;

  const liveStats = [
    {
      icon: Code2,
      label: "Problems Solved",
      value: summary?.problemsSolved ?? 0,
      change: "All-time solved",
      accent: "#2980B9",
    },
    {
      icon: Target,
      label: "Knight Rating",
      value: currentRating,
      change: "Platform rating",
      accent: "#DC2626",
    },
    {
      icon: Swords,
      label: "Contests Joined",
      value: summary?.contestsParticipated ?? 0,
      change: `${summary?.upcomingContests ?? upcomingContests.length} upcoming`,
      accent: "#E67E22",
    },
    {
      icon: Trophy,
      label: "Global Rank",
      value: summary?.globalRank ? `#${summary.globalRank}` : "—",
      change: "Global standings",
      accent: "#27AE60",
    },
  ];

  const recentSubmissions = summary?.recentSubmissions || [];
  const rankPercent = Math.min(100, Math.round(((currentRating % 200) / 200) * 100));

  return (
    <main className="min-h-screen bg-[#F4F5F8] text-[#0A0E1A] pb-16">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
        {/* Header */}
        <header className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FECACA] bg-[#FEF2F2] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#E5322D]">
                <Zap size={12} />
                Knight Dashboard
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${
                  isAdmin
                    ? "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
                    : "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                }`}
              >
                {role}
              </span>
            </div>

            <h1 className="font-heading mt-2 text-2xl font-extrabold text-[#0A0E1A] tracking-tight sm:text-3xl">
              Welcome back, {displayName}
            </h1>

            <p className="mt-1 text-sm text-[#5A6478]">
              {isAdmin
                ? "Admin mode active • Manage problems, contests, and monitor community progress."
                : "Your training workspace is live. Practice algorithms and level up your knight rank."}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link
              to="/problems"
              className="inline-flex items-center gap-2 rounded-xl bg-[#E5322D] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#D32F2F]"
            >
              <Code2 size={15} />
              Solve a problem
            </Link>

            <Link
              to="/arena"
              className="inline-flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-4 py-2.5 text-xs font-semibold text-[#0A0E1A] shadow-2xs transition hover:border-[#E5322D] hover:text-[#E5322D]"
            >
              <Swords size={15} className="text-[#E5322D]" />
              Join 1v1 battle
            </Link>
          </div>
        </header>

        {/* Knight Rank Tier Progress */}
        <section className="mt-6 rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-2xs">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              <RankBadge rating={currentRating} className="w-14 h-14 shrink-0" />
              <div>
                <p className="font-heading text-base font-bold text-[#0A0E1A]">
                  Knight Rank &amp; Progress
                </p>
                <p className="text-xs text-[#5A6478] mt-0.5">
                  Current Rating:{" "}
                  <span className="font-mono font-bold text-[#E5322D]">{currentRating} Elo</span> ·{" "}
                  {currentRating < 1200
                    ? "Novice Knight (Next Rank: Guardian at 1200)"
                    : currentRating < 1400
                    ? "Guardian Knight (Next Rank: Champion at 1400)"
                    : currentRating < 1600
                    ? "Champion Knight (Next Rank: Master at 1600)"
                    : "Grandmaster Knight"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="text-right">
                <span className="text-xs font-semibold text-[#0A0E1A]">Rank Progress</span>
                <p className="text-xs font-mono text-[#5A6478]">{rankPercent}% to next tier</p>
              </div>
              <div className="w-32 h-2 rounded-full bg-[#F4F5F8] border border-[#E5E7EB] overflow-hidden">
                <div
                  className="h-full bg-[#E5322D] rounded-full transition-all duration-500"
                  style={{ width: `${rankPercent}%` }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Live Stats Grid */}
        <section className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {liveStats.map((st) => {
            const Icon = st.icon;
            return (
              <div
                key={st.label}
                className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-2xs transition hover:-translate-y-0.5 hover:border-[#E5322D]"
              >
                <div className="flex items-center justify-between">
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-xl"
                    style={{ backgroundColor: `${st.accent}14`, color: st.accent }}
                  >
                    <Icon size={19} />
                  </div>
                  <span className="text-[11px] font-mono font-medium text-[#5A6478]">
                    {st.change}
                  </span>
                </div>
                <p className="font-heading mt-4 text-2xl sm:text-3xl font-extrabold text-[#0A0E1A]">
                  {st.value}
                </p>
                <p className="mt-1 text-xs font-medium text-[#5A6478]">{st.label}</p>
              </div>
            );
          })}
        </section>

        {/* Daily Coding Streaks & Contribution Heatmap */}
        <section className="mt-6 rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-2xs">
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 border-b border-[#E5E7EB] pb-6">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-200 bg-amber-50 text-[#D97706]">
                <Flame size={28} />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-heading text-xl font-bold text-[#0A0E1A]">
                    {streakData?.currentStreak ?? 0}-Day Coding Streak
                  </h2>
                  <span className="rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#065F46]">
                    {(streakData?.currentStreak ?? 0) > 0 ? "Active Streak" : "Start Streak"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#5A6478]">
                  Personal Best: <strong className="text-[#0A0E1A]">{streakData?.longestStreak ?? 0} Days</strong> · Today&apos;s Mission:{" "}
                  <span className="font-semibold text-[#059669]">
                    {streakData?.todayCompleted ? "Completed" : "Pending"}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3.5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]">
                  <Shield size={18} />
                </div>
                <div>
                  <p className="text-xs font-bold text-[#0A0E1A]">
                    {streakData?.freezeCount ?? 0} Freeze Shields
                  </p>
                  <p className="text-[11px] text-[#5A6478]">
                    {streakData?.freezeActiveToday ? "Shield active today" : "Protects missed days"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleActivateFreeze}
                disabled={activatingFreeze || streakData?.freezeActiveToday || (streakData?.freezeCount ?? 0) <= 0}
                className="rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0D655E] disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {activatingFreeze && <Loader2 size={13} className="animate-spin inline mr-1" />}
                {streakData?.freezeActiveToday ? "Shield Active" : "Activate Freeze"}
              </button>
            </div>
          </div>

          {freezeMessage && (
            <div className="mt-4 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-3 text-xs font-medium text-[#065F46]">
              {freezeMessage}
            </div>
          )}

          <div className="mt-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#5A6478]">
                  Contribution Heatmap (Past 365 Days)
                </h3>
                <p className="text-xs text-[#5A6478] mt-0.5">
                  Daily algorithmic practice and verified judge submissions
                </p>
              </div>

              {hoveredDay && (
                <div className="rounded-lg border border-[#E5E7EB] bg-[#0A0E1A] px-3 py-1 font-mono text-[11px] text-white">
                  <span className="text-[#00E5A0] font-bold">
                    {hoveredDay.count} problem{hoveredDay.count !== 1 ? "s" : ""}
                  </span>{" "}
                  on {hoveredDay.date}
                </div>
              )}
            </div>

            <div className="w-full overflow-x-auto pb-2">
              <div className="inline-grid grid-rows-7 grid-flow-col gap-1.5 p-1 min-w-[760px]">
                {(streakData?.activityHeatmap || []).map((day, idx) => {
                  const level = day.level || 0;
                  const bgClass =
                    level === 4
                      ? "bg-[#059669]"
                      : level === 3
                      ? "bg-[#10B981]"
                      : level === 2
                      ? "bg-[#6EE7B7]"
                      : level === 1
                      ? "bg-[#D1FAE5]"
                      : "bg-[#F1F5F9] border border-[#E2E8F0]";

                  return (
                    <div
                      key={day.date || idx}
                      onMouseEnter={() => setHoveredDay(day)}
                      onMouseLeave={() => setHoveredDay(null)}
                      title={`${day.date}: ${day.count} solved`}
                      className={`h-3 w-3 rounded-[3px] transition-transform hover:scale-125 cursor-pointer ${bgClass}`}
                    />
                  );
                })}
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between text-[11px] text-[#5A6478] border-t border-[#E5E7EB] pt-3">
              <span>Annual Activity Record · 365 Days</span>
              <div className="flex items-center gap-1.5 font-medium">
                <span>Less</span>
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#F1F5F9] border border-[#E2E8F0]" />
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#D1FAE5]" />
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#6EE7B7]" />
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#10B981]" />
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#059669]" />
                <span>More</span>
              </div>
            </div>
          </div>

          <div className="mt-6 border-t border-[#E5E7EB] pt-5">
            <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-[#5A6478] mb-3">
              Streak Solving Milestones &amp; XP Rewards
            </h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {(streakData?.milestones || []).map((m) => (
                <div
                  key={m.days}
                  className={`rounded-xl border p-3.5 transition ${
                    m.achieved
                      ? "border-[#A7F3D0] bg-[#ECFDF5]"
                      : "border-[#E5E7EB] bg-[#F8FAFC] opacity-75"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-bold text-[#0A0E1A]">{m.days} Days</span>
                    <span
                      className={`text-[10px] font-bold uppercase ${
                        m.achieved ? "text-[#059669]" : "text-[#5A6478]"
                      }`}
                    >
                      {m.achieved ? "Unlocked" : "Locked"}
                    </span>
                  </div>
                  <h5 className="mt-1.5 text-xs font-bold text-[#0A0E1A]">{m.title}</h5>
                  <p className="mt-0.5 text-[11px] text-[#5A6478]">{m.reward}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Quick Access Modules */}
        <section className="mt-6 rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-4 mb-4">
            <div>
              <h2 className="font-heading text-base font-bold text-[#0A0E1A]">
                Training &amp; Community Hubs
              </h2>
              <p className="text-xs text-[#5A6478] mt-0.5">
                Practice specific skill sets, join guilds, or prepare for engineering interviews
              </p>
            </div>
            <span className="rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1 text-[11px] font-semibold text-[#065F46]">
              All Modules Ready
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                to: "/quizzes",
                icon: HelpCircle,
                accent: "#8E44AD",
                title: "Coding Quizzes",
                desc: "Timed MCQ tests on core CS, Java, C++, and DSA concepts.",
                cta: "Take Quiz",
              },
              {
                to: "/clubs",
                icon: Users,
                accent: "#2980B9",
                title: "Knights Guilds",
                desc: "Form coding squads, share editorials, and compete in guild ranks.",
                cta: "Explore Clubs",
              },
              {
                to: "/mock-interviews",
                icon: Video,
                accent: "#9B59B6",
                title: "Mock Interviews",
                desc: "AI & Peer-to-peer technical mock interview studio with live code.",
                cta: "Launch Studio",
              },
              {
                to: "/jobs",
                icon: Briefcase,
                accent: "#27AE60",
                title: "Career Drives",
                desc: "Direct hiring pipelines, internships, and engineering job openings.",
                cta: "View Openings",
              },
            ].map((mod) => {
              const Icon = mod.icon;
              return (
                <Link
                  key={mod.to}
                  to={mod.to}
                  className="group flex flex-col justify-between rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-4 transition hover:-translate-y-0.5 hover:border-[#E5322D] hover:bg-white"
                >
                  <div>
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-xl mb-3"
                      style={{ backgroundColor: `${mod.accent}14`, color: mod.accent }}
                    >
                      <Icon size={19} />
                    </div>
                    <h3 className="font-heading text-sm font-bold text-[#0A0E1A] group-hover:text-[#E5322D] transition">
                      {mod.title}
                    </h3>
                    <p className="text-xs text-[#5A6478] mt-1 line-clamp-2">{mod.desc}</p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#E5322D]">
                    {mod.cta} <ArrowRight size={13} />
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Main Grid: Recent Submissions + Topic Mastery & Goals */}
        <section className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.4fr_1fr]">
          {/* Recent Submissions */}
          <div className="rounded-2xl border border-[#E5E7EB] bg-white shadow-2xs">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] p-6">
              <div>
                <h2 className="font-heading text-lg font-bold text-[#0A0E1A]">Recent Submissions</h2>
                <p className="mt-0.5 text-xs text-[#5A6478]">
                  Your official evaluations from the competitive judge
                </p>
              </div>

              <Link
                to="/problems"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#E5322D] hover:underline"
              >
                Browse problems <ArrowRight size={14} />
              </Link>
            </div>

            <div className="divide-y divide-[#E5E7EB]">
              {recentSubmissions.length === 0 ? (
                <div className="p-10 text-center">
                  <Code2 className="mx-auto h-10 w-10 text-[#94A3B8] mb-2" />
                  <p className="text-sm font-semibold text-[#0A0E1A]">
                    No submissions recorded yet
                  </p>
                  <p className="text-xs text-[#5A6478] mt-1 max-w-xs mx-auto">
                    Jump into the practice room or battle arena to register your first code evaluation.
                  </p>
                  <Link
                    to="/problems"
                    className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#E5322D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#D32F2F] transition"
                  >
                    Solve First Challenge <ArrowRight size={13} />
                  </Link>
                </div>
              ) : (
                recentSubmissions.map((s) => (
                  <div
                    key={s.id}
                    className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between hover:bg-[#F8FAFC] transition"
                  >
                    <div>
                      <p className="font-semibold text-[#0A0E1A] text-sm">
                        {s.problemTitle || `Problem #${s.problemId || "1"}`}
                      </p>
                      <p className="mt-0.5 text-xs text-[#5A6478] font-mono">
                        {s.language || "Java"} ·{" "}
                        {s.submittedAt
                          ? new Date(s.submittedAt).toLocaleDateString([], { month: "short", day: "numeric" })
                          : "Recent"}
                      </p>
                    </div>

                    <span
                      className={`inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border ${
                        s.status === "Accepted" || s.status === "ACCEPTED"
                          ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                          : s.status === "Wrong Answer"
                          ? "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
                          : "bg-amber-50 text-[#D97706] border-amber-200"
                      }`}
                    >
                      {s.status === "Accepted" || s.status === "ACCEPTED" ? (
                        <CheckCircle2 size={13} />
                      ) : (
                        <XCircle size={13} />
                      )}
                      {s.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Right Column */}
          <div className="space-y-6">
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-2xs">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-heading text-base font-bold text-[#0A0E1A]">Topic Mastery</h2>
                  <p className="text-xs text-[#5A6478] mt-0.5">Calculated from solved sets</p>
                </div>
                <TrendingUp size={18} className="text-[#059669]" />
              </div>

              <div className="mt-5 space-y-4">
                {topics.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-4 text-center text-xs text-[#5A6478]">
                    Solve problems across topics to calculate your mastery telemetry.
                  </p>
                ) : (
                  topics.map((t) => (
                    <div key={t.name}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#0A0E1A]">{t.name}</span>
                        <span className="font-mono text-[#5A6478]">{t.mastery}%</span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#F4F5F8] border border-[#E5E7EB]">
                        <div
                          className={`h-full rounded-full ${t.color || "bg-[#E5322D]"} transition-all duration-500`}
                          style={{ width: `${t.mastery}%` }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-2xs">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-heading text-base font-bold text-[#0A0E1A]">Milestone Tracker</h2>
                  <p className="text-xs text-[#5A6478] mt-0.5">
                    {completedMilestoneCount} of {liveMilestones.length} achieved
                  </p>
                </div>
                <Target size={18} className="text-[#E5322D]" />
              </div>

              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#F4F5F8] border border-[#E5E7EB]">
                <div
                  className="h-full bg-[#059669] rounded-full transition-all duration-300"
                  style={{ width: `${(completedMilestoneCount / liveMilestones.length) * 100}%` }}
                />
              </div>

              <ul className="mt-4 space-y-2.5">
                {liveMilestones.map((goal) => {
                  const isDone = goal.done;

                  return (
                    <li
                      key={goal.id}
                      className={`flex items-center gap-3 rounded-xl border p-3 transition ${
                        isDone
                          ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]"
                          : "border-[#E5E7EB] bg-[#F8FAFC] text-[#0A0E1A]"
                      }`}
                    >
                      <span
                        className={`grid h-5 w-5 shrink-0 place-items-center rounded-md text-xs ${
                          isDone
                            ? "bg-[#059669] text-white"
                            : "border border-[#CBD5E1] bg-white text-transparent"
                        }`}
                      >
                        <Check size={12} />
                      </span>

                      <span
                        className={`text-xs font-medium ${
                          isDone ? "line-through text-[#065F46]/70" : "text-[#0A0E1A]"
                        }`}
                      >
                        {goal.label}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </section>

        {/* Live Upcoming Contests Preview */}
        <section className="mt-6 rounded-2xl border border-[#E5E7EB] bg-white shadow-2xs">
          <div className="flex items-center justify-between border-b border-[#E5E7EB] p-6">
            <div>
              <h2 className="font-heading text-lg font-bold text-[#0A0E1A]">Upcoming Contests</h2>
              <p className="mt-0.5 text-xs text-[#5A6478]">
                Live tournaments scheduled on Knightzone
              </p>
            </div>

            <Link
              to="/contests"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#E5322D] hover:underline"
            >
              All contests <ArrowRight size={14} />
            </Link>
          </div>

          <div className="p-6">
            {upcomingContests.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-8 text-center text-xs text-[#5A6478]">
                No active tournaments scheduled right now. Check back soon or practice in the battle arena!
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {upcomingContests.map((contest) => (
                  <article
                    key={contest.id}
                    className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-5 transition hover:-translate-y-0.5 hover:border-[#E5322D] hover:bg-white"
                  >
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1 text-[11px] font-semibold text-[#065F46]">
                      <CalendarDays size={13} />
                      {contest.type}
                    </span>

                    <h3 className="font-heading mt-3 font-bold text-[#0A0E1A] text-base">
                      {contest.title}
                    </h3>

                    <p className="mt-1.5 flex items-center gap-2 text-xs font-mono text-[#5A6478]">
                      <Clock size={13} />
                      {contest.date} · {contest.time}
                    </p>

                    <Link
                      to={`/contests/${contest.id}`}
                      className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#E5322D] hover:underline"
                    >
                      Enter Contest <ArrowRight size={13} />
                    </Link>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
