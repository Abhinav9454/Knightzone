import { useState, useEffect, useCallback, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Shield,
  ShieldCheck,
  GraduationCap,
  MapPin,
  Globe,
  Calendar,
  Sparkles,
  Camera,
  Trash2,
  Copy,
  Check,
  Save,
  AlertCircle,
  CheckCircle2,
  Tag,
  Award,
  ExternalLink,
  Flame,
  Trophy,
  Lock,
  Eye,
  EyeOff,
  Code2,
  Gamepad2,
  TrendingUp,
  LogIn,
  UserPlus,
  Loader2,
  ArrowRight,
  RefreshCw,
  Plus,
  Link2,
} from "lucide-react";
import {
  profileApi,
  badgesApi,
  activityApi,
  trackerApi,
  dashboardApi,
  duelsApi,
  submissionsApi,
  streaksApi,
} from "../services/api";
import { useAuth } from "../context/AuthContext";
import { KnightCrest, RankBadge } from "../components/svg";

const GithubIcon = ({ className = "w-4 h-4" }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 24 24">
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
    />
  </svg>
);

const LinkedinIcon = ({ className = "w-4 h-4 text-blue-600" }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 24 24">
    <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.46 10.9h2.79v8.37H6.46v-8.37M7.86 6.88a1.45 1.45 0 1 0 0 2.9 1.45 1.45 0 0 0 0-2.9z" />
  </svg>
);

