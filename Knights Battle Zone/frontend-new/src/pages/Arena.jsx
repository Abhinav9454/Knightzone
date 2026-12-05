import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Swords,
  Zap,
  Clock3,
  ArrowRight,
  Shield,
  Play,
  Send,
  RotateCcw,
  AlertCircle,
  Trophy,
  Loader2,
  Sparkles,
  Bot,
  Medal,
  RefreshCw,
  Pause,
  X,
  Copy,
  Check,
  Link2,
  Key,
  ShieldCheck,
} from "lucide-react";
import { duelsApi, submissionsApi, problemsApi, profileApi } from "../services/api";
import { wsClient } from "../services/wsClient";
import { useAuth } from "../context/AuthContext";
import { VersusClash, TrophyIllustration } from "../components/svg";

const DUEL_FORMATS = [
  {
    id: 1,
    title: "The Quick Draw",
    category: "Speed duel",
    difficulty: "EASY",
    duration: 15, // minutes
    rounds: "1 problem",
    reward: "100 XP",
    description: "Solve a high-speed algorithmic challenge before your opponent clocks in.",
    color: "lime",
  },
  {
    id: 2,
    title: "Algorithm Showdown",
    category: "Ranked battle",
    difficulty: "MEDIUM",
    duration: 25,
    rounds: "1 problem",
    reward: "200 XP",
    description: "Put your data structures and system logic to the ultimate test against matched knights.",
    color: "blue",
  },
  {
    id: 3,
    title: "First Blood Blitz",
    category: "Practice duel",
    difficulty: "HARD",
    duration: 30,
    rounds: "1 problem",
    reward: "300 XP",
    description: "High-stakes grandmaster problems. First accepted submission takes all.",
    color: "orange",
  },
];

