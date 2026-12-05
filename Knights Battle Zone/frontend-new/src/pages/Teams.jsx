import { useState, useEffect, useCallback } from "react";
import { Users, Plus, Trophy, UserPlus, Shield, RefreshCw, AlertCircle, CheckCircle2 } from "lucide-react";
import { teamsApi, profileApi } from "../services/api";
import { useAuth } from "../context/AuthContext";

export default function Teams() {
  const { user, isAuthenticated, isAdmin } = useAuth();
  const [teams, setTeams] = useState([]);
  const [peers, setPeers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newTeamName, setNewTeamName] = useState("");
  const [creating, setCreating] = useState(false);
  const [inviteSelection, setInviteSelection] = useState({});
  const [invitingTeamId, setInvitingTeamId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadTeamsData = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const [teamRows, peerRows] = await Promise.all([
        teamsApi.getAll().catch(() => []),
        isAuthenticated ? profileApi.getPeers().catch(() => []) : Promise.resolve([]),
      ]);
      setTeams(Array.isArray(teamRows) ? teamRows : []);
      setPeers(Array.isArray(peerRows) ? peerRows : []);
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to load squads & teams.");
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadTeamsData();
    }, 0);
    return () => clearTimeout(t);
  }, [loadTeamsData]);

  const handleCreateTeam = async (e) => {
    e.preventDefault();
    if (!newTeamName.trim()) return;
    try {
      setCreating(true);
      setError("");
      setNotice("");
      const created = await teamsApi.create({ name: newTeamName.trim() });
      setTeams((prev) => (created ? [created, ...prev] : prev));
      setNewTeamName("");
      setNotice(`Team "${created?.name || newTeamName.trim()}" created! You are the Team Captain.`);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not create team.");
    } finally {
      setCreating(false);
    }
  };

  const handleInviteMember = async (teamId) => {
    const selectedUserId = inviteSelection[teamId];
    if (!selectedUserId) return;
    try {
      setInvitingTeamId(teamId);
      setError("");
      setNotice("");
      await teamsApi.invite(teamId, Number(selectedUserId));
      setInviteSelection((prev) => ({ ...prev, [teamId]: "" }));
      setNotice("Member invited to team roster.");
      await loadTeamsData();
    } catch (err) {
      setError(err?.response?.data?.message || "Only team captains or admins can invite members.");
    } finally {
      setInvitingTeamId(null);
    }
  };

  return (
    <main className="min-h-screen bg-[#F4F5F8] px-4 py-8 text-[#0A0E1A] sm:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#E5E7EB] pb-6">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-blue-200 bg-blue-50 text-[#2563EB]">
              <Users size={22} />
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-0.5 text-[11px] font-mono font-bold uppercase tracking-wider text-[#2563EB]">
                Team Battle Rosters
              </span>
              <h1 className="font-heading mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0A0E1A]">
                Squads &amp; ICPC Teams
              </h1>
              <p className="mt-1 text-sm text-[#5A6478]">
                Form competitive coding squads, invite campus teammates, and track combined team contest scores.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={loadTeamsData}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#5A6478] hover:text-[#E5322D] transition w-fit"
          >
            <RefreshCw size={13} /> Refresh Rosters
          </button>
        </header>

        {notice && (
          <div className="flex items-center gap-2 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-xs font-semibold text-[#065F46]">
            <CheckCircle2 size={15} className="text-[#059669]" />
            <span>{notice}</span>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs font-semibold text-[#B91C1C]">
            <AlertCircle size={15} />
            <span>{error}</span>
          </div>
        )}

        {isAuthenticated && (
          <section className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-2xs">
            <h2 className="font-heading text-base font-bold text-[#0A0E1A] mb-3">Create a New Team</h2>
            <form onSubmit={handleCreateTeam} className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                required
                value={newTeamName}
                onChange={(e) => setNewTeamName(e.target.value)}
                placeholder="Enter team name (e.g. Knight Coders ICPC)"
                className="flex-1 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-4 py-2.5 text-xs text-[#0A0E1A] focus:border-[#E5322D] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={creating}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#E5322D] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#D32F2F] disabled:opacity-50 transition"
              >
                <Plus size={14} /> {creating ? "Creating..." : "Create Team"}
              </button>
            </form>
          </section>
        )}

        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {loading ? (
            <div className="md:col-span-2 rounded-2xl border border-[#E5E7EB] bg-white p-10 text-center text-xs text-[#5A6478]">
              Loading teams...
            </div>
          ) : teams.length === 0 ? (
            <div className="md:col-span-2 rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-12 text-center text-xs text-[#5A6478]">
              No teams registered yet. Create the first competitive squad above.
            </div>
          ) : (
            teams.map((team) => {
              const members = Array.isArray(team.members) ? team.members : [];
              const captain = members[0];
              const canInvite =
                isAdmin || (user?.id && captain && Number(captain.userId) === Number(user.id));

              return (
                <article
                  key={team.id}
                  className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-2xs flex flex-col justify-between space-y-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-heading text-lg font-bold text-[#0A0E1A]">{team.name}</h3>
                        <p className="text-xs text-[#5A6478] mt-0.5">
                          {members.length} member{members.length === 1 ? "" : "s"} · {team.contestsPlayed ?? 0} contests played
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1 font-mono text-xs font-bold text-[#065F46]">
                        <Trophy size={12} /> {team.score ?? 0} pts
                      </span>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      {members.map((m, idx) => (
                        <span
                          key={m.userId || idx}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#0A0E1A]"
                        >
                          {idx === 0 && <Shield size={11} className="text-[#E5322D]" />}
                          {m.name || `User #${m.userId}`}
                          <span className="text-[10px] font-mono text-[#5A6478]">({m.role})</span>
                        </span>
                      ))}
                    </div>
                  </div>

                  {canInvite && peers.length > 0 && (
                    <div className="pt-3 border-t border-[#E5E7EB] flex gap-2">
                      <select
                        value={inviteSelection[team.id] || ""}
                        onChange={(e) =>
                          setInviteSelection((prev) => ({ ...prev, [team.id]: e.target.value }))
                        }
                        className="flex-1 min-w-0 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-2 text-xs text-[#0A0E1A] focus:border-[#E5322D] focus:outline-none"
                      >
                        <option value="">Select peer to invite...</option>
                        {peers.map((peer) => (
                          <option key={peer.id} value={peer.id}>
                            {peer.name || peer.username} ({peer.college || "Knight"})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={!inviteSelection[team.id] || invitingTeamId === team.id}
                        onClick={() => handleInviteMember(team.id)}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#0A0E1A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#E5322D] disabled:opacity-40 transition shrink-0"
                      >
                        <UserPlus size={13} />
                        {invitingTeamId === team.id ? "Inviting..." : "Invite"}
                      </button>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </section>
      </div>
    </main>
  );
}