export default function Profile() {
  const navigate = useNavigate();
  const { user: authUser, isAdmin, isAuthenticated, updateUserData, logout } = useAuth();

  // Baseline state initialized with authUser to prevent empty screen flashes
  const [profile, setProfile] = useState(() => authUser || null);
  const [loading, setLoading] = useState(!authUser && isAuthenticated);
  const [, setError] = useState(null);
  const [activeTab, setActiveTab] = useState("overview"); // "overview" | "edit" | "security" | "settings"
  const [copiedId, setCopiedId] = useState(false);

  // Activity & Badges (Feature 7: Trophy Room)
  const [activityData, setActivityData] = useState([]);
  const [badges, setBadges] = useState([]);
  const [trophyFilter, setTrophyFilter] = useState("ALL");
  const [dashboardSummary, setDashboardSummary] = useState(null);
  const [duelStats, setDuelStats] = useState({ wins: 0, losses: 0, completed: 0 });
  const [submissionStats, setSubmissionStats] = useState({ total: 0, accepted: 0 });
  const [streakInfo, setStreakInfo] = useState(null);

  // Edit form state
  const [displayName, setDisplayName] = useState(authUser?.name || "");
  const [bio, setBio] = useState(authUser?.bio || "");
  const [college, setCollege] = useState(authUser?.college || "");
  const [department, setDepartment] = useState(authUser?.department || "");
  const [location, setLocation] = useState(authUser?.location || "");
  const [timezone, setTimezone] = useState(authUser?.timezone || "");
  const [githubUrl, setGithubUrl] = useState(authUser?.githubUrl || "");
  const [linkedinUrl, setLinkedinUrl] = useState(authUser?.linkedinUrl || "");
  const [twitterUrl, setTwitterUrl] = useState(authUser?.twitterUrl || "");
  const [portfolioUrl, setPortfolioUrl] = useState(authUser?.portfolioUrl || "");
  const [skills, setSkills] = useState(Array.isArray(authUser?.skills) ? authUser.skills : []);
  const [newSkill, setNewSkill] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState("");

  // Security (Password Change) state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [changingPass, setChangingPass] = useState(false);
  const [passSuccess, setPassSuccess] = useState(false);
  const [passError, setPassError] = useState("");

  // Settings State
  const [privacyEmail, setPrivacyEmail] = useState("private");
  const [privacyActivity, setPrivacyActivity] = useState("public");
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [pushNotifications, setPushNotifications] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSuccess, setSettingsSuccess] = useState(false);
  const [settingsError, setSettingsError] = useState("");

  // Avatar upload
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState("");
  const [confirmRemoveAvatar, setConfirmRemoveAvatar] = useState(false);

  // External Platform Tracker State
  const [trackerConnections, setTrackerConnections] = useState([]);
  const [trackerSummary, setTrackerSummary] = useState(null);
  const [syncingPlatform, setSyncingPlatform] = useState(null);
  const [showConnectModal, setShowConnectModal] = useState(false);

  // Recent Activity, Achievements & Account Deletion
  const [recentActivity, setRecentActivity] = useState([]);
  const [achievements, setAchievements] = useState([]);
  const [skillGapData, setSkillGapData] = useState(null);
  const [weeklyInsights, setWeeklyInsights] = useState(null);
  const [trackerReport, setTrackerReport] = useState(null);
  const [ratingHistory, setRatingHistory] = useState([]);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [connectPlatform, setConnectPlatform] = useState("LEETCODE");
  const [connectUsername, setConnectUsername] = useState("");
  const [connectToken, setConnectToken] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [connectError, setConnectError] = useState("");
  const [, setConnectSuccess] = useState("");

  const authUserId = authUser?.id;
  const loadInFlightRef = useRef(false);

  const loadProfile = useCallback(async () => {
    if (loadInFlightRef.current) return;
    loadInFlightRef.current = true;
    try {
      setLoading(true);
      setError(null);
      const data = await profileApi.getMe();
      if (data) {
        setProfile(data);
        updateUserData(data);

        // Populate edit form
        setDisplayName(data.name || "");
        setBio(data.bio || "");
        setCollege(data.college || "");
        setDepartment(data.department || "");
        setLocation(data.location || "");
        setTimezone(data.timezone || "");
        setGithubUrl(data.githubUrl || "");
        setLinkedinUrl(data.linkedinUrl || "");
        setTwitterUrl(data.twitterUrl || "");
        setPortfolioUrl(data.portfolioUrl || "");
        setSkills(Array.isArray(data.skills) ? data.skills : []);

        // Load activity calendar
        activityApi
          .getCalendar()
          .then((cal) => setActivityData(Array.isArray(cal) ? cal : []))
          .catch(() => null);

        // Load badges (merge user unlocked badges with full catalog)
        if (data.id) {
          Promise.allSettled([
            badgesApi.getUserBadges(data.id),
            badgesApi.getAll(),
          ])
            .then(([userRes, allRes]) => {
              const userBadges = userRes.status === "fulfilled" && Array.isArray(userRes.value) ? userRes.value : [];
              const catalog = allRes.status === "fulfilled" && Array.isArray(allRes.value) ? allRes.value : [];
              if (catalog.length === 0) {
                setBadges(userBadges);
                return;
              }
              const unlockedIds = new Set(userBadges.map((b) => b.id || b.code || b.name));
              const merged = catalog.map((b) => ({
                ...b,
                unlocked: unlockedIds.has(b.id || b.code || b.name),
              }));
              setBadges(merged);
            })
            .catch(() => null);
        }

        // Load tracker skill-gap & weekly insights
        trackerApi
          .getSkillGap("SDE")
          .then((gap) => setSkillGapData(gap || null))
          .catch(() => null);

        trackerApi
          .getWeeklyInsights()
          .then((wk) => setWeeklyInsights(wk || null))
          .catch(() => null);

        trackerApi
          .getReport()
          .then((rep) => setTrackerReport(rep || null))
          .catch(() => null);

        if (data.id) {
          profileApi
            .getRatingHistory(data.id)
            .then((hist) => setRatingHistory(Array.isArray(hist) ? hist : []))
            .catch(() => setRatingHistory([]));
        }

        // Load recent activity feed & account achievements
        profileApi
          .getActivity()
          .then((events) => setRecentActivity(Array.isArray(events) ? events : []))
          .catch(() => setRecentActivity([]));

        profileApi
          .getAchievements()
          .then((items) => setAchievements(Array.isArray(items) ? items : []))
          .catch(() => setAchievements([]));

        // Load settings
        profileApi
          .getSettings()
          .then((s) => {
            if (s) {
              const emailPriv = String(s.privacyEmail || "private").toLowerCase();
              const activityPriv = String(s.privacyActivity || "public").toLowerCase();
              setPrivacyEmail(emailPriv === "registered" ? "loggedin" : emailPriv);
              setPrivacyActivity(activityPriv === "anonymous" ? "private" : activityPriv);
              setEmailNotifications(s.emailNotifications ?? true);
              setPushNotifications(s.pushNotifications ?? true);
            }
          })
          .catch(() => null);

        // Load External Platform Tracker Connections & Summary
        trackerApi
          .getConnections()
          .then((conns) => setTrackerConnections(Array.isArray(conns) ? conns : []))
          .catch(() => null);

        trackerApi
          .getSummary()
          .then((sum) => setTrackerSummary(sum))
          .catch(() => null);

        dashboardApi
          .getSummary()
          .then((sum) => {
            if (sum) setDashboardSummary(sum);
          })
          .catch(() => null);

        duelsApi
          .getMyDuels()
          .then((duels) => {
            if (!Array.isArray(duels)) return;
            const myId = data.id || authUserId;
            const completed = duels.filter((d) => String(d.status || "").toUpperCase() === "COMPLETED");
            const wins = completed.filter((d) => d.winnerId != null && Number(d.winnerId) === Number(myId)).length;
            const losses = completed.filter((d) => d.winnerId != null && Number(d.winnerId) !== Number(myId)).length;
            setDuelStats({ wins, losses, completed: completed.length });
          })
          .catch(() => null);

        submissionsApi
          .getMySubmissions()
          .then((subs) => {
            if (!Array.isArray(subs)) return;
            const accepted = subs.filter((s) => String(s.status || "").toUpperCase() === "ACCEPTED").length;
            setSubmissionStats({ total: subs.length, accepted });
          })
          .catch(() => null);

        streaksApi
          .getMy()
          .then((s) => setStreakInfo(s))
          .catch(() => null);
      }
    } catch (err) {
      console.warn("Could not fetch remote profile:", err);
      if (!authUserId) {
        setError("Failed to load user profile. Please log in.");
      }
    } finally {
      loadInFlightRef.current = false;
      setLoading(false);
    }
  }, [authUserId, updateUserData]);

  useEffect(() => {
    if (isAuthenticated) {
      const t = setTimeout(() => {
        loadProfile();
      }, 0);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setLoading(false), 0);
    return () => clearTimeout(t);
  }, [isAuthenticated, loadProfile]);

  const handleConnectPlatform = async (e) => {
    e.preventDefault();
    if (!connectUsername.trim()) return;
    try {
      setConnecting(true);
      setConnectError("");
      setConnectSuccess("");
      await trackerApi.connectPlatform({
        platform: connectPlatform,
        username: connectUsername.trim(),
        accessToken: connectToken.trim() || undefined,
      });
      setConnectSuccess(`Successfully connected ${connectPlatform}!`);
      const conns = await trackerApi.getConnections().catch(() => []);
      setTrackerConnections(conns);
      setShowConnectModal(false);
      setConnectUsername("");
      setConnectToken("");
      // Trigger background sync
      handleSyncPlatform(connectPlatform);
    } catch (err) {
      setConnectError(err.response?.data?.message || `Failed to connect ${connectPlatform}`);
    } finally {
      setConnecting(false);
    }
  };

  const handleSyncPlatform = async (platformName) => {
    try {
      setSyncingPlatform(platformName);
      await trackerApi.syncPlatform(platformName);
      const conns = await trackerApi.getConnections().catch(() => []);
      setTrackerConnections(conns);
      const sum = await trackerApi.getSummary().catch(() => null);
      setTrackerSummary(sum);
    } catch (err) {
      console.warn("Tracker sync error:", err);
    } finally {
      setSyncingPlatform(null);
    }
  };

  const handleSyncAllPlatforms = async () => {
    try {
      setSyncingPlatform("ALL");
      await trackerApi.syncAll();
      const conns = await trackerApi.getConnections().catch(() => []);
      setTrackerConnections(conns);
      const sum = await trackerApi.getSummary().catch(() => null);
      setTrackerSummary(sum);
    } catch (err) {
      console.warn("Sync all error:", err);
    } finally {
      setSyncingPlatform(null);
    }
  };

  const handleCopyPublicId = () => {
    if (!profile?.publicUserId) return;
    navigator.clipboard.writeText(profile.publicUserId);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const handleAddSkill = (e) => {
    e.preventDefault();
    if (!newSkill.trim()) return;
    if (!skills.includes(newSkill.trim())) {
      setSkills([...skills, newSkill.trim()]);
    }
    setNewSkill("");
  };

  const handleRemoveSkill = (skillToRemove) => {
    setSkills(skills.filter((s) => s !== skillToRemove));
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      setSaveSuccess(false);

      const updated = await profileApi.updateProfile({
        displayName: displayName.trim(),
        bio: bio.trim(),
        college: college.trim(),
        department: department.trim(),
        location: location.trim(),
        timezone: timezone.trim(),
        githubUrl: githubUrl.trim(),
        linkedinUrl: linkedinUrl.trim(),
        twitterUrl: twitterUrl.trim(),
        portfolioUrl: portfolioUrl.trim(),
        skills: skills,
      });

      setProfile(updated);
      updateUserData({
        name: updated.name,
        college: updated.college,
        bio: updated.bio,
      });
      setSaveSuccess(true);
      setSaveError("");
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error("Failed to update profile:", err);
      setSaveError(err.response?.data?.message || "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      setAvatarError("File size exceeds 2MB limit. Please choose a smaller photo.");
      return;
    }

    try {
      setAvatarUploading(true);
      setAvatarError("");
      const formData = new FormData();
      formData.append("file", file);

      const updated = await profileApi.uploadAvatar(formData);
      setProfile(updated);
      updateUserData({ avatarUrl: updated.avatarUrl });
    } catch (err) {
      console.error("Failed to upload avatar:", err);
      setAvatarError(err.response?.data?.message || "Failed to upload avatar image.");
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setConfirmRemoveAvatar(false);
    try {
      setAvatarUploading(true);
      setAvatarError("");
      const updated = await profileApi.removeAvatar();
      setProfile(updated);
      updateUserData({ avatarUrl: null });
    } catch (err) {
      console.error("Failed to remove avatar:", err);
      setAvatarError("Failed to remove avatar.");
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPassError("");
    setPassSuccess(false);

    if (!currentPassword) {
      setPassError("Please enter your current password.");
      return;
    }
    if (newPassword.length < 6) {
      setPassError("New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPassError("New password and confirm password do not match.");
      return;
    }

    try {
      setChangingPass(true);
      await profileApi.changePassword({
        currentPassword,
        newPassword,
      });
      setPassSuccess(true);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setTimeout(() => setPassSuccess(false), 4000);
    } catch (err) {
      setPassError(err.response?.data?.message || "Current password is incorrect.");
    } finally {
      setChangingPass(false);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      setSavingSettings(true);
      setSettingsSuccess(false);
      await profileApi.updateSettings({
        privacyEmail,
        privacyActivity,
        emailNotifications,
        pushNotifications,
      });
      setSettingsSuccess(true);
      setSettingsError("");
      setTimeout(() => setSettingsSuccess(false), 3000);
    } catch (err) {
      console.error("Save settings error:", err);
      setSettingsError("Failed to update settings.");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleDeleteAccount = async (e) => {
    e.preventDefault();
    setDeleteError("");
    if (deleteConfirmText.trim().toUpperCase() !== "DELETE") {
      setDeleteError('Type "DELETE" to permanently delete or anonymize your account.');
      return;
    }
    try {
      setDeletingAccount(true);
      await profileApi.deleteAccount(deleteConfirmText.trim());
      logout();
      navigate("/");
    } catch (err) {
      setDeleteError(
        err?.response?.data?.message || "Failed to delete account. Please try again."
      );
    } finally {
      setDeletingAccount(false);
    }
  };

  // 1. Loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F5F8] flex flex-col items-center justify-center gap-3">
        <Loader2 className="h-10 w-10 animate-spin text-[#E5322D]" />
        <p className="text-sm font-semibold text-[#5A6478]">
          Loading Knight credentials...
        </p>
      </div>
    );
  }

  // 2. Unauthenticated Guard Screen
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#F4F5F8] text-[#0A0E1A] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#E5322D] mb-5">
            <KnightCrest className="h-10 w-10" />
          </div>

          <span className="inline-block rounded-full bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#B91C1C]">
            Authentication Required
          </span>

          <h2 className="mt-3 font-heading text-2xl font-extrabold text-[#0A0E1A]">
            Knight Credentials Vault
          </h2>

          <p className="mt-2 text-xs leading-5 text-[#5A6478]">
            Sign in to inspect your competitive rating, match history, unlocked honor badges, and manage your public Knight profile.
          </p>

          <div className="my-6 space-y-2 border-y border-gray-200 py-4 text-left text-xs font-semibold text-[#5A6478]">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 size={15} className="text-[#059669] shrink-0" />
              <span>Real-time Elo Rating &amp; League Tiers</span>
            </div>
            <div className="flex items-center gap-2.5">
              <CheckCircle2 size={15} className="text-[#059669] shrink-0" />
              <span>90-Day Activity &amp; Submission Heatmap</span>
            </div>
            <div className="flex items-center gap-2.5">
              <CheckCircle2 size={15} className="text-[#059669] shrink-0" />
              <span>Verified Tech Stack &amp; Academic Affiliation</span>
            </div>
            <div className="flex items-center gap-2.5">
              <CheckCircle2 size={15} className="text-[#059669] shrink-0" />
              <span>Placement Applications &amp; Resume Auditor</span>
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            <Link
              to="/login"
              className="flex items-center justify-center gap-2 rounded-xl bg-[#E5322D] px-5 py-3 text-xs font-bold text-white shadow-xs hover:bg-[#D32F2F] transition"
            >
              <LogIn size={15} />
              Sign In to Your Knight Account
            </Link>
            <Link
              to="/register"
              className="flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-5 py-3 text-xs font-semibold text-[#0A0E1A] hover:bg-gray-50 transition"
            >
              <UserPlus size={15} />
              Join the Order (Register)
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // 3. Authenticated Profile View
  const rating = dashboardSummary?.currentRating ?? profile?.rating ?? 1000;
  const ratingTier =
    rating >= 2100
      ? "Grandmaster Knight"
      : rating >= 1800
      ? "Master Knight"
      : rating >= 1500
      ? "Knight Commander"
      : rating >= 1300
      ? "Combatant"
      : "Initiate Knight";

  const totalSolved = dashboardSummary?.problemsSolved ?? profile?.problemsSolved ?? 0;
  const duelWinRate = duelStats.completed > 0 ? Math.round((duelStats.wins / duelStats.completed) * 100) : 0;
  const submissionPassRate =
    submissionStats.total > 0 ? Math.round((submissionStats.accepted / submissionStats.total) * 100) : 0;

  return (
    <div className="min-h-screen bg-[#F4F5F8] text-[#0A0E1A] pb-16">
      {/* ==================== HERO BANNER ==================== */}
      <div className="relative overflow-hidden border-b border-gray-200 bg-white pt-8 px-4 sm:px-8">
        <div className="absolute -right-8 -top-8 opacity-[0.04] pointer-events-none text-[#0A0E1A]">
          <KnightCrest className="w-80 h-80" />
        </div>

        <div className="max-w-5xl mx-auto">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
            {/* Avatar with live photo upload */}
            <div className="relative group shrink-0">
              {profile?.avatarUrl ? (
                <img
                  src={profile.avatarUrl}
                  alt={profile.name || "Knight"}
                  className="h-24 w-24 sm:h-28 sm:w-28 rounded-2xl object-cover border border-gray-200 shadow-xs bg-[#F8FAFC]"
                />
              ) : (
                <div className="flex h-24 w-24 sm:h-28 sm:w-28 items-center justify-center rounded-2xl bg-[#FEF2F2] font-extrabold text-4xl text-[#E5322D] border border-[#FECACA] shadow-xs">
                  {(profile?.name || profile?.username || profile?.email || "K")
                    .charAt(0)
                    .toUpperCase()}
                </div>
              )}

              <label
                title="Upload Profile Picture"
                className="absolute -bottom-1.5 -right-1.5 flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl bg-white border border-gray-200 text-[#0A0E1A] shadow-sm hover:bg-gray-50 transition"
              >
                {avatarUploading ? (
                  <Loader2 size={14} className="animate-spin text-[#E5322D]" />
                ) : (
                  <Camera size={14} />
                )}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  onChange={handleAvatarFile}
                  disabled={avatarUploading}
                  className="hidden"
                />
              </label>
            </div>

            {/* Profile Info */}
            <div className="flex-1 text-center sm:text-left min-w-0">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 mb-1.5">
                <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#0A0E1A] truncate">
                  {profile?.name || profile?.username || "Knight"}
                </h1>

                {/* Role Badge: Strict USER or ADMIN */}
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-xs font-bold uppercase tracking-wider border ${
                    isAdmin
                      ? "bg-purple-50 text-purple-700 border-purple-200"
                      : "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
                  }`}
                >
                  <ShieldCheck size={12} />
                  {isAdmin ? "ADMIN" : "USER"}
                </span>

                {profile?.publicUserId && (
                  <button
                    onClick={handleCopyPublicId}
                    title="Click to copy Public Knight ID"
                    className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-mono font-bold text-[#5A6478] hover:bg-gray-100 hover:text-[#0A0E1A] transition"
                  >
                    <span>ID: {profile.publicUserId}</span>
                    {copiedId ? (
                      <Check size={12} className="text-[#059669]" />
                    ) : (
                      <Copy size={12} className="text-[#5A6478]" />
                    )}
                  </button>
                )}
              </div>

              <p className="text-xs font-medium text-[#5A6478] flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <span className="text-[#0A0E1A] font-semibold">@{profile?.username || profile?.email?.split("@")[0]}</span>
                <span>•</span>
                <span>{profile?.email}</span>
                {profile?.college && (
                  <>
                    <span>•</span>
                    <span className="truncate max-w-xs">{profile.college}</span>
                  </>
                )}
              </p>

              {profile?.bio && (
                <p className="mt-2.5 text-xs text-[#5A6478] max-w-xl leading-relaxed">
                  {profile.bio}
                </p>
              )}

              {/* Combat Badges / Rating Rank */}
              <div className="mt-4 flex flex-wrap items-center justify-center sm:justify-start gap-3">
                <div className="inline-flex items-center gap-2 rounded-xl bg-[#F8FAFC] border border-gray-200 px-3.5 py-1.5 shadow-2xs">
                  <RankBadge rating={rating} className="h-6 w-6" />
                  <div>
                    <span className="text-xs font-extrabold font-mono text-[#0A0E1A]">
                      {rating}
                    </span>
                    <span className="text-[10px] text-[#E5322D] uppercase font-bold ml-1.5">
                      {ratingTier}
                    </span>
                  </div>
                </div>

                {profile?.location && (
                  <span className="inline-flex items-center gap-1 text-xs text-[#5A6478]">
                    <MapPin size={13} />
                    {profile.location}
                  </span>
                )}

                {profile?.createdAt && (
                  <span className="inline-flex items-center gap-1 text-xs text-[#5A6478]">
                    <Calendar size={13} />
                    Joined {new Date(profile.createdAt).toLocaleDateString()}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* ==================== TABS ==================== */}
          <div className="mt-8 flex items-center gap-2 border-t border-gray-100 pt-2 overflow-x-auto no-scrollbar">
            <button
              onClick={() => setActiveTab("overview")}
              className={`pb-3 pt-2 px-3 text-xs font-bold transition border-b-2 whitespace-nowrap ${
                activeTab === "overview"
                  ? "border-[#E5322D] text-[#E5322D]"
                  : "border-transparent text-[#5A6478] hover:text-[#0A0E1A]"
              }`}
            >
              Knight Overview
            </button>
            <button
              onClick={() => setActiveTab("tracker")}
              className={`pb-3 pt-2 px-3 text-xs font-bold transition border-b-2 whitespace-nowrap flex items-center gap-1.5 ${
                activeTab === "tracker"
                  ? "border-[#E5322D] text-[#E5322D]"
                  : "border-transparent text-[#5A6478] hover:text-[#0A0E1A]"
              }`}
            >
              <Code2 size={14} />
              Coding Profiles &amp; Tracker {trackerConnections.length > 0 && `(${trackerConnections.length})`}
            </button>
            <button
              onClick={() => setActiveTab("trophies")}
              className={`pb-3 pt-2 px-3 text-xs font-bold transition border-b-2 whitespace-nowrap flex items-center gap-1.5 ${
                activeTab === "trophies"
                  ? "border-[#E5322D] text-[#E5322D]"
                  : "border-transparent text-[#5A6478] hover:text-[#0A0E1A]"
              }`}
            >
              <Award size={14} />
              Trophy Room &amp; Badges ({badges.filter((b) => b.unlocked !== false).length})
            </button>
            <button
              onClick={() => setActiveTab("edit")}
              className={`pb-3 pt-2 px-3 text-xs font-bold transition border-b-2 whitespace-nowrap ${
                activeTab === "edit"
                  ? "border-[#E5322D] text-[#E5322D]"
                  : "border-transparent text-[#5A6478] hover:text-[#0A0E1A]"
              }`}
            >
              Edit Identity &amp; Profile
            </button>
            <button
              onClick={() => setActiveTab("security")}
              className={`pb-3 pt-2 px-3 text-xs font-bold transition border-b-2 whitespace-nowrap ${
                activeTab === "security"
                  ? "border-[#E5322D] text-[#E5322D]"
                  : "border-transparent text-[#5A6478] hover:text-[#0A0E1A]"
              }`}
            >
              Security &amp; Password
            </button>
            <button
              onClick={() => setActiveTab("settings")}
              className={`pb-3 pt-2 px-3 text-xs font-bold transition border-b-2 whitespace-nowrap ${
                activeTab === "settings"
                  ? "border-[#E5322D] text-[#E5322D]"
                  : "border-transparent text-[#5A6478] hover:text-[#0A0E1A]"
              }`}
            >
              Privacy &amp; Settings
            </button>
          </div>
        </div>
      </div>

      {/* ==================== TAB CONTENT ==================== */}
      <div className="max-w-5xl mx-auto px-4 sm:px-8 mt-8">
        {/* ==================== TAB 1: OVERVIEW ==================== */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            {/* Combat Stats Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
              <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
                <div className="flex items-center gap-2 text-[#5A6478] mb-1 text-[11px] font-bold uppercase tracking-wider">
                  <TrendingUp size={14} className="text-[#E5322D]" />
                  Elo Rating
                </div>
                <p className="text-2xl font-extrabold font-mono text-[#0A0E1A]">{rating}</p>
                <p className="text-[10px] text-[#059669] font-bold mt-0.5">
                  {dashboardSummary?.globalRank ? `Global Rank #${dashboardSummary.globalRank}` : ratingTier}
                </p>
              </div>

              <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
                <div className="flex items-center gap-2 text-[#5A6478] mb-1 text-[11px] font-bold uppercase tracking-wider">
                  <Code2 size={14} className="text-blue-600" />
                  Problems Solved
                </div>
                <p className="text-2xl font-extrabold font-mono text-[#0A0E1A]">{totalSolved}</p>
                <p className="text-[10px] text-[#5A6478] font-semibold mt-0.5">
                  {submissionStats.total > 0
                    ? `${submissionStats.total} submissions • ${submissionPassRate}% pass`
                    : "No submissions yet"}
                </p>
              </div>

              <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
                <div className="flex items-center gap-2 text-[#5A6478] mb-1 text-[11px] font-bold uppercase tracking-wider">
                  <Gamepad2 size={14} className="text-amber-600" />
                  Duel Win Rate
                </div>
                <p className="text-2xl font-extrabold font-mono text-[#0A0E1A]">{duelWinRate}%</p>
                <p className="text-[10px] text-[#059669] font-bold mt-0.5">
                  {duelStats.wins} Wins • {duelStats.losses} Losses
                </p>
              </div>

              <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
                <div className="flex items-center gap-2 text-[#5A6478] mb-1 text-[11px] font-bold uppercase tracking-wider">
                  <Trophy size={14} className="text-purple-600" />
                  Contests Fought
                </div>
                <p className="text-2xl font-extrabold font-mono text-[#0A0E1A]">
                  {dashboardSummary?.contestsParticipated ?? 0}
                </p>
                <p className="text-[10px] text-purple-600 font-bold mt-0.5">
                  {streakInfo?.currentStreak > 0
                    ? `Streak: ${streakInfo.currentStreak}d`
                    : dashboardSummary?.upcomingContests
                    ? `${dashboardSummary.upcomingContests} upcoming`
                    : "Synced from contests"}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Left 2 cols */}
              <div className="md:col-span-2 space-y-6">
                {/* 90-Day Activity Heatmap */}
                <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-heading text-sm font-extrabold uppercase tracking-wider text-[#0A0E1A] flex items-center gap-2">
                      <Flame size={16} className="text-[#E5322D]" />
                      Activity &amp; Submission Heatmap (90 Days)
                    </h3>
                    <span className="text-[11px] font-mono font-bold text-[#5A6478]">
                      {activityData.reduce((acc, curr) => acc + (curr.count || 0), 0)} Submissions
                    </span>
                  </div>

                  <p className="text-xs text-[#5A6478] mb-4">
                    Visual record of daily practice, problem sets, and live duel submissions.
                  </p>

                  {activityData.length === 0 ? (
                    <div className="rounded-xl bg-[#F8FAFC] border border-gray-200 p-6 text-center text-xs text-[#5A6478]">
                      No submission activity recorded in the last 90 days yet. Solve a problem to populate your heatmap.
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5 p-3 rounded-xl bg-[#F8FAFC] border border-gray-200">
                      {activityData.map((day, idx) => {
                      const count = day.count || 0;
                      const colorClass =
                        count === 0
                          ? "bg-gray-200"
                          : count <= 2
                          ? "bg-emerald-200"
                          : count <= 5
                          ? "bg-emerald-400"
                          : "bg-[#059669]";

                      return (
                        <div
                          key={idx}
                          title={`${day.date || `Day ${idx + 1}`}: ${count} submission${
                            count === 1 ? "" : "s"
                          }`}
                          className={`h-3.5 w-3.5 rounded-sm ${colorClass} transition hover:scale-125 cursor-pointer`}
                        />
                      );
                    })}
                    </div>
                  )}

                  <div className="mt-3 flex items-center justify-end gap-1.5 text-[10px] text-[#5A6478]">
                    <span>Less</span>
                    <span className="h-2.5 w-2.5 rounded-sm bg-gray-200" />
                    <span className="h-2.5 w-2.5 rounded-sm bg-emerald-200" />
                    <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400" />
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#059669]" />
                    <span>More</span>
                  </div>
                </div>

                {/* Rating History Card */}
                {ratingHistory.length > 0 && (
                  <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="font-heading text-sm font-extrabold uppercase tracking-wider text-[#0A0E1A] flex items-center gap-2">
                        <TrendingUp size={16} className="text-[#E5322D]" />
                        Elo Rating History
                      </h3>
                      <span className="text-[11px] font-mono text-[#5A6478]">
                        {ratingHistory.length} updates
                      </span>
                    </div>
                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {ratingHistory.slice(0, 12).map((item, idx) => {
                        const delta = Math.round(item.change ?? (item.newRating - item.oldRating));
                        const positive = delta >= 0;
                        return (
                          <div
                            key={item.id || idx}
                            className="flex items-center justify-between rounded-xl border border-gray-100 bg-[#F8FAFC] px-3.5 py-2 text-xs"
                          >
                            <div className="min-w-0 pr-3">
                              <p className="font-semibold text-[#0A0E1A] truncate">
                                {item.reason || "Contest / Duel Adjustment"}
                              </p>
                              <p className="text-[10px] font-mono text-[#5A6478]">
                                {item.timestamp ? new Date(item.timestamp).toLocaleString() : "Recorded"}
                              </p>
                            </div>
                            <div className="flex items-center gap-3 shrink-0 font-mono">
                              <span className="text-[#5A6478]">
                                {Math.round(item.oldRating)} →{" "}
                                <strong className="text-[#0A0E1A]">{Math.round(item.newRating)}</strong>
                              </span>
                              <span
                                className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                                  positive
                                    ? "bg-[#ECFDF5] text-[#059669]"
                                    : "bg-[#FEF2F2] text-[#E5322D]"
                                }`}
                              >
                                {positive ? `+${delta}` : delta}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Verified Skills */}
                <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
                  <h3 className="font-heading text-sm font-extrabold uppercase tracking-wider text-[#0A0E1A] mb-3 flex items-center gap-2">
                    <Tag size={16} className="text-[#E5322D]" />
                    Verified Skills &amp; Tech Stack
                  </h3>

                  {skills.length === 0 ? (
                    <p className="text-xs text-[#5A6478]">
                      No skills listed yet. Switch to the &quot;Edit Identity&quot; tab to add your languages and frameworks.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {skills.map((skill, idx) => (
                        <span
                          key={idx}
                          className="rounded-lg border border-gray-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#0A0E1A]"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Academic Affiliation */}
                <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
                  <h3 className="font-heading text-sm font-extrabold uppercase tracking-wider text-[#0A0E1A] mb-4 flex items-center gap-2">
                    <GraduationCap size={16} className="text-[#E5322D]" />
                    Academic Affiliation
                  </h3>

                  <div className="space-y-3 text-xs">
                    <div className="flex items-center justify-between py-1.5 border-b border-gray-100">
                      <span className="text-[#5A6478] font-semibold">College / Institution</span>
                      <span className="font-bold text-[#0A0E1A]">
                        {profile?.college || "Not specified"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1.5 border-b border-gray-100">
                      <span className="text-[#5A6478] font-semibold">Department / Major</span>
                      <span className="font-bold text-[#0A0E1A]">
                        {profile?.department || "Not specified"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1.5">
                      <span className="text-[#5A6478] font-semibold">Email Status</span>
                      <span
                        className={`inline-flex items-center gap-1 font-bold ${
                          profile?.emailVerified ? "text-[#059669]" : "text-amber-600"
                        }`}
                      >
                        <CheckCircle2 size={13} />
                        {profile?.emailVerified ? "Verified Email" : "Pending Verification"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Honours & Badges */}
                <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-heading text-sm font-extrabold uppercase tracking-wider text-[#0A0E1A] flex items-center gap-2">
                      <Trophy size={16} className="text-[#E5322D]" />
                      Knightzone Badges &amp; Honours
                    </h3>
                    <span className="text-[11px] font-bold text-[#B91C1C] bg-[#FEF2F2] px-2.5 py-0.5 rounded-full border border-[#FECACA]">
                      Tier: {ratingTier}
                    </span>
                  </div>

                  {badges.length === 0 ? (
                    <div className="rounded-xl border border-gray-200 bg-[#F8FAFC] p-4 text-center text-xs text-[#5A6478]">
                      No badges loaded yet. Solve problems, win duels, and join contests to unlock trophies.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {badges.slice(0, 6).map((badge, idx) => {
                        const unlocked = badge.unlocked !== false;
                        return (
                          <div
                            key={badge.id || idx}
                            className={`rounded-xl border p-3.5 text-center transition ${
                              unlocked
                                ? "border-gray-200 bg-[#F8FAFC] shadow-2xs"
                                : "border-gray-200 bg-gray-50 opacity-50"
                            }`}
                          >
                            <div className="text-2xl mb-1">{badge.icon || "🏅"}</div>
                            <h4 className="text-xs font-bold text-[#0A0E1A] truncate">
                              {badge.title || badge.name}
                            </h4>
                            <p className="text-[10px] text-[#5A6478] mt-0.5 line-clamp-1">
                              {badge.description || badge.desc}
                            </p>
                            <span
                              className={`inline-block mt-2 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider border ${
                                unlocked
                                  ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                                  : "bg-gray-100 text-[#5A6478] border-gray-200"
                              }`}
                            >
                              {unlocked ? "Unlocked" : "Locked"}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Cryptographic Contest Certificates */}
                <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-6 shadow-xs">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-heading text-sm font-extrabold uppercase tracking-wider text-[#0A0E1A] flex items-center gap-2">
                      <Award size={16} className="text-amber-600" />
                      Cryptographic Certificates
                    </h3>
                    <span className="text-[10px] font-mono font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded border border-amber-200">
                      SHA-256 SIGNED
                    </span>
                  </div>
                  <p className="text-xs text-[#5A6478] mb-4">
                    Officially signed contest certificates with tamper-proof cryptographic hashes for LinkedIn and recruiters.
                  </p>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-amber-200 bg-white">
                    <div>
                      <div className="text-xs font-bold text-[#0A0E1A]">Cryptographic Certificate Registry</div>
                      <div className="text-[11px] font-mono text-[#5A6478] mt-0.5">Verify any Knightzone SHA-256 certificate UUID</div>
                    </div>
                    <Link
                      to="/verify-cert"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-amber-700 transition shrink-0"
                    >
                      Verify Certificate <ArrowRight size={13} />
                    </Link>
                  </div>
                </div>
              </div>

              {/* Right Col: Social Profiles & Danger */}
              <div className="space-y-6">
                <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
                  <h3 className="font-heading text-sm font-extrabold uppercase tracking-wider text-[#0A0E1A] mb-4 flex items-center gap-2">
                    <Globe size={16} className="text-[#E5322D]" />
                    Developer Profiles
                  </h3>

                  <div className="space-y-2.5">
                    {profile?.githubUrl ? (
                      <a
                        href={profile.githubUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 rounded-xl border border-gray-200 bg-[#F8FAFC] p-3 text-xs font-bold text-[#0A0E1A] hover:bg-gray-100 transition"
                      >
                        <GithubIcon className="w-4 h-4 text-[#0A0E1A]" />
                        <span className="truncate">GitHub Profile</span>
                        <ExternalLink size={12} className="ml-auto text-[#5A6478]" />
                      </a>
                    ) : (
                      <p className="text-xs text-[#5A6478]">No GitHub link provided.</p>
                    )}

                    {profile?.linkedinUrl && (
                      <a
                        href={profile.linkedinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 rounded-xl border border-gray-200 bg-[#F8FAFC] p-3 text-xs font-bold text-[#0A0E1A] hover:bg-gray-100 transition"
                      >
                        <LinkedinIcon className="w-4 h-4 text-blue-600" />
                        <span className="truncate">LinkedIn Profile</span>
                        <ExternalLink size={12} className="ml-auto text-[#5A6478]" />
                      </a>
                    )}

                    {profile?.portfolioUrl && (
                      <a
                        href={profile.portfolioUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 rounded-xl border border-gray-200 bg-[#F8FAFC] p-3 text-xs font-bold text-[#0A0E1A] hover:bg-gray-100 transition"
                      >
                        <Globe size={16} className="text-[#E5322D]" />
                        <span className="truncate">Portfolio Website</span>
                        <ExternalLink size={12} className="ml-auto text-[#5A6478]" />
                      </a>
                    )}
                  </div>
                </div>

                {/* External Coding Handles Card in Overview */}
                <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-heading text-sm font-extrabold uppercase tracking-wider text-[#0A0E1A] flex items-center gap-2">
                      <Code2 size={16} className="text-[#E5322D]" />
                      Verified Handles
                    </h3>
                    <button
                      onClick={() => setActiveTab("tracker")}
                      className="text-[11px] font-bold text-[#E5322D] hover:underline"
                    >
                      Manage &amp; Sync
                    </button>
                  </div>
                  <div className="space-y-2">
                    {["LEETCODE", "CODEFORCES", "GITHUB"].map((platform) => {
                      const conn = trackerConnections.find((c) => c.platform === platform);
                      const icon = platform === "LEETCODE" ? "🟡" : platform === "CODEFORCES" ? "🔷" : "🐙";
                      const name = platform === "LEETCODE" ? "LeetCode" : platform === "CODEFORCES" ? "Codeforces" : "GitHub";
                      return (
                        <div
                          key={platform}
                          className="flex items-center justify-between p-2.5 rounded-xl border border-gray-200 bg-[#F8FAFC] text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span>{icon}</span>
                            <span className="font-bold text-[#0A0E1A]">{name}</span>
                          </div>
                          {conn ? (
                            <span className="font-mono text-xs font-semibold text-[#059669]">
                              @{conn.username}
                            </span>
                          ) : (
                            <button
                              onClick={() => {
                                setConnectPlatform(platform);
                                setShowConnectModal(true);
                              }}
                              className="text-[11px] text-[#5A6478] hover:text-[#E5322D] font-semibold"
                            >
                              + Connect
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {avatarError && (
                  <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#B91C1C]">
                    {avatarError}
                  </div>
                )}

                {profile?.avatarUrl && (
                  confirmRemoveAvatar ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleRemoveAvatar}
                        disabled={avatarUploading}
                        className="flex-1 rounded-xl bg-[#E5322D] p-2.5 text-xs font-bold text-white hover:bg-[#D32F2F] transition"
                      >
                        Confirm Remove
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveAvatar(false)}
                        className="rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-xs font-semibold text-[#5A6478] hover:text-[#0A0E1A] transition"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmRemoveAvatar(true)}
                      disabled={avatarUploading}
                      className="w-full flex items-center justify-center gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs font-bold text-[#B91C1C] hover:bg-[#FEE2E2] transition"
                    >
                      <Trash2 size={14} />
                      Remove Custom Avatar
                    </button>
                  )
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB: CODING PROFILES & TRACKER ==================== */}
        {activeTab === "tracker" && (
          <div className="space-y-6">
            {/* Header: Tracker Overview */}
            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
              <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
                <div className="flex items-center gap-4">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#E5322D]">
                    <Code2 size={28} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-heading text-xl font-extrabold text-[#0A0E1A]">External Profiles &amp; Problem Tracker</h3>
                      <span className="rounded-full bg-[#ECFDF5] border border-[#A7F3D0] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#065F46]">
                        Live Platform Sync
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#5A6478]">
                      Connect LeetCode, Codeforces, and GitHub. Sync your verified solves, contest ratings, and public contributions into KnightZone.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 w-full lg:w-auto">
                  <button
                    onClick={() => setShowConnectModal(true)}
                    className="flex-1 lg:flex-none inline-flex items-center justify-center gap-2 rounded-xl bg-[#E5322D] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#D32F2F] transition shadow-xs"
                  >
                    <Plus size={14} /> Connect Platform
                  </button>

                  {trackerConnections.length > 0 && (
                    <button
                      onClick={handleSyncAllPlatforms}
                      disabled={syncingPlatform !== null}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs font-semibold text-[#0A0E1A] hover:bg-gray-50 transition disabled:opacity-50"
                    >
                      <RefreshCw size={14} className={syncingPlatform === "ALL" ? "animate-spin text-[#E5322D]" : "text-[#5A6478]"} />
                      {syncingPlatform === "ALL" ? "Syncing All..." : "Sync All"}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Connected Platforms Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {["LEETCODE", "CODEFORCES", "GITHUB"].map((platform) => {
                const conn = trackerConnections.find((c) => c.platform === platform);
                const isSyncing = syncingPlatform === platform;

                const meta = {
                  LEETCODE: {
                    name: "LeetCode",
                    color: "border-amber-300 bg-amber-50/40",
                    icon: "🟡",
                    desc: "Algorithmic practice, submission streak, and topic mastery.",
                  },
                  CODEFORCES: {
                    name: "Codeforces",
                    color: "border-blue-300 bg-blue-50/40",
                    icon: "🔷",
                    desc: "Official contest rating, division rank, and competitive solves.",
                  },
                  GITHUB: {
                    name: "GitHub",
                    color: "border-gray-300 bg-slate-50/60",
                    icon: "🐙",
                    desc: "Public repositories, commit streaks, and open source contributions.",
                  },
                }[platform];

                return (
                  <div
                    key={platform}
                    className={`rounded-2xl border p-5 transition bg-white shadow-2xs ${
                      conn ? meta.color : "border-gray-200"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xl">{meta.icon}</span>
                        <h4 className="text-sm font-bold text-[#0A0E1A]">{meta.name}</h4>
                      </div>
                      {conn ? (
                        <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" />
                          Connected
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold text-[#5A6478]">Not Linked</span>
                      )}
                    </div>

                    <p className="text-[11px] text-[#5A6478] mb-4 min-h-[32px]">{meta.desc}</p>

                    {conn ? (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-gray-200">
                          <span className="text-[11px] text-[#5A6478]">Username:</span>
                          <span className="font-mono text-xs font-bold text-[#0A0E1A]">@{conn.username}</span>
                        </div>

                        {conn.lastFetched && (
                          <div className="text-[10px] text-[#5A6478] text-center">
                            Last synced: {new Date(conn.lastFetched).toLocaleString()}
                          </div>
                        )}

                        <button
                          onClick={() => handleSyncPlatform(platform)}
                          disabled={isSyncing}
                          className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-white py-2 text-xs font-bold text-[#0A0E1A] hover:bg-gray-50 transition disabled:opacity-50"
                        >
                          <RefreshCw size={13} className={isSyncing ? "animate-spin text-[#E5322D]" : ""} />
                          {isSyncing ? "Syncing..." : "Sync Now"}
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => {
                          setConnectPlatform(platform);
                          setShowConnectModal(true);
                        }}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] py-2 text-xs font-bold text-[#B91C1C] hover:bg-[#E5322D] hover:text-white transition"
                      >
                        <Plus size={13} /> Link {meta.name}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Aggregated Analytics Dashboard if Summary Exists */}
            {trackerSummary && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="md:col-span-2 space-y-6">
                  {/* Solved Problems Breakdown */}
                  <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#5A6478] mb-4 flex items-center gap-2">
                      <TrendingUp size={14} className="text-[#E5322D]" />
                      Multi-Platform Solved Breakdown
                    </h4>

                    <div className="grid grid-cols-3 gap-3 mb-6">
                      <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 text-center">
                        <span className="text-[10px] uppercase font-bold text-[#065F46] block mb-1">Easy Solved</span>
                        <span className="text-2xl font-extrabold font-mono text-[#0A0E1A]">{trackerSummary.difficultyCounts?.EASY || 0}</span>
                      </div>
                      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-center">
                        <span className="text-[10px] uppercase font-bold text-amber-800 block mb-1">Medium Solved</span>
                        <span className="text-2xl font-extrabold font-mono text-[#0A0E1A]">{trackerSummary.difficultyCounts?.MEDIUM || 0}</span>
                      </div>
                      <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-center">
                        <span className="text-[10px] uppercase font-bold text-[#B91C1C] block mb-1">Hard Solved</span>
                        <span className="text-2xl font-extrabold font-mono text-[#0A0E1A]">{trackerSummary.difficultyCounts?.HARD || 0}</span>
                      </div>
                    </div>

                    {/* Strong & Weak Topics */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-gray-200">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#059669] block mb-2">
                          Strong Algorithmic Areas
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {(trackerSummary.strongTopics?.length > 0 ? trackerSummary.strongTopics : ["Arrays", "Hashing", "Two Pointers"]).map((topic, i) => (
                            <span key={i} className="rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] px-2 py-1 text-[11px] font-semibold text-[#065F46]">
                              ✓ {topic}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 block mb-2">
                          Recommended Practice Areas
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {(trackerSummary.weakTopics?.length > 0 ? trackerSummary.weakTopics : ["Dynamic Programming", "Graph Theory"]).map((topic, i) => (
                            <span key={i} className="rounded-lg bg-amber-50 border border-amber-200 px-2 py-1 text-[11px] font-semibold text-amber-800">
                              ⚡ {topic}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Col: GitHub & Sync Summary */}
                <div className="space-y-6">
                  <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#5A6478] mb-4 flex items-center gap-2">
                      <GithubIcon className="w-4 h-4 text-[#0A0E1A]" />
                      GitHub Metrics
                    </h4>

                    <div className="space-y-3">
                      <div className="flex items-center justify-between p-3 rounded-xl bg-[#F8FAFC] border border-gray-200">
                        <span className="text-xs text-[#5A6478]">Public Repositories</span>
                        <span className="font-mono text-sm font-bold text-[#0A0E1A]">{trackerSummary.githubRepositories || 0}</span>
                      </div>
                      <div className="flex items-center justify-between p-3 rounded-xl bg-[#F8FAFC] border border-gray-200">
                        <span className="text-xs text-[#5A6478]">Tracked Commits</span>
                        <span className="font-mono text-sm font-bold text-[#059669]">{trackerSummary.githubCommits || 0}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {trackerReport && (
              <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2]/40 p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#B91C1C]">
                    Unified Performance Report
                  </h4>
                  <p className="mt-1 text-xs text-[#0A0E1A]">
                    Total Solved:{" "}
                    <strong>{trackerReport.summary?.totalProblemsSolved ?? trackerSummary?.totalProblemsSolved ?? 0}</strong>{" "}
                    · Weak Topics:{" "}
                    <strong>{trackerReport.skillGap?.weakTopics?.slice(0, 3).join(", ") || "None detected"}</strong>
                  </p>
                </div>
                <span className="text-[10px] font-mono text-[#5A6478] shrink-0">
                  {trackerReport.generatedAt
                    ? `Generated ${new Date(trackerReport.generatedAt).toLocaleString()}`
                    : "Synced Report"}
                </span>
              </div>
            )}

            {/* Tracker Skill-Gap & Weekly Insights */}
            {(skillGapData || weeklyInsights) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {skillGapData && (
                  <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#5A6478]">
                      Role Skill-Gap ({skillGapData.targetRole || "SDE"})
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      {(skillGapData.weakTopics || []).map((t, idx) => (
                        <span
                          key={idx}
                          className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800"
                        >
                          Focus: {t}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {weeklyInsights && (
                  <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#5A6478]">
                      Weekly Performance Insight
                    </h4>
                    <p className="text-xs text-[#0A0E1A] leading-relaxed">{weeklyInsights.summary}</p>
                  </div>
                )}
              </div>
            )}

            {/* Recent Activity & Account Milestones */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#5A6478] mb-4 flex items-center gap-2">
                  <Code2 size={14} className="text-[#E5322D]" />
                  Recent Activity Feed
                </h4>
                {recentActivity.length === 0 ? (
                  <p className="text-xs text-[#5A6478]">
                    No recent problem submissions or quiz attempts recorded yet.
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {recentActivity.map((event, idx) => (
                      <li
                        key={idx}
                        className="rounded-xl border border-gray-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-[#0A0E1A]"
                      >
                        {event}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#5A6478] mb-4 flex items-center gap-2">
                  <Award size={14} className="text-[#D97706]" />
                  Knight Status &amp; Achievements
                </h4>
                {achievements.length === 0 ? (
                  <p className="text-xs text-[#5A6478]">
                    Complete your profile and participate in contests to unlock milestones.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {achievements.map((item, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1.5 text-xs font-semibold text-[#065F46]"
                      >
                        <CheckCircle2 size={13} className="text-[#059669]" />
                        {item}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB: TROPHY ROOM & BADGES SHOWCASE ==================== */}
        {activeTab === "trophies" && (
          <div className="space-y-6">
            {/* Header: Level & XP Vault */}
            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
              <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
                <div className="flex items-center gap-4">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#E5322D]">
                    <Trophy size={28} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-heading text-xl font-extrabold text-[#0A0E1A]">Trophy Room &amp; Badges</h3>
                      <span className="rounded-full bg-purple-50 border border-purple-200 px-2.5 py-0.5 text-[10px] font-bold uppercase text-purple-700">
                        {profile?.rankTier || "Knight Contender"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#5A6478]">
                      Earn automated badges through speed solving, midnight contests, 1v1 arena duels, and flawless proctoring.
                    </p>
                  </div>
                </div>

                <div className="w-full lg:w-72 rounded-xl border border-gray-200 bg-[#F8FAFC] p-4">
                  <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                    <span className="text-[#0A0E1A]">XP Progress</span>
                    <span className="text-[#059669] font-mono">
                      {(profile?.xp ?? badges.filter((b) => b.unlocked !== false).reduce((sum, b) => sum + (b.xpReward || 0), 0)).toLocaleString()} XP
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-gray-200 overflow-hidden">
                    <div
                      className="h-full bg-[#059669] rounded-full"
                      style={{
                        width: `${Math.min(100, Math.round(((profile?.xp ?? badges.filter((b) => b.unlocked !== false).reduce((sum, b) => sum + (b.xpReward || 0), 0)) / 5000) * 100))}%`,
                      }}
                    />
                  </div>
                  <p className="mt-2 text-[10px] text-[#5A6478] text-right">
                    Synced with verified backend achievements
                  </p>
                </div>
              </div>

              {/* Filter Pills */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 pt-4">
                <div className="flex gap-2">
                  {[
                    { id: "ALL", label: `All Badges (${badges.length})` },
                    { id: "UNLOCKED", label: `Unlocked (${badges.filter((b) => b.unlocked !== false).length})` },
                    { id: "LOCKED", label: `Locked (${badges.filter((b) => b.unlocked === false).length})` },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setTrophyFilter(tab.id)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition border ${
                        trophyFilter === tab.id
                          ? "bg-[#E5322D] border-[#E5322D] text-white"
                          : "border-gray-200 bg-white text-[#5A6478] hover:text-[#0A0E1A]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <span className="text-xs font-bold text-[#059669] flex items-center gap-1.5">
                  <Sparkles size={14} />
                  Automated Badge Unlock Engine Active
                </span>
              </div>
            </div>

            {/* Badges Showcase Grid */}
            {badges.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center text-xs text-[#5A6478]">
                No badges earned yet. Solve problems, win 1v1 duels, or complete contests to unlock badges.
              </div>
            ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {badges.filter((b) => {
                const isUnlocked = b.unlocked !== false;
                if (trophyFilter === "UNLOCKED") return isUnlocked;
                if (trophyFilter === "LOCKED") return !isUnlocked;
                return true;
              }).map((b) => {
                const isUnlocked = b.unlocked !== false;
                return (
                  <div
                    key={b.id || b.name}
                    className={`relative rounded-2xl border p-5 flex flex-col justify-between transition ${
                      isUnlocked
                        ? "border-gray-200 bg-white shadow-xs hover:-translate-y-0.5 hover:border-[#E5322D]/50 hover:shadow-md"
                        : "border-gray-200 bg-gray-50 grayscale opacity-60"
                    }`}
                  >
                    <div>
                      {/* Top row: Icon and Rarity */}
                      <div className="flex items-start justify-between">
                        <div
                          className={`flex h-12 w-12 items-center justify-center rounded-xl text-2xl border ${
                            isUnlocked
                              ? "bg-[#F8FAFC] border-gray-200"
                              : "bg-gray-100 border-gray-200 text-[#5A6478]"
                          }`}
                        >
                          {b.icon || "🏆"}
                        </div>

                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider border ${
                            isUnlocked
                              ? "bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]"
                              : "bg-gray-100 border-gray-200 text-[#5A6478]"
                          }`}
                        >
                          {b.rarity || "BADGE"}
                        </span>
                      </div>

                      {/* Title & Description */}
                      <h4 className="mt-4 font-heading text-base font-extrabold text-[#0A0E1A]">
                        {b.title || b.name}
                      </h4>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#5A6478]">
                        {b.description}
                      </p>
                    </div>

                    {/* Bottom Status / XP info */}
                    <div className="mt-5 border-t border-gray-100 pt-3.5">
                      {isUnlocked ? (
                        <div className="flex items-center justify-between">
                          <div className="text-[11px] text-[#5A6478]">
                            <span>Unlocked {b.unlockedAt || (b.awardedAt ? new Date(b.awardedAt).toLocaleDateString() : "")}</span>
                          </div>
                          {b.xpReward ? (
                            <span className="rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] px-2 py-0.5 text-[10px] font-mono font-bold text-[#065F46]">
                              +{b.xpReward} XP
                            </span>
                          ) : null}
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-[#5A6478] flex items-center gap-1">
                              <Lock size={11} /> Locked
                            </span>
                            <span className="font-mono text-[#E5322D] font-bold">
                              {b.progress || "Incomplete"}
                            </span>
                          </div>
                          <p className="text-[10px] text-[#5A6478]">
                            Unlocks +{b.xpReward} XP on completion
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            )}
          </div>
        )}

        {/* ==================== TAB 2: EDIT PROFILE ==================== */}
        {activeTab === "edit" && (
          <form
            onSubmit={handleSaveProfile}
            className="rounded-2xl border border-gray-200 bg-white p-6 sm:p-8 shadow-xs space-y-6 max-w-3xl"
          >
            {saveSuccess && (
              <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 text-xs font-bold text-[#065F46] flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[#059669]" />
                Profile updated successfully! All Knight records are synchronized.
              </div>
            )}

            {saveError && (
              <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-xs font-bold text-[#B91C1C]">
                {saveError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#0A0E1A] mb-1.5">
                  Display Name
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-medium text-[#0A0E1A] placeholder:text-[#5A6478] focus:outline-none focus:border-[#E5322D] focus:bg-white transition"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0A0E1A] mb-1.5">
                  Location (City, Country)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Bangalore, India"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-medium text-[#0A0E1A] placeholder:text-[#5A6478] focus:outline-none focus:border-[#E5322D] focus:bg-white transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0A0E1A] mb-1.5">
                Knight Motto &amp; Bio
              </label>
              <textarea
                rows={3}
                placeholder="Describe your coding aspirations, algorithmic mastery, and current tech stack..."
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-medium text-[#0A0E1A] placeholder:text-[#5A6478] focus:outline-none focus:border-[#E5322D] focus:bg-white transition"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#0A0E1A] mb-1.5">
                  College / University
                </label>
                <input
                  type="text"
                  value={college}
                  onChange={(e) => setCollege(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-medium text-[#0A0E1A] placeholder:text-[#5A6478] focus:outline-none focus:border-[#E5322D] focus:bg-white transition"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0A0E1A] mb-1.5">
                  Department
                </label>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-medium text-[#0A0E1A] placeholder:text-[#5A6478] focus:outline-none focus:border-[#E5322D] focus:bg-white transition"
                />
              </div>
            </div>

            {/* Social Links */}
            <div className="space-y-3 pt-4 border-t border-gray-200">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#5A6478]">
                Social &amp; Developer Links
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-semibold text-[#5A6478] mb-1">
                    GitHub Profile URL
                  </label>
                  <input
                    type="url"
                    placeholder="https://github.com/..."
                    value={githubUrl}
                    onChange={(e) => setGithubUrl(e.target.value)}
                    className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] px-3.5 py-2 text-xs font-medium text-[#0A0E1A] placeholder:text-[#5A6478] focus:outline-none focus:border-[#E5322D] focus:bg-white transition"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#5A6478] mb-1">
                    LinkedIn URL
                  </label>
                  <input
                    type="url"
                    placeholder="https://linkedin.com/in/..."
                    value={linkedinUrl}
                    onChange={(e) => setLinkedinUrl(e.target.value)}
                    className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] px-3.5 py-2 text-xs font-medium text-[#0A0E1A] placeholder:text-[#5A6478] focus:outline-none focus:border-[#E5322D] focus:bg-white transition"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#5A6478] mb-1">
                    Portfolio / Website URL
                  </label>
                  <input
                    type="url"
                    placeholder="https://..."
                    value={portfolioUrl}
                    onChange={(e) => setPortfolioUrl(e.target.value)}
                    className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] px-3.5 py-2 text-xs font-medium text-[#0A0E1A] placeholder:text-[#5A6478] focus:outline-none focus:border-[#E5322D] focus:bg-white transition"
                  />
                </div>
              </div>
            </div>

            {/* Skills tag manager */}
            <div className="space-y-3 pt-4 border-t border-gray-200">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#5A6478]">
                Technical Skills &amp; Tags
              </h4>

              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Add skill (e.g. C++, Java, Python, React, SQL)..."
                  value={newSkill}
                  onChange={(e) => setNewSkill(e.target.value)}
                  className="flex-1 rounded-xl border border-gray-200 bg-[#F8FAFC] px-3.5 py-2 text-xs font-medium text-[#0A0E1A] placeholder:text-[#5A6478] focus:outline-none focus:border-[#E5322D] focus:bg-white transition"
                />
                <button
                  type="button"
                  onClick={handleAddSkill}
                  className="rounded-xl bg-[#E5322D] px-4 py-2 text-xs font-bold text-white hover:bg-[#D32F2F] transition shadow-xs"
                >
                  Add
                </button>
              </div>

              <div className="flex flex-wrap gap-2 mt-2">
                {skills.map((s, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-[#F8FAFC] px-3 py-1 text-xs font-semibold text-[#0A0E1A]"
                  >
                    {s}
                    <button
                      type="button"
                      onClick={() => handleRemoveSkill(s)}
                      className="text-[#5A6478] hover:text-[#E5322D] transition ml-1"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>

            <div className="flex justify-end pt-4">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-[#E5322D] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#D32F2F] transition shadow-xs disabled:opacity-50"
              >
                <Save size={14} />
                {saving ? "Saving Changes..." : "Save Profile"}
              </button>
            </div>
          </form>
        )}

        {/* ==================== TAB 3: SECURITY & PASSWORD ==================== */}
        {activeTab === "security" && (
          <div className="space-y-6">
          <form
            onSubmit={handleChangePassword}
            className="rounded-2xl border border-gray-200 bg-white p-6 sm:p-8 shadow-xs space-y-6 max-w-xl"
          >
            <div>
              <h3 className="font-heading text-base font-extrabold text-[#0A0E1A] flex items-center gap-2">
                <Lock size={18} className="text-[#E5322D]" />
                Change Knight Password
              </h3>
              <p className="text-xs text-[#5A6478] mt-1">
                Ensure your account is protected with a secure password of at least 6 characters.
              </p>
            </div>

            {passSuccess && (
              <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 text-xs font-bold text-[#065F46] flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[#059669]" />
                Password updated successfully!
              </div>
            )}

            {passError && (
              <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-xs font-bold text-[#B91C1C] flex items-center gap-2">
                <AlertCircle size={16} />
                {passError}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#0A0E1A] mb-1.5">
                Current Password
              </label>
              <div className="relative">
                <input
                  type={showCurrentPass ? "text" : "password"}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                  required
                  className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-medium text-[#0A0E1A] placeholder:text-[#5A6478] pr-10 focus:outline-none focus:border-[#E5322D] focus:bg-white transition"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPass(!showCurrentPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5A6478] hover:text-[#0A0E1A] transition"
                >
                  {showCurrentPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0A0E1A] mb-1.5">
                New Password (minimum 6 chars)
              </label>
              <div className="relative">
                <input
                  type={showNewPass ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new strong password"
                  required
                  minLength={6}
                  className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-medium text-[#0A0E1A] placeholder:text-[#5A6478] pr-10 focus:outline-none focus:border-[#E5322D] focus:bg-white transition"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPass(!showNewPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5A6478] hover:text-[#0A0E1A] transition"
                >
                  {showNewPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0A0E1A] mb-1.5">
                Confirm New Password
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                required
                className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-medium text-[#0A0E1A] placeholder:text-[#5A6478] focus:outline-none focus:border-[#E5322D] focus:bg-white transition"
              />
            </div>

            <button
              type="submit"
              disabled={changingPass}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#E5322D] py-3 text-xs font-bold text-white hover:bg-[#D32F2F] transition shadow-xs disabled:opacity-50"
            >
              <Lock size={14} />
              {changingPass ? "Updating Password..." : "Update Password"}
            </button>
          </form>

          <form
            onSubmit={handleDeleteAccount}
            className="mt-6 rounded-2xl border border-[#FECACA] bg-[#FEF2F2]/50 p-6 sm:p-8 shadow-xs space-y-4 max-w-xl"
          >
            <div>
              <h3 className="font-heading text-base font-extrabold text-[#991B1B] flex items-center gap-2">
                <Trash2 size={18} className="text-[#E5322D]" />
                Danger Zone: Delete Account
              </h3>
              <p className="text-xs text-[#7F1D1D] mt-1">
                Permanently remove or anonymize your personal account data. This action cannot be undone.
              </p>
            </div>

            {deleteError && (
              <div className="rounded-xl border border-[#FECACA] bg-white p-3 text-xs font-bold text-[#B91C1C]">
                {deleteError}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#991B1B] mb-1.5">
                Type DELETE to confirm
              </label>
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="DELETE"
                className="w-full rounded-xl border border-[#FECACA] bg-white px-3.5 py-2.5 text-xs font-mono font-bold text-[#0A0E1A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#E5322D]"
              />
            </div>

            <button
              type="submit"
              disabled={deletingAccount}
              className="w-full flex items-center justify-center gap-2 rounded-xl border border-[#E5322D] bg-[#E5322D] py-2.5 text-xs font-bold text-white hover:bg-[#B91C1C] transition disabled:opacity-50"
            >
              <Trash2 size={14} />
              {deletingAccount ? "Deleting Account..." : "Delete My Account"}
            </button>
          </form>
          </div>
        )}

        {/* ==================== TAB 4: PRIVACY & SETTINGS ==================== */}
        {activeTab === "settings" && (
          <form
            onSubmit={handleSaveSettings}
            className="rounded-2xl border border-gray-200 bg-white p-6 sm:p-8 shadow-xs space-y-6 max-w-2xl"
          >
            <div>
              <h3 className="font-heading text-base font-extrabold text-[#0A0E1A] flex items-center gap-2">
                <Shield size={18} className="text-[#E5322D]" />
                Privacy &amp; Notification Preferences
              </h3>
              <p className="text-xs text-[#5A6478] mt-1">
                Customize what details other Knights can see on your public profile and leaderboards.
              </p>
            </div>

            {settingsSuccess && (
              <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 text-xs font-bold text-[#065F46] flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[#059669]" />
                Settings updated successfully!
              </div>
            )}

            {settingsError && (
              <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-xs font-bold text-[#B91C1C]">
                {settingsError}
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#0A0E1A] mb-1.5">
                  Email Privacy
                </label>
                <select
                  value={privacyEmail}
                  onChange={(e) => setPrivacyEmail(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-medium text-[#0A0E1A] focus:outline-none focus:border-[#E5322D] focus:bg-white transition"
                >
                  <option value="public">Public (Visible to everyone)</option>
                  <option value="loggedin">Registered Knights Only</option>
                  <option value="private">Private (Only visible to you and Admins)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0A0E1A] mb-1.5">
                  Activity Visibility
                </label>
                <select
                  value={privacyActivity}
                  onChange={(e) => setPrivacyActivity(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-medium text-[#0A0E1A] focus:outline-none focus:border-[#E5322D] focus:bg-white transition"
                >
                  <option value="public">Public (Show on Global &amp; College Leaderboards)</option>
                  <option value="private">Anonymous / Private (Hide activity on public rankings)</option>
                </select>
              </div>

              <div className="pt-4 border-t border-gray-200 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#5A6478]">Notifications</h4>
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={emailNotifications}
                    onChange={(e) => setEmailNotifications(e.target.checked)}
                    className="h-4 w-4 rounded border-gray-300 text-[#E5322D] accent-[#E5322D] focus:ring-[#E5322D]"
                  />
                  <span className="text-xs font-medium text-[#5A6478]">
                    Receive email alerts for live contests, match invitations, and ranking updates
                  </span>
                </label>

                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pushNotifications}
                    onChange={(e) => setPushNotifications(e.target.checked)}
                    className="h-4 w-4 rounded border-gray-300 text-[#E5322D] accent-[#E5322D] focus:ring-[#E5322D]"
                  />
                  <span className="text-xs font-medium text-[#5A6478]">
                    Enable in-app duel challenge notifications and instant battle requests
                  </span>
                </label>
              </div>
            </div>

            <div className="flex justify-end pt-4">
              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex items-center gap-2 rounded-xl bg-[#E5322D] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#D32F2F] transition shadow-xs disabled:opacity-50"
              >
                <Save size={14} />
                {savingSettings ? "Saving Settings..." : "Save Preferences"}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* ==================== CONNECT PLATFORM MODAL ==================== */}
      {showConnectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-[min(448px,calc(100vw-2rem))] max-h-[82dvh] overflow-y-auto rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-gray-200">
              <h3 className="font-heading text-base font-extrabold text-[#0A0E1A] flex items-center gap-2">
                <Link2 size={16} className="text-[#E5322D]" />
                Connect Competitive Profile
              </h3>
              <button
                onClick={() => setShowConnectModal(false)}
                className="rounded-lg p-1.5 text-[#5A6478] hover:bg-gray-100 hover:text-[#0A0E1A] transition"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleConnectPlatform} className="mt-4 space-y-4">
              {connectError && (
                <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs font-bold text-[#B91C1C]">
                  {connectError}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#0A0E1A] mb-1.5">Select Platform</label>
                <select
                  value={connectPlatform}
                  onChange={(e) => setConnectPlatform(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-medium text-[#0A0E1A] focus:outline-none focus:border-[#E5322D] focus:bg-white transition"
                >
                  <option value="LEETCODE">LeetCode (GraphQL Public Sync)</option>
                  <option value="CODEFORCES">Codeforces (Official Rating &amp; Solves)</option>
                  <option value="GITHUB">GitHub (Repos &amp; Contributions)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0A0E1A] mb-1.5">
                  {connectPlatform === "LEETCODE" ? "LeetCode Username" : connectPlatform === "CODEFORCES" ? "Codeforces Handle" : "GitHub Username"}
                </label>
                <input
                  type="text"
                  required
                  value={connectUsername}
                  onChange={(e) => setConnectUsername(e.target.value)}
                  placeholder="e.g. tourist, neetcode, alex_dev"
                  className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-medium text-[#0A0E1A] placeholder-[#5A6478] focus:outline-none focus:border-[#E5322D] focus:bg-white transition"
                />
              </div>

              {connectPlatform === "GITHUB" && (
                <div>
                  <label className="block text-xs font-bold text-[#0A0E1A] mb-1.5">
                    GitHub Personal Access Token <span className="text-[#5A6478] font-normal">(Optional, for private repos)</span>
                  </label>
                  <input
                    type="password"
                    value={connectToken}
                    onChange={(e) => setConnectToken(e.target.value)}
                    placeholder="ghp_..."
                    className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-medium text-[#0A0E1A] placeholder-[#5A6478] focus:outline-none focus:border-[#E5322D] focus:bg-white transition"
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowConnectModal(false)}
                  className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-xs font-semibold text-[#5A6478] hover:bg-gray-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={connecting}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#E5322D] px-5 py-2 text-xs font-bold text-white hover:bg-[#D32F2F] transition shadow-xs disabled:opacity-50"
                >
                  {connecting ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                  {connecting ? "Connecting..." : "Connect & Verify"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