export default function Arena() {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const challengeTarget = searchParams.get("challenge");
  const challengeRating = searchParams.get("rating");
  const challengeOpponentId = searchParams.get("opponentId");

  // Mode & Matchmaking
  const [selectedFormat, setSelectedFormat] = useState(DUEL_FORMATS[0]);
  const [matchState, setMatchState] = useState("LOBBY"); // LOBBY | QUEUEING | MATCH_FOUND | BATTLING | RESULTS
  const [queueTimer, setQueueTimer] = useState(0);
  const [activeDuelId, setActiveDuelId] = useState(null);
  const [duelSummary, setDuelSummary] = useState(null);
  const [challengeError, setChallengeError] = useState("");
  const [isBotMatch, setIsBotMatch] = useState(false);
  const [opponent, setOpponent] = useState(null);

  // Live Duel State
  const [activeProblem, setActiveProblem] = useState(null);
  const [language, setLanguage] = useState("JavaScript");
  const [code, setCode] = useState("");
  const [duelTimeLeft, setDuelTimeLeft] = useState(15 * 60);
  const [executing, setExecuting] = useState(false);
  const [consoleOutput, setConsoleOutput] = useState("");
  const [myProgress, setMyProgress] = useState(0); // 0 to 100%
  const [opponentProgress, setOpponentProgress] = useState(15);
  const [matchWinner, setMatchWinner] = useState(null); // "YOU" | "OPPONENT"

  // Anti-Cheat Proctoring for Live Coding Duel
  const [strikes, setStrikes] = useState(0);
  const [showWarningModal, setShowWarningModal] = useState(false);
  const [warningMessage, setWarningMessage] = useState("");
  const [arenaError, setArenaError] = useState("");
  const [confirmSurrender, setConfirmSurrender] = useState(false);
  const lastViolationTimeRef = useRef(0);
  const strikesRef = useRef(0);
  const duelTimeLeftRef = useRef(15 * 60);

  // Past Duels & Leaderboard
  const [activeTab, setActiveTab] = useState("history"); // "history" | "leaderboard"
  const [myDuels, setMyDuels] = useState([]);
  const [duelLeaderboard, setDuelLeaderboard] = useState([]);
  const [loadingLeaderboard, setLoadingLeaderboard] = useState(false);

  // 1v1 Arena Replays & Duel Match Insights (Feature 10)
  const [showReplayModal, setShowReplayModal] = useState(false);
  const [selectedDuelForReplay, setSelectedDuelForReplay] = useState(null);
  const [replayData, setReplayData] = useState(null);
  const [replayInsights, setReplayInsights] = useState(null);
  const [isPlayingReplay, setIsPlayingReplay] = useState(false);
  const [currentFrameIdx, setCurrentFrameIdx] = useState(0);
  const [replaySpeed, setReplaySpeed] = useState(1);

  const queueIntervalRef = useRef(null);
  const queuePollRef = useRef(null);
  const duelTimerRef = useRef(null);
  const duelPollRef = useRef(null);
  const oppSimRef = useRef(null);
  const roomPollRef = useRef(null);

  // Private Custom Duel Rooms State (Feature 1)
  const [showCreateRoomModal, setShowCreateRoomModal] = useState(false);
  const [showJoinRoomModal, setShowJoinRoomModal] = useState(false);
  const [customRoomDuration, setCustomRoomDuration] = useState(15);
  const [customRoomDifficulty, setCustomRoomDifficulty] = useState("MEDIUM");
  const [customRoomMode] = useState("CODING");
  const [customRoomTopic, setCustomRoomTopic] = useState("ALL");
  const [allowSpectators, setAllowSpectators] = useState(true);
  const [joinRoomCodeInput, setJoinRoomCodeInput] = useState("");
  const [roomPreview, setRoomPreview] = useState(null);
  const [isCreatingRoom, setIsCreatingRoom] = useState(false);
  const [isJoiningRoom, setIsJoiningRoom] = useState(false);
  const [roomError, setRoomError] = useState("");
  const [createdRoom, setCreatedRoom] = useState(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Duel Invites, Peers Picker, Fairplay, Achievements & Analytics
  const [peers, setPeers] = useState([]);
  const [selectedPeerId, setSelectedPeerId] = useState("");
  const [duelGames, setDuelGames] = useState([]);
  const [duelAchievements, setDuelAchievements] = useState([]);
  const [advancedLeaderboard, setAdvancedLeaderboard] = useState([]);
  const [fairPlaySummary, setFairPlaySummary] = useState(null);
  const [matchQuality, setMatchQuality] = useState(null);
  const [fairPlayFlagsDuel, setFairPlayFlagsDuel] = useState(null);
  const [fairPlayFlagsList, setFairPlayFlagsList] = useState([]);
  const [loadingFlags, setLoadingFlags] = useState(false);
  const [selectedGameDetail, setSelectedGameDetail] = useState(null);
  const [integrationPlatform, setIntegrationPlatform] = useState("github");
  const [integrationUsername, setIntegrationUsername] = useState("");
  const [integrationStats, setIntegrationStats] = useState(null);
  const [integrationError, setIntegrationError] = useState("");
  const [loadingIntegration, setLoadingIntegration] = useState(false);
  const [platformAnalytics, setPlatformAnalytics] = useState(null);
  const [reportingDuel, setReportingDuel] = useState(null);
  const [reportReason, setReportReason] = useState("");
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [arenaNotice, setArenaNotice] = useState("");

  const handleOpenReplay = async (duel) => {
    setSelectedDuelForReplay(duel);
    setShowReplayModal(true);
    setCurrentFrameIdx(0);
    setIsPlayingReplay(false);
    try {
      const [rep, ins] = await Promise.allSettled([
        duelsApi.getReplay(duel.id),
        duelsApi.getInsights(duel.id),
      ]);
      setReplayData(rep.status === "fulfilled" ? rep.value : null);
      setReplayInsights(ins.status === "fulfilled" ? ins.value : null);
    } catch (err) {
      console.warn("Could not load duel replay:", err);
      setReplayData(null);
      setReplayInsights(null);
    }
  };

  useEffect(() => {
    let interval;
    if (isPlayingReplay && replayData?.frames?.length) {
      interval = setInterval(() => {
        setCurrentFrameIdx((prev) => {
          if (prev >= replayData.frames.length - 1) {
            setIsPlayingReplay(false);
            return prev;
          }
          return prev + 1;
        });
      }, 1500 / replaySpeed);
    }
    return () => clearInterval(interval);
  }, [isPlayingReplay, replayData, replaySpeed]);

  const clearAllTimers = useCallback(() => {
    if (queueIntervalRef.current) clearInterval(queueIntervalRef.current);
    if (queuePollRef.current) clearInterval(queuePollRef.current);
    if (duelTimerRef.current) clearInterval(duelTimerRef.current);
    if (duelPollRef.current) clearInterval(duelPollRef.current);
    if (oppSimRef.current) clearInterval(oppSimRef.current);
    if (roomPollRef.current) clearInterval(roomPollRef.current);
  }, []);

  const handleFinishDuel = useCallback((winner) => {
    clearAllTimers();
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    setMatchWinner(winner);
    setMatchState("RESULTS");
    setExecuting(false);
  }, [clearAllTimers]);

  const loadPastDuels = useCallback(async () => {
    if (isAuthenticated) {
      try {
        const duels = await duelsApi.getMyDuels();
        setMyDuels(Array.isArray(duels) ? duels : []);
      } catch (err) {
        console.warn("Could not fetch my past duels:", err);
      }
    }
  }, [isAuthenticated]);

  const loadLeaderboard = useCallback(async () => {
    try {
      setLoadingLeaderboard(true);
      const data = await duelsApi.getLeaderboard({ limit: 15 });
      setDuelLeaderboard(Array.isArray(data) ? data : []);
    } catch (err) {
      console.warn("Could not fetch duel leaderboard:", err);
    } finally {
      setLoadingLeaderboard(false);
    }
  }, []);

  const userId = user?.id;

  const loadArenaExtras = useCallback(async () => {
    if (!isAuthenticated) return;
    const [gamesRes, achRes, advRes, fpRes, statsRes, peersRes] = await Promise.allSettled([
      duelsApi.getGames(),
      userId ? duelsApi.getUserAchievements(userId) : duelsApi.getAchievements(),
      duelsApi.getAdvancedLeaderboard(15),
      duelsApi.getFairPlaySummary(),
      duelsApi.getPlatformAnalytics(),
      profileApi.getPeers(),
    ]);
    if (gamesRes.status === "fulfilled" && Array.isArray(gamesRes.value)) setDuelGames(gamesRes.value);
    if (achRes.status === "fulfilled" && Array.isArray(achRes.value)) setDuelAchievements(achRes.value);
    if (advRes.status === "fulfilled" && Array.isArray(advRes.value)) setAdvancedLeaderboard(advRes.value);
    if (fpRes.status === "fulfilled" && fpRes.value) setFairPlaySummary(fpRes.value);
    if (statsRes.status === "fulfilled" && statsRes.value) setPlatformAnalytics(statsRes.value);
    if (peersRes.status === "fulfilled" && Array.isArray(peersRes.value)) setPeers(peersRes.value);
  }, [isAuthenticated, userId]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadPastDuels();
      loadLeaderboard();
      loadArenaExtras();

      // Check if URL has ?room=XXXXXX to auto-open join room dialog
      const roomParam = searchParams.get("room");
      if (roomParam) {
        setJoinRoomCodeInput(roomParam.trim().toUpperCase());
        setShowJoinRoomModal(true);
      }
    }, 0);

    const unsubLeaderboard = isAuthenticated
      ? wsClient.subscribe("/topic/leaderboard/updates", () => {
          loadLeaderboard();
        })
      : () => {};

    return () => {
      clearTimeout(t);
      unsubLeaderboard();
      clearAllTimers();
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    };
  }, [isAuthenticated, searchParams, loadPastDuels, loadLeaderboard, loadArenaExtras, clearAllTimers]);

  // Matchmaking Queue Quality Preview
  useEffect(() => {
    if (!isAuthenticated || matchState !== "LOBBY") return;
    let active = true;
    duelsApi
      .getMatchQuality({
        mode: selectedFormat.category,
        difficulty: selectedFormat.difficulty,
        durationSeconds: selectedFormat.duration * 60,
      })
      .then((res) => {
        if (active && res) setMatchQuality(res);
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, [isAuthenticated, matchState, selectedFormat]);

  // FairPlay Flags Inspector
  const handleInspectFairPlayFlags = async (duel) => {
    setFairPlayFlagsDuel(duel);
    setLoadingFlags(true);
    try {
      const flags = await duelsApi.getFairPlayFlags(duel.id);
      setFairPlayFlagsList(Array.isArray(flags) ? flags : []);
    } catch (err) {
      console.warn("Fairplay flags load error:", err);
      setFairPlayFlagsList([]);
    } finally {
      setLoadingFlags(false);
    }
  };

  // Anti-Cheat Proctoring Listener during live battle
  useEffect(() => {
    if (matchState !== "BATTLING") return;

    const handleSecurityViolation = (reason) => {
      const now = Date.now();
      if (now - lastViolationTimeRef.current < 1500) return;
      lastViolationTimeRef.current = now;

      const next = strikesRef.current + 1;
      strikesRef.current = next;
      setStrikes(next);

      if (next > 3) {
        handleFinishDuel("OPPONENT");
      } else {
        setWarningMessage(reason);
        setShowWarningModal(true);
      }
    };

    const onFullscreenChange = () => {
      if (!document.fullscreenElement) {
        handleSecurityViolation("Exited fullscreen mode during live duel.");
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        handleSecurityViolation("Switched browser tab or minimized window during live duel.");
      }
    };

    const onWindowBlur = () => {
      handleSecurityViolation("Switched away from live duel battle window.");
    };

    const onKeyDown = (e) => {
      // Block F12
      if (e.key === "F12" || e.keyCode === 123) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }
      // Block Ctrl+Shift+I / J / C
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && ["I", "i", "J", "j", "C", "c"].includes(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }
      // Block Ctrl+U
      if ((e.ctrlKey || e.metaKey) && (e.key === "u" || e.key === "U")) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }
    };

    const onContextMenu = (e) => {
      e.preventDefault();
      return false;
    };

    document.addEventListener("fullscreenchange", onFullscreenChange);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("blur", onWindowBlur);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("contextmenu", onContextMenu);

    return () => {
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("blur", onWindowBlur);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("contextmenu", onContextMenu);
    };
  }, [matchState, handleFinishDuel]);

  // Private Custom Duel Room Handlers
  const handleCreatePrivateRoom = async () => {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: "/arena" } });
      return;
    }
    setIsCreatingRoom(true);
    setRoomError("");
    try {
      const roomRes = await duelsApi.createCustomRoom({
        mode: customRoomMode,
        difficulty: customRoomDifficulty,
        durationSeconds: customRoomDuration * 60,
        topic: customRoomTopic,
        allowSpectators: allowSpectators,
      });

      if (roomRes && roomRes.inviteCode) {
        setCreatedRoom({
          ...roomRes,
          topic: customRoomTopic,
          allowSpectators: allowSpectators,
        });
        setShowCreateRoomModal(true);

        if (roomPollRef.current) clearInterval(roomPollRef.current);
        roomPollRef.current = setInterval(async () => {
          try {
            const check = await duelsApi.getById(roomRes.id);
            if (check && check.status === "ACTIVE") {
              clearInterval(roomPollRef.current);
              setShowCreateRoomModal(false);
              setCreatedRoom(null);
              handleOpponentMatched({
                name: check.opponentName || "Challenger Knight",
                rating: check.player2RatingBefore || 1500,
                avatar: (check.opponentName || "CK").slice(0, 2).toUpperCase(),
                college: `Private Room #${roomRes.inviteCode}`,
                isBot: false,
                problemId: check.problemId,
                duelId: check.id,
                isPrivateRoom: true,
                roomCode: roomRes.inviteCode,
                durationSeconds: check.durationSeconds || customRoomDuration * 60,
                topic: customRoomTopic,
              });
            }
          } catch (pollErr) {
            console.warn("Custom room poll check:", pollErr);
          }
        }, 2000);
      }
    } catch (err) {
      console.warn("Failed to create room on server:", err);
      const msg = err?.response?.data || err?.message || "Unable to create custom arena room.";
      setRoomError(typeof msg === "string" ? msg : "Unable to create custom arena room.");
    } finally {
      setIsCreatingRoom(false);
    }
  };

  const handleJoinPrivateRoom = async (codeToJoin) => {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: "/arena" } });
      return;
    }
    const cleanCode = (codeToJoin || joinRoomCodeInput).trim().toUpperCase();
    if (!cleanCode || cleanCode.length < 4) {
      setRoomError("Please enter a valid 6-digit room code.");
      return;
    }
    setIsJoiningRoom(true);
    setRoomError("");
    try {
      const joinRes = await duelsApi.joinCustomRoom(cleanCode);
      if (joinRes && joinRes.id) {
        setShowJoinRoomModal(false);
        setJoinRoomCodeInput("");
        handleOpponentMatched({
          name: joinRes.challengerName || "Room Host",
          rating: joinRes.player1RatingBefore || 1500,
          avatar: (joinRes.challengerName || "RH").slice(0, 2).toUpperCase(),
          college: `Private Room #${cleanCode}`,
          isBot: false,
          problemId: joinRes.problemId,
          duelId: joinRes.id,
          isPrivateRoom: true,
          roomCode: cleanCode,
          durationSeconds: joinRes.durationSeconds || 15 * 60,
        });
      }
    } catch (err) {
      console.warn("Failed to join room:", err);
      const msg = err?.response?.data || err?.message || "Room not found or already full.";
      setRoomError(typeof msg === "string" ? msg : "Room not found or already full.");
    } finally {
      setIsJoiningRoom(false);
    }
  };

  const handleCopyCode = (code) => {
    if (!code) return;
    navigator.clipboard.writeText(code).then(() => {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    });
  };

  const handleCopyLink = (code) => {
    if (!code) return;
    const url = `${window.location.origin}/arena?room=${code}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    });
  };

  const handleCloseCreateModal = () => {
    if (roomPollRef.current) clearInterval(roomPollRef.current);
    if (createdRoom?.id) {
      duelsApi.abandon(createdRoom.id).catch(() => {});
    }
    setShowCreateRoomModal(false);
    setCreatedRoom(null);
  };

  // Start matchmaking queue using real backend API
  const handleStartQueue = async () => {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: "/arena" } });
      return;
    }

    setMatchState("QUEUEING");
    setQueueTimer(0);
    setActiveDuelId(null);
    setDuelSummary(null);
    setChallengeError("");
    setIsBotMatch(false);

    // Local seconds counter for UI
    queueIntervalRef.current = setInterval(() => {
      setQueueTimer((prev) => prev + 1);
    }, 1000);

    try {
      // 1. Call Backend Matchmaking
      const duelRes = await duelsApi.joinMatchmaking({
        mode: selectedFormat.category,
        difficulty: selectedFormat.difficulty,
        durationSeconds: selectedFormat.duration * 60,
        maxRatingGap: 350,
      });

      if (duelRes && duelRes.id) {
        setActiveDuelId(duelRes.id);

        // Case A: Real opponent found immediately!
        if (duelRes.status === "ACTIVE") {
          handleOpponentMatched({
            name: duelRes.opponentName || duelRes.challengerName || "Matched Knight",
            rating: duelRes.player2RatingBefore ?? "—",
            avatar: (duelRes.opponentName || "MK").slice(0, 2).toUpperCase(),
            college: "Competitive Arena",
            isBot: false,
            problemId: duelRes.problemId,
            duelId: duelRes.id,
          });
          return;
        }

        // Case B: In queue (PENDING). Poll backend every 2.5s for opponent joining
        queuePollRef.current = setInterval(async () => {
          try {
            const check = await duelsApi.getById(duelRes.id);
            if (check && check.status === "ACTIVE") {
              clearInterval(queuePollRef.current);
              handleOpponentMatched({
                name: check.opponentName || check.challengerName || "Matched Knight",
                rating: check.player2RatingBefore ?? "—",
                avatar: (check.opponentName || "MK").slice(0, 2).toUpperCase(),
                college: "Competitive Arena",
                isBot: false,
                problemId: check.problemId,
                duelId: check.id,
              });
            }
          } catch (pollErr) {
            console.warn("Poll check error:", pollErr);
          }
        }, 2500);
      }
    } catch (err) {
      if (queueIntervalRef.current) clearInterval(queueIntervalRef.current);
      if (queuePollRef.current) clearInterval(queuePollRef.current);
      setMatchState("LOBBY");
      setArenaError(
        err?.response?.data?.message ||
          "Unable to reach matchmaking server. Please retry or use Spar with Practice Bot."
      );
    }
  };

  // Pair with an automated practice sparring bot (when user chooses or after timeout)
  const handleSparWithBot = () => {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: "/arena" } });
      return;
    }
    if (queueIntervalRef.current) clearInterval(queueIntervalRef.current);
    if (queuePollRef.current) clearInterval(queuePollRef.current);

    setIsBotMatch(true);
    handleOpponentMatched({
      name: "Training AI Bot",
      rating: "Bot",
      avatar: "AI",
      college: "Automated Practice",
      isBot: true,
    });
  };

  const handleAcceptInvite = async (duel) => {
    try {
      const accepted = await duelsApi.accept(duel.id);
      setActiveDuelId(accepted?.id || duel.id);
      setDuelSummary(accepted || duel);
      setIsBotMatch(false);
      await loadPastDuels();
      await handleOpponentMatched({
        name: accepted?.challengerName || duel.challengerName || "Challenger",
        rating: accepted?.player1RatingBefore ?? "—",
        avatar: (accepted?.challengerName || "CH").slice(0, 2).toUpperCase(),
        college: "Direct Challenge",
        isBot: false,
        problemId: accepted?.problemId || duel.problemId,
        duelId: accepted?.id || duel.id,
        durationSeconds: accepted?.durationSeconds || duel.durationSeconds,
      });
    } catch (err) {
      setArenaError(err?.response?.data?.message || "Failed to accept duel invite.");
    }
  };

  const handleDeclineInvite = async (duelId) => {
    try {
      await duelsApi.decline(duelId);
      setArenaNotice(`Duel #${duelId} declined.`);
      await loadPastDuels();
    } catch (err) {
      setArenaError(err?.response?.data?.message || "Failed to decline duel invite.");
    }
  };

  const handleLookupRoomPreview = async (code) => {
    const clean = (code || "").trim().toUpperCase();
    if (!isAuthenticated || clean.length < 4) {
      setRoomPreview(null);
      return;
    }
    try {
      const info = await duelsApi.getRoomByCode(clean);
      setRoomPreview(info || null);
    } catch {
      setRoomPreview(null);
    }
  };

  const handleChallengePeer = async () => {
    if (!selectedPeerId) return;
    const peer = peers.find((p) => String(p.id) === String(selectedPeerId));
    try {
      const created = await duelsApi.challenge({
        opponentId: Number(selectedPeerId),
        mode: selectedFormat.category,
        difficulty: selectedFormat.difficulty,
        durationSeconds: selectedFormat.duration * 60,
      });
      setArenaNotice(
        `Challenge sent to ${peer?.name || "Knight #" + selectedPeerId} (Duel #${created?.id}).`
      );
      setSelectedPeerId("");
      loadPastDuels();
    } catch (err) {
      setArenaError(err?.response?.data?.message || "Failed to send peer challenge.");
    }
  };

  const handleSubmitFairPlayReport = async (e) => {
    e.preventDefault();
    if (!reportingDuel || !reportReason.trim()) return;
    const reportedUserId =
      Number(reportingDuel.challengerId) === Number(user?.id)
        ? reportingDuel.opponentId
        : reportingDuel.challengerId;
    if (!reportedUserId) return;
    try {
      setReportSubmitting(true);
      await duelsApi.reportFairPlay({
        duelId: reportingDuel.id,
        reportedUserId,
        reason: reportReason.trim(),
      });
      setArenaNotice(`Fair-play report submitted for Duel #${reportingDuel.id}.`);
      setReportingDuel(null);
      setReportReason("");
      loadArenaExtras();
    } catch (err) {
      setArenaError(err?.response?.data?.message || "Could not submit fair-play report.");
    } finally {
      setReportSubmitting(false);
    }
  };

  // Launch a direct duel challenge triggered from leaderboard or profile
  const handleStartDirectChallenge = async (targetName, targetRating) => {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: "/arena" } });
      return;
    }
    setChallengeError("");
    setIsBotMatch(false);
    setDuelSummary(null);
    if (queueIntervalRef.current) clearInterval(queueIntervalRef.current);
    if (queuePollRef.current) clearInterval(queuePollRef.current);

    if (!challengeOpponentId) {
      setChallengeError("Select a specific opponent from the Leaderboard to launch a direct duel challenge.");
      return;
    }

    try {
      const duelRes = await duelsApi.challenge({
        opponentId: Number(challengeOpponentId),
        mode: selectedFormat.category,
        difficulty: selectedFormat.difficulty,
        durationSeconds: selectedFormat.duration * 60,
      });
      setActiveDuelId(duelRes?.id || null);
      setDuelSummary(duelRes || null);

      if (duelRes && duelRes.status === "ACTIVE") {
        handleOpponentMatched({
          name: duelRes.opponentName || targetName,
          rating: duelRes.player2RatingBefore ?? (targetRating ? Number(targetRating) : "—"),
          avatar: (targetName || "KN").slice(0, 2).toUpperCase(),
          college: "Global Knights Division",
          isBot: false,
          problemId: duelRes.problemId,
          duelId: duelRes.id,
          isDirectChallenge: true,
        });
        return;
      }

      if (duelRes && duelRes.id) {
        setMatchState("QUEUEING");
        setQueueTimer(0);
        queueIntervalRef.current = setInterval(() => {
          setQueueTimer((prev) => prev + 1);
        }, 1000);
        queuePollRef.current = setInterval(async () => {
          try {
            const check = await duelsApi.getById(duelRes.id);
            if (check && check.status === "ACTIVE") {
              clearInterval(queuePollRef.current);
              clearInterval(queueIntervalRef.current);
              setDuelSummary(check);
              handleOpponentMatched({
                name: check.opponentName || targetName,
                rating: check.player2RatingBefore ?? (targetRating ? Number(targetRating) : "—"),
                avatar: (targetName || "KN").slice(0, 2).toUpperCase(),
                college: "Global Knights Division",
                isBot: false,
                problemId: check.problemId,
                duelId: check.id,
                isDirectChallenge: true,
              });
            }
          } catch (pollErr) {
            console.warn("Direct challenge poll issue:", pollErr);
          }
        }, 2500);
      }
    } catch (err) {
      setChallengeError(
        err?.response?.data?.message ||
          (typeof err?.response?.data === "string" ? err.response.data : null) ||
          "Could not send direct challenge to this player."
      );
    }
  };

  const handleOpponentMatched = async (matchedOpponent) => {
    if (queueIntervalRef.current) clearInterval(queueIntervalRef.current);
    if (queuePollRef.current) clearInterval(queuePollRef.current);
    if (roomPollRef.current) clearInterval(roomPollRef.current);

    setOpponent(matchedOpponent);
    if (matchedOpponent.duelId) {
      setActiveDuelId(matchedOpponent.duelId);
    }

    const formatStarter = (p) => ({
      id: p.id,
      title: p.title,
      difficulty: p.difficulty || selectedFormat.difficulty,
      description: p.description || "Solve this algorithmic challenge according to test case constraints.",
      sampleInput: p.sampleInput || "Standard input format",
      sampleOutput: p.sampleOutput || "Expected output",
      constraints: [p.inputFormat || "Standard constraints", `Time limit: ${p.timeLimitSeconds || 2}s`],
      starter: {
        JavaScript: `// Problem: ${p.title}\nfunction solve() {\n  // Write solution here\n}`,
        Python: `# Problem: ${p.title}\ndef solve():\n    pass`,
        Java: `import java.util.*;\n\npublic class Solution {\n    public static void main(String[] args) {\n        // Write solution here\n    }\n}`,
        "C++": `#include <iostream>\nusing namespace std;\n\nint main() {\n    // Write solution here\n    return 0;\n}`,
      },
    });

    // Load problem from backend if problemId exists, otherwise pick from live problem set
    let chosenProblem = null;
    if (matchedOpponent.problemId) {
      try {
        const p = await problemsApi.getProblem(matchedOpponent.problemId);
        if (p && p.title) chosenProblem = formatStarter(p);
      } catch (err) {
        console.warn("Problem fetch issue:", err);
      }
    }

    if (!chosenProblem) {
      try {
        const res = await problemsApi.getProblemSet({
          page: 0,
          size: 10,
          difficulty: matchedOpponent.difficulty || selectedFormat.difficulty,
        });
        const list = res?.content || [];
        const picked = list[0];
        if (picked?.title) chosenProblem = formatStarter(picked);
      } catch (err) {
        console.warn("Problem set fetch issue:", err);
      }
    }

    if (!chosenProblem) {
      setArenaError("No live arena problem could be loaded from backend. Please ensure problems are published.");
      setMatchState("LOBBY");
      return;
    }
    setArenaError("");

    setActiveProblem(chosenProblem);
    setCode(chosenProblem.starter[language] || chosenProblem.starter.JavaScript);

    setMatchState("MATCH_FOUND");
  };

  const handleEnterDuelFullscreen = async () => {
    try {
      if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch (e) {
      console.warn("Fullscreen request error:", e);
    }
    strikesRef.current = 0;
    setStrikes(0);
    const battleDuration = opponent?.durationSeconds || selectedFormat.duration * 60;
    startDuelBattle(battleDuration, opponent?.isBot);
  };

  const handleCancelQueue = async () => {
    clearAllTimers();
    if (activeDuelId && !isBotMatch) {
      try {
        await duelsApi.abandon(activeDuelId);
      } catch (e) {
        console.warn("Abandon queue error:", e);
      }
    }
    setMatchState("LOBBY");
    setQueueTimer(0);
    setActiveDuelId(null);
  };

  const startDuelBattle = (durationSeconds, isBot) => {
    setMatchState("BATTLING");
    duelTimeLeftRef.current = durationSeconds;
    setDuelTimeLeft(durationSeconds);
    setMyProgress(0);
    setOpponentProgress(5);
    setConsoleOutput("");

    // Duel countdown timer
    duelTimerRef.current = setInterval(() => {
      duelTimeLeftRef.current = Math.max(0, duelTimeLeftRef.current - 1);
      setDuelTimeLeft(duelTimeLeftRef.current);
      if (duelTimeLeftRef.current <= 0) {
        clearInterval(duelTimerRef.current);
        handleFinishDuel("OPPONENT", "Time Expired");
      }
    }, 1000);

    // Opponent state polling
    if (!isBot && activeDuelId) {
      // Poll backend every 4 seconds to check if real peer completed
      duelPollRef.current = setInterval(async () => {
        try {
          const duelStatus = await duelsApi.getById(activeDuelId);
          if (duelStatus) {
            setDuelSummary(duelStatus);
            const amIChallenger =
              !duelStatus.challengerId || Number(duelStatus.challengerId) === Number(user?.id);
            const oppCompleted = amIChallenger ? duelStatus.player2Completed : duelStatus.player1Completed;
            const oppScore = amIChallenger ? duelStatus.player2Score : duelStatus.player1Score;

            if (oppCompleted || duelStatus.status === "COMPLETED") {
              if (duelStatus.winnerId && Number(duelStatus.winnerId) !== Number(user?.id)) {
                clearInterval(duelPollRef.current);
                setOpponentProgress(100);
                handleFinishDuel("OPPONENT", "Opponent solved first!");
              }
            } else if (oppScore) {
              setOpponentProgress(Math.min(90, Math.round(oppScore)));
            }
          }
        } catch (e) {
          console.warn("Duel poll issue:", e);
        }
      }, 4000);
    } else {
      // Sparring Bot simulated incremental progress
      oppSimRef.current = setInterval(() => {
        setOpponentProgress((prev) => {
          if (prev >= 85) return prev;
          return prev + Math.floor(Math.random() * 8) + 4;
        });
      }, 5000);
    }
  };

  const handleRunCode = async () => {
    setExecuting(true);
    setConsoleOutput("Running solution through sandboxed duel runner...");

    try {
      const res = await submissionsApi.runCode({
        problemId: activeProblem.id,
        language: language === "C++" ? "CPP" : language.toUpperCase(),
        code: code,
      });

      setConsoleOutput(
        `✓ Test Run: ${res.status || "Completed"}\nOutput:\n${res.output || "(empty stdout)"}\nExecution Time: ${res.executionTime ?? 0} ms`
      );
      if (res.status === "Accepted" || res.status === "ACCEPTED") {
        setMyProgress((prev) => Math.max(prev, 50));
      }
    } catch (err) {
      setConsoleOutput(
        `Execution failed: ${err?.response?.data?.message || err.message || "Unable to reach judge sandbox."}`
      );
    } finally {
      setExecuting(false);
    }
  };

  const handleSubmitSolution = async () => {
    setExecuting(true);
    setConsoleOutput("Submitting final solution to competitive judge...");

    try {
      const submitRes = await submissionsApi.submitCode({
        problemId: activeProblem.id,
        language: language === "C++" ? "CPP" : language.toUpperCase(),
        code: code,
      });
      const accepted = submitRes && (submitRes.status === "Accepted" || submitRes.status === "ACCEPTED");
      if (!accepted) {
        setConsoleOutput(`Submission verdict: ${submitRes?.status || "Rejected"}\n${submitRes?.output || ""}`);
        setExecuting(false);
        return;
      }

      setMyProgress(100);
      setConsoleOutput("🎉 ALL TEST CASES PASSED! Status: ACCEPTED by Judge");

      if (activeDuelId) {
        try {
          const updatedDuel = await duelsApi.submit(activeDuelId, {
            score: 100,
            completed: true,
            gameData: "ACCEPTED",
          });
          if (updatedDuel) {
            setDuelSummary(updatedDuel);
          }
        } catch (submitErr) {
          console.warn("Duel submit sync error:", submitErr);
        }
      }

      setTimeout(() => {
        handleFinishDuel("YOU", "First Accepted Solution");
        loadPastDuels();
      }, 1200);
    } catch (err) {
      setConsoleOutput(
        `Submission failed: ${err?.response?.data?.message || err.message || "Unable to submit solution."}`
      );
      setExecuting(false);
    }
  };

  const handleSurrender = async () => {
    setConfirmSurrender(false);
    if (activeDuelId) {
      try {
        await duelsApi.abandon(activeDuelId);
      } catch (e) {
        console.warn("Abandon error:", e);
      }
    }
    handleFinishDuel("OPPONENT", "Forfeited");
  };

  const formatTimer = (secs) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${mins.toString().padStart(2, "0")}:${rem.toString().padStart(2, "0")}`;
  };

  return (
    <main className="min-h-screen bg-[#F4F5F8] px-4 pb-16 pt-8 text-[#0A0E1A] sm:px-8">
      <div className="mx-auto max-w-6xl">
        {arenaError && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs font-medium text-[#B91C1C]">
            <span>{arenaError}</span>
            <button
              type="button"
              onClick={() => setArenaError("")}
              className="font-bold hover:underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}
        {/* MATCHMAKING OVERLAY */}
        <AnimatePresence>
          {matchState === "QUEUEING" && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0E1A]/45 backdrop-blur-sm p-4"
            >
              <div className="relative w-full max-w-[min(420px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white p-8 text-center shadow-2xl">
                <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#FECACA] bg-[#FEF2F2] text-[#E5322D]">
                  <Loader2 size={30} className="animate-spin" />
                </div>

                <h3 className="font-heading text-xl font-bold text-[#0A0E1A]">
                  Searching for a Rival Knight
                </h3>
                <p className="mt-1.5 text-xs text-[#5A6478]">
                  Format: <span className="font-semibold text-[#E5322D]">{selectedFormat.title}</span> ({selectedFormat.difficulty})
                </p>

                <div className="mt-5 flex items-center justify-center gap-2 font-mono text-2xl font-extrabold text-[#0A0E1A]">
                  <Clock3 size={20} className="text-[#E5322D]" />
                  <span>{formatTimer(queueTimer)}</span>
                </div>

                <div className="mt-6 space-y-2.5">
                  {queueTimer >= 8 && (
                    <button
                      type="button"
                      onClick={handleSparWithBot}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#E5322D] hover:bg-[#D32F2F] text-white px-4 py-2.5 text-xs font-semibold transition shadow-sm"
                    >
                      <Bot size={15} />
                      Spar with Training AI Bot Now
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleCancelQueue}
                    className="w-full rounded-xl border border-[#E5E7EB] bg-white px-4 py-2.5 text-xs font-semibold text-[#0A0E1A] hover:bg-[#F8FAFC] transition"
                  >
                    Cancel Matchmaking
                  </button>
                </div>

                <p className="mt-4 text-[11px] text-[#5A6478]">
                  {queueTimer < 8
                    ? "Matching with online peers within 350 Elo rating gap..."
                    : "No human knight queued yet. You can spar with our AI Bot or wait."}
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* CREATE PRIVATE ROOM MODAL */}
        <AnimatePresence>
          {showCreateRoomModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0E1A]/45 backdrop-blur-sm p-4"
            >
              <motion.div
                initial={{ scale: 0.96, y: 12 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.96, y: 12 }}
                className="relative w-full max-w-[min(520px,calc(100vw-2rem))] max-h-[82dvh] overflow-y-auto rounded-2xl border border-[#E5E7EB] bg-white p-6 sm:p-8 text-center shadow-2xl"
              >
                <button
                  type="button"
                  onClick={handleCloseCreateModal}
                  aria-label="Close modal"
                  className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-lg text-[#5A6478] hover:bg-[#F4F5F8] hover:text-[#0A0E1A] transition"
                >
                  <X size={18} />
                </button>

                {!createdRoom ? (
                  <div>
                    <div className="inline-flex items-center gap-2 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#B45309] mb-3">
                      <Swords size={13} />
                      Host Private Duel
                    </div>
                    <h3 className="font-heading text-2xl font-bold text-[#0A0E1A]">
                      Create Private Duel Room
                    </h3>
                    <p className="mt-1 text-xs text-[#5A6478]">
                      Configure round specs and generate an instant 6-digit code for your friend.
                    </p>

                    <div className="mt-6 space-y-4 text-left">
                      <div>
                        <label className="text-xs font-mono font-bold uppercase tracking-wider text-[#5A6478]">
                          Round Duration
                        </label>
                        <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {[5, 10, 15, 25].map((mins) => (
                            <button
                              key={mins}
                              type="button"
                              onClick={() => setCustomRoomDuration(mins)}
                              className={`rounded-xl border py-2 text-xs font-semibold transition ${
                                customRoomDuration === mins
                                  ? "border-[#E5322D] bg-[#FEF2F2] text-[#E5322D]"
                                  : "border-[#E5E7EB] bg-[#F8FAFC] text-[#0A0E1A] hover:border-[#CBD5E1]"
                              }`}
                            >
                              {mins} Mins
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="text-xs font-mono font-bold uppercase tracking-wider text-[#5A6478]">
                          Challenge Difficulty
                        </label>
                        <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {["EASY", "MEDIUM", "HARD", "ANY"].map((diff) => (
                            <button
                              key={diff}
                              type="button"
                              onClick={() => setCustomRoomDifficulty(diff)}
                              className={`rounded-xl border py-2 text-xs font-semibold transition ${
                                customRoomDifficulty === diff
                                  ? "border-[#E5322D] bg-[#FEF2F2] text-[#E5322D]"
                                  : "border-[#E5E7EB] bg-[#F8FAFC] text-[#0A0E1A] hover:border-[#CBD5E1]"
                              }`}
                            >
                              {diff}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="text-xs font-mono font-bold uppercase tracking-wider text-[#5A6478]">
                          Problem Topic
                        </label>
                        <div className="mt-2 grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {[
                            { id: "ALL", label: "Mixed / All" },
                            { id: "ARRAYS", label: "Arrays & Hash" },
                            { id: "STRINGS", label: "Strings" },
                            { id: "SEARCH", label: "Binary Search" },
                            { id: "DP", label: "Dynamic Prog" },
                            { id: "TREES", label: "Trees & Graphs" },
                          ].map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => setCustomRoomTopic(t.id)}
                              className={`rounded-xl border py-2 px-2 text-[11px] font-semibold transition ${
                                customRoomTopic === t.id
                                  ? "border-[#E5322D] bg-[#FEF2F2] text-[#E5322D]"
                                  : "border-[#E5E7EB] bg-[#F8FAFC] text-[#0A0E1A] hover:border-[#CBD5E1]"
                              }`}
                            >
                              {t.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3.5 flex items-center justify-between gap-3">
                        <div>
                          <span className="text-xs font-bold text-[#0A0E1A] block">Allow Live Spectators</span>
                          <span className="text-[11px] text-[#5A6478]">Allow peers to watch this duel</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setAllowSpectators(!allowSpectators)}
                          className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                            allowSpectators
                              ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]"
                              : "border-[#E5E7EB] bg-white text-[#5A6478]"
                          }`}
                        >
                          {allowSpectators ? "Public" : "Private"}
                        </button>
                      </div>
                    </div>

                    <div className="mt-6 flex gap-3">
                      <button
                        type="button"
                        onClick={handleCloseCreateModal}
                        className="flex-1 rounded-xl border border-[#E5E7EB] bg-white px-4 py-2.5 text-xs font-semibold text-[#5A6478] hover:text-[#0A0E1A] transition"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleCreatePrivateRoom}
                        disabled={isCreatingRoom}
                        className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#E5322D] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#D32F2F] transition shadow-sm disabled:opacity-50"
                      >
                        {isCreatingRoom ? <Loader2 size={15} className="animate-spin" /> : <Zap size={15} />}
                        Generate Code
                      </button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="inline-flex items-center gap-2 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#065F46] mb-3">
                      <Zap size={13} />
                      Room Code Active
                    </div>
                    <h3 className="font-heading text-2xl font-bold text-[#0A0E1A]">
                      Waiting for Opponent
                    </h3>
                    <p className="mt-1 text-xs text-[#5A6478]">
                      Share this 6-digit code or link with your opponent. Once they join, the duel starts.
                    </p>

                    <div className="my-6 flex items-center justify-center gap-2">
                      {createdRoom.inviteCode.split("").map((digit, idx) => (
                        <div
                          key={idx}
                          className="flex h-14 w-11 sm:h-16 sm:w-13 items-center justify-center rounded-xl border border-[#FECACA] bg-[#FEF2F2] font-mono text-2xl sm:text-3xl font-extrabold text-[#E5322D]"
                        >
                          {digit}
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleCopyCode(createdRoom.inviteCode)}
                        className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-4 py-2.5 text-xs font-semibold text-[#0A0E1A] hover:bg-[#F8FAFC] transition"
                      >
                        {copiedCode ? <Check size={14} className="text-[#059669]" /> : <Copy size={14} />}
                        {copiedCode ? "Code Copied!" : "Copy Code"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyLink(createdRoom.inviteCode)}
                        className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#E5322D] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#D32F2F] transition"
                      >
                        {copiedLink ? <Check size={14} /> : <Link2 size={14} />}
                        {copiedLink ? "Link Copied!" : "Copy Invite Link"}
                      </button>
                    </div>

                    <div className="mt-5 flex items-center justify-center gap-2.5 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3 text-xs text-[#5A6478]">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#059669] animate-pulse" />
                      <span>
                        Room #{createdRoom.inviteCode} · {customRoomDuration}m {customRoomDifficulty}
                      </span>
                    </div>

                    <div className="mt-5 space-y-2">
                      <button
                        type="button"
                        onClick={() => {
                          handleCloseCreateModal();
                          handleSparWithBot();
                        }}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white px-4 py-2.5 text-xs font-semibold transition"
                      >
                        <Bot size={14} />
                        Spar with AI Bot Instead
                      </button>
                      <button
                        type="button"
                        onClick={handleCloseCreateModal}
                        className="w-full rounded-xl px-4 py-2 text-xs font-semibold text-[#5A6478] hover:text-[#0A0E1A] transition"
                      >
                        Cancel Room
                      </button>
                    </div>
                  </div>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* JOIN PRIVATE ROOM MODAL */}
        <AnimatePresence>
          {showJoinRoomModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0E1A]/45 backdrop-blur-sm p-4"
            >
              <motion.div
                initial={{ scale: 0.96, y: 12 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.96, y: 12 }}
                className="relative w-full max-w-[min(420px,calc(100vw-2rem))] rounded-2xl border border-[#E5E7EB] bg-white p-6 sm:p-8 text-center shadow-2xl"
              >
                <button
                  type="button"
                  onClick={() => {
                    setShowJoinRoomModal(false);
                    setRoomError("");
                  }}
                  aria-label="Close modal"
                  className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-lg text-[#5A6478] hover:bg-[#F4F5F8] hover:text-[#0A0E1A] transition"
                >
                  <X size={18} />
                </button>

                <div className="inline-flex items-center gap-2 rounded-full bg-[#F8FAFC] border border-[#E5E7EB] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#0A0E1A] mb-3">
                  <Key size={13} className="text-[#E5322D]" />
                  Join Private Duel
                </div>
                <h3 className="font-heading text-2xl font-bold text-[#0A0E1A]">
                  Enter 6-Digit Room Code
                </h3>
                <p className="mt-1 text-xs text-[#5A6478]">
                  Enter the room code shared by your peer to join their 1v1 arena.
                </p>

                <div className="my-5">
                  <input
                    type="text"
                    maxLength={10}
                    autoFocus
                    value={joinRoomCodeInput}
                    onChange={(e) => {
                      const val = e.target.value.toUpperCase();
                      setJoinRoomCodeInput(val);
                      setRoomError("");
                      handleLookupRoomPreview(val);
                    }}
                    placeholder="e.g. 849201"
                    className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-4 py-3 text-center font-mono text-2xl font-extrabold tracking-widest text-[#E5322D] uppercase placeholder:text-[#94A3B8] focus:border-[#E5322D] focus:bg-white focus:outline-none"
                  />
                  {roomPreview && (
                    <div className="mt-3 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-2 text-[11px] font-semibold text-[#065F46]">
                      Room by {roomPreview.challengerName || "Host"} · {roomPreview.difficulty || "MEDIUM"} · {Math.round((roomPreview.durationSeconds || 900) / 60)}m
                    </div>
                  )}
                </div>

                {roomError && (
                  <div className="mb-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs font-semibold text-[#B91C1C]">
                    {roomError}
                  </div>
                )}

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setShowJoinRoomModal(false);
                      setRoomError("");
                    }}
                    className="flex-1 rounded-xl border border-[#E5E7EB] bg-white px-4 py-2.5 text-xs font-semibold text-[#5A6478] hover:text-[#0A0E1A] transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleJoinPrivateRoom(joinRoomCodeInput)}
                    disabled={isJoiningRoom || !joinRoomCodeInput.trim()}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#E5322D] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#D32F2F] transition disabled:opacity-50"
                  >
                    {isJoiningRoom ? <Loader2 size={15} className="animate-spin" /> : <Swords size={15} />}
                    Enter Room
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* MATCH FOUND OVERLAY */}
        <AnimatePresence>
          {matchState === "MATCH_FOUND" && (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0E1A]/50 backdrop-blur-sm p-4"
            >
              <div className="w-full max-w-[min(480px,calc(100vw-2rem))] rounded-2xl border border-[#E5E7EB] bg-white p-8 text-center shadow-2xl">
                <div className="inline-flex items-center gap-2 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#065F46] mb-5">
                  <Zap size={13} className="text-[#059669]" />
                  Match Found · Ready to Duel
                </div>

                <div className="flex items-center justify-around my-5">
                  <div className="flex flex-col items-center">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E5322D] text-lg font-extrabold text-white">
                      {(user?.name || "YOU").slice(0, 2).toUpperCase()}
                    </div>
                    <p className="mt-2 text-sm font-bold text-[#0A0E1A]">{user?.name || "You"}</p>
                    <span className="text-xs text-[#059669] font-semibold">Ready</span>
                  </div>

                  <VersusClash className="h-14 w-14" />

                  <div className="flex flex-col items-center">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F8FAFC] text-lg font-extrabold text-[#0A0E1A] border border-[#E5E7EB]">
                      {opponent?.isBot ? <Bot size={24} className="text-[#2563EB]" /> : opponent?.avatar || "OP"}
                    </div>
                    <p className="mt-2 text-sm font-bold text-[#0A0E1A]">{opponent?.name || "Opponent"}</p>
                    <span className="text-xs text-[#5A6478]">
                      {opponent?.isBot ? "AI Sparring Knight" : `${opponent?.rating || 1450} Elo`}
                    </span>
                  </div>
                </div>

                <div className="mt-4 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-4 text-left">
                  <p className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#5A6478]">
                    Assigned Challenge
                  </p>
                  <p className="font-heading text-sm font-bold text-[#0A0E1A] mt-1">
                    {activeProblem.title}
                  </p>
                  <p className="text-xs text-[#5A6478] mt-0.5">
                    Difficulty: {activeProblem.difficulty} · Time Limit: {selectedFormat.duration} Mins
                  </p>
                </div>

                <div className="mt-4 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-3 text-left text-xs text-[#065F46]">
                  <div className="flex items-center gap-1.5 font-bold text-[11px] mb-0.5">
                    <ShieldCheck size={14} /> Fullscreen Anti-Cheat Active
                  </div>
                  <span>Max 3 tab-switches allowed. Exceeding 3 violations results in forfeit.</span>
                </div>

                <button
                  type="button"
                  onClick={handleEnterDuelFullscreen}
                  className="mt-5 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#E5322D] px-6 py-3 text-xs font-semibold text-white hover:bg-[#D32F2F] transition shadow-sm"
                >
                  <Zap size={15} />
                  Enter Fullscreen &amp; Begin Battle
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* MATCH RESULTS MODAL */}
        <AnimatePresence>
          {matchState === "RESULTS" && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0E1A]/45 backdrop-blur-sm p-4"
            >
              <div className="relative w-full max-w-[min(420px,calc(100vw-2rem))] rounded-2xl border border-[#E5E7EB] bg-white p-8 text-center shadow-2xl">
                {(() => {
                  const amIChallenger =
                    !duelSummary?.challengerId || Number(duelSummary.challengerId) === Number(user?.id);
                  const ratingBefore = amIChallenger
                    ? duelSummary?.player1RatingBefore
                    : duelSummary?.player2RatingBefore;
                  const ratingAfter = amIChallenger
                    ? duelSummary?.player1RatingAfter
                    : duelSummary?.player2RatingAfter;
                  const hasEloDelta = ratingBefore != null && ratingAfter != null;
                  const eloDelta = hasEloDelta ? ratingAfter - ratingBefore : null;
                  const formattedDelta = hasEloDelta
                    ? `${eloDelta >= 0 ? "+" : ""}${eloDelta} Elo`
                    : isBotMatch
                    ? "Unranked"
                    : "Pending sync";

                  return matchWinner === "YOU" ? (
                    <>
                      <TrophyIllustration className="mx-auto h-20 w-20 mb-3" />
                      <div className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] px-3 py-1 text-xs font-bold uppercase text-[#065F46] mb-2">
                        <Sparkles size={13} />
                        Victory Achieved
                      </div>
                      <h3 className="font-heading text-2xl font-extrabold text-[#0A0E1A]">
                        You Won the Duel!
                      </h3>
                      <p className="mt-1 text-xs text-[#5A6478]">
                        You defeated {opponent?.name} in head-to-head combat.
                      </p>

                      <div className="my-6 grid grid-cols-2 gap-3 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-4 text-center">
                        <div>
                          <p className="text-xs text-[#5A6478]">Reward</p>
                          <p className="font-heading text-lg font-extrabold text-[#E5322D]">
                            {isBotMatch ? "Practice" : `+${selectedFormat.reward}`}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-[#5A6478]">Rating Change</p>
                          <p className="font-heading text-lg font-extrabold text-[#059669]">{formattedDelta}</p>
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#FECACA] bg-[#FEF2F2] text-[#E5322D]">
                        <Shield size={30} />
                      </div>
                      <h3 className="font-heading text-2xl font-extrabold text-[#0A0E1A]">
                        Duel Concluded
                      </h3>
                      <p className="mt-1 text-xs text-[#5A6478]">
                        {opponent?.name} took this round. Review and come back stronger!
                      </p>

                      <div className="my-6 grid grid-cols-2 gap-3 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-4 text-center">
                        <div>
                          <p className="text-xs text-[#5A6478]">Match Status</p>
                          <p className="font-heading text-lg font-extrabold text-[#D97706]">
                            {duelSummary?.status || (isBotMatch ? "Practice" : "Completed")}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-[#5A6478]">Rating Delta</p>
                          <p className="font-heading text-lg font-extrabold text-[#E5322D]">{formattedDelta}</p>
                        </div>
                      </div>
                    </>
                  );
                })()}

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setMatchState("LOBBY");
                      handleStartQueue();
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#E5322D] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#D32F2F] transition"
                  >
                    <RotateCcw size={14} />
                    Queue Again
                  </button>

                  <button
                    type="button"
                    onClick={() => setMatchState("LOBBY")}
                    className="flex-1 rounded-xl border border-[#E5E7EB] bg-white px-4 py-2.5 text-xs font-semibold text-[#0A0E1A] hover:bg-[#F8FAFC] transition"
                  >
                    Return to Arena
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* LIVE BATTLING SCREEN */}
        {matchState === "BATTLING" ? (
          <div className="space-y-6">
            <div className="flex flex-col gap-4 rounded-2xl border border-[#E5E7EB] bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5 shadow-2xs">
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E5322D] font-bold text-white">
                    {(user?.name || "YOU").slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#0A0E1A]">You</p>
                    <div className="flex items-center gap-2 mt-1">
                      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-[#F4F5F8] border border-[#E5E7EB]">
                        <div
                          className="h-full bg-[#E5322D] transition-all duration-300"
                          style={{ width: `${myProgress}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-mono text-[#E5322D] font-bold">{myProgress}%</span>
                    </div>
                  </div>
                </div>

                <span className="text-xs font-mono font-bold text-[#94A3B8]">VS</span>

                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F8FAFC] font-bold text-[#0A0E1A] border border-[#E5E7EB]">
                    {opponent?.isBot ? <Bot size={18} className="text-[#2563EB]" /> : opponent?.avatar || "OP"}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#0A0E1A]">{opponent?.name || "Opponent"}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-[#F4F5F8] border border-[#E5E7EB]">
                        <div
                          className="h-full bg-[#2563EB] transition-all duration-300"
                          style={{ width: `${opponentProgress}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-mono text-[#2563EB] font-bold">{opponentProgress}%</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {opponent?.isPrivateRoom && (
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-mono font-bold text-[#B45309]">
                    <Key size={12} />
                    <span>Room #{opponent.roomCode}</span>
                  </div>
                )}

                <div
                  className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold border ${
                    strikes === 0
                      ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                      : strikes <= 2
                      ? "bg-amber-50 text-[#B45309] border-amber-200"
                      : "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
                  }`}
                >
                  <Shield size={13} />
                  <span>{strikes === 0 ? "GUARD ACTIVE" : `STRIKES: ${strikes}/3`}</span>
                </div>

                <div className="flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-1.5 font-mono text-sm font-bold text-[#0A0E1A]">
                  <Clock3 size={15} className="text-[#E5322D]" />
                  <span>{formatTimer(duelTimeLeft)}</span>
                </div>

                {confirmSurrender ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSurrender}
                      className="rounded-xl bg-[#E5322D] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#D32F2F] transition"
                    >
                      Confirm Forfeit
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmSurrender(false)}
                      className="rounded-xl border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#5A6478] hover:text-[#0A0E1A] transition"
                    >
                      Keep Fighting
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmSurrender(true)}
                    className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-1.5 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] transition"
                  >
                    Surrender
                  </button>
                )}
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
              <div className="flex flex-col rounded-2xl border border-[#E5E7EB] bg-white p-6 overflow-y-auto max-h-[680px] shadow-2xs">
                <div className="flex items-center gap-2 mb-3">
                  <span className="rounded-full border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-0.5 text-[11px] font-bold text-[#E5322D]">
                    {activeProblem.difficulty}
                  </span>
                  <span className="text-xs font-mono text-[#5A6478]">1v1 Ranked Problem</span>
                </div>

                <h2 className="font-heading text-xl font-bold text-[#0A0E1A]">{activeProblem.title}</h2>
                <p className="mt-3 text-sm leading-relaxed text-[#5A6478]">
                  {activeProblem.description}
                </p>

                <div className="mt-6 space-y-4">
                  <div>
                    <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#5A6478]">
                      Sample Input
                    </p>
                    <div className="mt-1 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3 font-mono text-xs text-[#0A0E1A]">
                      {activeProblem.sampleInput}
                    </div>
                  </div>

                  <div>
                    <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#5A6478]">
                      Sample Output
                    </p>
                    <div className="mt-1 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-3 font-mono text-xs font-semibold text-[#065F46]">
                      {activeProblem.sampleOutput}
                    </div>
                  </div>

                  <div>
                    <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#5A6478]">
                      Constraints
                    </p>
                    <ul className="mt-1.5 list-disc pl-4 text-xs font-mono text-[#5A6478] space-y-1">
                      {activeProblem.constraints?.map((c, i) => (
                        <li key={i}>{c}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              <div className="flex flex-col rounded-2xl border border-[#1F2A3F] bg-[#131A2A] text-[#F5F7FA] overflow-hidden shadow-sm">
                <div className="flex items-center justify-between border-b border-[#1F2A3F] bg-[#0F1523] px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-white">Language:</span>
                    <select
                      value={language}
                      onChange={(e) => {
                        const newLang = e.target.value;
                        setLanguage(newLang);
                        setCode(activeProblem.starter[newLang] || `// Write your ${newLang} solution here`);
                      }}
                      className="rounded-lg border border-[#1F2A3F] bg-[#1A2236] px-2.5 py-1 text-xs text-white focus:outline-none"
                    >
                      <option value="JavaScript">JavaScript</option>
                      <option value="Python">Python</option>
                      <option value="Java">Java</option>
                      <option value="C++">C++</option>
                    </select>
                  </div>

                  <span className="text-[11px] font-mono text-[#00E5A0]">Sandbox Runner</span>
                </div>

                <div className="flex-1 p-2">
                  <textarea
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    rows={18}
                    spellCheck={false}
                    className="w-full resize-none rounded-xl bg-transparent p-3 font-mono text-xs leading-6 text-[#F5F7FA] focus:outline-none"
                  />
                </div>

                {consoleOutput && (
                  <div className="border-t border-[#1F2A3F] bg-[#0A0E1A] p-3 font-mono text-xs text-[#00E5A0] whitespace-pre-wrap max-h-36 overflow-y-auto">
                    {consoleOutput}
                  </div>
                )}

                <div className="flex items-center justify-between border-t border-[#1F2A3F] bg-[#0F1523] p-3">
                  <button
                    type="button"
                    onClick={() => setCode(activeProblem.starter[language] || "")}
                    className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8] hover:text-white"
                  >
                    <RotateCcw size={13} /> Reset
                  </button>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleRunCode}
                      disabled={executing}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#1F2A3F] bg-[#1A2236] px-4 py-2 text-xs font-semibold text-white hover:bg-[#232D46] transition disabled:opacity-50"
                    >
                      <Play size={13} /> Run Tests
                    </button>

                    <button
                      type="button"
                      onClick={handleSubmitSolution}
                      disabled={executing}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#E5322D] px-5 py-2 text-xs font-semibold text-white hover:bg-[#D32F2F] transition disabled:opacity-50"
                    >
                      <Send size={13} />
                      {executing ? "Evaluating..." : "Submit Duel"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* LOBBY */
          <>
            {arenaNotice && (
              <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-2.5 text-xs font-semibold text-[#065F46]">
                <span>{arenaNotice}</span>
                <button type="button" onClick={() => setArenaNotice("")} className="font-bold hover:underline">
                  Dismiss
                </button>
              </div>
            )}

            {/* Incoming Duel Invitations */}
            {isAuthenticated &&
              myDuels.filter(
                (d) =>
                  d.status === "PENDING" &&
                  Number(d.opponentId) === Number(user?.id)
              ).length > 0 && (
                <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50/70 p-5 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-[#B45309]">
                    <Swords size={14} /> Incoming Duel Invites
                  </div>
                  <div className="space-y-2.5">
                    {myDuels
                      .filter(
                        (d) =>
                          d.status === "PENDING" &&
                          Number(d.opponentId) === Number(user?.id)
                      )
                      .map((invite) => (
                        <div
                          key={invite.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-200 bg-white px-4 py-3"
                        >
                          <div>
                            <p className="text-xs font-bold text-[#0A0E1A]">
                              {invite.challengerName || `Knight #${invite.challengerId}`} challenged you!
                            </p>
                            <p className="text-[11px] text-[#5A6478]">
                              {invite.mode || "CODING"} · {invite.difficulty || "MEDIUM"} · {Math.round((invite.durationSeconds || 900) / 60)} mins
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleAcceptInvite(invite)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#059669] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#047857] transition"
                            >
                              <Check size={13} /> Accept
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeclineInvite(invite.id)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#5A6478] hover:text-[#E5322D] transition"
                            >
                              <X size={13} /> Decline
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              )}

            {challengeTarget && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-6 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-5"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E5322D] text-sm font-bold text-white">
                      {challengeTarget.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#E5322D]">
                        <Swords size={12} /> Direct Leaderboard Duel
                      </div>
                      <h4 className="font-heading text-base font-bold text-[#0A0E1A]">
                        Challenge <span className="text-[#E5322D]">{challengeTarget}</span> ({challengeRating || "1500"} Elo)
                      </h4>
                      <p className="text-xs text-[#5A6478]">
                        Battle head-to-head in real time and claim Elo points.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    {challengeError && (
                      <p className="text-[11px] font-semibold text-[#B91C1C]">{challengeError}</p>
                    )}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleStartDirectChallenge(challengeTarget, challengeRating)}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#E5322D] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#D32F2F] transition"
                      >
                        <Swords size={14} /> Fight {challengeTarget}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setChallengeError("");
                          setSearchParams({});
                        }}
                        className="rounded-xl border border-[#E5E7EB] bg-white px-3 py-2.5 text-xs font-semibold text-[#5A6478] hover:text-[#0A0E1A]"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* Arena Header */}
            <motion.header
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-2xl border border-[#E5E7EB] bg-white p-6 sm:p-10 shadow-2xs"
            >
              <div className="grid gap-8 lg:grid-cols-[1fr_320px] lg:items-center">
                <div>
                  <div className="inline-flex items-center gap-2 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1 text-[11px] font-mono font-bold uppercase tracking-wider text-[#065F46]">
                    <span className="h-2 w-2 rounded-full bg-[#059669]" />
                    Competitive 1v1 Battle Arena
                  </div>

                  <h1 className="font-heading mt-4 max-w-2xl text-3xl font-extrabold tracking-tight text-[#0A0E1A] sm:text-5xl">
                    Enter the 1v1 duel arena
                  </h1>

                  <p className="mt-3 max-w-xl text-sm leading-6 text-[#5A6478] sm:text-base">
                    Real-time algorithmic clash against peers. Choose a match format, enter the matchmaking queue, and prove your code efficiency under live pressure.
                  </p>
                </div>

                <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC] p-6 text-center">
                  <VersusClash className="h-16 w-16 mb-3" />
                  <button
                    type="button"
                    onClick={handleStartQueue}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#E5322D] px-6 py-3 text-xs font-semibold text-white hover:bg-[#D32F2F] transition shadow-sm"
                  >
                    <Zap size={15} />
                    Queue Random Match
                  </button>

                  <div className="my-3 flex w-full items-center gap-2">
                    <div className="h-px flex-1 bg-[#E5E7EB]" />
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#5A6478]">
                      OR PRIVATE DUEL
                    </span>
                    <div className="h-px flex-1 bg-[#E5E7EB]" />
                  </div>

                  <div className="flex w-full gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCreateRoomModal(true)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-semibold text-[#E5322D] hover:bg-[#FEE2E2] transition"
                    >
                      <Swords size={13} />
                      Create Room
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowJoinRoomModal(true)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-semibold text-[#0A0E1A] hover:border-[#CBD5E1] transition"
                    >
                      <Key size={13} />
                      Join Code
                    </button>
                  </div>

                  {isAuthenticated && peers.length > 0 && (
                    <div className="mt-3 flex w-full gap-2">
                      <select
                        value={selectedPeerId}
                        onChange={(e) => setSelectedPeerId(e.target.value)}
                        className="flex-1 min-w-0 rounded-xl border border-[#E5E7EB] bg-white px-2.5 py-2 text-xs text-[#0A0E1A] focus:border-[#E5322D] focus:outline-none"
                      >
                        <option value="">Challenge a Knight...</option>
                        {peers.map((peer) => (
                          <option key={peer.id} value={peer.id}>
                            {peer.name || peer.username} ({peer.rating || 1200} Elo)
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={!selectedPeerId}
                        onClick={handleChallengePeer}
                        className="rounded-xl bg-[#0A0E1A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#E5322D] disabled:opacity-40 transition shrink-0"
                      >
                        Send
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </motion.header>

            {/* Duel Formats Grid */}
            <section className="mt-8">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-heading text-lg font-bold text-[#0A0E1A]">
                  Available Duel Formats
                </h3>
                <span className="text-xs text-[#5A6478]">
                  Selected: <span className="font-semibold text-[#E5322D]">{selectedFormat.title}</span>
                  {matchQuality && (
                    <span className="ml-2 inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-mono text-[#0A0E1A]">
                      Pool {matchQuality.queuePoolSize ?? 0} · Wait ~{matchQuality.estimatedWaitSeconds ?? 0}s · Gap ±
                      {matchQuality.recommendedRatingGap ?? 150}
                      {matchQuality.rankDecayRisk ? " · Risk" : ""}
                    </span>
                  )}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {DUEL_FORMATS.map((fmt) => {
                  const isSelected = selectedFormat.id === fmt.id;

                  return (
                    <div
                      key={fmt.id}
                      onClick={() => setSelectedFormat(fmt)}
                      className={`cursor-pointer rounded-2xl border p-6 transition flex flex-col justify-between ${
                        isSelected
                          ? "border-[#E5322D] bg-[#FEF2F2]/60 shadow-sm ring-2 ring-[#E5322D]/15"
                          : "border-[#E5E7EB] bg-white hover:border-[#CBD5E1] shadow-2xs"
                      }`}
                    >
                      <div>
                        <div className="flex justify-between items-center mb-3">
                          <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                            {fmt.category}
                          </span>
                          <span className="text-xs font-mono font-bold text-[#0A0E1A]">
                            {fmt.duration} Mins
                          </span>
                        </div>

                        <h4 className="font-heading text-lg font-bold text-[#0A0E1A]">{fmt.title}</h4>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#5A6478]">
                          {fmt.description}
                        </p>
                      </div>

                      <div className="mt-5 pt-4 border-t border-[#E5E7EB] flex items-center justify-between">
                        <span className="text-xs font-mono font-bold text-[#059669]">
                          Reward: {fmt.reward}
                        </span>
                        <span className={`text-xs font-semibold ${isSelected ? "text-[#E5322D]" : "text-[#5A6478]"}`}>
                          {isSelected ? "Selected" : "Choose"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Private Custom Rooms Card */}
            <section className="mt-8">
              <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 sm:p-8 shadow-2xs">
                <div className="grid gap-6 md:grid-cols-[1.4fr_1fr] md:items-center">
                  <div>
                    <div className="inline-flex items-center gap-2 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-[11px] font-mono font-bold uppercase tracking-wider text-[#B45309]">
                      <Swords size={13} />
                      Private Custom Duel Rooms
                    </div>
                    <h3 className="font-heading mt-3 text-2xl font-bold text-[#0A0E1A]">
                      Duel a Friend with a 6-Digit Code
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed max-w-xl text-[#5A6478]">
                      Host private showdowns with custom time limits and difficulty. Share your generated 6-digit room code or invite link to battle head-to-head.
                    </p>

                    <div className="mt-5 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setShowCreateRoomModal(true)}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#E5322D] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#D32F2F] transition shadow-sm"
                      >
                        <Swords size={14} />
                        Create Private Room
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowJoinRoomModal(true)}
                        className="inline-flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-4 py-2.5 text-xs font-semibold text-[#0A0E1A] hover:bg-white transition"
                      >
                        <Key size={14} />
                        Enter 6-Digit Code
                      </button>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC] p-5">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-xs font-bold text-[#0A0E1A]">Quick Join Room</p>
                      <span className="text-[10px] text-[#5A6478] font-mono">6 Digits</span>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={10}
                        value={joinRoomCodeInput}
                        onChange={(e) => {
                          setJoinRoomCodeInput(e.target.value.toUpperCase());
                          setRoomError("");
                        }}
                        placeholder="e.g. 849201"
                        className="flex-1 rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-center font-mono text-sm font-bold tracking-widest text-[#E5322D] uppercase placeholder:text-[#94A3B8] focus:border-[#E5322D] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleJoinPrivateRoom(joinRoomCodeInput)}
                        disabled={isJoiningRoom || !joinRoomCodeInput.trim()}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#E5322D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#D32F2F] transition disabled:opacity-50"
                      >
                        {isJoiningRoom ? <Loader2 size={13} className="animate-spin" /> : <ArrowRight size={14} />}
                        Join
                      </button>
                    </div>
                    {roomError && (
                      <p className="mt-2 text-[11px] font-semibold text-[#B91C1C]">{roomError}</p>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* History & Leaderboard */}
            <section className="mt-10">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-1.5 rounded-xl p-1 border border-[#E5E7EB] bg-white">
                  <button
                    type="button"
                    onClick={() => setActiveTab("history")}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                      activeTab === "history"
                        ? "bg-[#E5322D] text-white"
                        : "text-[#5A6478] hover:text-[#0A0E1A]"
                    }`}
                  >
                    <Trophy size={14} />
                    My Duels History ({myDuels.length})
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab("leaderboard")}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                      activeTab === "leaderboard"
                        ? "bg-[#E5322D] text-white"
                        : "text-[#5A6478] hover:text-[#0A0E1A]"
                    }`}
                  >
                    <Medal size={14} />
                    Arena Champions
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab("insights")}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                      activeTab === "insights"
                        ? "bg-[#E5322D] text-white"
                        : "text-[#5A6478] hover:text-[#0A0E1A]"
                    }`}
                  >
                    <ShieldCheck size={14} />
                    Achievements &amp; Insights
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    loadPastDuels();
                    loadLeaderboard();
                    loadArenaExtras();
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5A6478] hover:text-[#E5322D] transition"
                >
                  <RefreshCw size={13} />
                  Refresh
                </button>
              </div>

              {activeTab === "history" ? (
                <div className="rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden shadow-2xs">
                  {myDuels.length === 0 ? (
                    <div className="p-8 text-center text-xs text-[#5A6478]">
                      No duel records yet. Queue a match above to start your 1v1 record!
                    </div>
                  ) : (
                    <div className="w-full overflow-x-auto">
                      <table className="w-full min-w-[680px] text-left text-xs">
                        <thead className="uppercase tracking-wider text-[11px] font-mono border-b border-[#E5E7EB] bg-[#F8FAFC] text-[#5A6478]">
                          <tr>
                            <th className="py-3.5 px-4">Duel ID</th>
                            <th className="py-3.5 px-4">Opponent</th>
                            <th className="py-3.5 px-4 text-center">Status</th>
                            <th className="py-3.5 px-4 text-center">Problem</th>
                            <th className="py-3.5 px-4 text-center">Replay</th>
                            <th className="py-3.5 px-4 text-center">Fairplay</th>
                            <th className="py-3.5 px-4 text-right">Outcome</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E7EB]">
                          {myDuels.map((duel) => {
                            const isWinner = duel.winnerId === user?.id;
                            return (
                              <tr key={duel.id} className="hover:bg-[#F8FAFC]">
                                <td className="py-3.5 px-4 font-mono font-bold text-[#E5322D]">#{duel.id}</td>
                                <td className="py-3.5 px-4 font-semibold text-[#0A0E1A]">
                                  {duel.opponentName || `Knight #${duel.opponentId || "Rival"}`}
                                </td>
                                <td className="py-3.5 px-4 text-center">
                                  <span className="rounded-full bg-[#F4F5F8] px-2.5 py-0.5 text-[10px] font-bold text-[#5A6478]">
                                    {duel.status || "COMPLETED"}
                                  </span>
                                </td>
                                <td className="py-3.5 px-4 text-center text-[#5A6478]">
                                  {duel.problemTitle || `Problem #${duel.problemId || "1"}`}
                                </td>
                                <td className="py-3.5 px-4 text-center">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenReplay(duel)}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1 text-[11px] font-semibold text-[#E5322D] hover:bg-[#E5322D] hover:text-white transition"
                                  >
                                    <Play size={11} /> Watch Replay
                                  </button>
                                </td>
                                <td className="py-3.5 px-4 text-center">
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleInspectFairPlayFlags(duel)}
                                      className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0A0E1A] hover:border-[#0A0E1A] transition"
                                    >
                                      Flags
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setReportingDuel(duel)}
                                      className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#5A6478] hover:border-[#E5322D] hover:text-[#E5322D] transition"
                                    >
                                      <Shield size={11} /> Report
                                    </button>
                                  </div>
                                </td>
                                <td className="py-3.5 px-4 text-right font-bold">
                                  <span
                                    className={
                                      isWinner
                                        ? "text-[#059669]"
                                        : duel.status === "ACTIVE"
                                        ? "text-[#D97706]"
                                        : "text-[#E5322D]"
                                    }
                                  >
                                    {isWinner ? "Won (+25)" : duel.status === "ACTIVE" ? "Active" : "Completed"}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ) : activeTab === "leaderboard" ? (
                <div className="rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden shadow-2xs">
                  {loadingLeaderboard ? (
                    <div className="p-8 text-center text-xs flex items-center justify-center gap-2 text-[#5A6478]">
                      <Loader2 size={16} className="animate-spin text-[#E5322D]" />
                      Loading Arena Champions...
                    </div>
                  ) : duelLeaderboard.length === 0 ? (
                    <div className="p-8 text-center text-xs text-[#5A6478]">
                      No duel records found on the leaderboard yet.
                    </div>
                  ) : (
                    <div className="w-full overflow-x-auto">
                      <table className="w-full min-w-[540px] text-left text-xs">
                        <thead className="uppercase tracking-wider text-[11px] font-mono border-b border-[#E5E7EB] bg-[#F8FAFC] text-[#5A6478]">
                          <tr>
                            <th className="py-3.5 px-4">Rank</th>
                            <th className="py-3.5 px-4">Knight</th>
                            <th className="py-3.5 px-4 text-center">Duels Won</th>
                            <th className="py-3.5 px-4 text-right">Arena Rating</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E7EB]">
                          {duelLeaderboard.map((champ, idx) => (
                            <tr key={champ.userId || idx} className="hover:bg-[#F8FAFC]">
                              <td className="py-3.5 px-4 font-mono font-bold text-[#E5322D]">#{idx + 1}</td>
                              <td className="py-3.5 px-4 font-semibold text-[#0A0E1A] flex items-center gap-2">
                                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#F4F5F8] text-[10px] font-bold text-[#0A0E1A]">
                                  {champ.name ? champ.name.slice(0, 2).toUpperCase() : "K"}
                                </span>
                                {champ.name || `Knight #${champ.userId}`}
                              </td>
                              <td className="py-3.5 px-4 text-center text-[#5A6478]">{champ.wins ?? 0}</td>
                              <td className="py-3.5 px-4 text-right font-mono font-bold text-[#0A0E1A]">
                                {champ.rating ?? "—"} Elo
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-6">
                  {platformAnalytics && (
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
                        <span className="text-[10px] font-mono uppercase text-[#5A6478]">Total Duels</span>
                        <p className="font-heading text-2xl font-extrabold text-[#0A0E1A]">
                          {platformAnalytics.engagement?.totalDuels ?? 0}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
                        <span className="text-[10px] font-mono uppercase text-[#5A6478]">Completed</span>
                        <p className="font-heading text-2xl font-extrabold text-[#059669]">
                          {platformAnalytics.engagement?.completedDuels ?? 0}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
                        <span className="text-[10px] font-mono uppercase text-[#5A6478]">Weekly Active</span>
                        <p className="font-heading text-2xl font-extrabold text-[#0A0E1A]">
                          {platformAnalytics.retention?.wau ?? 0}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
                        <span className="text-[10px] font-mono uppercase text-[#5A6478]">Fair-Play Flags</span>
                        <p className="font-heading text-2xl font-extrabold text-[#D97706]">
                          {fairPlaySummary?.openFlagsAgainstUser ?? 0}
                        </p>
                      </div>
                    </div>
                  )}

                  {duelGames.length > 0 && (
                    <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 space-y-3">
                      <h4 className="font-heading text-sm font-bold text-[#0A0E1A]">
                        Available Arena Game Modes
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {duelGames.map((g) => (
                          <button
                            key={g.slug}
                            type="button"
                            onClick={() =>
                              duelsApi
                                .getGameBySlug(g.slug)
                                .then((detail) => setSelectedGameDetail(detail))
                                .catch(() => setSelectedGameDetail(g))
                            }
                            className={`text-left rounded-xl border p-3.5 transition ${
                              selectedGameDetail?.slug === g.slug
                                ? "border-[#E5322D] bg-[#FEF2F2]/50"
                                : "border-[#E5E7EB] bg-[#F8FAFC] hover:border-[#E5322D]/60"
                            }`}
                          >
                            <p className="text-xs font-bold text-[#0A0E1A]">{g.name}</p>
                            <p className="text-[11px] text-[#5A6478] mt-1">{g.description}</p>
                          </button>
                        ))}
                      </div>
                      {selectedGameDetail && (
                        <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2]/40 p-3.5 text-xs flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <strong className="text-[#0A0E1A]">{selectedGameDetail.name}</strong>
                            <span className="ml-2 text-[#5A6478]">
                              Difficulties:{" "}
                              {Array.isArray(selectedGameDetail.difficultyLevels)
                                ? selectedGameDetail.difficultyLevels.join(", ")
                                : "EASY, MEDIUM, HARD"}
                            </span>
                          </div>
                          <span className="rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 text-[10px] font-mono font-bold text-[#065F46]">
                            {selectedGameDetail.active !== false ? "ACTIVE" : "INACTIVE"}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* External Arena Integration Lookup */}
                  <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 space-y-3">
                    <h4 className="font-heading text-sm font-bold text-[#0A0E1A]">
                      External Knight Profile Widget Lookup
                    </h4>
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!integrationUsername.trim()) return;
                        setLoadingIntegration(true);
                        setIntegrationError("");
                        try {
                          const res = await duelsApi.getIntegrationStats(
                            integrationPlatform,
                            integrationUsername.trim()
                          );
                          setIntegrationStats(res);
                        } catch (err) {
                          setIntegrationStats(null);
                          setIntegrationError(
                            err?.response?.data?.message || err?.message || "Knight handle not found."
                          );
                        } finally {
                          setLoadingIntegration(false);
                        }
                      }}
                      className="flex flex-wrap items-center gap-2"
                    >
                      <select
                        value={integrationPlatform}
                        onChange={(e) => setIntegrationPlatform(e.target.value)}
                        className="rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-semibold text-[#0A0E1A]"
                      >
                        <option value="github">GitHub</option>
                        <option value="discord">Discord</option>
                      </select>
                      <input
                        type="text"
                        value={integrationUsername}
                        onChange={(e) => setIntegrationUsername(e.target.value)}
                        placeholder="Enter username or Knight handle..."
                        className="flex-1 min-w-[180px] rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-2 text-xs text-[#0A0E1A]"
                      />
                      <button
                        type="submit"
                        disabled={loadingIntegration || !integrationUsername.trim()}
                        className="rounded-xl bg-[#0A0E1A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E5322D] disabled:opacity-50 transition"
                      >
                        {loadingIntegration ? "Checking..." : "Lookup"}
                      </button>
                    </form>
                    {integrationError && (
                      <p className="text-xs text-[#B91C1C]">{integrationError}</p>
                    )}
                    {integrationStats && (
                      <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3.5 text-xs flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-bold text-[#0A0E1A]">
                            {integrationStats.username} ({integrationStats.platform})
                          </p>
                          <p className="text-[#5A6478]">{integrationStats.summary}</p>
                        </div>
                        <div className="font-mono font-bold text-[#059669]">
                          {integrationStats.rating ?? 1200} Elo · {integrationStats.wins ?? 0}W/
                          {integrationStats.losses ?? 0}L
                        </div>
                      </div>
                    )}
                  </div>

                  {duelAchievements.length > 0 && (
                    <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
                      <h4 className="font-heading text-sm font-bold text-[#0A0E1A] mb-3">
                        1v1 Duel Achievements
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {duelAchievements.map((ach) => (
                          <div
                            key={ach.code}
                            className={`rounded-xl border p-3.5 ${
                              ach.earned
                                ? "border-[#A7F3D0] bg-[#ECFDF5]"
                                : "border-[#E5E7EB] bg-[#F8FAFC] opacity-80"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-[#0A0E1A]">{ach.name}</span>
                              <span className="text-[10px] font-mono font-bold uppercase text-[#059669]">
                                {ach.earned ? "Earned" : "Locked"}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#5A6478] mt-1">{ach.description}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {advancedLeaderboard.length > 0 && (
                    <div className="rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden">
                      <div className="border-b border-[#E5E7EB] px-5 py-3.5">
                        <h4 className="font-heading text-sm font-bold text-[#0A0E1A]">
                          Advanced Skill-Tier Standings
                        </h4>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[560px] text-left text-xs">
                          <thead className="bg-[#F8FAFC] border-b border-[#E5E7EB] font-mono text-[11px] uppercase text-[#5A6478]">
                            <tr>
                              <th className="py-3 px-4">Knight</th>
                              <th className="py-3 px-4">Tier</th>
                              <th className="py-3 px-4 text-right">Effective Elo</th>
                              <th className="py-3 px-4 text-right">Win Rate</th>
                              <th className="py-3 px-4 text-right">Duels</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E5E7EB]">
                            {advancedLeaderboard.map((row) => (
                              <tr key={row.userId} className="hover:bg-[#F8FAFC]">
                                <td className="py-3 px-4 font-semibold text-[#0A0E1A]">{row.username}</td>
                                <td className="py-3 px-4 text-[#5A6478]">{row.skillTier}</td>
                                <td className="py-3 px-4 text-right font-mono font-bold">{row.effectiveRating ?? row.rating}</td>
                                <td className="py-3 px-4 text-right font-mono text-[#059669]">{row.winRate ?? 0}%</td>
                                <td className="py-3 px-4 text-right font-mono">{row.totalDuels ?? 0}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          </>
        )}
      </div>

      {/* FAIRPLAY REPORT MODAL */}
      {reportingDuel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0E1A]/45 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSubmitFairPlayReport}
            className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-2xl space-y-4"
          >
            <h3 className="font-heading text-base font-bold text-[#0A0E1A]">
              Report Fair-Play Concern (Duel #{reportingDuel.id})
            </h3>
            <textarea
              required
              rows={3}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="Describe suspected cheating or unusual behavior..."
              className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3 text-xs text-[#0A0E1A] focus:border-[#E5322D] focus:bg-white focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setReportingDuel(null);
                  setReportReason("");
                }}
                className="rounded-xl border border-[#E5E7EB] px-4 py-2 text-xs font-semibold text-[#5A6478]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={reportSubmitting}
                className="rounded-xl bg-[#E5322D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#D32F2F] disabled:opacity-50"
              >
                {reportSubmitting ? "Submitting..." : "Submit Report"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SECURITY WARNING MODAL */}
      {showWarningModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0E1A]/45 backdrop-blur-sm p-4">
          <div className="w-full max-w-[min(420px,calc(100vw-2rem))] rounded-2xl border border-amber-300 bg-white p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 border border-amber-200 text-[#D97706] mb-3">
              <AlertCircle size={30} />
            </div>
            <span className="inline-block rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#B45309] mb-2">
              Duel Security Strike {strikes} of 3
            </span>
            <h3 className="font-heading text-xl font-bold text-[#0A0E1A]">
              Tab Switch / Fullscreen Exit Detected
            </h3>
            <p className="text-xs text-[#5A6478] mt-2 mb-4 leading-relaxed">
              {warningMessage || "You left fullscreen mode or switched away from the live duel battle."}
              <strong className="text-[#B91C1C] mt-2 block font-semibold">
                {3 - strikes > 0
                  ? `You have ${3 - strikes} warning(s) remaining before automatic forfeit.`
                  : "FINAL WARNING: One more violation forfeits the match immediately."}
              </strong>
            </p>

            <button
              type="button"
              onClick={async () => {
                setShowWarningModal(false);
                try {
                  if (!document.fullscreenElement) {
                    await document.documentElement.requestFullscreen();
                  }
                } catch {}
              }}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#E5322D] px-6 py-3 text-xs font-semibold text-white hover:bg-[#D32F2F] transition"
            >
              <Zap size={14} />
              Resume Fullscreen &amp; Return to Duel
            </button>
          </div>
        </div>
      )}

      {/* FAIRPLAY FLAGS MODAL */}
      {fairPlayFlagsDuel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0E1A]/45 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <div>
                <h3 className="font-heading text-base font-bold text-[#0A0E1A]">
                  Fair-Play Audit Flags · Duel #{fairPlayFlagsDuel.id}
                </h3>
                <p className="text-xs text-[#5A6478]">
                  Opponent: {fairPlayFlagsDuel.opponentName || "Unknown"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFairPlayFlagsDuel(null)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5A6478] hover:bg-[#F4F5F8] hover:text-[#0A0E1A]"
                aria-label="Close flags modal"
              >
                <X size={16} />
              </button>
            </div>

            {loadingFlags ? (
              <div className="py-6 text-center text-xs text-[#5A6478]">Loading telemetry flags...</div>
            ) : fairPlayFlagsList.length === 0 ? (
              <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 text-xs text-[#065F46]">
                No fair-play anomalies or moderation flags recorded for this duel.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-64 overflow-y-auto">
                {fairPlayFlagsList.map((flag) => (
                  <div
                    key={flag.id}
                    className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#0A0E1A]">
                        {flag.flagType || "FAIRPLAY"} · {flag.severity || "INFO"}
                      </span>
                      <span className="rounded-full border border-[#E5E7EB] bg-white px-2 py-0.5 text-[10px] font-mono">
                        {flag.status || "OPEN"}
                      </span>
                    </div>
                    <p className="text-[#5A6478]">{flag.reason}</p>
                    {flag.analysisDetails && (
                      <p className="text-[11px] font-mono text-[#0A0E1A]">{flag.analysisDetails}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 1v1 DUEL REPLAY MODAL */}
      {showReplayModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0E1A]/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-[min(960px,calc(100vw-2rem))] max-h-[82dvh] overflow-y-auto rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-2xl space-y-6">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#E5322D]">
                  <Play size={20} />
                </div>
                <div>
                  <h3 className="font-heading text-lg font-bold text-[#0A0E1A] flex flex-wrap items-center gap-2">
                    1v1 Duel Playback &amp; Insights
                    <span className="rounded-full bg-[#ECFDF5] border border-[#A7F3D0] px-2.5 py-0.5 text-[10px] font-mono font-bold text-[#065F46]">
                      Duel #{selectedDuelForReplay?.id || "—"}
                    </span>
                  </h3>
                  <p className="text-xs text-[#5A6478]">
                    Opponent: <strong className="text-[#0A0E1A]">{selectedDuelForReplay?.opponentName || "Unknown"}</strong>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowReplayModal(false);
                  setIsPlayingReplay(false);
                }}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5E7EB] bg-white text-[#5A6478] hover:text-[#0A0E1A] transition"
                aria-label="Close replay modal"
              >
                <X size={18} />
              </button>
            </div>

            {!replayData ? (
              <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-10 text-center text-xs text-[#5A6478]">
                No recorded playback telemetry was stored for this duel yet.
              </div>
            ) : (
              <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-4">
                <span className="text-[10px] font-mono font-bold uppercase text-[#5A6478]">Time to Pass</span>
                <p className="font-heading mt-1 text-xl font-extrabold text-[#059669]">
                  {replayInsights?.timeToPass || "—"}
                </p>
              </div>
              <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-4">
                <span className="text-[10px] font-mono font-bold uppercase text-[#5A6478]">Typing Velocity</span>
                <p className="font-heading mt-1 text-xl font-extrabold text-[#0A0E1A]">
                  {replayInsights?.typingVelocity ? `${replayInsights.typingVelocity} WPM` : "—"}
                </p>
              </div>
              <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-4">
                <span className="text-[10px] font-mono font-bold uppercase text-[#5A6478]">Efficiency</span>
                <p className="font-heading mt-1 text-xl font-extrabold text-[#E5322D]">
                  {replayInsights?.efficiency ? `${replayInsights.efficiency}%` : "—"}
                </p>
              </div>
              <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-4">
                <span className="text-[10px] font-mono font-bold uppercase text-[#5A6478]">Attempts</span>
                <p className="font-heading mt-1 text-xl font-extrabold text-[#0A0E1A]">
                  {replayInsights?.attempts ?? "—"}
                </p>
              </div>
            </div>

            {/* Scrubber */}
            <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-[#0A0E1A]">
                <span className="flex items-center gap-2">
                  <Play size={13} className="text-[#E5322D]" />
                  Playback Checkpoint {currentFrameIdx + 1} of {replayData?.frames?.length || 1}
                </span>

                <div className="flex items-center gap-1.5">
                  {[1, 2, 4].map((spd) => (
                    <button
                      type="button"
                      key={spd}
                      onClick={() => setReplaySpeed(spd)}
                      className={`rounded-lg px-2.5 py-1 text-[10px] font-mono font-bold transition ${
                        replaySpeed === spd
                          ? "bg-[#E5322D] text-white"
                          : "bg-white border border-[#E5E7EB] text-[#5A6478]"
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => setIsPlayingReplay((prev) => !prev)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E5322D] text-white hover:bg-[#D32F2F] transition"
                >
                  {isPlayingReplay ? <Pause size={16} /> : <Play size={16} />}
                </button>

                <input
                  type="range"
                  min={0}
                  max={Math.max(0, (replayData?.frames?.length || 1) - 1)}
                  value={currentFrameIdx}
                  onChange={(e) => {
                    setCurrentFrameIdx(Number(e.target.value));
                    setIsPlayingReplay(false);
                  }}
                  className="w-full touch-none accent-[#E5322D] cursor-pointer"
                />

                <span className="font-mono text-xs font-bold text-[#0A0E1A] shrink-0">
                  {replayData?.frames?.[currentFrameIdx]?.timestamp
                    ? `0${Math.floor(replayData.frames[currentFrameIdx].timestamp / 60)}:${(replayData.frames[currentFrameIdx].timestamp % 60).toString().padStart(2, "0")}`
                    : "00:00"}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-[#1F2A3F] bg-[#131A2A] overflow-hidden">
                <div className="flex items-center justify-between border-b border-[#1F2A3F] bg-[#0F1523] px-4 py-2.5 text-xs">
                  <span className="font-semibold text-white">You</span>
                  <span className="font-mono text-[#00E5A0] text-[11px]">
                    {replayData?.frames?.[currentFrameIdx]?.p1Length ?? 0} chars
                  </span>
                </div>
                <pre className="p-4 font-mono text-xs text-[#00E5A0] overflow-x-auto min-h-[200px] leading-relaxed">
                  {replayData?.frames?.[currentFrameIdx]?.p1Code || replayData?.p1FinalCode || "// No frame code"}
                </pre>
              </div>

              <div className="rounded-xl border border-[#1F2A3F] bg-[#131A2A] overflow-hidden">
                <div className="flex items-center justify-between border-b border-[#1F2A3F] bg-[#0F1523] px-4 py-2.5 text-xs">
                  <span className="font-semibold text-white">
                    Opponent: {selectedDuelForReplay?.opponentName || "Opponent"}
                  </span>
                  <span className="font-mono text-sky-400 text-[11px]">
                    {replayData?.frames?.[currentFrameIdx]?.p2Length ?? 0} chars
                  </span>
                </div>
                <pre className="p-4 font-mono text-xs text-sky-300 overflow-x-auto min-h-[200px] leading-relaxed">
                  {replayData?.frames?.[currentFrameIdx]?.p2Code || replayData?.p2FinalCode || "// No frame code"}
                </pre>
              </div>
            </div>

            {Array.isArray(replayInsights?.speedComparisonGraph) && replayInsights.speedComparisonGraph.length > 0 && (
            <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-4">
              <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-[#5A6478] mb-3">
                Typing Acceleration &amp; Testcase Velocity
              </h4>
              <div className="space-y-3">
                {replayInsights.speedComparisonGraph.map((pt, idx) => (
                  <div key={idx} className="flex items-center gap-3 text-xs">
                    <span className="font-mono text-[#5A6478] w-12 shrink-0">{pt.time}</span>
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] w-9 text-[#0A0E1A] font-semibold">You:</span>
                        <div className="h-2 bg-[#E5322D] rounded-full" style={{ width: `${Math.min(100, (pt.p1Chars / 300) * 100)}%` }} />
                        <span className="text-[10px] font-mono text-[#E5322D]">{pt.p1Chars} ch</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] w-9 text-[#5A6478]">Rival:</span>
                        <div className="h-2 bg-[#2563EB] rounded-full" style={{ width: `${Math.min(100, (pt.p2Chars / 300) * 100)}%` }} />
                        <span className="text-[10px] font-mono text-[#2563EB]">{pt.p2Chars} ch</span>
                      </div>
                    </div>
                    {pt.event && (
                      <span className="rounded-full bg-[#ECFDF5] border border-[#A7F3D0] px-2.5 py-0.5 text-[10px] font-semibold text-[#065F46] shrink-0">
                        {pt.event}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
            )}
            </>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
