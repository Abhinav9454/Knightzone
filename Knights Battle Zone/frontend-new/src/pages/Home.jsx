import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  ChevronRight,
  CirclePlay,
  GitBranch,
  Search,
  ShieldCheck,
  Swords,
  Target,
  TerminalSquare,
  Trophy,
  Zap,
  FileCheck,
  Video,
  Code2,
} from "lucide-react";
import { BattleArenaIllustration } from "../components/svg";
import { problemsApi, contestsApi } from "../services/api";
import Footer from "../components/Footer";

const QUICK_SEARCH_TOOLS = [
  { title: "1v1 Battle Arena", category: "Compete", to: "/arena", badge: "LIVE", icon: Swords, color: "#DC2626" },
  { title: "DSA Problem Catalog", category: "Practice", to: "/problems", badge: "CORE", icon: Code2, color: "#2980B9" },
  { title: "Rated Contests", category: "Compete", to: "/contests", badge: "RATED", icon: Trophy, color: "#E67E22" },
  { title: "ATS Resume Audit", category: "Career", to: "/resume-strength", badge: "AI", icon: FileCheck, color: "#0F766E" },
  { title: "Mock Interviews", category: "Career", to: "/mock-interviews", badge: "PRO", icon: Video, color: "#9B59B6" },
  { title: "Global Leaderboard", category: "Rankings", to: "/leaderboard", badge: "TOP", icon: BarChart3, color: "#27AE60" },
];

const pathways = [
  {
    number: "01",
    title: "Core Data Structures",
    detail: "Arrays, linked lists, binary trees, heaps, and graphs with structured tracks.",
    icon: GitBranch,
    accent: "#2980B9",
    count: "Curated Tracks",
    link: "/problems",
  },
  {
    number: "02",
    title: "Core Algorithms",
    detail: "Sliding window, binary search, recursion, and dynamic programming mastery.",
    icon: Zap,
    accent: "#DC2626",
    count: "Battle Ready",
    link: "/problems",
  },
  {
    number: "03",
    title: "Placement Drives & ATS",
    detail: "Campus recruitment rounds, mock interviews, and verified ATS resume scoring.",
    icon: Target,
    accent: "#0F766E",
    count: "Top Companies",
    link: "/jobs",
  },
];

