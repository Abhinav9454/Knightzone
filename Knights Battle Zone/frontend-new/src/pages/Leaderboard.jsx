import { useMemo, useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Trophy,
  Medal,
  Crown,
  Search,
  ArrowUpRight,
  TrendingUp,
  ChevronDown,
  Users,
  Swords,
} from "lucide-react";
import { leaderboardApi, streaksApi } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { TrophyIllustration } from "../components/svg";

const podiumStyles = {
  1: {
    panel: "border-amber-300 bg-amber-50/70 shadow-sm",
    medal: "bg-[#D97706] text-white",
    label: "CHAMPION",
  },
  2: {
    panel: "border-[#E5E7EB] bg-white shadow-2xs",
    medal: "bg-[#64748B] text-white",
    label: "RUNNER-UP",
  },
  3: {
    panel: "border-orange-200 bg-orange-50/60 shadow-2xs",
    medal: "bg-[#EA580C] text-white",
    label: "THIRD PLACE",
  },
};

const Leaderboard = () => {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const [viewMode, setViewMode] = useState("individual");
  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState("All time");
  const [sortBy, setSortBy] = useState("Points");
  const [backendPlayers, setBackendPlayers] = useState([]);
  const [collegeRankings, setCollegeRankings] = useState([]);
  const [streakRankings, setStreakRankings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    const timeRangeParam =
      period === "Today"
        ? "today"
        : period === "This week"
        ? "weekly"
        : period === "This month"
        ? "monthly"
        : "all-time";

    Promise.resolve().then(() => {
      if (isMounted) setLoading(true);
    });

    leaderboardApi
      .getGlobal({ page: 0, size: 50, timeRange: timeRangeParam })
      .then((data) => {
        if (!isMounted) return;
        const rows = Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];
        const mapped = rows.map((entry, idx) => {
          const displayName = entry.username || entry.name || `Knight_${idx + 1}`;
          const score = entry.totalPoints ?? entry.rating ?? 0;
          return {
            id: entry.userId || idx + 1,
            rank: entry.rank || idx + 1,
            name: displayName,
            handle: `@${displayName.toLowerCase().replace(/\s+/g, "")}`,
            college: entry.college || "Independent",
            rating: score,
            solved: entry.solved ?? entry.problemsSolved ?? 0,
            firstAcceptedAt: entry.firstAcceptedAt || null,
          };
        });
        setBackendPlayers(mapped);
      })
      .catch(() => {
        if (isMounted) setBackendPlayers([]);
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [period]);

  useEffect(() => {
    let isMounted = true;
    leaderboardApi
      .getInterCollege()
      .then((data) => {
        if (isMounted && Array.isArray(data)) {
          setCollegeRankings(data);
        }
      })
      .catch(() => {
        if (isMounted) setCollegeRankings([]);
      });

    streaksApi
      .getLeaderboard(25)
      .then((data) => {
        if (isMounted && Array.isArray(data)) {
          setStreakRankings(data);
        }
      })
      .catch(() => {
        if (isMounted) setStreakRankings([]);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const playerList = backendPlayers;

  const sortedPlayers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return [...playerList]
      .filter(
        (player) =>
          player.name.toLowerCase().includes(query) ||
          player.handle.toLowerCase().includes(query) ||
          player.college.toLowerCase().includes(query)
      )
      .sort((a, b) => {
        if (sortBy === "Problems solved") return b.solved - a.solved || b.rating - a.rating;
        if (sortBy === "Rank") return a.rank - b.rank;
        return b.rating - a.rating || b.solved - a.solved;
      });
  }, [playerList, search, sortBy]);

  const sortedColleges = useMemo(() => {
    const query = search.trim().toLowerCase();
    return [...collegeRankings]
      .filter((c) => (c.college || c.collegeName || c.name || "").toLowerCase().includes(query))
      .sort((a, b) => (b.totalPoints ?? b.totalScore ?? 0) - (a.totalPoints ?? a.totalScore ?? 0));
  }, [collegeRankings, search]);

  const podiumPlayers = [playerList[1], playerList[0], playerList[2]].filter(Boolean);

  const currentUserName = user?.name || user?.email?.split("@")[0] || "Knight";
  const matchedIdx = playerList.findIndex(
    (player) =>
      player.name.toLowerCase() === currentUserName.toLowerCase() ||
      player.handle.toLowerCase() === `@${currentUserName.toLowerCase()}`
  );
  const currentRank = matchedIdx >= 0 ? matchedIdx + 1 : "—";

  return (
    <main className="min-h-screen bg-[#F4F5F8] px-4 pb-16 pt-8 text-[#0A0E1A] sm:px-8">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <motion.header
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col justify-between gap-6 border-b border-[#E5E7EB] pb-6 sm:flex-row sm:items-end"
        >
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-mono font-bold uppercase tracking-wider text-[#B45309]">
              <Trophy size={14} />
              Knightzone Rankings
            </div>

            <h1 className="font-heading mt-3 text-3xl font-extrabold tracking-tight text-[#0A0E1A] sm:text-4xl">
              Global Standings
            </h1>

            <p className="mt-2 max-w-xl text-sm text-[#5A6478]">
              Every solved problem builds your rating. Every duel and rated contest is a chance to climb the board.
            </p>
          </div>

          <div className="flex items-center gap-4 rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-2xs">
            <TrophyIllustration className="w-12 h-12 shrink-0" />
            <div>
              <p className="text-xs text-[#5A6478]">Your position</p>
              <p className="font-heading mt-0.5 text-xl font-extrabold text-[#0A0E1A]">
                #{currentRank}
                <span className="ml-2 text-xs font-normal text-[#5A6478]">
                  of {playerList.length} knights
                </span>
              </p>
            </div>
          </div>
        </motion.header>

        {/* View Mode Switcher */}
        <div className="mt-6 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setViewMode("individual")}
            className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
              viewMode === "individual"
                ? "bg-[#E5322D] text-white shadow-sm"
                : "border border-[#E5E7EB] bg-white text-[#5A6478] hover:text-[#0A0E1A]"
            }`}
          >
            <Users size={15} />
            Global Knights ({playerList.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode("college")}
            className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
              viewMode === "college"
                ? "bg-[#E5322D] text-white shadow-sm"
                : "border border-[#E5E7EB] bg-white text-[#5A6478] hover:text-[#0A0E1A]"
            }`}
          >
            <Crown size={15} />
            Campus &amp; Inter-College ({sortedColleges.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode("streaks")}
            className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
              viewMode === "streaks"
                ? "bg-[#E5322D] text-white shadow-sm"
                : "border border-[#E5E7EB] bg-white text-[#5A6478] hover:text-[#0A0E1A]"
            }`}
          >
            <TrendingUp size={15} />
            Streak Leaders ({streakRankings.length})
          </button>
        </div>

        {/* Snapshot stats */}
        <section className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Players listed", value: String(playerList.length).padStart(2, "0"), icon: Users },
            {
              label: "Highest score",
              value: `${playerList.length > 0 ? Math.max(...playerList.map((p) => p.rating || 0)).toLocaleString("en-US") : 0} pts`,
              icon: Crown,
            },
            {
              label: "Problems solved",
              value: String(playerList.reduce((sum, p) => sum + (p.solved || 0), 0)),
              icon: TrendingUp,
            },
            { label: "Top player", value: playerList[0]?.name || "—", icon: Medal, highlight: true },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-2xs"
              >
                <div className="flex items-center gap-2 text-[#5A6478]">
                  <Icon size={15} className="text-[#E5322D]" />
                  <span className="text-xs font-mono font-semibold uppercase tracking-wider">
                    {item.label}
                  </span>
                </div>
                <p
                  className={`font-heading mt-3 truncate text-2xl font-extrabold ${
                    item.highlight ? "text-[#D97706]" : "text-[#0A0E1A]"
                  }`}
                >
                  {item.value}
                </p>
              </div>
            );
          })}
        </section>

        {/* Podium */}
        <section className="mt-8">
          <div className="flex items-end justify-between gap-4 mb-5">
            <div>
              <p className="text-xs font-mono font-bold uppercase tracking-wider text-[#E5322D]">
                The Podium
              </p>
              <h2 className="font-heading mt-1 text-2xl font-bold text-[#0A0E1A]">
                Leading Knights
              </h2>
            </div>
          </div>

          {podiumPlayers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-8 text-center text-sm text-[#5A6478]">
              No live leaderboard standings available yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {podiumPlayers.map((player) => {
                const rank = playerList[0]?.id === player.id ? 1 : playerList[1]?.id === player.id ? 2 : 3;
                const style = podiumStyles[rank] || podiumStyles[3];
                const isFirst = rank === 1;

                return (
                  <article
                    key={player.id}
                    className={`relative flex min-w-0 flex-col rounded-2xl border p-6 ${style.panel}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] font-bold tracking-wider text-[#5A6478]">
                        {style.label}
                      </span>
                      <span className={`flex h-8 w-8 items-center justify-center rounded-full ${style.medal}`}>
                        {rank === 1 ? <Crown size={15} /> : <Medal size={15} />}
                      </span>
                    </div>

                    <div className="mt-5 flex items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0A0E1A] text-xs font-bold text-white">
                        {player.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-heading truncate text-lg font-bold text-[#0A0E1A]">
                          {player.name}
                        </h3>
                        <p className="truncate text-xs font-mono text-[#5A6478]">{player.handle}</p>
                      </div>
                    </div>

                    <div className="mt-5 flex items-end justify-between border-t border-[#E5E7EB] pt-4">
                      <div>
                        <p className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#5A6478]">
                          Points
                        </p>
                        <p
                          className={`font-heading mt-0.5 text-2xl font-extrabold ${
                            isFirst ? "text-[#D97706]" : "text-[#0A0E1A]"
                          }`}
                        >
                          {player.rating.toLocaleString("en-US")}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] font-mono uppercase tracking-wider text-[#5A6478]">
                          Solved
                        </p>
                        <p className="mt-0.5 text-base font-bold text-[#0A0E1A]">{player.solved}</p>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Full Table */}
        <section className="mt-8 overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
          <div className="flex flex-col gap-4 border-b border-[#E5E7EB] p-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="font-heading text-lg font-bold text-[#0A0E1A]">
                {viewMode === "college" ? "College Rankings" : viewMode === "streaks" ? "Daily Coding Streak Leaders" : "Player Rankings"}
              </h2>
              <p className="mt-0.5 text-xs text-[#5A6478]">
                {viewMode === "college" ? sortedColleges.length : viewMode === "streaks" ? streakRankings.length : sortedPlayers.length} entries shown
              </p>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row">
              <div className="relative min-w-0 sm:w-56">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Find a player or campus"
                  className="w-full rounded-full border border-[#E5E7EB] bg-[#F8FAFC] py-2 pl-9 pr-3 text-xs text-[#0A0E1A] outline-none placeholder:text-[#94A3B8] focus:border-[#E5322D] focus:bg-white"
                />
              </div>

              <label className="relative">
                <select
                  value={sortBy}
                  onChange={(event) => setSortBy(event.target.value)}
                  className="w-full appearance-none rounded-xl border border-[#E5E7EB] bg-white py-2 pl-3 pr-8 text-xs font-medium text-[#0A0E1A] outline-none focus:border-[#E5322D] sm:w-auto"
                >
                  <option>Points</option>
                  <option>Problems solved</option>
                  <option>Rank</option>
                </select>
                <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
              </label>

              <label className="relative">
                <select
                  value={period}
                  onChange={(event) => setPeriod(event.target.value)}
                  className="w-full appearance-none rounded-xl border border-[#E5E7EB] bg-white py-2 pl-3 pr-8 text-xs font-medium text-[#0A0E1A] outline-none focus:border-[#E5322D] sm:w-auto"
                >
                  <option>All time</option>
                  <option>This month</option>
                  <option>This week</option>
                  <option>Today</option>
                </select>
                <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
              </label>
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            {viewMode === "streaks" ? (
              <table className="w-full min-w-[600px] text-left">
                <thead className="border-b border-[#E5E7EB] bg-[#F8FAFC] text-[11px] font-mono font-bold uppercase tracking-wider text-[#5A6478]">
                  <tr>
                    <th className="px-5 py-3.5">Rank</th>
                    <th className="px-4 py-3.5">Knight</th>
                    <th className="px-4 py-3.5 text-right">Active Streak</th>
                    <th className="px-5 py-3.5 text-right">Milestone Badge</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {streakRankings.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-5 py-10 text-center text-xs text-[#5A6478]">
                        No coding streaks recorded yet.
                      </td>
                    </tr>
                  ) : (
                    streakRankings
                      .filter((s) => !search.trim() || (s.name || "").toLowerCase().includes(search.trim().toLowerCase()))
                      .map((entry, idx) => (
                        <tr key={entry.userId || idx} className="transition hover:bg-[#F8FAFC]">
                          <td className="px-5 py-4 font-mono text-sm font-bold text-[#E5322D]">
                            #{String(entry.rank || idx + 1).padStart(2, "0")}
                          </td>
                          <td className="px-4 py-4 text-sm font-semibold text-[#0A0E1A]">
                            {entry.name || `Knight #${entry.userId}`}
                          </td>
                          <td className="px-4 py-4 text-right font-mono text-sm font-bold text-[#059669]">
                            {entry.streakDays ?? 0} days
                          </td>
                          <td className="px-5 py-4 text-right">
                            <span className="inline-flex rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-[#B45309]">
                              {entry.badge || "Consistent"}
                            </span>
                          </td>
                        </tr>
                      ))
                  )}
                </tbody>
              </table>
            ) : viewMode === "college" ? (
              <table className="w-full min-w-[700px] text-left">
                <thead className="border-b border-[#E5E7EB] bg-[#F8FAFC] text-[11px] font-mono font-bold uppercase tracking-wider text-[#5A6478]">
                  <tr>
                    <th className="px-5 py-3.5">Rank</th>
                    <th className="px-4 py-3.5">College / University</th>
                    <th className="px-4 py-3.5 text-right">Total Score</th>
                    <th className="px-4 py-3.5 text-right">Participants</th>
                    <th className="px-5 py-3.5 text-right">Tier</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#E5E7EB]">
                  {sortedColleges.map((col, index) => {
                    const rank = col.rank || index + 1;
                    const collegeTitle = col.college || col.collegeName || col.name || `Campus #${rank}`;
                    const collegeScore = col.totalPoints ?? col.totalScore ?? 0;
                    const memberCount = col.memberCount ?? col.participants ?? 0;
                    return (
                      <tr key={collegeTitle || index} className="transition hover:bg-[#F8FAFC]">
                        <td className="px-5 py-4">
                          <span className={`font-mono text-sm font-bold ${rank <= 3 ? "text-[#D97706]" : "text-[#5A6478]"}`}>
                            #{String(rank).padStart(2, "0")}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] text-xs font-bold text-[#059669]">
                              {collegeTitle.slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <p className="text-sm font-semibold text-[#0A0E1A]">
                                {collegeTitle}
                              </p>
                              <p className="text-xs text-[#5A6478]">Campus Arena Division</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4 text-right font-mono text-sm font-bold text-[#0A0E1A]">
                          {Math.round(collegeScore).toLocaleString("en-US")} pts
                        </td>
                        <td className="px-4 py-4 text-right text-xs text-[#5A6478]">
                          {memberCount} knights
                        </td>
                        <td className="px-5 py-4 text-right">
                          <span className="inline-flex rounded-full border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 py-0.5 text-xs font-semibold text-[#0A0E1A]">
                            {rank === 1 ? "National Champion" : rank <= 3 ? "Top 3 Tier" : "Division 1"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <table className="w-full min-w-[700px] text-left">
                <thead className="border-b border-[#E5E7EB] bg-[#F8FAFC] text-[11px] font-mono font-bold uppercase tracking-wider text-[#5A6478]">
                  <tr>
                    <th className="px-5 py-3.5">Rank</th>
                    <th className="px-4 py-3.5">Player</th>
                    <th className="px-4 py-3.5">Campus</th>
                    <th className="px-4 py-3.5 text-right">Points</th>
                    <th className="px-4 py-3.5 text-right">Solved</th>
                    <th className="px-4 py-3.5 text-center">Duel</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#E5E7EB]">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-10 text-center text-xs font-medium text-[#5A6478]">
                        Loading standings...
                      </td>
                    </tr>
                  ) : sortedPlayers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-10 text-center text-xs font-medium text-[#5A6478]">
                        No ranked players found for this filter.
                      </td>
                    </tr>
                  ) : sortedPlayers.map((player, index) => {
                    const isCurrentPlayer =
                      user?.name &&
                      (player.name.toLowerCase() === user.name.toLowerCase() ||
                        player.handle.toLowerCase() === `@${user.name.toLowerCase()}`);

                    return (
                      <tr
                        key={player.id}
                        className={`transition hover:bg-[#F8FAFC] ${
                          isCurrentPlayer ? "bg-[#FEF2F2]/60" : ""
                        }`}
                      >
                        <td className="px-5 py-4">
                          <span className={`font-mono text-sm font-bold ${(player.rank || index + 1) <= 3 ? "text-[#D97706]" : "text-[#5A6478]"}`}>
                            #{String(player.rank || index + 1).padStart(2, "0")}
                          </span>
                        </td>

                        <td className="px-4 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] text-xs font-bold text-[#0A0E1A]">
                              {player.name.slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <Link
                                to={`/u/${encodeURIComponent(player.name)}`}
                                className="text-sm font-semibold text-[#0A0E1A] hover:text-[#E5322D] transition inline-flex items-center gap-1"
                              >
                                {player.name}
                                {isCurrentPlayer && (
                                  <span className="ml-2 rounded-full bg-[#FEF2F2] border border-[#FECACA] px-2 py-0.5 text-[10px] font-bold text-[#E5322D]">
                                    You
                                  </span>
                                )}
                              </Link>
                              <p className="text-xs font-mono text-[#5A6478]">{player.handle}</p>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-4 text-xs text-[#5A6478]">
                          {player.college}
                        </td>

                        <td className="px-4 py-4 text-right font-mono text-sm font-bold text-[#0A0E1A]">
                          {player.rating.toLocaleString("en-US")} pts
                        </td>
                        <td className="px-4 py-4 text-right text-xs font-mono text-[#5A6478]">
                          {player.solved}
                        </td>

                        <td className="px-4 py-4 text-center">
                          {isCurrentPlayer ? (
                            <span className="inline-block rounded-full bg-[#F4F5F8] px-2.5 py-1 text-[10px] font-semibold text-[#5A6478]">
                              You
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                const duelUrl = `/arena?challenge=${encodeURIComponent(player.name)}&rating=${player.rating}&opponentId=${encodeURIComponent(player.id)}`;
                                if (!isAuthenticated) {
                                  navigate("/login", { state: { from: duelUrl } });
                                } else {
                                  navigate(duelUrl);
                                }
                              }}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-1.5 text-xs font-semibold text-[#E5322D] transition hover:bg-[#E5322D] hover:text-white"
                            >
                              <Swords size={13} />
                              <span>Duel</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* CTA Banner */}
        <section className="mt-6 flex flex-col justify-between gap-5 rounded-2xl border border-[#E5E7EB] bg-white p-6 sm:flex-row sm:items-center shadow-2xs">
          <div>
            <p className="text-xs font-mono font-bold uppercase tracking-wider text-[#E5322D]">
              Next Move
            </p>
            <h2 className="font-heading mt-1 text-xl font-bold text-[#0A0E1A]">
              Improve your rating one problem at a time
            </h2>
            <p className="mt-1 text-sm text-[#5A6478]">
              Practice consistently and prepare for rated competitions.
            </p>
          </div>

          <Link
            to="/problems"
            className="inline-flex w-fit shrink-0 items-center gap-2 rounded-xl bg-[#E5322D] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#D32F2F]"
          >
            Practice now <ArrowUpRight size={15} />
          </Link>
        </section>
      </div>
    </main>
  );
};

export default Leaderboard;
