import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  GraduationCap,
  Trophy,
  Swords,
  Search,
  ChevronRight,
} from "lucide-react";
import { interCollegeApi } from "../services/api";

export default function InterCollege() {
  const [colleges, setColleges] = useState([]);
  const [registeredColleges, setRegisteredColleges] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedDivision, setSelectedDivision] = useState("All");

  useEffect(() => {
    interCollegeApi
      .getColleges()
      .then((list) => {
        if (Array.isArray(list)) setRegisteredColleges(list);
      })
      .catch(() => null);

    interCollegeApi
      .getCurrentRankings()
      .then((data) => {
        if (Array.isArray(data)) {
          const mapped = data.map((d, idx) => {
            const collegeName = d.college || d.collegeName || d.name || `University #${idx + 1}`;
            return {
              rank: d.rank || idx + 1,
              name: collegeName,
              shortName: collegeName.slice(0, 5).toUpperCase(),
              location: d.location || "Campus Division",
              points: Math.round(d.totalPoints ?? d.totalScore ?? d.points ?? 0),
              activeCoders: d.memberCount ?? d.activeCoders ?? d.participants ?? 0,
              solvedProblems: d.solvedProblems ?? 0,
              winRate: d.winRate || (d.contestsWon != null ? `${d.contestsWon} wins` : "—"),
              tier: d.tier || (idx < 3 ? "Diamond Division" : idx < 6 ? "Platinum Division" : "Gold Division"),
              badge: d.badge || (idx === 0 ? "Champion" : idx === 1 ? "Runner Up" : "Contender"),
            };
          });
          setColleges(mapped);
        }
      })
      .catch(() => setColleges([]));
  }, []);

  const filtered = colleges.filter((c) => {
    const matchesSearch =
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.location.toLowerCase().includes(search.toLowerCase());
    const matchesDiv =
      selectedDivision === "All" ||
      c.tier.toLowerCase().includes(selectedDivision.toLowerCase());
    return matchesSearch && matchesDiv;
  });

  return (
    <main className="min-h-screen bg-[#F4F5F8] px-4 py-8 text-[#0A0E1A] sm:px-8">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        {registeredColleges.length > 0 && (
          <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-[#E5E7EB] bg-white px-4 py-3 text-xs">
            <span className="font-mono font-bold uppercase text-[10px] tracking-wider text-[#5A6478] mr-1">
              Registered Campuses ({registeredColleges.length}):
            </span>
            {registeredColleges.slice(0, 10).map((col) => (
              <button
                key={col.id || col.name}
                type="button"
                onClick={() => setSearch(col.name || "")}
                className="rounded-full border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-semibold text-[#0A0E1A] hover:border-[#E5322D] hover:text-[#E5322D] transition"
              >
                {col.name}
              </button>
            ))}
          </div>
        )}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-[#E5E7EB] pb-6">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-purple-200 bg-purple-50 text-[#8E44AD]">
              <GraduationCap size={22} />
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FECACA] bg-[#FEF2F2] px-3 py-0.5 text-[11px] font-mono font-bold uppercase tracking-wider text-[#E5322D]">
                National Collegiate Championship
              </span>
              <h1 className="font-heading mt-2 text-2xl sm:text-4xl font-extrabold tracking-tight text-[#0A0E1A]">
                Inter-College Battle Arena
              </h1>
              <p className="mt-1 text-sm text-[#5A6478]">
                Campus vs Campus leaderboard, varsity grand prix tournaments, and collegiate rivalry standings.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/arena"
              className="inline-flex items-center gap-2 rounded-xl bg-[#E5322D] px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#D32F2F] transition"
            >
              <Swords size={15} /> 1v1 Campus Duel
            </Link>
            <Link
              to="/contests"
              className="inline-flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-4 py-2.5 text-xs font-semibold text-[#0A0E1A] hover:border-[#E5322D] transition"
            >
              <Trophy size={14} className="text-[#D97706]" /> Weekend Grand Prix
            </Link>
          </div>
        </header>

        {/* Podium Top 3 */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4">
          {colleges.slice(0, 3).map((podiumCollege, idx) => {
            const isFirst = idx === 0;
            return (
              <div
                key={podiumCollege.name}
                className={`rounded-2xl border p-6 flex flex-col justify-between transition ${
                  isFirst
                    ? "border-amber-300 bg-amber-50/60 shadow-sm"
                    : "border-[#E5E7EB] bg-white shadow-2xs"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-xl font-mono font-bold text-xs ${
                        isFirst
                          ? "bg-[#D97706] text-white"
                          : idx === 1
                          ? "bg-[#64748B] text-white"
                          : "bg-[#EA580C] text-white"
                      }`}
                    >
                      #{podiumCollege.rank}
                    </span>
                    <span className="rounded-full border border-[#E5E7EB] bg-white px-3 py-0.5 text-[10px] font-mono font-bold uppercase text-[#0A0E1A]">
                      {podiumCollege.badge}
                    </span>
                  </div>

                  <h3 className="font-heading text-xl font-bold text-[#0A0E1A]">{podiumCollege.name}</h3>
                  <p className="text-xs text-[#5A6478] mt-0.5">
                    {podiumCollege.location} · {podiumCollege.tier}
                  </p>

                  <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                    <div className="rounded-xl border border-[#E5E7EB] bg-white p-3">
                      <span className="text-[10px] font-mono text-[#5A6478] uppercase block">Total Points</span>
                      <span className="font-mono font-bold text-[#0A0E1A] text-sm">
                        {podiumCollege.points.toLocaleString()}
                      </span>
                    </div>
                    <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-3">
                      <span className="text-[10px] font-mono text-[#065F46] uppercase block">Win Rate</span>
                      <span className="font-mono font-bold text-[#059669] text-sm">
                        {podiumCollege.winRate}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-[#E5E7EB] flex items-center justify-between text-xs text-[#5A6478]">
                  <span>{podiumCollege.activeCoders} Active Knights</span>
                  <Link to="/arena" className="font-semibold text-[#E5322D] hover:underline flex items-center gap-1">
                    Challenge <ChevronRight size={13} />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>

        {/* Filter & Search Bar */}
        <div className="mt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {["All", "Diamond", "Platinum", "Gold"].map((div) => (
              <button
                key={div}
                type="button"
                onClick={() => setSelectedDivision(div)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  selectedDivision === div
                    ? "bg-[#E5322D] text-white"
                    : "border border-[#E5E7EB] bg-white text-[#5A6478] hover:text-[#0A0E1A]"
                }`}
              >
                {div} {div !== "All" && "Division"}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search college name or state..."
              className="w-full rounded-full border border-[#E5E7EB] bg-white py-2 pl-9 pr-4 text-xs text-[#0A0E1A] placeholder-[#94A3B8] focus:border-[#E5322D] focus:outline-none"
            />
          </div>
        </div>

        {/* Table */}
        <div className="mt-4 rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden shadow-sm">
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-xs">
              <thead className="border-b border-[#E5E7EB] bg-[#F8FAFC] text-[11px] font-mono font-bold uppercase tracking-wider text-[#5A6478]">
                <tr>
                  <th className="py-3.5 pl-6 pr-3">Rank</th>
                  <th className="px-4 py-3.5">College / University</th>
                  <th className="px-4 py-3.5">Division Tier</th>
                  <th className="px-4 py-3.5">Total Points</th>
                  <th className="px-4 py-3.5">Active Duelists</th>
                  <th className="px-4 py-3.5">Problems Solved</th>
                  <th className="px-4 py-3.5">Win Rate</th>
                  <th className="py-3.5 pl-3 pr-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-12 text-center text-sm text-[#5A6478]">
                      No inter-college rankings available yet. Compete in duels or contests to register your campus.
                    </td>
                  </tr>
                ) : (
                  filtered.map((c) => (
                    <tr key={c.name} className="hover:bg-[#F8FAFC] transition">
                      <td className="py-4 pl-6 pr-3 font-mono font-bold text-sm">
                        <span className={c.rank <= 3 ? "text-[#D97706]" : "text-[#5A6478]"}>
                          #{c.rank}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <span className="font-semibold text-[#0A0E1A] text-sm block">{c.name}</span>
                        <span className="text-[11px] text-[#5A6478]">{c.location}</span>
                      </td>
                      <td className="px-4 py-4">
                        <span className="rounded-full border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-semibold text-[#0A0E1A]">
                          {c.tier}
                        </span>
                      </td>
                      <td className="px-4 py-4 font-mono font-bold text-[#0A0E1A]">
                        {c.points.toLocaleString()}
                      </td>
                      <td className="px-4 py-4 text-[#5A6478]">{c.activeCoders} coders</td>
                      <td className="px-4 py-4 font-mono text-[#5A6478]">
                        {c.solvedProblems.toLocaleString()}
                      </td>
                      <td className="px-4 py-4 font-mono font-bold text-[#059669]">{c.winRate}</td>
                      <td className="py-4 pl-3 pr-6 text-right">
                        <Link
                          to="/arena"
                          className="inline-flex items-center gap-1 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-1.5 text-xs font-semibold text-[#E5322D] hover:bg-[#E5322D] hover:text-white transition"
                        >
                          Spar <Swords size={12} />
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </main>
  );
}