function DifficultyBadge({ level }) {
  const styles =
    level === "Hard"
      ? "bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]"
      : level === "Medium"
      ? "bg-amber-50 text-[#D97706] border border-amber-200"
      : "bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]";

  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${styles}`}>
      {level}
    </span>
  );
}

export default function Home() {
  const navigate = useNavigate();
  const [heroView, setHeroView] = useState("arena");
  const [liveProblems, setLiveProblems] = useState([]);
  const [liveContests, setLiveContests] = useState([]);

  // Hero Pill Search State
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeSuggestionIdx, setActiveSuggestionIdx] = useState(0);
  const searchBoxRef = useRef(null);

  useEffect(() => {
    let isMounted = true;

    Promise.allSettled([
      problemsApi.getProblemSet({ page: 0, size: 4 }),
      contestsApi.getAll(0, 4),
    ]).then(([problemsRes, contestsRes]) => {
      if (!isMounted) return;

      if (problemsRes.status === "fulfilled" && problemsRes.value?.content?.length > 0) {
        const mapped = problemsRes.value.content.slice(0, 4).map((p) => {
          const diff = p.difficulty
            ? p.difficulty.charAt(0).toUpperCase() + p.difficulty.slice(1).toLowerCase()
            : "Medium";
          return {
            id: p.id,
            title: p.title,
            description: p.description || "Solve this algorithmic challenge according to input constraints.",
            topics: [diff === "Hard" ? "Dynamic Programming" : diff === "Medium" ? "Algorithms" : "Array & Math"],
            level: diff,
          };
        });
        setLiveProblems(mapped);
      }

      if (contestsRes.status === "fulfilled" && contestsRes.value) {
        const list = Array.isArray(contestsRes.value)
          ? contestsRes.value
          : contestsRes.value.content || [];

        const now = new Date();
        const activeOrUpcoming = list
          .filter((c) => {
            const end = c.endTime ? new Date(c.endTime) : new Date(now.getTime() + 86400000);
            return end >= now;
          })
          .slice(0, 2)
          .map((c) => {
            const start = c.startTime ? new Date(c.startTime) : now;
            return {
              id: c.id,
              type: c.durationMinutes && c.durationMinutes <= 60 ? "SPEED CONTEST" : "RATED CHAMPIONSHIP",
              title: c.title || "Coding Challenge",
              date: start.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" }),
              time: `${c.durationMinutes || 90} min`,
              tag: "All levels",
            };
          });

        setLiveContests(activeOrUpcoming);
      }
    });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    const handleOutside = (e) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const searchSuggestions = [
    ...QUICK_SEARCH_TOOLS,
    ...liveProblems.map((p) => ({
      title: p.title,
      category: `Problem · ${p.level}`,
      to: `/problems/${p.id}`,
      badge: p.level.toUpperCase(),
      icon: Code2,
      color: "#2980B9",
    })),
  ].filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
    );
  }).slice(0, 6);

  const handleSearchKeyDown = (e) => {
    if (!searchFocused && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      setSearchFocused(true);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveSuggestionIdx((prev) =>
        prev < searchSuggestions.length - 1 ? prev + 1 : 0
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveSuggestionIdx((prev) =>
        prev > 0 ? prev - 1 : Math.max(0, searchSuggestions.length - 1)
      );
    } else if (e.key === "Enter" && searchSuggestions[activeSuggestionIdx]) {
      e.preventDefault();
      setSearchFocused(false);
      navigate(searchSuggestions[activeSuggestionIdx].to);
    } else if (e.key === "Escape") {
      setSearchFocused(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#F4F5F8] text-[#0A0E1A]">
      {/* Centered Above-the-Fold Hero Section */}
      <section className="border-b border-[#E5E7EB] bg-white">
        <div className="mx-auto max-w-6xl px-4 pt-12 pb-10 sm:px-8 sm:pt-16 sm:pb-14">
          <div className="mx-auto max-w-3xl text-center">
            <h1 className="font-heading text-3xl font-extrabold tracking-tight text-[#0A0E1A] sm:text-4xl lg:text-[42px] leading-[1.15]">
              Every coding battle &amp; career prep tool in one place.
            </h1>

            <p className="mx-auto mt-4 max-w-2xl text-sm sm:text-base leading-relaxed text-[#5A6478]">
              Master algorithmic patterns, duel live in 1v1 code arenas, and audit your ATS resume readiness with zero distractions.
            </p>

            {/* Full-Width Pill Search Bar with Live Keyboard-Navigable Dropdown */}
            <div className="relative mx-auto mt-7 max-w-2xl" ref={searchBoxRef}>
              <div className="flex items-center gap-3 rounded-full border border-[#E5E7EB] bg-white px-5 py-3 shadow-sm transition hover:border-[#E5322D] focus-within:border-[#E5322D] focus-within:ring-2 focus-within:ring-[#E5322D]/20">
                <Search size={18} className="text-[#E5322D] shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onFocus={() => setSearchFocused(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setActiveSuggestionIdx(0);
                    setSearchFocused(true);
                  }}
                  onKeyDown={handleSearchKeyDown}
                  placeholder="Search DSA problems, 1v1 Arena, Contests, ATS Resume Audit..."
                  aria-label="Search Knightzone tools and problems"
                  className="w-full bg-transparent text-sm text-[#0A0E1A] placeholder-[#94A3B8] outline-none"
                />
                <Link
                  to="/problems"
                  className="shrink-0 rounded-full bg-[#E5322D] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#D32F2F]"
                >
                  Explore
                </Link>
              </div>

              {searchFocused && (
                <div className="absolute left-0 right-0 top-full mt-2 max-h-[340px] overflow-y-auto rounded-2xl border border-[#E5E7EB] bg-white p-2 text-left shadow-xl z-40">
                  {searchSuggestions.length === 0 ? (
                    <div className="py-6 text-center text-xs text-[#5A6478]">
                      No matching tools or problems found for "{searchQuery}"
                    </div>
                  ) : (
                    searchSuggestions.map((item, idx) => {
                      const Icon = item.icon;
                      const selected = idx === activeSuggestionIdx;
                      return (
                        <button
                          key={`${item.to}-${item.title}`}
                          type="button"
                          onMouseEnter={() => setActiveSuggestionIdx(idx)}
                          onClick={() => {
                            setSearchFocused(false);
                            navigate(item.to);
                          }}
                          className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 transition ${
                            selected ? "bg-[#FEF2F2]" : "hover:bg-[#F8FAFC]"
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                              style={{ backgroundColor: `${item.color}14`, color: item.color }}
                            >
                              <Icon size={15} />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-[#0A0E1A]">
                                {item.title}
                              </p>
                              <p className="text-[11px] text-[#5A6478]">{item.category}</p>
                            </div>
                          </div>
                          <span className="ml-2 shrink-0 rounded-full border border-[#E5E7EB] bg-[#F8FAFC] px-2 py-0.5 text-[10px] font-mono font-semibold text-[#5A6478]">
                            {item.badge}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {/* Popular Quick-Action Chips with Compact Color Badges */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              {QUICK_SEARCH_TOOLS.slice(0, 5).map((chip) => (
                <Link
                  key={chip.title}
                  to={chip.to}
                  className="inline-flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-3.5 py-1.5 text-xs font-medium text-[#0A0E1A] shadow-2xs transition hover:-translate-y-0.5 hover:border-[#E5322D]"
                >
                  <span>{chip.title}</span>
                  <span
                    className="rounded-full px-1.5 py-0.5 text-[9px] font-mono font-bold uppercase"
                    style={{ backgroundColor: `${chip.color}15`, color: chip.color }}
                  >
                    {chip.badge}
                  </span>
                </Link>
              ))}
            </div>

            {/* Emerald Trust Badge Strip */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-1.5 text-xs font-semibold text-[#065F46]">
                <ShieldCheck size={15} className="text-[#059669]" />
                Sandboxed Multi-Language Judge · Live Elo Matchmaking · SHA-256 Verified Certificates
              </span>
            </div>
          </div>

          {/* Interactive Workspace Preview & Quick Actions Grid */}
          <div className="mt-10 grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
            <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#F8FAFC] px-4 py-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setHeroView("arena")}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      heroView === "arena"
                        ? "bg-[#E5322D] text-white shadow-2xs"
                        : "text-[#5A6478] hover:text-[#0A0E1A]"
                    }`}
                  >
                    <Swords size={14} />
                    Battle Arena
                  </button>
                  <button
                    type="button"
                    onClick={() => setHeroView("editor")}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      heroView === "editor"
                        ? "bg-[#E5322D] text-white shadow-2xs"
                        : "text-[#5A6478] hover:text-[#0A0E1A]"
                    }`}
                  >
                    <TerminalSquare size={14} />
                    Code Workspace
                  </button>
                </div>

                <span className="rounded-full border border-[#E5E7EB] bg-white px-2.5 py-0.5 text-[10px] font-mono font-semibold text-[#5A6478]">
                  {heroView === "arena" ? "LIVE MATCHMAKING" : "JAVASCRIPT"}
                </span>
              </div>

              {heroView === "arena" ? (
                <div className="p-5 flex flex-col items-center bg-gradient-to-b from-[#F8FAFC] to-white">
                  <BattleArenaIllustration className="w-full h-auto max-h-[260px]" />
                  <div className="flex items-center justify-between w-full border-t border-[#E5E7EB] pt-3 mt-2">
                    <span className="text-xs font-mono text-[#5A6478] flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-[#059669]" />
                      1v1 Matchmaking Queue Ready
                    </span>
                    <Link
                      to="/arena"
                      className="text-xs font-semibold text-[#E5322D] hover:underline flex items-center gap-1"
                    >
                      Enter Arena <ArrowRight size={13} />
                    </Link>
                  </div>
                </div>
              ) : liveProblems[0] ? (
                <div className="grid md:grid-cols-[0.88fr_1.12fr]">
                  <div className="border-b md:border-b-0 md:border-r border-[#E5E7EB] bg-white p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-mono font-semibold uppercase text-[#5A6478]">
                        Problem {String(liveProblems[0].id).padStart(3, "0")}
                      </span>
                      <DifficultyBadge level={liveProblems[0].level} />
                    </div>
                    <h3 className="font-heading mt-3 text-base font-bold text-[#0A0E1A]">
                      {liveProblems[0].title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-5 text-[#5A6478]">
                      {liveProblems[0].description}
                    </p>
                  </div>

                  <div className="bg-[#131A2A] p-4 text-[#F5F7FA] flex flex-col justify-between">
                    <div>
                      <div className="mb-3 flex items-center justify-between">
                        <span className="text-xs font-mono font-semibold text-white">Sandbox Ready</span>
                        <span className="text-[10px] font-mono text-[#94A3B8]">Live Judge</span>
                      </div>
                      <p className="font-mono text-[11px] leading-6 text-[#E2E8F0]">
                        Open the interactive multi-language IDE for this challenge to test solutions against live judge test cases.
                      </p>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-[#1F2A3F] pt-3">
                      <span className="text-[10px] font-mono text-[#94A3B8]">Test Harness Ready</span>
                      <Link
                        to={`/problems/${liveProblems[0].id}`}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#00E5A0] px-3 py-1.5 text-[11px] font-bold text-[#0A0E1A] hover:opacity-90 transition"
                      >
                        <CirclePlay size={13} /> Solve Live
                      </Link>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-8 text-center bg-white">
                  <p className="text-sm font-semibold text-[#0A0E1A]">Interactive Coding Workspace</p>
                  <p className="mt-1 text-xs text-[#5A6478]">
                    Browse the problem catalog to start coding in the sandboxed IDE.
                  </p>
                  <Link
                    to="/problems"
                    className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#E5322D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#D32F2F] transition"
                  >
                    Open Problem Catalog <ArrowRight size={13} />
                  </Link>
                </div>
              )}
            </div>

            {/* Right Action Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-3">
              {[
                {
                  to: "/problems",
                  icon: BookOpen,
                  color: "#2980B9",
                  title: "Practice DSA Catalog",
                  desc: "Filter by difficulty, topic, and track solved status.",
                },
                {
                  to: "/dashboard",
                  icon: BarChart3,
                  color: "#27AE60",
                  title: "Track Knight Progress",
                  desc: "Topic mastery breakdown, daily streak, and rating history.",
                },
                {
                  to: "/arena",
                  icon: Swords,
                  color: "#DC2626",
                  title: "Compete 1v1 Live",
                  desc: "Match against peers or AI sparring bots in timed duels.",
                },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <Link
                    key={card.to}
                    to={card.to}
                    className="group flex items-start gap-4 rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-2xs transition hover:-translate-y-0.5 hover:border-[#E5322D]"
                  >
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                      style={{ backgroundColor: `${card.color}14`, color: card.color }}
                    >
                      <Icon size={20} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between">
                        <p className="font-heading text-sm font-bold text-[#0A0E1A] group-hover:text-[#E5322D] transition">
                          {card.title}
                        </p>
                        <ArrowUpRight size={15} className="text-[#94A3B8] group-hover:text-[#E5322D]" />
                      </div>
                      <p className="mt-1 text-xs text-[#5A6478]">{card.desc}</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Practice Room Problems Table */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-8">
        <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-mono font-bold uppercase tracking-wider text-[#E5322D]">
              Practice Room
            </p>
            <h2 className="font-heading mt-1 text-2xl font-bold text-[#0A0E1A] sm:text-3xl">
              Problems that build mastery
            </h2>
          </div>
          <Link
            to="/problems"
            className="inline-flex items-center gap-1 text-sm font-semibold text-[#E5322D] hover:underline"
          >
            Browse full problem set <ChevronRight size={16} />
          </Link>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-2xs">
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[640px] text-left">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-[#F8FAFC] text-[11px] font-mono font-bold uppercase tracking-wider text-[#5A6478]">
                  <th className="px-5 py-3">#</th>
                  <th className="px-5 py-3">Title</th>
                  <th className="px-5 py-3">Topics</th>
                  <th className="px-5 py-3">Level</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {liveProblems.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-sm text-[#5A6478]">
                      No live problems loaded from backend yet.{" "}
                      <Link to="/problems" className="font-semibold text-[#E5322D] hover:underline">
                        Open Problem Catalog
                      </Link>
                    </td>
                  </tr>
                ) : (
                  liveProblems.map((problem) => (
                  <tr key={problem.id} className="transition hover:bg-[#F8FAFC]">
                    <td className="px-5 py-4 text-xs font-mono font-semibold text-[#5A6478]">
                      #{problem.id}
                    </td>
                    <td className="px-5 py-4">
                      <Link
                        to={`/problems/${problem.id}`}
                        className="text-sm font-semibold text-[#0A0E1A] hover:text-[#E5322D]"
                      >
                        {problem.title}
                      </Link>
                      <p className="mt-0.5 text-xs text-[#5A6478] line-clamp-1">
                        {problem.description}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-wrap gap-1.5">
                        {problem.topics.map((topic) => (
                          <span
                            key={topic}
                            className="rounded-md border border-[#E5E7EB] bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-medium text-[#5A6478]"
                          >
                            {topic}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <DifficultyBadge level={problem.level} />
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Link
                        to={`/problems/${problem.id}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#E5322D] hover:underline"
                      >
                        Solve <ArrowRight size={13} />
                      </Link>
                    </td>
                  </tr>
                ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Guided Pathways */}
      <section className="border-y border-[#E5E7EB] bg-white">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-8">
          <div className="mb-7">
            <p className="text-xs font-mono font-bold uppercase tracking-wider text-[#E5322D]">
              Structured Pathways
            </p>
            <h2 className="font-heading mt-1 text-2xl font-bold text-[#0A0E1A] sm:text-3xl">
              Choose your growth track
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {pathways.map(({ number, title, detail, icon: Icon, accent, count, link }) => (
              <Link
                to={link}
                key={title}
                className="group rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-2xs transition hover:-translate-y-0.5 hover:border-[#E5322D]"
              >
                <div className="flex items-start justify-between">
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-xl"
                    style={{ backgroundColor: `${accent}14`, color: accent }}
                  >
                    <Icon size={21} />
                  </div>
                  <span className="font-mono text-xs text-[#94A3B8]">{number}</span>
                </div>
                <h3 className="font-heading mt-5 text-base font-bold text-[#0A0E1A] group-hover:text-[#E5322D] transition">
                  {title}
                </h3>
                <p className="mt-2 min-h-12 text-sm leading-6 text-[#5A6478]">{detail}</p>
                <div className="mt-5 flex items-center justify-between border-t border-[#E5E7EB] pt-4">
                  <span className="text-xs font-mono font-medium text-[#5A6478]">{count}</span>
                  <ArrowUpRight size={16} className="text-[#94A3B8] group-hover:text-[#E5322D]" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Live Contests */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-8">
        <div className="mb-7 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-mono font-bold uppercase tracking-wider text-[#E5322D]">
              Competitive Coding
            </p>
            <h2 className="font-heading mt-1 text-2xl font-bold text-[#0A0E1A] sm:text-3xl">
              Prove your speed in live contests
            </h2>
          </div>
          <Link
            to="/contests"
            className="inline-flex items-center gap-1 text-sm font-semibold text-[#E5322D] hover:underline"
          >
            View all contests <ChevronRight size={16} />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {liveContests.length === 0 ? (
            <div className="md:col-span-2 rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-8 text-center text-sm text-[#5A6478]">
              No active or upcoming contests right now.{" "}
              <Link to="/contests" className="font-semibold text-[#E5322D] hover:underline">
                View Contests Archive
              </Link>
            </div>
          ) : (
            liveContests.map((contest) => (
              <div
                key={contest.id || contest.title}
                className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-2xs transition hover:-translate-y-0.5 hover:border-[#E5322D]"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1 text-[10px] font-mono font-bold tracking-wider text-[#065F46]">
                    {contest.type}
                  </span>
                  <span className="text-xs font-mono text-[#5A6478]">{contest.tag}</span>
                </div>

                <h3 className="font-heading mt-4 text-lg font-bold text-[#0A0E1A]">
                  {contest.title}
                </h3>

                <div className="mt-2 flex gap-3 text-sm font-mono text-[#5A6478]">
                  <span>{contest.date}</span>
                  <span>·</span>
                  <span>{contest.time}</span>
                </div>

                <Link
                  to={`/contests/${contest.id}`}
                  className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#E5322D] hover:underline"
                >
                  Contest details <ArrowRight size={15} />
                </Link>
              </div>
            ))
          )}
        </div>
      </section>

      <Footer />
    </main>
  );
}
