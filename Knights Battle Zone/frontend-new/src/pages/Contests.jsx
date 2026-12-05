import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Trophy,
  CalendarDays,
  Clock3,
  Code2,
  ArrowRight,
  Loader2,
  Search,
  Zap,
  CheckCircle2,
} from "lucide-react";
import { contestsApi, adminApi } from "../services/api";
import { toLocalDateTimeIso } from "../utils/dateUtils";
import { useAuth } from "../context/AuthContext";

const currentEpochMs = () => Date.now();

export default function Contests() {
  const { isAuthenticated, isAdmin } = useAuth();
  const [activeTab, setActiveTab] = useState("Live & Upcoming");
  const [contests, setContests] = useState([]);
  const [registeredContestIds, setRegisteredContestIds] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [notice, setNotice] = useState(null);

  const loadContests = useCallback(async () => {
    try {
      setLoading(true);
      const data = await contestsApi.getAll(0, 100);
      const list = Array.isArray(data) ? data : data?.content || [];

      const now = new Date();
      const mapped = list.map((c) => {
        const start = c.startTime ? new Date(c.startTime) : new Date();
        const end = c.endTime
          ? new Date(c.endTime)
          : new Date(start.getTime() + (c.durationMinutes || 90) * 60000);

        let status = "Upcoming";
        if (now >= start && now <= end) status = "Live";
        else if (now > end) status = "Completed";

        return {
          id: c.id,
          name: c.title || "Contest Championship",
          code: `KZ-00${c.id}`,
          type: c.durationMinutes && c.durationMinutes <= 60 ? "Speed Contest" : "Rated Championship",
          startDate: start,
          endDate: end,
          dateStr: start.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" }),
          startTimeStr: start.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          duration: `${c.durationMinutes || 90} minutes`,
          problems: 3,
          level: "All levels",
          status,
          description:
            c.description ||
            "Timed algorithmic challenge. Solve challenges quickly with minimal penalties to climb the rating leaderboard.",
        };
      });

      setContests(mapped);

      if (isAuthenticated && mapped.length > 0) {
        const registeredSet = new Set();
        await Promise.allSettled(
          mapped.slice(0, 20).map(async (c) => {
            try {
              const access = await contestsApi.getAccess(c.id);
              if (access && access.registered) registeredSet.add(c.id);
            } catch {}
          })
        );
        setRegisteredContestIds(registeredSet);
      }
    } catch {
      setContests([]);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadContests();
    }, 0);
    return () => clearTimeout(t);
  }, [loadContests]);

  const TABS = ["Live & Upcoming", "Past Contests", "All Contests", "My Contests"];

  const filteredContests = contests.filter((c) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      c.name.toLowerCase().includes(q) ||
      c.code.toLowerCase().includes(q) ||
      c.description.toLowerCase().includes(q);
    if (!matchesSearch) return false;
    if (activeTab === "Live & Upcoming") return c.status === "Live" || c.status === "Upcoming";
    if (activeTab === "Past Contests") return c.status === "Completed";
    if (activeTab === "My Contests") return registeredContestIds.has(c.id);
    return true;
  });

  const handleAdminMakeLive = async (contestId, durationMins = 120) => {
    try {
      const contest = contests.find((c) => c.id === contestId);
      const now = currentEpochMs();
      const startTime = toLocalDateTimeIso(now - 60000);
      const endTime = toLocalDateTimeIso(now + durationMins * 60000);
      await adminApi.updateContest(contestId, {
        title: contest?.name || "Contest Championship",
        description: contest?.description || "",
        startTime,
        endTime,
        durationMinutes: durationMins,
      });
      setNotice({ type: "success", text: `Contest revived! Now actively LIVE for ${durationMins} minutes.` });
      await loadContests();
      setActiveTab("Live & Upcoming");
    } catch (err) {
      setNotice({ type: "error", text: "Failed to make contest live: " + (err.response?.data?.message || err.message) });
    }
  };

  const liveCount = contests.filter((c) => c.status === "Live").length;
  const upcomingCount = contests.filter((c) => c.status === "Upcoming").length;
  const pastCount = contests.filter((c) => c.status === "Completed").length;

  return (
    <main className="min-h-screen bg-[#F8FAFC] text-[#0A0E1A] pb-16">
      {/* Header Banner */}
      <div className="border-b border-[#E5E7EB] bg-white py-8 px-4 sm:px-8">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-amber-200 bg-amber-50 text-[#D97706]">
                <Trophy size={22} />
              </div>
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FECACA] bg-[#FEF2F2] px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#E5322D]">
                  Official Competitive Arena
                </span>
                <h1 className="font-heading mt-2 text-2xl sm:text-4xl font-extrabold tracking-tight text-[#0A0E1A]">
                  Compete, solve &amp; get ranked
                </h1>
                <p className="mt-1 text-sm text-[#5A6478] max-w-xl">
                  Join live timed coding tournaments, tackle algorithmic challenges under proctored constraints, and climb the global standings.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC] p-4">
              <div className="text-center px-3">
                <p className="font-heading text-2xl font-extrabold text-[#059669]">{liveCount}</p>
                <p className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#5A6478]">Live Now</p>
              </div>
              <div className="text-center px-3 border-x border-[#E5E7EB]">
                <p className="font-heading text-2xl font-extrabold text-[#E5322D]">{upcomingCount}</p>
                <p className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#5A6478]">Upcoming</p>
              </div>
              <div className="text-center px-3">
                <p className="font-heading text-2xl font-extrabold text-[#0A0E1A]">{pastCount}</p>
                <p className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#5A6478]">Past</p>
              </div>
            </div>
          </div>

          {notice && (
            <div
              className={`mt-5 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium ${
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

          {/* Search & Tabs */}
          <div className="mt-6 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-1">
              {TABS.map((tab) => {
                const isSelected = activeTab === tab;
                const count =
                  tab === "Live & Upcoming"
                    ? liveCount + upcomingCount
                    : tab === "Past Contests"
                    ? pastCount
                    : tab === "All Contests"
                    ? contests.length
                    : registeredContestIds.size;

                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveTab(tab)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition flex items-center gap-2 ${
                      isSelected
                        ? "bg-[#E5322D] text-white shadow-2xs"
                        : "text-[#5A6478] hover:text-[#0A0E1A]"
                    }`}
                  >
                    <span>{tab}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-mono font-bold ${
                        isSelected ? "bg-white/20 text-white" : "bg-white border border-[#E5E7EB] text-[#5A6478]"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="relative w-full md:w-72">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search contests..."
                className="w-full rounded-full border border-[#E5E7EB] bg-[#F8FAFC] py-2 pl-9 pr-4 text-xs text-[#0A0E1A] placeholder:text-[#94A3B8] focus:border-[#E5322D] focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-6xl mx-auto px-4 sm:px-8 mt-8">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <Loader2 size={30} className="animate-spin text-[#E5322D]" />
            <p className="text-xs font-semibold text-[#5A6478]">Loading contests...</p>
          </div>
        ) : filteredContests.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-12 text-center">
            <Trophy className="mx-auto h-10 w-10 text-[#94A3B8] mb-3" />
            <h3 className="font-heading text-base font-bold text-[#0A0E1A]">No contests found</h3>
            <p className="text-xs text-[#5A6478] mt-1 max-w-sm mx-auto">
              {activeTab === "My Contests"
                ? "You haven't registered for any contests yet. Register for an upcoming contest to compete!"
                : "No contests matched your current filter or search criteria."}
            </p>
            {activeTab === "My Contests" && (
              <button
                type="button"
                onClick={() => setActiveTab("Live & Upcoming")}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#E5322D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#D32F2F] transition"
              >
                Browse Upcoming Contests <ArrowRight size={13} />
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {filteredContests.map((c) => {
              const isRegistered = registeredContestIds.has(c.id);

              return (
                <article
                  key={c.id}
                  className="group rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-2xs transition hover:-translate-y-0.5 hover:border-[#E5322D]"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                    <div className="space-y-2.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider border ${
                            c.status === "Live"
                              ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                              : c.status === "Upcoming"
                              ? "bg-[#FEF2F2] text-[#E5322D] border-[#FECACA]"
                              : "bg-[#F4F5F8] text-[#5A6478] border-[#E5E7EB]"
                          }`}
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-current" />
                          {c.status === "Live" ? "LIVE NOW" : c.status === "Upcoming" ? "UPCOMING" : "COMPLETED"}
                        </span>

                        <span className="text-xs font-mono font-bold text-[#5A6478]">{c.code}</span>
                        <span className="text-[#CBD5E1]">·</span>
                        <span className="text-xs font-medium text-[#5A6478]">{c.type}</span>

                        {isRegistered && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[10px] font-semibold text-[#065F46] border border-[#A7F3D0]">
                            <CheckCircle2 size={11} /> Registered
                          </span>
                        )}
                      </div>

                      <h3 className="font-heading text-xl font-bold text-[#0A0E1A] group-hover:text-[#E5322D] transition">
                        {c.name}
                      </h3>

                      <p className="text-xs text-[#5A6478] leading-relaxed max-w-3xl">
                        {c.description}
                      </p>

                      <div className="flex flex-wrap items-center gap-5 text-xs font-mono text-[#5A6478] pt-1">
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarDays size={14} className="text-[#E5322D]" />
                          {c.dateStr} · {c.startTimeStr}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Clock3 size={14} className="text-[#D97706]" />
                          {c.duration}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Code2 size={14} className="text-[#2563EB]" />
                          {c.problems} Challenges
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-start lg:items-end gap-2.5 border-t border-[#E5E7EB] pt-4 lg:border-t-0 lg:border-l lg:pl-6 lg:pt-0">
                      <Link
                        to={`/contests/${c.id}`}
                        className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold transition shadow-sm ${
                          c.status === "Live"
                            ? "bg-[#059669] text-white hover:bg-[#047857]"
                            : c.status === "Upcoming"
                            ? "bg-[#E5322D] text-white hover:bg-[#D32F2F]"
                            : "border border-[#E5E7EB] bg-[#F8FAFC] text-[#0A0E1A] hover:bg-white hover:border-[#E5322D]"
                        }`}
                      >
                        {c.status === "Live"
                          ? "Enter Live Battlefield"
                          : c.status === "Upcoming"
                          ? isRegistered
                            ? "View Contest Info"
                            : "Register & Details"
                          : "View Standings & Solutions"}
                        <ArrowRight size={14} />
                      </Link>

                      <span className="text-[11px] font-medium text-[#5A6478]">
                        {c.status === "Live"
                          ? "Active submissions ongoing"
                          : c.status === "Upcoming"
                          ? "Registration is open"
                          : "Official scoreboard final"}
                      </span>

                      {isAdmin && c.status === "Completed" && (
                        <div className="flex items-center gap-1.5 mt-1 pt-2 border-t border-[#E5E7EB] w-full justify-start lg:justify-end">
                          <span className="text-[10px] font-bold uppercase text-[#D97706] flex items-center gap-1">
                            <Zap size={11} /> Admin:
                          </span>
                          <button
                            type="button"
                            onClick={() => handleAdminMakeLive(c.id, 60)}
                            className="rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-2 py-0.5 text-[10px] font-bold text-[#E5322D] hover:bg-[#FEE2E2] transition"
                          >
                            Live +1h
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAdminMakeLive(c.id, 120)}
                            className="rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-2 py-0.5 text-[10px] font-bold text-[#E5322D] hover:bg-[#FEE2E2] transition"
                          >
                            Live +2h
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
