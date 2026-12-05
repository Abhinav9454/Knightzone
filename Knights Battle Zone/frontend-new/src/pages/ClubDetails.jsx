import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Send,
  Check,
  UserPlus,
  AlertCircle,
  Zap,
  Flame,
  Sword,
  Target,
  Compass,
  FileText,
  ExternalLink,
  CheckSquare,
  Square,
  MessageSquare,
  Trophy,
  Trash2,
  VolumeX,
} from "lucide-react";
import { clubsApi } from "../services/api";
import { toLocalDateTimeIso } from "../utils/dateUtils";
import { wsClient } from "../services/wsClient";
import { useAuth } from "../context/AuthContext";

export default function ClubDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();

  const [club, setClub] = useState(null);
  const [posts, setPosts] = useState([]);
  const [messages, setMessages] = useState([]);
  const [rankings, setRankings] = useState([]);
  const [curriculum, setCurriculum] = useState([]);
  const [activeTab, setActiveTab] = useState("roadmap"); // "roadmap" | "discussions" | "chat" | "resources" | "rankings"
  const [discussionCategory, setDiscussionCategory] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // New post form
  const [postTitle, setPostTitle] = useState("");
  const [postCategory, setPostCategory] = useState("Doubt / Help Needed");
  const [postContent, setPostContent] = useState("");
  const [resourceBanner, setResourceBanner] = useState("");
  const [actionError, setActionError] = useState("");
  const [posting, setPosting] = useState(false);
  const [joining, setJoining] = useState(false);

  // New chat message
  const [chatInput, setChatInput] = useState("");
  const [sendingMsg, setSendingMsg] = useState(false);
  const chatScrollRef = useRef(null);

  // Guild Typing & Coding Challenges
  const [challenges, setChallenges] = useState([]);
  const [newChallengeTitle, setNewChallengeTitle] = useState("");
  const [newChallengeDesc, setNewChallengeDesc] = useState("");
  const [newChallengeFreq, setNewChallengeFreq] = useState("WEEKLY");
  const [creatingChallenge, setCreatingChallenge] = useState(false);
  const [attemptWpm, setAttemptWpm] = useState(65);
  const [attemptAccuracy, setAttemptAccuracy] = useState(96);
  const [submittingAttemptId, setSubmittingAttemptId] = useState(null);
  const [challengeFeedback, setChallengeFeedback] = useState("");

  const loadClubData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const clubRes = await clubsApi.getById(id);
      if (!clubRes || !clubRes.name) {
        setClub(null);
        setError("Guild not found or unavailable.");
        return;
      }

      setClub(clubRes);
      const baseCurriculum = Array.isArray(clubRes.curriculum) ? clubRes.curriculum : [];
      try {
        const saved = localStorage.getItem(`kbz_curriculum_${id}`);
        if (saved) {
          const parsed = JSON.parse(saved);
          const completedIds = new Set();
          if (Array.isArray(parsed)) {
            parsed.forEach((w) =>
              (w.topics || []).forEach((t) => {
                if (t.completed) completedIds.add(t.id);
              })
            );
          }
          setCurriculum(
            baseCurriculum.map((w) => ({
              ...w,
              topics: (w.topics || []).map((t) => ({
                ...t,
                completed: completedIds.has(t.id) ? true : Boolean(t.completed),
              })),
            }))
          );
        } else {
          setCurriculum(baseCurriculum);
        }
      } catch {
        setCurriculum(baseCurriculum);
      }

      // Load sub-resources
      try {
        const [postsRes, rankingsRes, msgsRes, challengesRes] = await Promise.all([
          clubsApi.getPosts(id),
          clubsApi.getRankings(id),
          clubsApi.getMessages(id),
          clubsApi.getChallenges(id).catch(() => []),
        ]);
        setPosts(Array.isArray(postsRes) ? postsRes : []);
        setRankings(Array.isArray(rankingsRes) ? rankingsRes : []);
        setMessages(Array.isArray(msgsRes) ? msgsRes : []);
        setChallenges(Array.isArray(challengesRes) ? challengesRes : []);
      } catch {
        setPosts([]);
        setRankings([]);
        setMessages([]);
        setChallenges([]);
      }
    } catch (err) {
      console.error("Failed to load club details:", err);
      setError("Failed to load club details.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadClubData();
    }, 0);
    return () => clearTimeout(t);
  }, [loadClubData]);

  useEffect(() => {
    if (!isAuthenticated || !id) return;
    const unsubChat = wsClient.subscribe(`/topic/clubs/${id}/chat`, (incoming) => {
      if (!incoming || !incoming.id) return;
      setMessages((prev) =>
        prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
      );
    });
    const unsubUpdates = wsClient.subscribe(`/topic/clubs/${id}/updates`, () => {
      Promise.all([clubsApi.getPosts(id), clubsApi.getRankings(id)])
        .then(([postsRes, rankingsRes]) => {
          if (Array.isArray(postsRes)) setPosts(postsRes);
          if (Array.isArray(rankingsRes)) setRankings(rankingsRes);
        })
        .catch(() => null);
    });
    return () => {
      unsubChat();
      unsubUpdates();
    };
  }, [id, isAuthenticated]);

  useEffect(() => {
    if (activeTab === "chat" && chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, activeTab]);

  const handleToggleTopic = (weekIndex, topicId) => {
    setCurriculum((prev) => {
      const updated = prev.map((w, wIdx) => {
        if (wIdx !== weekIndex) return w;
        return {
          ...w,
          topics: w.topics.map((t) =>
            t.id === topicId ? { ...t, completed: !t.completed } : t
          ),
        };
      });

      try {
        localStorage.setItem(`kbz_curriculum_${id}`, JSON.stringify(updated));
      } catch (e) {
        console.warn("Curriculum storage write error:", e);
      }
      return updated;
    });
  };

  const handleCreateChallenge = async (e) => {
    e.preventDefault();
    if (!newChallengeTitle.trim()) return;
    if (!isAuthenticated) {
      navigate("/login", { state: { from: `/clubs/${id}` } });
      return;
    }
    try {
      setCreatingChallenge(true);
      setActionError("");
      setChallengeFeedback("");
      const now = Date.now();
      const durationMs = newChallengeFreq === "MONTHLY" ? 30 * 86400000 : 7 * 86400000;
      const created = await clubsApi.createChallenge(id, {
        title: newChallengeTitle.trim(),
        description: newChallengeDesc.trim(),
        frequency: newChallengeFreq,
        startsAt: toLocalDateTimeIso(now),
        endsAt: toLocalDateTimeIso(now + durationMs),
      });
      setChallenges((prev) => (created ? [created, ...prev] : prev));
      setNewChallengeTitle("");
      setNewChallengeDesc("");
      setChallengeFeedback("Club challenge created and published to guild members!");
    } catch (err) {
      setActionError(err?.response?.data?.message || "Failed to create guild challenge.");
    } finally {
      setCreatingChallenge(false);
    }
  };

  const handleSubmitAttempt = async (challengeId) => {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: `/clubs/${id}` } });
      return;
    }
    try {
      setSubmittingAttemptId(challengeId);
      setActionError("");
      setChallengeFeedback("");
      const updatedRank = await clubsApi.submitChallengeAttempt(id, challengeId, {
        wpm: Number(attemptWpm),
        accuracy: Number(attemptAccuracy),
      });
      setChallengeFeedback(
        `Attempt recorded! Updated club rank: #${updatedRank?.rank ?? "—"} (${updatedRank?.problemsSolved ?? 0} sprints).`
      );
      const refreshed = await clubsApi.getRankings(id).catch(() => null);
      if (Array.isArray(refreshed)) setRankings(refreshed);
    } catch (err) {
      setActionError(err?.response?.data?.message || "Could not submit challenge attempt.");
    } finally {
      setSubmittingAttemptId(null);
    }
  };

  const handleToggleJoin = async () => {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: `/clubs/${id}` } });
      return;
    }

    try {
      setJoining(true);
      setActionError("");
      const willJoin = !club.joined;

      if (willJoin) {
        await clubsApi.join(id);
      } else {
        await clubsApi.leave(id);
      }

      setClub((prev) => ({
        ...prev,
        joined: willJoin,
        memberCount: willJoin
          ? (prev.memberCount || 0) + 1
          : Math.max(0, (prev.memberCount || 1) - 1),
      }));
    } catch (apiErr) {
      setActionError(apiErr?.response?.data?.message || "Failed to update guild membership.");
    } finally {
      setJoining(false);
    }
  };

  const handleCreatePost = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      navigate("/login", { state: { from: `/clubs/${id}` } });
      return;
    }
    if (!postTitle.trim() || !postContent.trim()) return;

    try {
      setPosting(true);
      setActionError("");
      const saved = await clubsApi.createPost(id, {
        category: postCategory,
        title: postTitle.trim(),
        content: postContent.trim(),
      });
      const newPostObj = saved && saved.id
        ? saved
        : {
            id: Date.now(),
            category: postCategory,
            title: postTitle.trim(),
            content: postContent.trim(),
            authorName: user?.name || "Knight User",
            createdAt: new Date().toISOString(),
            likesCount: 0,
          };

      setPosts((prev) => [newPostObj, ...prev]);
      setPostTitle("");
      setPostContent("");
    } catch (apiErr) {
      setActionError(apiErr?.response?.data?.message || "Failed to publish post.");
    } finally {
      setPosting(false);
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!chatInput.trim()) return;

    if (!isAuthenticated) {
      navigate("/login", { state: { from: `/clubs/${id}` } });
      return;
    }

    try {
      setSendingMsg(true);
      setActionError("");
      const saved = await clubsApi.createMessage(id, {
        message: chatInput.trim(),
      });
      const newMsg = saved && saved.id
        ? saved
        : {
            id: Date.now(),
            senderId: user?.id,
            senderName: user?.name || "Knight Member",
            message: chatInput.trim(),
            content: chatInput.trim(),
            sentAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          };

      setMessages((prev) =>
        newMsg?.id && prev.some((m) => m.id === newMsg.id) ? prev : [...prev, newMsg]
      );
      setChatInput("");
    } catch (msgErr) {
      setActionError(msgErr?.response?.data?.message || "Failed to send message.");
    } finally {
      setSendingMsg(false);
    }
  };

  const canModerate = club?.myRole === "OWNER" || club?.myRole === "MODERATOR";

  const handleDeletePost = async (postId) => {
    try {
      setActionError("");
      await clubsApi.deletePost(id, postId);
      setPosts((prev) => prev.filter((p) => p.id !== postId));
    } catch (err) {
      setActionError(err?.response?.data?.message || "Failed to delete post.");
    }
  };

  const handleDeleteMessage = async (messageId) => {
    try {
      setActionError("");
      await clubsApi.deleteMessage(id, messageId);
      setMessages((prev) => prev.filter((m) => m.id !== messageId));
    } catch (err) {
      setActionError(err?.response?.data?.message || "Failed to delete message.");
    }
  };

  const handleMuteMember = async (memberUserId, memberLabel) => {
    if (!memberUserId) return;
    try {
      setActionError("");
      await clubsApi.muteMember(id, memberUserId, 60);
      setChallengeFeedback(`Muted ${memberLabel || `Knight #${memberUserId}`} for 60 minutes.`);
    } catch (err) {
      setActionError(err?.response?.data?.message || "Failed to mute member.");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F5F8] flex flex-col items-center justify-center gap-3">
        <div className="h-9 w-9 animate-spin rounded-full border-3 border-[#E5322D] border-t-transparent" />
        <p className="text-sm font-semibold text-[#5A6478]">Loading guild hub...</p>
      </div>
    );
  }

  if (error || !club) {
    return (
      <div className="min-h-screen bg-[#F4F5F8] flex items-center justify-center px-4">
        <div className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-8 text-center shadow-sm">
          <AlertCircle className="mx-auto h-11 w-11 text-[#E5322D] mb-3" />
          <h3 className="font-heading text-lg font-bold text-[#0A0E1A]">Guild Not Found</h3>
          <p className="text-xs text-[#5A6478] mt-2 mb-6">
            The club you are looking for does not exist or has been moved.
          </p>
          <button
            type="button"
            onClick={() => navigate("/clubs")}
            className="w-full rounded-xl bg-[#E5322D] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#D32F2F] transition"
          >
            Back to All Clubs
          </button>
        </div>
      </div>
    );
  }

  const todayProb = club.todayChallenge || null;

  const filteredPosts = posts.filter((p) => {
    if (discussionCategory === "ALL") return true;
    return p.category === discussionCategory;
  });

  return (
    <div className="min-h-screen bg-[#F4F5F8] text-[#0A0E1A] pb-16">
      {/* Header */}
      <div className="border-b border-[#E5E7EB] bg-white py-8 px-4 sm:px-8">
        <div className="max-w-5xl mx-auto">
          <button
            type="button"
            onClick={() => navigate("/clubs")}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5A6478] hover:text-[#E5322D] mb-4 transition"
          >
            <ArrowLeft size={14} /> Back to Clubs
          </button>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold uppercase tracking-wider text-[#2563EB] bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full">
                  {club.category || "Placement & SDE"}
                </span>

                <span className="text-xs font-semibold text-[#5A6478]">
                  {club.memberCount || 1} Active Knights
                </span>

                {club.streakDays && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#B45309] bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                    <Flame size={12} className="text-[#D97706]" />
                    {club.streakDays}d Streak
                  </span>
                )}
              </div>

              <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#0A0E1A]">
                {club.name}
              </h1>
              <p className="mt-1.5 text-sm text-[#5A6478] max-w-xl leading-relaxed">
                {club.description}
              </p>

              {club.lead && (
                <p className="mt-2 text-xs text-[#5A6478]">
                  Guild Mentor / Lead: <strong className="text-[#0A0E1A]">{club.lead}</strong>
                </p>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <button
                type="button"
                onClick={() => navigate("/arena")}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-4 py-2.5 text-xs font-semibold text-[#0A0E1A] hover:border-[#E5322D] hover:text-[#E5322D] transition"
              >
                <Sword size={14} className="text-[#E5322D]" />
                Spar With Squad
              </button>

              <button
                type="button"
                disabled={joining}
                onClick={handleToggleJoin}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-semibold transition ${
                  club.joined
                    ? "bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]"
                    : "bg-[#E5322D] text-white hover:bg-[#D32F2F]"
                }`}
              >
                {club.joined ? (
                  <>
                    <Check size={14} /> Member
                  </>
                ) : (
                  <>
                    <UserPlus size={14} /> Join Guild
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-1.5 bg-[#F8FAFC] border border-[#E5E7EB] p-1 rounded-xl w-fit">
            {[
              { id: "roadmap", label: "Curriculum & Challenge", icon: Compass },
              { id: "challenges", label: `Guild Challenges (${challenges.length})`, icon: Target },
              { id: "discussions", label: `Peer Doubts (${posts.length})`, icon: MessageSquare },
              { id: "chat", label: `Squad Stream (${messages.length})`, icon: Zap },
              { id: "resources", label: `Resources (${Array.isArray(club?.resources) ? club.resources.length : 0})`, icon: FileText },
              { id: "rankings", label: "Leaderboard", icon: Trophy },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition ${
                    activeTab === t.id
                      ? "bg-[#E5322D] text-white shadow-2xs"
                      : "text-[#5A6478] hover:text-[#0A0E1A]"
                  }`}
                >
                  <Icon size={13} />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Tab Content */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 mt-8">
        {actionError && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs font-medium text-[#B91C1C]">
            <span>{actionError}</span>
            <button type="button" onClick={() => setActionError("")} className="font-bold hover:underline">
              Dismiss
            </button>
          </div>
        )}
        {activeTab === "roadmap" && (
          <div className="space-y-6">
            {todayProb ? (
              <div className="rounded-2xl border border-[#FECACA] bg-white p-6 shadow-2xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-[#E5322D] bg-[#FEF2F2] border border-[#FECACA] px-3 py-1 rounded-full mb-2">
                      <Target size={12} />
                      Today&apos;s Curated Squad Problem
                    </span>
                    <h3 className="font-heading text-xl font-bold text-[#0A0E1A]">{todayProb.title}</h3>
                    <p className="text-xs text-[#5A6478] mt-1">
                      Complete today to advance the squad&apos;s accountability streak.
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-bold text-[#B45309]">
                      {todayProb.difficulty}
                    </span>
                    {todayProb.problemId ? (
                      <button
                        type="button"
                        onClick={() => navigate(`/problems/${todayProb.problemId}`)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#E5322D] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#D32F2F] transition shadow-sm"
                      >
                        Solve Now <ArrowRight size={14} />
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-5 text-xs text-[#5A6478]">
                No squad challenge scheduled for today yet. Explore the guild roadmap below.
              </div>
            )}

            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-2xs">
              <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-4 mb-6">
                <div>
                  <h3 className="font-heading text-lg font-bold text-[#0A0E1A]">
                    Guild Learning Roadmap &amp; Progress
                  </h3>
                  <p className="text-xs text-[#5A6478] mt-0.5">
                    Interactive checklist: mark topics completed as you practice them.
                  </p>
                </div>
                <span className="text-xs font-mono font-bold text-[#065F46] bg-[#ECFDF5] px-3 py-1 rounded-full border border-[#A7F3D0]">
                  4-Week Track
                </span>
              </div>

              <div className="space-y-5">
                {curriculum.map((week, wIdx) => (
                  <div key={week.week} className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-4">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-mono font-bold uppercase text-[#E5322D]">
                        {week.week}: {week.title}
                      </span>
                      <span className="text-[11px] font-mono font-semibold text-[#5A6478]">
                        {week.topics.filter((t) => t.completed).length} / {week.topics.length} done
                      </span>
                    </div>

                    <div className="space-y-2">
                      {week.topics.map((top) => (
                        <div
                          key={top.id}
                          onClick={() => handleToggleTopic(wIdx, top.id)}
                          className="flex items-center justify-between rounded-xl bg-white p-3 border border-[#E5E7EB] text-xs cursor-pointer hover:border-[#E5322D] transition"
                        >
                          <span className={`font-semibold ${top.completed ? "line-through text-[#94A3B8]" : "text-[#0A0E1A]"}`}>
                            {top.title}
                          </span>
                          <span className={top.completed ? "text-[#059669]" : "text-[#CBD5E1]"}>
                            {top.completed ? <CheckSquare size={16} /> : <Square size={16} />}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === "discussions" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-mono font-bold text-[#5A6478] uppercase tracking-wider mr-1">
                Filter:
              </span>
              {["ALL", "Doubt / Help Needed", "Editorial & Proof", "Interview Experience"].map((f) => (
                <button
                  type="button"
                  key={f}
                  onClick={() => setDiscussionCategory(f)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                    discussionCategory === f
                      ? "bg-[#E5322D] text-white"
                      : "bg-white border border-[#E5E7EB] text-[#5A6478] hover:text-[#0A0E1A]"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            {isAuthenticated ? (
              <form
                onSubmit={handleCreatePost}
                className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-2xs"
              >
                <h3 className="font-heading text-sm font-bold text-[#0A0E1A] mb-3">
                  Ask a Doubt or Share an Editorial
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
                  <input
                    type="text"
                    required
                    placeholder="Question title (e.g. Invariant in Tree DP...)"
                    value={postTitle}
                    onChange={(e) => setPostTitle(e.target.value)}
                    className="sm:col-span-2 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 py-2 text-xs text-[#0A0E1A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#E5322D] focus:bg-white"
                  />

                  <select
                    value={postCategory}
                    onChange={(e) => setPostCategory(e.target.value)}
                    className="rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs text-[#0A0E1A] focus:outline-none focus:border-[#E5322D]"
                  >
                    <option value="Doubt / Help Needed">Doubt / Help Needed</option>
                    <option value="Editorial & Proof">Editorial &amp; Proof</option>
                    <option value="Interview Experience">Interview Experience</option>
                  </select>
                </div>

                <textarea
                  required
                  rows={3}
                  placeholder="Paste your approach, code snippet, or where you are stuck..."
                  value={postContent}
                  onChange={(e) => setPostContent(e.target.value)}
                  className="w-full mb-3 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 py-2 text-xs text-[#0A0E1A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#E5322D] focus:bg-white"
                />

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={posting || !postTitle.trim() || !postContent.trim()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#E5322D] px-5 py-2 text-xs font-semibold text-white hover:bg-[#D32F2F] disabled:opacity-50 transition"
                  >
                    <Send size={13} />
                    {posting ? "Publishing..." : "Publish to Guild"}
                  </button>
                </div>
              </form>
            ) : (
              <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-4 text-center text-xs text-[#5A6478]">
                <Link to="/login" className="text-[#E5322D] font-semibold underline">
                  Sign in
                </Link>{" "}
                to ask doubts and participate in peer code reviews.
              </div>
            )}

            <div className="space-y-3">
              {filteredPosts.map((post) => (
                <div
                  key={post.id}
                  className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-[#FEF2F2] border border-[#FECACA] px-2.5 py-0.5 text-[10px] font-bold text-[#E5322D] uppercase">
                        {post.category || "General"}
                      </span>
                      <span className="text-xs font-bold text-[#0A0E1A]">
                        {post.authorName || "Guild Member"}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono text-[#5A6478]">
                        {post.createdAt ? new Date(post.createdAt).toLocaleDateString() : "Recently"}
                      </span>
                      {isAuthenticated &&
                        canModerate &&
                        post.authorId &&
                        Number(post.authorId) !== Number(user?.id) && (
                          <button
                            type="button"
                            onClick={() => handleMuteMember(post.authorId, post.authorName)}
                            title="Mute member for 60m"
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-[#B45309] hover:bg-amber-100 transition"
                          >
                            <VolumeX size={11} />
                            Mute
                          </button>
                        )}
                      {isAuthenticated &&
                        (canModerate || (post.authorId && Number(post.authorId) === Number(user?.id))) && (
                          <button
                            type="button"
                            onClick={() => handleDeletePost(post.id)}
                            title="Delete post"
                            className="inline-flex items-center gap-1 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 text-[10px] font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] transition"
                          >
                            <Trash2 size={11} />
                            Delete
                          </button>
                        )}
                    </div>
                  </div>

                  <h4 className="font-heading text-base font-bold text-[#0A0E1A]">{post.title}</h4>
                  <p className="mt-1.5 text-xs text-[#5A6478] leading-relaxed whitespace-pre-wrap">
                    {post.content}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === "chat" && (
          <div className="rounded-2xl border border-[#E5E7EB] bg-white shadow-2xs overflow-hidden flex flex-col h-[520px]">
            <div className="p-4 border-b border-[#E5E7EB] bg-[#F8FAFC] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#059669]" />
                <span className="font-heading text-xs font-bold text-[#0A0E1A]">
                  {club.name} · Live Squad Stream
                </span>
              </div>
              <span className="text-[11px] font-mono text-[#5A6478]">
                {club.memberCount || 1} members active
              </span>
            </div>

            <div ref={chatScrollRef} className="flex-1 p-5 overflow-y-auto space-y-3 bg-[#F4F5F8]">
              {messages.map((msg) => (
                <div key={msg.id} className="flex flex-col">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-bold text-[#E5322D]">{msg.senderName}</span>
                    <span className="text-[10px] font-mono text-[#5A6478]">
                      {msg.sentAt || (msg.createdAt ? new Date(msg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "")}
                    </span>
                    {isAuthenticated &&
                      canModerate &&
                      msg.senderId &&
                      Number(msg.senderId) !== Number(user?.id) && (
                        <button
                          type="button"
                          onClick={() => handleMuteMember(msg.senderId, msg.senderName)}
                          title="Mute member 60m"
                          className="text-[10px] font-semibold text-[#B45309] hover:underline inline-flex items-center gap-0.5"
                        >
                          <VolumeX size={10} /> Mute
                        </button>
                      )}
                    {isAuthenticated &&
                      (canModerate || (msg.senderId && Number(msg.senderId) === Number(user?.id))) && (
                        <button
                          type="button"
                          onClick={() => handleDeleteMessage(msg.id)}
                          title="Delete message"
                          className="text-[10px] font-semibold text-[#B91C1C] hover:underline inline-flex items-center gap-0.5"
                        >
                          <Trash2 size={10} /> Delete
                        </button>
                      )}
                  </div>
                  <div className="inline-block max-w-lg rounded-2xl border border-[#E5E7EB] bg-white p-3 text-xs text-[#0A0E1A] shadow-2xs leading-relaxed">
                    {msg.content || msg.message}
                  </div>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleSendMessage}
              className="p-3 border-t border-[#E5E7EB] bg-white flex items-center gap-2"
            >
              <input
                type="text"
                placeholder={
                  isAuthenticated
                    ? "Ask a quick question or chat with squad..."
                    : "Login to participate in squad chat..."
                }
                disabled={!isAuthenticated || sendingMsg}
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                className="flex-1 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 py-2 text-xs text-[#0A0E1A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#E5322D] focus:bg-white disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={!isAuthenticated || sendingMsg || !chatInput.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#E5322D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#D32F2F] disabled:opacity-50 transition"
              >
                <Send size={13} />
                Send
              </button>
            </form>
          </div>
        )}

        {activeTab === "resources" && (
          <div className="space-y-4">
            <div className="mb-2">
              <h3 className="font-heading text-base font-bold text-[#0A0E1A]">
                Guild Resource Vault &amp; Cheatsheets
              </h3>
              <p className="text-xs text-[#5A6478] mt-0.5">
                Curated sheets, interview pattern checklists, and reference guides.
              </p>
            </div>

            {resourceBanner && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-2.5 text-xs font-medium text-[#065F46]">
                <span>{resourceBanner}</span>
                <button
                  type="button"
                  onClick={() => setResourceBanner("")}
                  className="font-bold hover:underline shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(!Array.isArray(club?.resources) || club.resources.length === 0) ? (
                <div className="md:col-span-2 rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center text-xs text-[#5A6478]">
                  No study sheets or resources published for this guild yet.
                </div>
              ) : (
                club.resources.map((res) => (
                  <div
                    key={res.id}
                    className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-2xs transition hover:border-[#E5322D]"
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[10px] font-bold uppercase text-[#7E22CE] bg-purple-50 border border-purple-200 px-2.5 py-0.5 rounded-full">
                        {res.category}
                      </span>
                      <span className="text-xs font-mono font-semibold text-[#059669]">{res.format}</span>
                    </div>

                    <h4 className="font-heading text-sm font-bold text-[#0A0E1A]">{res.title}</h4>
                    <p className="text-xs text-[#5A6478] mt-1.5 leading-relaxed">{res.description}</p>

                    <div className="mt-4 pt-3 border-t border-[#E5E7EB] flex items-center justify-between">
                      <span className="text-[11px] font-medium text-[#5A6478]">Verified by Guild Lead</span>
                      <button
                        type="button"
                        onClick={() => {
                          if (res.url) {
                            window.open(res.url, "_blank", "noopener,noreferrer");
                          } else {
                            setResourceBanner(`Accessing "${res.title}". Document unlocked for guild members.`);
                          }
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#E5322D] hover:underline"
                      >
                        Open Sheet <ExternalLink size={12} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === "challenges" && (
          <div className="space-y-6">
            {challengeFeedback && (
              <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-xs font-semibold text-[#065F46]">
                {challengeFeedback}
              </div>
            )}

            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-2xs">
              <h3 className="font-heading text-base font-bold text-[#0A0E1A] mb-3">
                Launch a Squad Sprint Challenge
              </h3>
              <form onSubmit={handleCreateChallenge} className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                <input
                  type="text"
                  required
                  value={newChallengeTitle}
                  onChange={(e) => setNewChallengeTitle(e.target.value)}
                  placeholder="Challenge title (e.g. DP Speed Drill)"
                  className="md:col-span-2 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 py-2.5 text-[#0A0E1A] focus:border-[#E5322D] focus:bg-white focus:outline-none"
                />
                <select
                  value={newChallengeFreq}
                  onChange={(e) => setNewChallengeFreq(e.target.value)}
                  className="rounded-xl border border-[#E5E7EB] bg-white px-3 py-2.5 text-[#0A0E1A] focus:border-[#E5322D] focus:outline-none"
                >
                  <option value="WEEKLY">Weekly Challenge</option>
                  <option value="MONTHLY">Monthly Challenge</option>
                </select>
                <button
                  type="submit"
                  disabled={creatingChallenge}
                  className="rounded-xl bg-[#E5322D] px-4 py-2.5 font-semibold text-white hover:bg-[#D32F2F] disabled:opacity-50 transition"
                >
                  {creatingChallenge ? "Creating..." : "Create Challenge"}
                </button>
                <input
                  type="text"
                  value={newChallengeDesc}
                  onChange={(e) => setNewChallengeDesc(e.target.value)}
                  placeholder="Optional instructions or focus topics..."
                  className="md:col-span-4 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 py-2 text-[#0A0E1A] focus:border-[#E5322D] focus:bg-white focus:outline-none"
                />
              </form>
            </div>

            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-2xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <h3 className="font-heading text-base font-bold text-[#0A0E1A]">
                  Active Squad Challenges ({challenges.length})
                </h3>
                <div className="flex items-center gap-2 text-xs">
                  <label className="text-[#5A6478]">
                    WPM:
                    <input
                      type="number"
                      min={1}
                      max={400}
                      value={attemptWpm}
                      onChange={(e) => setAttemptWpm(e.target.value)}
                      className="ml-1.5 w-16 rounded-lg border border-[#E5E7EB] px-2 py-1 font-mono text-[#0A0E1A]"
                    />
                  </label>
                  <label className="text-[#5A6478]">
                    Accuracy %:
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={attemptAccuracy}
                      onChange={(e) => setAttemptAccuracy(e.target.value)}
                      className="ml-1.5 w-16 rounded-lg border border-[#E5E7EB] px-2 py-1 font-mono text-[#0A0E1A]"
                    />
                  </label>
                </div>
              </div>

              {challenges.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#5A6478]">
                  No club challenges created yet. Start one above for your squad.
                </p>
              ) : (
                <div className="space-y-3">
                  {challenges.map((ch) => (
                    <div
                      key={ch.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-4"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#0A0E1A]">{ch.title}</span>
                          <span className="rounded-full border border-[#E5E7EB] bg-white px-2 py-0.5 text-[10px] font-mono font-semibold text-[#5A6478]">
                            {ch.frequency} · {ch.status}
                          </span>
                        </div>
                        {ch.description && (
                          <p className="mt-1 text-xs text-[#5A6478]">{ch.description}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={submittingAttemptId === ch.id}
                        onClick={() => handleSubmitAttempt(ch.id)}
                        className="shrink-0 rounded-xl bg-[#0A0E1A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E5322D] disabled:opacity-50 transition"
                      >
                        {submittingAttemptId === ch.id ? "Submitting..." : "Log Attempt"}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "rankings" && (
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-2xs">
            <h3 className="font-heading text-base font-bold text-[#0A0E1A] mb-4">
              Guild Member Rankings &amp; Solved Sprints
            </h3>

            <div className="w-full overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E5E7EB] text-[#5A6478] font-mono uppercase text-[11px] tracking-wider">
                    <th className="pb-3 font-bold">Rank</th>
                    <th className="pb-3 font-bold">Knight Member</th>
                    <th className="pb-3 font-bold text-center">Contest Rating</th>
                    <th className="pb-3 font-bold text-center">Streak</th>
                    <th className="pb-3 font-bold text-right">Problems Solved</th>
                    {canModerate && <th className="pb-3 font-bold text-right">Moderation</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {rankings.map((r, i) => (
                    <tr key={r.userId || i} className="hover:bg-[#F8FAFC] transition">
                      <td className="py-3.5 font-mono font-bold text-[#E5322D]">#{r.rank || i + 1}</td>
                      <td className="py-3.5 font-semibold text-[#0A0E1A]">
                        {r.userName || r.username || `Knight_${r.userId}`}
                      </td>
                      <td className="py-3.5 text-center font-mono font-bold text-[#059669]">
                        {r.rating ?? Math.round(r.totalPoints || 0)}
                      </td>
                      <td className="py-3.5 text-center font-mono font-bold text-[#D97706]">
                        {r.streak ?? 0}d
                      </td>
                      <td className="py-3.5 text-right font-mono font-bold text-[#0A0E1A]">
                        {r.problemsSolved || 0}
                      </td>
                      {canModerate && (
                        <td className="py-3.5 text-right">
                          {r.userId && Number(r.userId) !== Number(user?.id) ? (
                            <button
                              type="button"
                              onClick={() => handleMuteMember(r.userId, r.userName || r.username)}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-[#B45309] hover:bg-amber-100 transition"
                            >
                              <VolumeX size={11} />
                              Mute 60m
                            </button>
                          ) : (
                            <span className="text-[11px] text-[#94A3B8]">—</span>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
