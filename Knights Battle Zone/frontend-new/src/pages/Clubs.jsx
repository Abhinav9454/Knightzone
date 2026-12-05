import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Users,
  Search,
  Plus,
  ArrowRight,
  Check,
  UserPlus,
  Globe,
  Lock,
  X,
  Target,
  Flame,
  Compass,
  Zap,
  CheckCircle2,
  HeartHandshake,
  FileText,
  HelpCircle,
} from "lucide-react";
import { clubsApi } from "../services/api";
import { useAuth } from "../context/AuthContext";

export default function Clubs() {
  const [clubs, setClubs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("all"); // "all" | "my_clubs"
  const [selectedGoal, setSelectedGoal] = useState("ALL"); // "ALL" | "Placement" | "Beginner" | "Contest" | "System Design"
  const [searchQuery, setSearchQuery] = useState("");
  const [joiningId, setJoiningId] = useState(null);

  // New club modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newClubName, setNewClubName] = useState("");
  const [newClubDesc, setNewClubDesc] = useState("");
  const [newClubCategory, setNewClubCategory] = useState("Placement & SDE");
  const [newClubRoadmap, setNewClubRoadmap] = useState("");
  const [newClubVisibility, setNewClubVisibility] = useState("PUBLIC");
  const [clubNotice, setClubNotice] = useState("");
  const [creating, setCreating] = useState(false);

  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const loadClubs = useCallback(async () => {
    try {
      setLoading(true);
      const data = await clubsApi.getAll();
      setClubs(Array.isArray(data) ? data : []);
    } catch (err) {
      console.warn("Failed to load clubs:", err);
      setClubs([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      loadClubs();
    }, 0);
    return () => clearTimeout(t);
  }, [loadClubs]);

  const handleToggleJoin = async (e, club) => {
    e.stopPropagation();
    e.preventDefault();
    if (!isAuthenticated) {
      navigate("/login", { state: { from: "/clubs" } });
      return;
    }

    try {
      setJoiningId(club.id);
      const willJoin = !club.joined;

      if (willJoin) {
        await clubsApi.join(club.id);
      } else {
        await clubsApi.leave(club.id);
      }

      setClubs((prev) =>
        prev.map((c) =>
          c.id === club.id
            ? {
                ...c,
                joined: willJoin,
                memberCount: willJoin
                  ? (c.memberCount || 0) + 1
                  : Math.max(0, (c.memberCount || 1) - 1),
              }
            : c
        )
      );
    } catch (apiErr) {
      setClubNotice(apiErr?.response?.data?.message || "Unable to update guild membership right now.");
    } finally {
      setJoiningId(null);
    }
  };

  const handleCreateClub = async (e) => {
    e.preventDefault();
    if (!newClubName.trim()) return;

    try {
      setCreating(true);
      const composedDescription = [
        newClubCategory ? `[${newClubCategory}]` : "",
        newClubDesc.trim(),
        newClubRoadmap.trim() ? `\nRoadmap: ${newClubRoadmap.trim()}` : "",
      ]
        .filter(Boolean)
        .join(" ");

      const created = await clubsApi.createClub({
        name: newClubName.trim(),
        description: composedDescription,
        visibility: newClubVisibility,
      });

      if (created) {
        setClubs((prev) => [created, ...prev]);
      } else {
        await loadClubs();
      }
      setShowCreateModal(false);
      setNewClubName("");
      setNewClubDesc("");
      setNewClubRoadmap("");
    } catch (apiErr) {
      setClubNotice(apiErr?.response?.data?.message || "Failed to create guild on server.");
    } finally {
      setCreating(false);
    }
  };

  const myClubs = clubs.filter((c) => c.joined);

  const filteredClubs = (activeTab === "my_clubs" ? myClubs : clubs).filter((c) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      c.name?.toLowerCase().includes(q) ||
      c.description?.toLowerCase().includes(q) ||
      c.category?.toLowerCase().includes(q) ||
      (c.tags && c.tags.some((t) => t.toLowerCase().includes(q)));

    if (!matchesSearch) return false;

    if (selectedGoal === "Placement") {
      return c.category?.toLowerCase().includes("placement");
    }
    if (selectedGoal === "Beginner") {
      return c.category?.toLowerCase().includes("beginner");
    }
    if (selectedGoal === "Contest") {
      return c.category?.toLowerCase().includes("competitive");
    }
    if (selectedGoal === "System Design") {
      return c.category?.toLowerCase().includes("system");
    }
    return true;
  });

  return (
    <div className="min-h-screen bg-[#F4F5F8] text-[#0A0E1A] pb-16">
      {/* Header */}
      <div className="border-b border-[#E5E7EB] bg-white py-8 px-4 sm:px-8">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#FECACA] bg-[#FEF2F2] px-3 py-1 text-xs font-semibold text-[#E5322D] mb-3">
                <HeartHandshake size={14} />
                Collaborative Peer Learning &amp; Squad Accountability
              </div>
              <h1 className="font-heading text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0A0E1A]">
                Coding Clubs &amp; Circles
              </h1>
              <p className="mt-2 text-sm text-[#5A6478] leading-relaxed">
                Join a dedicated squad to solve daily curated roadmaps, participate in peer code reviews, practice 1v1 duels, and crack placement drives together.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                if (!isAuthenticated) {
                  navigate("/login", { state: { from: "/clubs" } });
                } else {
                  setShowCreateModal(true);
                }
              }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#E5322D] px-5 py-3 text-xs font-semibold text-white hover:bg-[#D32F2F] transition shadow-sm"
            >
              <Plus size={16} />
              Create New Guild
            </button>
          </div>

          {/* 4 Value Pillars */}
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3.5">
            {[
              { icon: Target, color: "#DC2626", title: "Daily Problem Sprints", desc: "Curated problems with team streak accountability." },
              { icon: HelpCircle, color: "#2980B9", title: "Peer Doubt Clearing", desc: "Get unstuck in minutes with senior knight answers." },
              { icon: Zap, color: "#D97706", title: "Squad 1v1 Sparring", desc: "Friendly speed battles with club mates in your tier." },
              { icon: FileText, color: "#0F766E", title: "Placement Roadmaps", desc: "Structured sheets, mocks, and interview checklists." },
            ].map((p) => {
              const Icon = p.icon;
              return (
                <div
                  key={p.title}
                  className="rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC] p-4 transition hover:border-[#E5322D] hover:bg-white"
                >
                  <div
                    className="flex h-9 w-9 items-center justify-center rounded-xl mb-2.5"
                    style={{ backgroundColor: `${p.color}14`, color: p.color }}
                  >
                    <Icon size={18} />
                  </div>
                  <h4 className="font-heading text-xs font-bold text-[#0A0E1A]">{p.title}</h4>
                  <p className="text-[11px] text-[#5A6478] mt-1">{p.desc}</p>
                </div>
              );
            })}
          </div>

          {/* Tabs & Search */}
          <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
            <div className="flex items-center gap-1.5 bg-[#F8FAFC] border border-[#E5E7EB] p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setActiveTab("all")}
                className={`flex-1 sm:flex-initial px-4 py-2 rounded-lg text-xs font-semibold transition ${
                  activeTab === "all"
                    ? "bg-[#E5322D] text-white shadow-2xs"
                    : "text-[#5A6478] hover:text-[#0A0E1A]"
                }`}
              >
                Explore Guilds ({clubs.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("my_clubs")}
                className={`flex-1 sm:flex-initial px-4 py-2 rounded-lg text-xs font-semibold transition ${
                  activeTab === "my_clubs"
                    ? "bg-[#E5322D] text-white shadow-2xs"
                    : "text-[#5A6478] hover:text-[#0A0E1A]"
                }`}
              >
                My Squads ({myClubs.length})
              </button>
            </div>

            <div className="relative w-full sm:w-80">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="text"
                placeholder="Search by goal, company, or topic..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-xs rounded-full border border-[#E5E7EB] bg-[#F8FAFC] text-[#0A0E1A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#E5322D] focus:bg-white"
              />
            </div>
          </div>

          {activeTab === "all" && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-mono font-bold text-[#5A6478] uppercase tracking-wider mr-1">
                Goal:
              </span>
              {[
                { id: "ALL", label: "All Guilds" },
                { id: "Placement", label: "Placement & SDE Prep" },
                { id: "Beginner", label: "Beginner Friendly (0-1200)" },
                { id: "Contest", label: "Competitive Programming" },
                { id: "System Design", label: "Distributed Systems" },
              ].map((filter) => (
                <button
                  type="button"
                  key={filter.id}
                  onClick={() => setSelectedGoal(filter.id)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                    selectedGoal === filter.id
                      ? "bg-[#E5322D] text-white"
                      : "bg-[#F8FAFC] border border-[#E5E7EB] text-[#5A6478] hover:text-[#0A0E1A]"
                  }`}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

          {/* Directory Grid */}
          <div className="max-w-6xl mx-auto px-4 sm:px-8 mt-8">
            {clubNotice && !showCreateModal && (
              <div className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs font-medium text-[#B91C1C]">
                <span>{clubNotice}</span>
                <button
                  type="button"
                  onClick={() => setClubNotice("")}
                  className="font-bold hover:underline shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <div className="h-9 w-9 animate-spin rounded-full border-3 border-[#E5322D] border-t-transparent" />
            <p className="text-xs font-semibold text-[#5A6478]">
              Discovering active developer squads...
            </p>
          </div>
        ) : filteredClubs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-12 text-center">
            <Users className="mx-auto h-10 w-10 text-[#94A3B8] mb-3" />
            <h3 className="font-heading text-base font-bold text-[#0A0E1A]">
              {activeTab === "my_clubs"
                ? "You haven't joined any coding clubs yet"
                : "No clubs match your current criteria"}
            </h3>
            <p className="text-xs text-[#5A6478] mt-1 mb-4">
              {activeTab === "my_clubs"
                ? "Explore public guilds to start learning with peers."
                : "Try selecting 'All Guilds' or adjusting your search term."}
            </p>
            {activeTab === "my_clubs" && (
              <button
                type="button"
                onClick={() => setActiveTab("all")}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#E5322D] rounded-xl hover:bg-[#D32F2F] transition"
              >
                Browse All Guilds
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredClubs.map((club) => {
              const isJoined = club.joined;
              const isUpdating = joiningId === club.id;
              const goalProgress = club.weeklyGoal
                ? Math.round((club.weeklyGoal.solved / club.weeklyGoal.target) * 100)
                : 60;

              return (
                <div
                  key={club.id}
                  onClick={() => navigate(`/clubs/${club.id}`)}
                  className="group flex flex-col justify-between rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-2xs transition hover:-translate-y-0.5 hover:border-[#E5322D] cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full">
                        <Users size={12} />
                        {club.memberCount || 1} Members
                      </span>

                      <div className="flex items-center gap-2">
                        {club.streakDays && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#B45309] bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                            <Flame size={12} className="text-[#D97706]" />
                            {club.streakDays}d Streak
                          </span>
                        )}

                        <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold uppercase text-[#5A6478] bg-[#F8FAFC] border border-[#E5E7EB] px-2 py-0.5 rounded-full">
                          {club.visibility === "PRIVATE" ? (
                            <>
                              <Lock size={10} /> Private
                            </>
                          ) : (
                            <>
                              <Globe size={10} /> Public
                            </>
                          )}
                        </span>
                      </div>
                    </div>

                    {club.category && (
                      <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#5A6478] mb-1">
                        {club.category} · <span className="text-[#E5322D]">{club.level || "All Levels"}</span>
                      </p>
                    )}

                    <h3 className="font-heading text-xl font-bold text-[#0A0E1A] group-hover:text-[#E5322D] transition">
                      {club.name}
                    </h3>

                    <p className="mt-1.5 text-xs text-[#5A6478] leading-relaxed line-clamp-2">
                      {club.description}
                    </p>

                    {club.activeRoadmap && (
                      <div className="mt-3.5 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-3">
                        <div className="flex items-center justify-between text-xs font-bold text-[#065F46] mb-0.5">
                          <span className="flex items-center gap-1.5">
                            <Compass size={13} className="text-[#059669]" />
                            Active Curriculum
                          </span>
                          <span className="text-[10px] font-mono uppercase">Live Sprint</span>
                        </div>
                        <p className="text-xs text-[#0A0E1A] font-semibold">{club.activeRoadmap}</p>
                      </div>
                    )}

                    {club.weeklyGoal && (
                      <div className="mt-3">
                        <div className="flex items-center justify-between text-[11px] font-semibold">
                          <span className="text-[#5A6478]">Weekly Squad Target:</span>
                          <span className="font-mono text-[#059669]">
                            {club.weeklyGoal.solved} / {club.weeklyGoal.target} Solved ({goalProgress}%)
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#F4F5F8] border border-[#E5E7EB]">
                          <div
                            className="h-full rounded-full bg-[#059669] transition-all duration-500"
                            style={{ width: `${Math.min(100, goalProgress)}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {club.perks && club.perks.length > 0 && (
                      <div className="mt-3.5 space-y-1.5">
                        {club.perks.slice(0, 2).map((perk, i) => (
                          <div key={i} className="flex items-center gap-2 text-xs text-[#5A6478]">
                            <CheckCircle2 size={13} className="text-[#059669] shrink-0" />
                            <span className="truncate">{perk}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {club.lead && (
                      <p className="mt-3 text-[11px] text-[#5A6478] font-medium">
                        Lead: <strong className="text-[#0A0E1A]">{club.lead}</strong>
                      </p>
                    )}
                  </div>

                  <div className="mt-5 pt-4 border-t border-[#E5E7EB] flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#E5322D] group-hover:underline">
                      Enter Guild Portal <ArrowRight size={13} />
                    </span>

                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={(e) => handleToggleJoin(e, club)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                        isJoined
                          ? "bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]"
                          : "bg-[#E5322D] text-white hover:bg-[#D32F2F]"
                      }`}
                    >
                      {isJoined ? (
                        <>
                          <Check size={13} />
                          Joined
                        </>
                      ) : (
                        <>
                          <UserPlus size={13} />
                          Join Guild
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Guild Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0E1A]/45 backdrop-blur-sm p-4">
          <div className="w-full max-w-[min(500px,calc(100vw-2rem))] max-h-[82dvh] overflow-y-auto rounded-2xl border border-[#E5E7EB] bg-white p-6 sm:p-8 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div>
                <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#E5322D]">
                  Knight Community
                </span>
                <h3 className="font-heading text-lg font-bold text-[#0A0E1A]">
                  Start a Developer Squad
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#5A6478] hover:text-[#0A0E1A]"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateClub} className="space-y-4">
              {clubNotice && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#B91C1C]">
                  <span>{clubNotice}</span>
                  <button
                    type="button"
                    onClick={() => setClubNotice("")}
                    className="font-bold hover:underline shrink-0"
                  >
                    Dismiss
                  </button>
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-[#0A0E1A] mb-1.5">Guild Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Graph Masters & DP Coders"
                  value={newClubName}
                  onChange={(e) => setNewClubName(e.target.value)}
                  className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 py-2 text-xs text-[#0A0E1A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#E5322D] focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0A0E1A] mb-1.5">
                  Target Domain / Category *
                </label>
                <select
                  value={newClubCategory}
                  onChange={(e) => setNewClubCategory(e.target.value)}
                  className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs text-[#0A0E1A] focus:outline-none focus:border-[#E5322D]"
                >
                  <option value="Placement & SDE">Placement &amp; SDE Interview Prep</option>
                  <option value="Beginner Friendly">Beginner Friendly (0 - 1200 Rating)</option>
                  <option value="Competitive Programming">Competitive Programming &amp; Duels</option>
                  <option value="System Design">Distributed Systems &amp; Backend</option>
                  <option value="Full Stack">Full Stack &amp; Production Web</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0A0E1A] mb-1.5">
                  Description &amp; Mission *
                </label>
                <textarea
                  required
                  rows={2}
                  placeholder="What will your squad practice, discuss, or compete in?"
                  value={newClubDesc}
                  onChange={(e) => setNewClubDesc(e.target.value)}
                  className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 py-2 text-xs text-[#0A0E1A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#E5322D] focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0A0E1A] mb-1.5">
                  Initial Curriculum / Roadmap
                </label>
                <input
                  type="text"
                  placeholder="e.g. 30 Days of Dynamic Programming & Trees"
                  value={newClubRoadmap}
                  onChange={(e) => setNewClubRoadmap(e.target.value)}
                  className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 py-2 text-xs text-[#0A0E1A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#E5322D] focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0A0E1A] mb-1.5">
                  Guild Visibility
                </label>
                <select
                  value={newClubVisibility}
                  onChange={(e) => setNewClubVisibility(e.target.value)}
                  className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs text-[#0A0E1A] focus:outline-none focus:border-[#E5322D]"
                >
                  <option value="PUBLIC">Public (Open to all Knights)</option>
                  <option value="PRIVATE">Private (Invite / Approval required)</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  disabled={creating}
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-xl border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#0A0E1A] hover:bg-[#F8FAFC]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating || !newClubName.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#E5322D] px-5 py-2 text-xs font-semibold text-white hover:bg-[#D32F2F] disabled:opacity-50"
                >
                  <Plus size={14} />
                  {creating ? "Creating..." : "Launch Guild"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
