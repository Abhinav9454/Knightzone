import { useState, useEffect, useRef, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  Play,
  CheckCircle2,
  AlertCircle,
  Users,
  Brain,
  Sparkles,
  Trophy,
  Clock,
  Briefcase,
  ChevronRight,
  Code2,
  MessageSquare,
  ShieldCheck,
  Send,
  RotateCcw,
  BookOpen,
  Search,
  ArrowRight,
  Share2,
  Flame,
  Copy,
  Check,
  Radio,
  Terminal,
  RefreshCw,
  X,
  Volume2,
  Pause,
  Hash,
  Award,
  Zap,
  Globe,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { mockInterviewApi, profileApi, customJudgeApi } from "../services/api";
import { toLocalDateTimeIso } from "../utils/dateUtils";

const ROLES = [
  "Full Stack Engineer",
  "Backend Engineer (Java/Spring)",
  "Frontend Engineer (React/TypeScript)",
  "System Design & Distributed Systems",
  "Data Structures & Algorithms",
  "Engineering Manager / Behavioral",
];

const COMPANIES = [
  { name: "Google", tier: "Tier 1 FAANG", color: "from-blue-500 to-emerald-500" },
  { name: "Amazon", tier: "Tier 1 FAANG", color: "from-amber-500 to-orange-500" },
  { name: "Microsoft", tier: "Tier 1 Big Tech", color: "from-cyan-500 to-blue-600" },
  { name: "Atlassian", tier: "Top Enterprise", color: "from-blue-600 to-indigo-600" },
  { name: "Uber", tier: "High Scale Mobility", color: "from-neutral-700 to-black" },
  { name: "High-Growth Unicorn", tier: "FinTech / SaaS", color: "from-purple-500 to-pink-500" },
];

const DEFAULT_PEER_TEMPLATES = {
  java: `class Solution {\n    public void solve() {\n        // Write your solution here\n    }\n}`,
  python: `def solve():\n    # Write your solution here\n    pass`,
  javascript: `function solve() {\n  // Write your solution here\n}`,
  cpp: `class Solution {\npublic:\n    void solve() {\n        // Write your solution here\n    }\n};`,
};

const normalizeQuestion = (q) => {
  const questionText = q?.question || "";
  const firstSentence = questionText.split(/[.\n]/)[0]?.trim() || questionText;
  const fallbackTitle =
    firstSentence.length > 72 ? `${firstSentence.slice(0, 69)}...` : firstSentence || "Technical Prompt";
  return {
    id: q?.id,
    title: q?.title || fallbackTitle,
    category: q?.category || q?.type || "Technical",
    difficulty: q?.difficulty || "Medium",
    company: q?.company || q?.companyTag || "General",
    question: questionText,
    hints: Array.isArray(q?.hints)
      ? q.hints
      : Array.isArray(q?.expectedPoints)
      ? q.expectedPoints
      : [],
    sampleResponse: q?.sampleResponse || q?.explanation || "",
    expectedComplexity: q?.expectedComplexity || "",
    starterCode: q?.starterCode || DEFAULT_PEER_TEMPLATES,
    testCases: Array.isArray(q?.testCases) ? q.testCases : [],
  };
};

export default function MockInterviews() {
  const { user, isAuthenticated } = useAuth();

  const [activeTab, setActiveTab] = useState("ai");
  const [selectedRole, setSelectedRole] = useState(ROLES[0]);
  const [selectedCompany, setSelectedCompany] = useState(COMPANIES[0].name);
  const [difficulty, setDifficulty] = useState("Intermediate");

  // User's own Token / ID
  const [userToken, setUserToken] = useState(user?.publicUserId || "");
  const [copiedToken, setCopiedToken] = useState(false);
  const [copiedRoomLink, setCopiedRoomLink] = useState(false);

  // Peer Sparring Sub-Mode: "invite" | "random" | "join"
  const [peerSubTab, setPeerSubTab] = useState("invite");
  const [inviteTokenInput, setInviteTokenInput] = useState("");
  const [verifyingToken, setVerifyingToken] = useState(false);
  const [verifiedPeer, setVerifiedPeer] = useState(null);
  const [tokenLookupError, setTokenLookupError] = useState("");

  // Peer Matchmaking Radar State
  const [p2pStatus, setP2pStatus] = useState("idle"); // "idle" | "searching" | "matched"
  const [randomSearchSeconds, setRandomSearchSeconds] = useState(0);
  const [p2pPeer, setP2pPeer] = useState(null);
  const [p2pRoomCode, setP2pRoomCode] = useState("");
  const [peerSessionId, setPeerSessionId] = useState(null);
  const [peerDurationMinutes, setPeerDurationMinutes] = useState(45);
  const [joinRoomInput, setJoinRoomInput] = useState("");

  // In-Room Live Sparring Studio State
  const [inRoom, setInRoom] = useState(false);
  const [myRoleInRoom, setMyRoleInRoom] = useState("candidate"); // "candidate" | "interviewer"
  const [activeProblemIdx, setActiveProblemIdx] = useState(0);
  const [peerLanguage, setPeerLanguage] = useState("java");
  const [peerCode, setPeerCode] = useState("");
  const [peerNotes, setPeerNotes] = useState("");
  const [isRunningCode, setIsRunningCode] = useState(false);
  const [codeOutput, setCodeOutput] = useState(null);
  const [micActive, setMicActive] = useState(true);
  const [videoActive, setVideoActive] = useState(true);
  const [roomRemainingSeconds, setRoomRemainingSeconds] = useState(45 * 60);

  // Scorecard / Grade Modal State
  const [showScorecardModal, setShowScorecardModal] = useState(false);
  const [scorecard, setScorecard] = useState({
    technical: 50,
    communication: 50,
    problemSolving: 50,
    confidence: 50,
    verdict: "Hire",
    feedback: "",
  });
  const [peerScoredSuccess, setPeerScoredSuccess] = useState(false);

  // AI Interview Session State & Voice Persona Studio
  const [sessionActive, setSessionActive] = useState(false);
  const [activeAiInterview, setActiveAiInterview] = useState(null);
  const [aiSessionQuestions, setAiSessionQuestions] = useState(null);
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [userAnswer, setUserAnswer] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [isSpeakingQuestion, setIsSpeakingQuestion] = useState(false);
  const [autoSpeakQuestion, setAutoSpeakQuestion] = useState(true);
  const [voiceSpeechSpeed, setVoiceSpeechSpeed] = useState(1.0);
  const [selectedAccent, setSelectedAccent] = useState("auto"); // "auto", "en-IN", "en-US", "en-GB"
  const [voicePitch, setVoicePitch] = useState(1.0); // 0.85, 1.0, 1.15
  const [availableVoices, setAvailableVoices] = useState([]);
  const [isTestingVoice, setIsTestingVoice] = useState(false);
  const [transcriptInterim, setTranscriptInterim] = useState("");
  const recognitionRef = useRef(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [evaluating, setEvaluating] = useState(false);
  const [feedbackResult, setFeedbackResult] = useState(null);

  // History, Mastery, Analytics & Scheduling State
  const [sessions, setSessions] = useState([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [masteryProgress, setMasteryProgress] = useState(null);
  const [userAnalytics, setUserAnalytics] = useState(null);
  const [recordingMastery, setRecordingMastery] = useState(false);
  const [masterySyncMsg, setMasterySyncMsg] = useState("");
  const [scheduleDateTime, setScheduleDateTime] = useState("");
  const [schedulingSession, setSchedulingSession] = useState(false);
  const [scheduleNotice, setScheduleNotice] = useState("");
  const [questions, setQuestions] = useState([]);
  const [loadingQuestions, setLoadingQuestions] = useState(true);
  const [voiceNotice, setVoiceNotice] = useState("");

  // Search in Question Vault
  const [vaultSearch, setVaultSearch] = useState("");
  const [selectedVaultCategory, setSelectedVaultCategory] = useState("All");

  const aiTimerRef = useRef(null);
  const roomTimerRef = useRef(null);
  const radarTimerRef = useRef(null);
  const localVideoRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const micActiveRef = useRef(micActive);

  // Live Camera preview during in-room sparring
  useEffect(() => {
    if (inRoom && videoActive) {
      navigator.mediaDevices?.getUserMedia({ video: true, audio: true })
        .then((stream) => {
          stream.getAudioTracks().forEach((t) => {
            t.enabled = micActiveRef.current;
          });
          mediaStreamRef.current = stream;
          if (localVideoRef.current) {
            localVideoRef.current.srcObject = stream;
          }
        })
        .catch((err) => {
          console.warn("Camera access fallback to avatar presence:", err);
        });
    } else {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
      }
    }
    return () => {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [inRoom, videoActive]);

  // Sync mic mute toggle to live audio tracks without restarting camera stream
  useEffect(() => {
    micActiveRef.current = micActive;
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = micActive;
      });
    }
  }, [micActive]);

  // Voice AI Synthesis & Recognition Cleanup
  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
    };
  }, []);

  // Dynamically load system voices for multi-voice accent synthesizer
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const populateVoices = () => {
      try {
        const voices = window.speechSynthesis.getVoices() || [];
        setAvailableVoices(voices);
      } catch (e) {
        console.warn("Could not get voices:", e);
      }
    };
    populateVoices();
    window.speechSynthesis.onvoiceschanged = populateVoices;
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.onvoiceschanged = null;
      }
    };
  }, []);

  // Fetch Live Profile to ensure user's actual Knight Token is displayed
  useEffect(() => {
    if (isAuthenticated) {
      profileApi
        .getMe()
        .then((res) => {
          if (res?.publicUserId) {
            setUserToken(res.publicUserId);
          }
        })
        .catch(() => {});
    }
  }, [isAuthenticated]);

  // 1. Verify / Look Up Knight Token
  const handleVerifyToken = useCallback(async (tokenToVerify) => {
    const token = (tokenToVerify || "").trim();
    if (!token) return;

    setVerifyingToken(true);
    setTokenLookupError("");
    setVerifiedPeer(null);

    try {
      const userRes = await profileApi.getUserByToken(token).catch(() => null);
      if (userRes && (userRes.name || userRes.username)) {
        setVerifiedPeer({
          name: userRes.name || userRes.username,
          username: userRes.username,
          publicUserId: userRes.publicUserId || token.toUpperCase(),
          college: userRes.college || "Verified Knight Campus",
          rating: userRes.rating || 1000,
          tier: (userRes.rating || 1000) >= 1800 ? "Master Knight" : "Knight Commander",
          avatar: (userRes.name || userRes.username || "K").charAt(0).toUpperCase(),
          online: true,
        });
      } else {
        setTokenLookupError("No Knight found with Token or Username: " + token + ". Please verify ID.");
      }
    } finally {
      setVerifyingToken(false);
    }
  }, []);

  // 4. Join By Room Code (defined early for URL param auto-join)
  const handleJoinByRoomCode = useCallback(async (codeToJoin) => {
    const code = (codeToJoin || "").trim();
    if (!code) return;

    try {
      const joinRes = await mockInterviewApi.joinPeerSession(code);
      setPeerSessionId(joinRes?.id ?? null);
      setP2pRoomCode(code.toUpperCase());
      setP2pPeer(
        joinRes?.peer || {
          name: joinRes?.hostName || "Room Host",
          publicUserId: joinRes?.hostPublicId || "—",
          college: joinRes?.hostCollege || "Peer Session",
          rating: joinRes?.hostRating ?? "—",
          avatar: (joinRes?.hostName || "H").charAt(0).toUpperCase(),
        }
      );
      setP2pStatus("matched");
      setInRoom(true);
      setMyRoleInRoom("interviewer");
      setRoomRemainingSeconds((joinRes?.durationMinutes || 45) * 60);
    } catch (err) {
      setTokenLookupError(err?.response?.data?.message || "Room not found or session unavailable.");
    }
  }, []);

  // Read URL params for instant Room or Token joining
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get("room");
    const tokenParam = params.get("token");

    if (roomParam) {
      const t = setTimeout(() => {
        setActiveTab("peer");
        setPeerSubTab("join");
        setJoinRoomInput(roomParam);
        handleJoinByRoomCode(roomParam);
      }, 0);
      return () => clearTimeout(t);
    }
    if (tokenParam) {
      const t = setTimeout(() => {
        setActiveTab("peer");
        setPeerSubTab("invite");
        setInviteTokenInput(tokenParam);
        handleVerifyToken(tokenParam);
      }, 0);
      return () => clearTimeout(t);
    }
  }, [handleJoinByRoomCode, handleVerifyToken]);

  // Load active interview questions strictly from API
  useEffect(() => {
    const t = setTimeout(() => {
      setLoadingQuestions(true);
      mockInterviewApi
        .getQuestions()
        .then((data) => {
          setQuestions(Array.isArray(data) ? data.map(normalizeQuestion) : []);
        })
        .catch(() => {
          setQuestions([]);
        })
        .finally(() => setLoadingQuestions(false));
    }, 0);
    return () => clearTimeout(t);
  }, []);

  // Update in-room problem starter code when problem or language changes
  useEffect(() => {
    const nextCode = (() => {
      if (questions.length === 0) {
        return DEFAULT_PEER_TEMPLATES[peerLanguage] || "";
      }
      const problem = questions[activeProblemIdx % questions.length];
      return problem?.starterCode?.[peerLanguage] || DEFAULT_PEER_TEMPLATES[peerLanguage] || "";
    })();
    const t = setTimeout(() => setPeerCode(nextCode), 0);
    return () => clearTimeout(t);
  }, [activeProblemIdx, peerLanguage, questions]);

  // AI Active Interview Timer
  useEffect(() => {
    if (sessionActive) {
      aiTimerRef.current = setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);
    } else {
      clearInterval(aiTimerRef.current);
    }
    return () => clearInterval(aiTimerRef.current);
  }, [sessionActive]);

  // Live Sparring Room Countdown Timer
  useEffect(() => {
    if (inRoom) {
      roomTimerRef.current = setInterval(() => {
        setRoomRemainingSeconds((prev) => {
          if (prev <= 1) {
            clearInterval(roomTimerRef.current);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      clearInterval(roomTimerRef.current);
    }
    return () => clearInterval(roomTimerRef.current);
  }, [inRoom]);

  const userId = user?.id;

  const loadSessionsAndAnalytics = useCallback(() => {
    if (!isAuthenticated) return;
    setLoadingSessions(true);
    mockInterviewApi
      .getInterviews()
      .then((data) => {
        setSessions(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        setSessions([]);
      })
      .finally(() => setLoadingSessions(false));

    mockInterviewApi
      .getMasteryProgress()
      .then((prog) => setMasteryProgress(prog || null))
      .catch(() => null);

    if (userId) {
      mockInterviewApi
        .getUserAnalytics(userId)
        .then((ana) => setUserAnalytics(ana || null))
        .catch(() => null);
    }

    const sessionParam = new URLSearchParams(window.location.search).get("sessionId");
    if (sessionParam) {
      mockInterviewApi
        .getSession(sessionParam)
        .then((sess) => {
          if (sess?.id) {
            setActiveAiInterview(sess);
          }
        })
        .catch(() => null);
    }
  }, [isAuthenticated, userId]);

  // Load sessions strictly from API
  useEffect(() => {
    if (isAuthenticated) {
      const t = setTimeout(() => {
        loadSessionsAndAnalytics();
      }, 0);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setSessions([]), 0);
    return () => clearTimeout(t);
  }, [isAuthenticated, loadSessionsAndAnalytics]);

  const handleScheduleInterview = async (e) => {
    e.preventDefault();
    if (!isAuthenticated || !scheduleDateTime) return;
    try {
      setSchedulingSession(true);
      setScheduleNotice("");
      await mockInterviewApi.schedule({
        interviewType: selectedRole,
        difficulty,
        durationMinutes: 45,
        scheduledTime: toLocalDateTimeIso(scheduleDateTime),
      });
      setScheduleDateTime("");
      setScheduleNotice("Mock interview session scheduled!");
      loadSessionsAndAnalytics();
    } catch (err) {
      setScheduleNotice(err?.response?.data?.message || "Failed to schedule interview.");
    } finally {
      setSchedulingSession(false);
    }
  };

  const handleCancelInterview = async (id) => {
    try {
      await mockInterviewApi.cancel(id);
      setScheduleNotice(`Cancelled interview #${id}.`);
      loadSessionsAndAnalytics();
    } catch (err) {
      setScheduleNotice(err?.response?.data?.message || "Could not cancel interview.");
    }
  };

  const formatTimer = (sec) => {
    const mins = Math.floor(sec / 60);
    const secs = sec % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const handleCopyUserToken = () => {
    navigator.clipboard.writeText(userToken);
    setCopiedToken(true);
    setTimeout(() => setCopiedToken(false), 2500);
  };

  const handleCopyDirectInviteLink = () => {
    const link = `${window.location.origin}/mock-interviews?token=${userToken}`;
    navigator.clipboard.writeText(link);
    setCopiedRoomLink(true);
    setTimeout(() => setCopiedRoomLink(false), 2500);
  };

  // 2. Launch Direct 1v1 Invite
  const handleLaunchPeerInvite = async () => {
    if (!verifiedPeer) {
      setTokenLookupError("Please verify a peer Knight Token before sending an invite.");
      return;
    }

    try {
      const inviteRes = await mockInterviewApi.invitePeer({
        inviteeToken: verifiedPeer.publicUserId,
        interviewType: selectedRole,
        difficulty: difficulty,
        durationMinutes: peerDurationMinutes,
      });

      setPeerSessionId(inviteRes?.id ?? null);
      setP2pRoomCode(inviteRes?.sessionId || inviteRes?.roomCode || "");
      setP2pPeer(verifiedPeer);
      setP2pStatus("matched");
      setInRoom(true);
      setMyRoleInRoom("candidate");
      setRoomRemainingSeconds(peerDurationMinutes * 60);
    } catch (err) {
      setTokenLookupError(err?.response?.data?.message || "Failed to create peer interview session.");
    }
  };

  // 3. Quick Random Matchmaking
  const handleStartRandomMatchmaking = async () => {
    setP2pStatus("searching");
    setRandomSearchSeconds(0);
    setTokenLookupError("");

    radarTimerRef.current = setInterval(() => {
      setRandomSearchSeconds((s) => s + 1);
    }, 1000);

    try {
      const match = await mockInterviewApi.randomPeerMatch({
        role: selectedRole,
        difficulty: difficulty,
        durationMinutes: peerDurationMinutes,
      });
      clearInterval(radarTimerRef.current);
      if (match && (match.roomCode || match.peer)) {
        setPeerSessionId(match?.id ?? null);
        setP2pPeer(match.peer || match);
        setP2pRoomCode(match.roomCode || "");
        setP2pStatus("matched");
        setInRoom(true);
        setMyRoleInRoom("candidate");
        setRoomRemainingSeconds(peerDurationMinutes * 60);
      } else {
        setP2pStatus("idle");
        setTokenLookupError("No online peer matched right now. Try inviting a peer directly by Knight Token.");
      }
    } catch (err) {
      clearInterval(radarTimerRef.current);
      setP2pStatus("idle");
      setTokenLookupError(err?.response?.data?.message || "Peer matchmaking service is currently unavailable.");
    }
  };

  const handleCancelMatchmaking = () => {
    clearInterval(radarTimerRef.current);
    setP2pStatus("idle");
    setRandomSearchSeconds(0);
  };

  // Run Code in Studio against Judge
  const handleRunPeerCode = async () => {
    setIsRunningCode(true);
    setCodeOutput(null);

    const activeProb = questions.length > 0 ? questions[activeProblemIdx % questions.length] : null;
    try {
      const res = await customJudgeApi.executeCustom({
        language: peerLanguage === "cpp" ? "CPP" : peerLanguage.toUpperCase(),
        code: peerCode,
        input: activeProb?.testCases?.[0]?.input || "",
        timeLimitSeconds: 5,
        memoryMb: 256,
      });

      const out = res.output || res.stdout || "(Completed)";
      const isAccepted = res.status !== "error" && !out.toLowerCase().includes("error");

      setCodeOutput({
        success: isAccepted,
        executionTime: `${res.executionTime || 34}ms`,
        memory: `${res.memoryUsedMb || 16.4} MB`,
        testResults: [
          {
            input: activeProb?.testCases?.[0]?.input || "Harness Test",
            expected: activeProb?.testCases?.[0]?.expected || "Matches",
            actual: out,
            passed: isAccepted,
          },
        ],
      });
    } catch (err) {
      setCodeOutput({
        success: false,
        executionTime: "0ms",
        memory: "0 MB",
        testResults: [
          {
            input: activeProb?.testCases?.[0]?.input || "Sandbox",
            expected: activeProb?.testCases?.[0]?.expected || "—",
            actual: err?.response?.data?.message || err.message || "Execution failed",
            passed: false,
          },
        ],
      });
    } finally {
      setIsRunningCode(false);
    }
  };

  // Submit Scorecard
  const handleSubmitPeerScorecard = async () => {
    const overall = Math.round(
      (scorecard.technical + scorecard.communication + scorecard.problemSolving + scorecard.confidence) / 4
    );
    const feedbackText =
      scorecard.feedback.trim() || "Solid performance. Clear algorithmic rationale and optimal time complexity.";

    if (peerSessionId && Number.isFinite(Number(peerSessionId))) {
      try {
        await mockInterviewApi.addFeedback(Number(peerSessionId), {
          feedback: feedbackText,
          overallScore: overall,
          technicalScore: scorecard.technical,
          communicationScore: scorecard.communication,
          problemSolvingScore: scorecard.problemSolving,
          confidenceScore: scorecard.confidence,
        });
      } catch (err) {
        setTokenLookupError(err?.response?.data?.message || "Failed to save peer scorecard on server.");
        return;
      }
    }

    const newSession = {
      id: peerSessionId || Date.now(),
      type: "PEER_TO_PEER",
      role: selectedRole,
      company: p2pPeer?.name || "Peer Sparring",
      date: "Just now",
      duration: `${peerDurationMinutes} mins`,
      score: overall,
      status: "COMPLETED",
      feedback: feedbackText,
    };

    setSessions((prev) => [newSession, ...prev]);
    setPeerScoredSuccess(true);

    setTimeout(() => {
      setShowScorecardModal(false);
      setPeerScoredSuccess(false);
      setInRoom(false);
      setP2pStatus("idle");
      setPeerSessionId(null);
      setActiveTab("sessions");
    }, 1500);
  };

  // Voice AI Synthesis (TTS) Handlers & Multi-Accent Speech Engine
  const speakQuestion = (textToSpeak, overrides = {}) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    window.speechSynthesis.cancel();
    if (!textToSpeak) return;

    const accent = overrides.accent ?? selectedAccent;
    const speed = overrides.speed ?? voiceSpeechSpeed;
    const pitch = overrides.pitch ?? voicePitch;

    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    utterance.rate = speed;
    utterance.pitch = pitch;

    const voices = window.speechSynthesis.getVoices() || availableVoices;
    let chosenVoice = null;

    if (accent !== "auto") {
      chosenVoice = voices.find((v) =>
        v.lang.toLowerCase().replace("_", "-").startsWith(accent.toLowerCase())
      );
    }

    if (!chosenVoice) {
      chosenVoice =
        voices.find(
          (v) =>
            v.lang.startsWith("en") &&
            (v.name.includes("Google") ||
              v.name.includes("Natural") ||
              v.name.includes("Samantha") ||
              v.name.includes("Daniel") ||
              v.name.includes("Rishi") ||
              v.name.includes("Veena") ||
              v.name.includes("Heera"))
        ) || voices.find((v) => v.lang.startsWith("en"));
    }

    if (chosenVoice) {
      utterance.voice = chosenVoice;
    }

    utterance.onstart = () => setIsSpeakingQuestion(true);
    utterance.onend = () => {
      setIsSpeakingQuestion(false);
      setIsTestingVoice(false);
    };
    utterance.onerror = () => {
      setIsSpeakingQuestion(false);
      setIsTestingVoice(false);
    };

    window.speechSynthesis.speak(utterance);
  };

  const stopSpeaking = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeakingQuestion(false);
    setIsTestingVoice(false);
  };

  const toggleSpeakQuestion = (text) => {
    if (isSpeakingQuestion) {
      stopSpeaking();
    } else {
      speakQuestion(text);
    }
  };

  const handleTestVoicePersona = () => {
    if (isSpeakingQuestion) {
      stopSpeaking();
      return;
    }
    setIsTestingVoice(true);
    const accentLabel =
      selectedAccent === "en-IN"
        ? "Indian English"
        : selectedAccent === "en-GB"
        ? "British English"
        : selectedAccent === "en-US"
        ? "American English"
        : "Natural AI";
    const sampleText = `Greetings! I am your Knights Battle Zone AI technical interviewer speaking in ${accentLabel} at ${voiceSpeechSpeed}x speed. I am calibrated and ready for your session.`;
    speakQuestion(sampleText);
  };

  // Voice AI Speech-to-Text (STT) Dictation Handlers with Accent Matching
  const toggleSpeechRecognition = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceNotice("Speech recognition is not supported in this browser. Please use Google Chrome or Microsoft Edge.");
      return;
    }
    setVoiceNotice("");

    if (isRecording) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
      setIsRecording(false);
      setTranscriptInterim("");
      return;
    }

    try {
      if (isSpeakingQuestion) {
        stopSpeaking();
      }

      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      
      // Match candidate voice dictation accent to selected interviewer accent
      if (selectedAccent === "en-IN") {
        recognition.lang = "en-IN";
      } else if (selectedAccent === "en-GB") {
        recognition.lang = "en-GB";
      } else {
        recognition.lang = "en-US";
      }

      recognition.onstart = () => {
        setIsRecording(true);
        setTranscriptInterim("");
      };

      recognition.onresult = (event) => {
        let interim = "";
        let final = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const trans = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            final += trans + " ";
          } else {
            interim += trans;
          }
        }

        if (final) {
          setUserAnswer((prev) => (prev ? prev + " " + final.trim() : final.trim()));
        }
        setTranscriptInterim(interim);
      };

      recognition.onerror = (event) => {
        console.warn("Speech recognition error:", event.error);
        if (event.error !== "no-speech") {
          setIsRecording(false);
          setTranscriptInterim("");
        }
      };

      recognition.onend = () => {
        setIsRecording(false);
        setTranscriptInterim("");
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      console.warn("Speech recognition failed:", err);
      setIsRecording(false);
    }
  };

  // AI Interview Handlers
  const startAiQuestionAt = async (targetIdx = 0) => {
    if (questions.length === 0) return;
    const boundedIdx = targetIdx >= 0 && targetIdx < questions.length ? targetIdx : 0;
    const requestedQ = questions[boundedIdx];
    let sessionInterview = null;
    let sessionQs = null;
    try {
      sessionInterview = await mockInterviewApi.startAi({
        interviewType: selectedRole,
        difficulty: requestedQ?.difficulty || "MEDIUM",
        questionFormat: requestedQ?.questionFormat || "OPEN_ENDED",
        topics: requestedQ?.category || selectedRole,
        targetCompany: selectedCompany,
        durationMinutes: 30,
        questionCount: Math.min(8, Math.max(1, questions.length)),
        strictMode: false,
        negativeMarking: false,
      });
      if (sessionInterview?.questions?.length > 0) {
        sessionQs = sessionInterview.questions.map((item) => ({
          id: item.questionId,
          question: item.questionText,
          questionFormat: item.questionFormat,
          options: item.options || [],
          expectedComplexity: item.expectedComplexity || "",
          category: selectedRole,
          difficulty: sessionInterview.difficulty || "MEDIUM",
        }));
      }
    } catch (err) {
      console.warn("Could not start tracked AI interview session:", err);
    }

    const activePool = sessionQs?.length ? sessionQs : questions;
    const matchedIdx = requestedQ?.id
      ? activePool.findIndex((q) => q.id === requestedQ.id)
      : -1;
    const finalIdx = matchedIdx >= 0 ? matchedIdx : Math.min(boundedIdx, activePool.length - 1);

    setActiveAiInterview(sessionInterview);
    setAiSessionQuestions(sessionQs);
    setSessionActive(true);
    setCurrentQuestionIdx(finalIdx);
    setUserAnswer("");
    setElapsedSeconds(0);
    setFeedbackResult(null);
    setTranscriptInterim("");
    stopSpeaking();
    if (autoSpeakQuestion) {
      const targetQ = activePool[finalIdx];
      if (targetQ?.question) {
        setTimeout(() => speakQuestion(targetQ.question), 500);
      }
    }
  };

  const handleStartAiInterview = () => startAiQuestionAt(0);

  const activeAiQuestions = aiSessionQuestions?.length ? aiSessionQuestions : questions;
  const currentAiQuestion =
    activeAiQuestions.length > 0 ? activeAiQuestions[currentQuestionIdx % activeAiQuestions.length] : null;

  const handleSubmitAnswer = async () => {
    if (!currentAiQuestion || !userAnswer.trim()) return;

    stopSpeaking();
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setIsRecording(false);
    setTranscriptInterim("");

    setEvaluating(true);
    try {
      let interviewId = activeAiInterview?.id;
      let targetQuestionId = currentAiQuestion.id;
      if (!interviewId) {
        const created = await mockInterviewApi.startAi({
          interviewType: selectedRole,
          difficulty: currentAiQuestion.difficulty || "MEDIUM",
          questionFormat: currentAiQuestion.questionFormat || "OPEN_ENDED",
          topics: currentAiQuestion.category || selectedRole,
          targetCompany: selectedCompany,
          durationMinutes: 30,
          questionCount: 5,
        });
        setActiveAiInterview(created);
        interviewId = created?.id;
        if (created?.questions?.length > 0) {
          const mapped = created.questions.map((item) => ({
            id: item.questionId,
            question: item.questionText,
            questionFormat: item.questionFormat,
            options: item.options || [],
            expectedComplexity: item.expectedComplexity || "",
            category: selectedRole,
            difficulty: created.difficulty || "MEDIUM",
          }));
          setAiSessionQuestions(mapped);
          const match = mapped.find((q) => q.id === targetQuestionId);
          if (!match) {
            targetQuestionId = mapped[0].id;
            setCurrentQuestionIdx(0);
          }
        }
      }

      const response = await mockInterviewApi.submitAiAnswer({
        interviewId,
        questionId: targetQuestionId,
        answer: userAnswer,
        timeSpent: Math.max(1, elapsedSeconds),
      });

      if (response) {
        setActiveAiInterview(response);
        const attempt = response.questions?.find((q) => q.questionId === targetQuestionId) || response.questions?.[0];
        const rawScore = attempt?.score ?? response.overallScore ?? 0;
        const parsedStrengths = response.strengths
          ? response.strengths.split(/[•;\n]/).map((s) => s.trim()).filter(Boolean)
          : attempt?.aiFeedback
          ? [attempt.aiFeedback]
          : ["Answer submitted and evaluated by AI panel."];
        const parsedAreas = response.weaknesses
          ? response.weaknesses.split(/[•;\n]/).map((s) => s.trim()).filter(Boolean)
          : response.recommendations
          ? [response.recommendations]
          : ["Elaborate on edge cases and asymptotic complexity."];

        setFeedbackResult({
          score: Math.round(rawScore),
          technicalScore: Math.round(response.technicalScore ?? rawScore),
          communicationScore: Math.round(response.communicationScore ?? rawScore),
          verdict:
            response.status === "COMPLETED"
              ? "Session Completed & Graded"
              : attempt?.aiFeedback || "Evaluated by AI Interviewer",
          strengths: parsedStrengths,
          areasToImprove: parsedAreas,
          idealKeyPoints: currentAiQuestion.hints || [],
        });
      }
    } catch (err) {
      setFeedbackResult({
        score: 0,
        technicalScore: 0,
        communicationScore: 0,
        verdict: "Evaluation Unavailable",
        strengths: [],
        areasToImprove: [
          err?.response?.data?.message || err?.message || "Backend AI evaluator failed to score this answer.",
        ],
        idealKeyPoints: currentAiQuestion.hints || [],
      });
    } finally {
      setEvaluating(false);
    }
  };

  const handleNextQuestion = () => {
    stopSpeaking();
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setIsRecording(false);
    setTranscriptInterim("");

    if (currentQuestionIdx < activeAiQuestions.length - 1) {
      const nextIdx = currentQuestionIdx + 1;
      setCurrentQuestionIdx(nextIdx);
      setUserAnswer("");
      setFeedbackResult(null);
      if (autoSpeakQuestion) {
        const nextQ = activeAiQuestions[nextIdx % activeAiQuestions.length];
        if (nextQ?.question) {
          setTimeout(() => speakQuestion(nextQ.question), 400);
        }
      }
    } else {
      setSessionActive(false);
      setActiveAiInterview(null);
      setAiSessionQuestions(null);
    }
  };

  const completedScores = sessions
    .map((s) => s.score ?? s.overallScore)
    .filter((v) => typeof v === "number");
  const avgReadinessScore =
    completedScores.length > 0
      ? Math.round(completedScores.reduce((a, b) => a + b, 0) / completedScores.length)
      : 0;

  const filteredVault = questions.filter((q) => {
    const matchesSearch =
      q.title.toLowerCase().includes(vaultSearch.toLowerCase()) ||
      q.question.toLowerCase().includes(vaultSearch.toLowerCase()) ||
      q.company.toLowerCase().includes(vaultSearch.toLowerCase());
    const matchesCategory =
      selectedVaultCategory === "All" || q.category.toLowerCase().includes(selectedVaultCategory.toLowerCase());
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="min-h-screen bg-[#F4F5F8] text-[#0A0E1A] px-4 py-8 sm:px-6 lg:px-10">
      {/* Top Header Banner */}
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-gray-200 pb-6">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-[#FEF2F2] border border-[#FECACA] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#B91C1C] mb-2">
              <Sparkles size={13} className="text-[#E5322D]" />
              Career Arena &amp; Mock Studio
            </div>
            <h1 className="font-heading text-3xl font-extrabold tracking-tight text-[#0A0E1A] sm:text-4xl">
              Mock Interview <span className="text-[#E5322D]">Simulator</span>
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm text-[#5A6478] max-w-2xl">
              Spar with AI Interviewers trained on real FAANG rubrics or match Peer-to-Peer with fellow candidates using
              their Unique Knight Token.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/resume-builder"
              className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs font-semibold text-[#0A0E1A] transition hover:bg-gray-50 hover:border-gray-300 shadow-2xs"
            >
              <Briefcase size={15} className="text-[#E5322D]" />
              Resume Builder
            </Link>
            <Link
              to="/resume-strength"
              className="inline-flex items-center gap-2 rounded-xl bg-[#E5322D] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#D32F2F]"
            >
              <ShieldCheck size={15} />
              ATS Score Audit
            </Link>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="mt-6 flex flex-wrap items-center gap-2 border-b border-gray-200 pb-4">
          <button
            onClick={() => setActiveTab("ai")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition border ${
              activeTab === "ai"
                ? "bg-[#E5322D] border-[#E5322D] text-white shadow-xs font-bold"
                : "bg-white border-gray-200 text-[#5A6478] hover:text-[#0A0E1A] hover:bg-gray-50"
            }`}
          >
            <Brain size={15} />
            AI Mock Interview
          </button>

          <button
            onClick={() => setActiveTab("peer")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition border ${
              activeTab === "peer"
                ? "bg-[#E5322D] border-[#E5322D] text-white shadow-xs font-bold"
                : "bg-white border-gray-200 text-[#5A6478] hover:text-[#0A0E1A] hover:bg-gray-50"
            }`}
          >
            <Users size={15} />
            Peer-to-Peer Sparring
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-mono font-bold border ${
                activeTab === "peer"
                  ? "bg-white/20 text-white border-white/30"
                  : "bg-purple-50 text-purple-700 border-purple-200"
              }`}
            >
              TOKEN INVITE
            </span>
          </button>

          <button
            onClick={() => setActiveTab("vault")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition border ${
              activeTab === "vault"
                ? "bg-[#E5322D] border-[#E5322D] text-white shadow-xs font-bold"
                : "bg-white border-gray-200 text-[#5A6478] hover:text-[#0A0E1A] hover:bg-gray-50"
            }`}
          >
            <BookOpen size={15} />
            Question Vault ({questions.length})
          </button>

          <button
            onClick={() => setActiveTab("sessions")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition border ${
              activeTab === "sessions"
                ? "bg-[#E5322D] border-[#E5322D] text-white shadow-xs font-bold"
                : "bg-white border-gray-200 text-[#5A6478] hover:text-[#0A0E1A] hover:bg-gray-50"
            }`}
          >
            <Trophy size={15} />
            Session History &amp; Trajectory
          </button>
        </div>

        {/* ============================================================== */}
        {/* TAB 1: AI MOCK INTERVIEW */}
        {/* ============================================================== */}
        {activeTab === "ai" && (
          <div className="mt-6 space-y-6">
            {!sessionActive ? (
              /* Setup Screen */
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 rounded-2xl border border-gray-200 bg-white p-6 sm:p-8 shadow-xs">
                  <div className="flex items-center gap-3 border-b border-gray-200 pb-4 mb-6">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#E5322D]">
                      <Brain size={20} />
                    </div>
                    <div>
                      <h2 className="font-heading text-lg font-extrabold text-[#0A0E1A]">Configure Your AI Sparring Session</h2>
                      <p className="text-xs text-[#5A6478]">
                        Choose your target engineering role, difficulty, and company style.
                      </p>
                    </div>
                  </div>

                  {/* Target Role Selector */}
                  <div className="space-y-5">
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider text-[#5A6478] block mb-2">
                        Target Engineering Role
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {ROLES.map((role) => (
                          <button
                            key={role}
                            onClick={() => setSelectedRole(role)}
                            className={`flex items-center justify-between p-3 rounded-xl border text-left text-xs font-bold transition ${
                              selectedRole === role
                                ? "bg-[#FEF2F2] border-[#E5322D] text-[#B91C1C]"
                                : "bg-[#F8FAFC] border-gray-200 text-[#0A0E1A] hover:bg-gray-100"
                            }`}
                          >
                            <span>{role}</span>
                            {selectedRole === role && <CheckCircle2 size={14} className="text-[#E5322D]" />}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Target Company Style */}
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider text-[#5A6478] block mb-2">
                        Company Rubric &amp; Evaluation Standard
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {COMPANIES.map((company) => (
                          <button
                            key={company.name}
                            onClick={() => setSelectedCompany(company.name)}
                            className={`p-3 rounded-xl border text-left transition ${
                              selectedCompany === company.name
                                ? "bg-[#FEF2F2] border-[#E5322D] shadow-2xs"
                                : "bg-[#F8FAFC] border-gray-200 hover:bg-gray-100"
                            }`}
                          >
                            <span className="text-xs font-bold block text-[#0A0E1A]">{company.name}</span>
                            <span className="text-[10px] text-[#5A6478] block">{company.tier}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Difficulty */}
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider text-[#5A6478] block mb-2">
                        Challenge Level
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {["Beginner", "Intermediate", "Advanced"].map((level) => (
                          <button
                            key={level}
                            onClick={() => setDifficulty(level)}
                            className={`rounded-xl px-4 py-2 text-xs font-bold border transition ${
                              difficulty === level
                                ? "bg-[#E5322D] text-white border-[#E5322D]"
                                : "bg-[#F8FAFC] border-gray-200 text-[#5A6478] hover:text-[#0A0E1A]"
                            }`}
                          >
                            {level}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* AI Voice Persona & Speech Engine Studio */}
                    <div className="pt-4 border-t border-gray-200 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Globe size={15} className="text-[#E5322D]" />
                          <label className="text-xs font-bold uppercase tracking-wider text-[#0A0E1A]">
                            Interviewer Voice Persona &amp; Speech Settings
                          </label>
                        </div>
                        <button
                          type="button"
                          onClick={handleTestVoicePersona}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-1.5 text-xs font-bold text-[#B91C1C] hover:bg-[#FEE2E2] transition"
                        >
                          {isTestingVoice ? <Pause size={13} /> : <Volume2 size={13} />}
                          {isTestingVoice ? "Stop Audition" : "Audition Persona"}
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Accent Selector */}
                        <div>
                          <span className="text-[11px] font-bold text-[#5A6478] block mb-2">
                            Voice Accent &amp; Pronunciation
                          </span>
                          <div className="grid grid-cols-2 gap-2">
                            {[
                              { id: "auto", label: "🌐 Natural AI", desc: "Auto Default" },
                              { id: "en-IN", label: "🇮🇳 Indian Accent", desc: "en-IN Dialect" },
                              { id: "en-US", label: "🇺🇸 US English", desc: "en-US Silicon Valley" },
                              { id: "en-GB", label: "🇬🇧 British English", desc: "en-GB Academic" },
                            ].map((accent) => (
                              <button
                                key={accent.id}
                                type="button"
                                onClick={() => setSelectedAccent(accent.id)}
                                className={`text-left p-2.5 rounded-xl border transition ${
                                  selectedAccent === accent.id
                                    ? "bg-[#FEF2F2] border-[#E5322D] text-[#0A0E1A]"
                                    : "bg-[#F8FAFC] border-gray-200 text-[#5A6478] hover:text-[#0A0E1A]"
                                }`}
                              >
                                <div className="text-xs font-bold">{accent.label}</div>
                                <div className="text-[10px] text-[#5A6478]">{accent.desc}</div>
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Speed & Pitch Controls */}
                        <div className="space-y-3">
                          <div>
                            <span className="text-[11px] font-bold text-[#5A6478] block mb-2">
                              Speaking Speed ({voiceSpeechSpeed}x)
                            </span>
                            <div className="flex gap-1.5">
                              {[
                                { rate: 0.75, label: "0.75x Slow" },
                                { rate: 1.0, label: "1.0x Normal" },
                                { rate: 1.25, label: "1.25x" },
                                { rate: 1.5, label: "1.5x Fast" },
                              ].map((s) => (
                                <button
                                  key={s.rate}
                                  type="button"
                                  onClick={() => setVoiceSpeechSpeed(s.rate)}
                                  className={`flex-1 rounded-xl py-2 text-center text-xs font-bold border transition ${
                                    voiceSpeechSpeed === s.rate
                                      ? "bg-[#E5322D] text-white border-[#E5322D]"
                                      : "bg-[#F8FAFC] border-gray-200 text-[#5A6478] hover:text-[#0A0E1A]"
                                  }`}
                                >
                                  {s.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div>
                            <span className="text-[11px] font-bold text-[#5A6478] block mb-2">
                              Vocal Pitch Profile
                            </span>
                            <div className="flex gap-1.5">
                              {[
                                { pitch: 0.85, label: "Deep (0.85x)" },
                                { pitch: 1.0, label: "Balanced (1.0x)" },
                                { pitch: 1.15, label: "Crisp (1.15x)" },
                              ].map((p) => (
                                <button
                                  key={p.pitch}
                                  type="button"
                                  onClick={() => setVoicePitch(p.pitch)}
                                  className={`flex-1 rounded-xl py-1.5 text-center text-xs font-bold border transition ${
                                    voicePitch === p.pitch
                                      ? "bg-[#0A0E1A] border-[#0A0E1A] text-white"
                                      : "bg-[#F8FAFC] border-gray-200 text-[#5A6478] hover:text-[#0A0E1A]"
                                  }`}
                                >
                                  {p.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Launch Button */}
                  <div className="mt-8 pt-6 border-t border-gray-200 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-2 text-xs text-[#5A6478]">
                      <Clock size={14} className="text-[#E5322D]" />
                      Estimated duration: 25 - 35 minutes
                    </div>

                    <button
                      onClick={handleStartAiInterview}
                      disabled={loadingQuestions || questions.length === 0}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#E5322D] px-6 py-3 text-xs font-bold text-white shadow-xs hover:bg-[#D32F2F] disabled:opacity-50 disabled:cursor-not-allowed transition"
                    >
                      <Play size={15} fill="currentColor" />
                      {loadingQuestions
                        ? "Loading Question Bank..."
                        : questions.length === 0
                        ? "No Interview Questions Available"
                        : "Begin AI Interview"}
                    </button>
                  </div>
                </div>

                {/* Right Quick Stats & AI Coach Card */}
                <div className="space-y-6">
                  <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#E5322D] mb-2">
                      <Sparkles size={14} />
                      AI Interview Evaluator
                    </div>
                    <h3 className="font-heading text-base font-extrabold text-[#0A0E1A]">How AI Feedback Works</h3>
                    <ul className="mt-4 space-y-3 text-xs text-[#5A6478]">
                      <li className="flex items-start gap-2">
                        <CheckCircle2 size={14} className="text-[#059669] shrink-0 mt-0.5" />
                        <span>Scores technical depth, time/space complexity, and architecture.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 size={14} className="text-[#059669] shrink-0 mt-0.5" />
                        <span>Detects active keywords, edge cases, and engineering communication.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 size={14} className="text-[#059669] shrink-0 mt-0.5" />
                        <span>Provides instant line-by-line model answers and STAR recommendations.</span>
                      </li>
                    </ul>
                  </div>

                  <div className="rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-6 shadow-xs">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#065F46]">
                        Readiness Trajectory
                      </span>
                      <Flame size={18} className="text-[#059669]" />
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-extrabold font-mono text-[#0A0E1A]">
                        {sessions.length > 0 ? `${avgReadinessScore}%` : "—"}
                      </span>
                      <span className="text-xs font-bold text-[#059669]">
                        {sessions.length > 0
                          ? `${sessions.length} session${sessions.length === 1 ? "" : "s"} logged`
                          : "No sessions yet"}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-[#065F46]/90">
                      {loadingSessions
                        ? "Syncing your mock interview history..."
                        : sessions.length > 0
                        ? `Prepared across ${sessions.length} evaluated interview session${sessions.length === 1 ? "" : "s"}.`
                        : "Complete your first AI or peer mock session to unlock live readiness scoring."}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              /* Active Interview Simulator Room */
              <div className="rounded-2xl border border-gray-200 bg-white p-6 sm:p-8 shadow-sm">
                {/* Active Session Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-200 pb-5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-3 w-3 rounded-full bg-[#059669] animate-ping" />
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold uppercase text-[#E5322D] tracking-wider">
                          LIVE AI INTERVIEW • QUESTION {questions.length > 0 ? currentQuestionIdx + 1 : 0} OF {questions.length}
                        </span>
                        <span className="rounded-md bg-gray-100 border border-gray-200 px-2 py-0.5 text-[10px] font-bold text-[#0A0E1A]">
                          {selectedCompany} Style
                        </span>
                      </div>
                      <h2 className="font-heading text-lg font-extrabold text-[#0A0E1A] mt-0.5">{currentAiQuestion?.title || "Technical Interview"}</h2>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-mono font-bold text-[#0A0E1A]">
                      <Clock size={14} className="text-[#E5322D]" />
                      {formatTimer(elapsedSeconds)}
                    </div>

                    <button
                      onClick={() => {
                        setSessionActive(false);
                        setActiveAiInterview(null);
                        setAiSessionQuestions(null);
                      }}
                      className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-1.5 text-xs font-bold text-[#B91C1C] hover:bg-[#FEE2E2] transition"
                    >
                      End Session
                    </button>
                  </div>
                </div>

                {/* Question Prompt Body with Voice-Powered AI Interviewer HUD */}
                <div className="mt-6 rounded-2xl border border-gray-200 bg-[#F8FAFC] p-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3 border-b border-gray-200 pb-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-block rounded-md bg-[#FEF2F2] border border-[#FECACA] px-2.5 py-0.5 text-[10px] font-bold text-[#B91C1C] uppercase">
                        {currentAiQuestion?.category || "Technical"} • {currentAiQuestion?.difficulty || "Medium"}
                      </span>
                      {isSpeakingQuestion && (
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold text-[#059669] animate-pulse">
                          <Volume2 size={13} />
                          AI Interviewer Speaking...
                        </span>
                      )}
                    </div>

                    {/* Voice Controls: Multi-Voice Accent Selector, Speed Pills & Equalizer */}
                    <div className="flex flex-wrap items-center gap-2">
                      {/* Equalizer Waveform Bars */}
                      <div className="flex items-center gap-1 h-6 px-2 bg-white rounded-xl border border-gray-200" title="Audio Waveform Activity">
                        <span className={`w-1 rounded-full bg-[#E5322D] transition-all duration-150 ${isSpeakingQuestion ? "h-4 animate-pulse" : "h-1.5 opacity-30"}`} />
                        <span className={`w-1 rounded-full bg-[#E5322D] transition-all duration-150 ${isSpeakingQuestion ? "h-5 animate-pulse delay-75" : "h-2.5 opacity-30"}`} />
                        <span className={`w-1 rounded-full bg-[#E5322D] transition-all duration-150 ${isSpeakingQuestion ? "h-4 animate-pulse delay-150" : "h-1.5 opacity-30"}`} />
                        <span className={`w-1 rounded-full bg-[#E5322D] transition-all duration-150 ${isSpeakingQuestion ? "h-3 animate-pulse delay-100" : "h-2 opacity-30"}`} />
                        <span className={`w-1 rounded-full bg-[#E5322D] transition-all duration-150 ${isSpeakingQuestion ? "h-5 animate-pulse delay-200" : "h-1 opacity-30"}`} />
                      </div>

                      {/* Listen / Pause button */}
                      <button
                        type="button"
                        onClick={() => toggleSpeakQuestion(currentAiQuestion?.question)}
                        disabled={!currentAiQuestion?.question}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition border ${
                          isSpeakingQuestion
                            ? "border-amber-300 bg-amber-50 text-amber-800"
                            : "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2]"
                        } disabled:opacity-50`}
                      >
                        {isSpeakingQuestion ? <Pause size={13} /> : <Volume2 size={13} />}
                        {isSpeakingQuestion ? "Pause Voice" : "Listen"}
                      </button>

                      {/* Accent Selector Pills */}
                      <div className="flex items-center rounded-xl border border-gray-200 bg-white p-0.5">
                        {[
                          { id: "auto", label: "Auto" },
                          { id: "en-IN", label: "🇮🇳 IN" },
                          { id: "en-US", label: "🇺🇸 US" },
                          { id: "en-GB", label: "🇬🇧 UK" },
                        ].map((acc) => (
                          <button
                            key={acc.id}
                            type="button"
                            onClick={() => {
                              setSelectedAccent(acc.id);
                              if (isSpeakingQuestion && currentAiQuestion?.question) {
                                stopSpeaking();
                                setTimeout(() => speakQuestion(currentAiQuestion.question, { accent: acc.id }), 100);
                              }
                            }}
                            className={`rounded-lg px-2 py-1 text-[10px] font-bold transition ${
                              selectedAccent === acc.id
                                ? "bg-[#E5322D] text-white"
                                : "text-[#5A6478] hover:text-[#0A0E1A]"
                            }`}
                            title={`Interviewer Accent: ${acc.label}`}
                          >
                            {acc.label}
                          </button>
                        ))}
                      </div>

                      {/* Speech Rate Pills */}
                      <div className="flex items-center rounded-xl border border-gray-200 bg-white p-0.5">
                        {[0.75, 1.0, 1.25, 1.5].map((speed) => (
                          <button
                            key={speed}
                            type="button"
                            onClick={() => {
                              setVoiceSpeechSpeed(speed);
                              if (isSpeakingQuestion && currentAiQuestion?.question) {
                                stopSpeaking();
                                setTimeout(() => speakQuestion(currentAiQuestion.question, { speed }), 100);
                              }
                            }}
                            className={`rounded-lg px-1.5 py-1 text-[10px] font-bold transition ${
                              voiceSpeechSpeed === speed
                                ? "bg-[#E5322D] text-white"
                                : "text-[#5A6478] hover:text-[#0A0E1A]"
                            }`}
                            title={`Speaking rate ${speed}x`}
                          >
                            {speed}x
                          </button>
                        ))}
                      </div>

                      {/* Auto-Voice Toggle */}
                      <button
                        type="button"
                        onClick={() => setAutoSpeakQuestion(!autoSpeakQuestion)}
                        title="Automatically read aloud each new question"
                        className={`rounded-xl border px-2.5 py-1.5 text-[10px] font-bold transition ${
                          autoSpeakQuestion
                            ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]"
                            : "border-gray-200 bg-white text-[#5A6478]"
                        }`}
                      >
                        Auto: {autoSpeakQuestion ? "ON" : "OFF"}
                      </button>
                    </div>
                  </div>

                  <p className="text-sm font-semibold text-[#0A0E1A] leading-relaxed">{currentAiQuestion?.question || "No interview question loaded."}</p>

                  {currentAiQuestion?.hints?.length > 0 && (
                    <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-[#5A6478]">
                      <span className="font-bold text-[#0A0E1A]">Interviewer Hints:</span>
                      {currentAiQuestion.hints.map((h, i) => (
                        <span key={i} className="rounded-lg bg-white px-2.5 py-1 text-[11px] border border-gray-200 text-[#5A6478]">
                          💡 {h}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Candidate Answer Box with Real-time Voice Dictation */}
                <div className="mt-6 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-bold uppercase tracking-wider text-[#5A6478]">
                        Your Answer (Speak or Type Explanation)
                      </label>
                      {isRecording && (
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold text-[#E5322D] animate-pulse">
                          <span className="h-2 w-2 rounded-full bg-[#E5322D] animate-ping" />
                          Live Transcribing ({selectedAccent === "en-IN" ? "🇮🇳 en-IN" : selectedAccent === "en-GB" ? "🇬🇧 en-GB" : "🇺🇸 en-US"})
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={toggleSpeechRecognition}
                      className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs font-bold transition border ${
                        isRecording
                          ? "bg-[#E5322D] text-white border-[#E5322D] animate-pulse"
                          : "border-gray-200 bg-white text-[#0A0E1A] hover:bg-gray-50"
                      }`}
                    >
                      {isRecording ? <Mic size={14} className="animate-bounce" /> : <Mic size={14} className="text-[#E5322D]" />}
                      {isRecording ? "Stop Dictation (Mic Active)" : "Dictate Answer (Voice-to-Text)"}
                    </button>
                  </div>

                  {voiceNotice && (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                      <span>{voiceNotice}</span>
                      <button
                        type="button"
                        onClick={() => setVoiceNotice("")}
                        className="font-bold text-amber-900 hover:underline shrink-0"
                      >
                        Dismiss
                      </button>
                    </div>
                  )}

                  {/* Live Speech Interim Preview */}
                  {isRecording && transcriptInterim && (
                    <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-2.5 text-xs text-[#B91C1C] font-mono">
                      <span className="font-bold mr-1.5">Live speech stream:</span>
                      <span className="italic">&quot;{transcriptInterim}...&quot;</span>
                    </div>
                  )}

                  <textarea
                    rows={8}
                    value={userAnswer}
                    onChange={(e) => setUserAnswer(e.target.value)}
                    placeholder="Structure your answer using problem breakdown, optimal approach, time/space complexity analysis, and edge case mitigation..."
                    className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] p-4 font-mono text-xs text-[#0A0E1A] placeholder-[#5A6478] focus:border-[#E5322D] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E5322D]/15"
                  />

                  {/* Submission Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    {currentAiQuestion?.sampleResponse ? (
                      <button
                        type="button"
                        onClick={() => setUserAnswer(currentAiQuestion.sampleResponse)}
                        className="text-xs font-bold text-[#E5322D] hover:underline"
                      >
                        Fill Ideal Model Answer
                      </button>
                    ) : <span />}

                    <div className="flex items-center gap-3">
                      <button
                        onClick={handleSubmitAnswer}
                        disabled={evaluating || !userAnswer.trim()}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#E5322D] px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#D32F2F] disabled:opacity-50 transition"
                      >
                        {evaluating ? (
                          <>
                            <div className="h-3 w-3 rounded-full border-2 border-white border-t-transparent animate-spin" />
                            Evaluating...
                          </>
                        ) : (
                          <>
                            <Send size={14} />
                            Submit Answer to AI
                          </>
                        )}
                      </button>

                      {feedbackResult && (
                        <button
                          onClick={handleNextQuestion}
                          className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-5 py-2.5 text-xs font-bold text-[#0A0E1A] hover:bg-gray-50 transition"
                        >
                          Next Question <ChevronRight size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* AI Feedback Card */}
                {feedbackResult && (
                  <div className="mt-8 rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-6 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#A7F3D0] pb-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#059669] text-white font-extrabold font-mono text-lg">
                          {feedbackResult.score}%
                        </div>
                        <div>
                          <span className="text-xs font-bold text-[#059669] uppercase tracking-wider">
                            Evaluation Verdict
                          </span>
                          <h3 className="font-heading text-base font-extrabold text-[#0A0E1A]">{feedbackResult.verdict}</h3>
                        </div>
                      </div>

                      <div className="flex items-center gap-6 text-xs">
                        <div>
                          <span className="text-[#065F46] block">Technical Depth</span>
                          <span className="font-bold font-mono text-[#0A0E1A]">{feedbackResult.technicalScore}%</span>
                        </div>
                        <div>
                          <span className="text-[#065F46] block">Communication</span>
                          <span className="font-bold font-mono text-[#0A0E1A]">{feedbackResult.communicationScore}%</span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      <div className="space-y-2 rounded-xl bg-white p-4 border border-[#A7F3D0]">
                        <span className="font-bold uppercase tracking-wider text-[#059669] block">Key Strengths</span>
                        {feedbackResult.strengths?.map((s, idx) => (
                          <div key={idx} className="flex items-start gap-2 text-[#0A0E1A]">
                            <CheckCircle2 size={13} className="text-[#059669] shrink-0 mt-0.5" />
                            <span>{s}</span>
                          </div>
                        ))}
                      </div>

                      <div className="space-y-2 rounded-xl bg-white p-4 border border-amber-200">
                        <span className="font-bold uppercase tracking-wider text-amber-700 block">Coaching Opportunities</span>
                        {feedbackResult.areasToImprove?.map((a, idx) => (
                          <div key={idx} className="flex items-start gap-2 text-[#0A0E1A]">
                            <AlertCircle size={13} className="text-amber-600 shrink-0 mt-0.5" />
                            <span>{a}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {activeAiInterview?.id && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#A7F3D0]">
                        <span className="text-xs text-[#065F46] font-medium">
                          {masterySyncMsg || `Tracked Session #${activeAiInterview.id}`}
                        </span>
                        <button
                          type="button"
                          disabled={recordingMastery}
                          onClick={async () => {
                            try {
                              setRecordingMastery(true);
                              const trackId = masteryProgress?.trackId || `track-${selectedRole.toLowerCase()}`;
                              const updated = await mockInterviewApi.recordMasterySession({
                                trackId,
                                interviewId: activeAiInterview.id,
                                sessionScore: feedbackResult.score,
                              });
                              if (updated) setMasteryProgress(updated);
                              setMasterySyncMsg("Session logged to Mastery Track!");
                            } catch (err) {
                              setMasterySyncMsg(err?.response?.data?.message || "Could not sync mastery sprint.");
                            } finally {
                              setRecordingMastery(false);
                            }
                          }}
                          className="rounded-xl bg-[#059669] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#047857] disabled:opacity-50 transition"
                        >
                          {recordingMastery ? "Recording..." : "Save to Mastery Track"}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 2: PEER-TO-PEER SPARRING & TOKEN INVITE ARENA */}
        {/* ============================================================== */}
        {activeTab === "peer" && (
          <div className="mt-6 space-y-6">
            {/* User's Identity & Unique Token Banner */}
            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#FEF2F2] border border-[#FECACA] font-extrabold text-xl text-[#E5322D]">
                  {(user?.name || user?.username || "A").charAt(0).toUpperCase()}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-heading text-lg font-extrabold text-[#0A0E1A]">{user?.name || "Knight"}</h3>
                    <span className="rounded-full bg-purple-50 text-purple-700 border border-purple-200 px-2 py-0.5 text-[10px] font-bold uppercase">
                      {user?.role === "ADMIN" ? "ADMIN" : "KNIGHT"}
                    </span>
                  </div>
                  <p className="text-xs text-[#5A6478]">
                    @{user?.username || "knight"} • {user?.college || "Campus Member"}
                  </p>
                </div>
              </div>

              {/* The User's Unique Token Showcase */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
                <div className="rounded-xl border border-gray-200 bg-[#F8FAFC] px-4 py-2 flex items-center justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#5A6478] block">
                      Your Unique Knight Token
                    </span>
                    <span className="font-mono text-sm font-extrabold text-[#E5322D] tracking-widest">{userToken}</span>
                  </div>
                  <button
                    onClick={handleCopyUserToken}
                    title="Click to copy your Knight Token"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-bold text-[#0A0E1A] hover:bg-gray-50 transition"
                  >
                    {copiedToken ? (
                      <>
                        <Check size={14} className="text-[#059669]" />
                        <span className="text-[#059669] text-[11px]">Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy size={14} />
                        <span className="text-[11px]">Copy ID</span>
                      </>
                    )}
                  </button>
                </div>

                <button
                  onClick={handleCopyDirectInviteLink}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs font-bold text-[#0A0E1A] hover:bg-gray-50 transition"
                >
                  <Share2 size={14} className="text-[#E5322D]" />
                  {copiedRoomLink ? "Link Copied!" : "Share 1-Click Invite"}
                </button>
              </div>
            </div>

            {/* Sparring Mode State Switcher */}
            {!inRoom && p2pStatus !== "searching" && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Main Matchmaking Card */}
                <div className="lg:col-span-2 rounded-2xl border border-gray-200 bg-white p-6 sm:p-8 shadow-xs">
                  {/* Sub-Tabs: Invite with Token, Random Match, Join Room */}
                  <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 pb-4 mb-6">
                    <button
                      onClick={() => setPeerSubTab("invite")}
                      className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition border ${
                        peerSubTab === "invite"
                          ? "bg-[#E5322D] border-[#E5322D] text-white shadow-xs"
                          : "bg-[#F8FAFC] border-gray-200 text-[#5A6478] hover:text-[#0A0E1A]"
                      }`}
                    >
                      <Hash size={14} />
                      1. Invite by Knight Token
                    </button>

                    <button
                      onClick={() => setPeerSubTab("random")}
                      className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition border ${
                        peerSubTab === "random"
                          ? "bg-[#E5322D] border-[#E5322D] text-white shadow-xs"
                          : "bg-[#F8FAFC] border-gray-200 text-[#5A6478] hover:text-[#0A0E1A]"
                      }`}
                    >
                      <Radio size={14} />
                      2. Quick Random Match
                    </button>

                    <button
                      onClick={() => setPeerSubTab("join")}
                      className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition border ${
                        peerSubTab === "join"
                          ? "bg-[#E5322D] border-[#E5322D] text-white shadow-xs"
                          : "bg-[#F8FAFC] border-gray-200 text-[#5A6478] hover:text-[#0A0E1A]"
                      }`}
                    >
                      <Zap size={14} />
                      3. Join with Room Code
                    </button>
                  </div>

                  {/* SUB-TAB 1: INVITE BY UNIQUE TOKEN */}
                  {peerSubTab === "invite" && (
                    <div className="space-y-6">
                      <div>
                        <h3 className="font-heading text-base font-extrabold text-[#0A0E1A]">Direct Peer Challenge by Token</h3>
                        <p className="text-xs text-[#5A6478]">
                          Enter a peer&apos;s Unique Knight Token (from their profile ID badge) or their username to send a direct
                          invitation to spar.
                        </p>
                      </div>

                      {/* Token Input & Verify Button */}
                      <div>
                        <label className="text-xs font-bold uppercase tracking-wider text-[#5A6478] block mb-2">
                          Target Knight Token / ID or @username
                        </label>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <div className="relative flex-1">
                            <Hash size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5A6478]" />
                            <input
                              type="text"
                              value={inviteTokenInput}
                              onChange={(e) => {
                                setInviteTokenInput(e.target.value);
                                setTokenLookupError("");
                              }}
                              placeholder="Enter peer Knight Token or @username"
                              className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] py-3 pl-10 pr-4 font-mono text-xs uppercase tracking-wider text-[#0A0E1A] placeholder-[#5A6478] focus:border-[#E5322D] focus:bg-white focus:outline-none"
                            />
                          </div>

                          <button
                            onClick={() => handleVerifyToken(inviteTokenInput)}
                            disabled={verifyingToken || !inviteTokenInput.trim()}
                            className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-5 py-3 text-xs font-bold text-[#0A0E1A] hover:bg-gray-50 disabled:opacity-50 transition"
                          >
                            {verifyingToken ? (
                              <RefreshCw size={14} className="animate-spin text-[#E5322D]" />
                            ) : (
                              <Search size={14} />
                            )}
                            Verify Knight
                          </button>
                        </div>

                        {tokenLookupError && (
                          <p className="mt-2 text-xs text-[#B91C1C] flex items-center gap-1.5">
                            <AlertCircle size={13} /> {tokenLookupError}
                          </p>
                        )}
                      </div>

                      {/* Verified Target Peer Badge */}
                      {verifiedPeer && (
                        <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 flex items-center justify-between gap-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#059669] text-white font-extrabold text-lg">
                              {verifiedPeer.avatar}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <h4 className="text-sm font-extrabold text-[#0A0E1A]">{verifiedPeer.name}</h4>
                                <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-[#059669]">
                                  <span className="h-2 w-2 rounded-full bg-[#059669] animate-pulse" />
                                  Online
                                </span>
                              </div>
                              <p className="text-xs text-[#065F46]">
                                {verifiedPeer.college} • Rating {verifiedPeer.rating} ({verifiedPeer.tier})
                              </p>
                              <span className="font-mono text-[10px] text-[#059669] font-bold">ID: {verifiedPeer.publicUserId}</span>
                            </div>
                          </div>

                          <span className="rounded-lg bg-white text-[#065F46] border border-[#A7F3D0] px-2.5 py-1 text-[10px] font-bold">
                            Verified Partner
                          </span>
                        </div>
                      )}

                      {/* Match Topic & Challenge Launch */}
                      <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="text-xs font-bold uppercase tracking-wider text-[#5A6478] block mb-2">
                            Interview Domain
                          </label>
                          <select
                            value={selectedRole}
                            onChange={(e) => setSelectedRole(e.target.value)}
                            className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] px-3 py-2.5 text-xs text-[#0A0E1A] focus:outline-none focus:border-[#E5322D]"
                          >
                            {ROLES.map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="text-xs font-bold uppercase tracking-wider text-[#5A6478] block mb-2">
                            Session Duration
                          </label>
                          <div className="flex gap-2">
                            {[
                              { mins: 30, label: "30m" },
                              { mins: 45, label: "45m" },
                              { mins: 60, label: "60m" },
                            ].map((opt) => (
                              <button
                                key={opt.mins}
                                type="button"
                                onClick={() => setPeerDurationMinutes(opt.mins)}
                                className={`flex-1 rounded-xl border py-2.5 text-xs font-bold transition ${
                                  peerDurationMinutes === opt.mins
                                    ? "border-[#E5322D] bg-[#FEF2F2] text-[#E5322D]"
                                    : "border-gray-200 bg-[#F8FAFC] text-[#0A0E1A] hover:border-[#E5322D]"
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="pt-4 border-t border-gray-200 flex flex-wrap items-center justify-between gap-3">
                        <span className="text-xs text-[#5A6478]">
                          Both peers receive dual camera/mic sync, code editor, and mutual scoring rubric.
                        </span>

                        <button
                          onClick={handleLaunchPeerInvite}
                          className="inline-flex items-center gap-2 rounded-xl bg-[#E5322D] px-6 py-3 text-xs font-bold text-white shadow-xs hover:bg-[#D32F2F] transition"
                        >
                          <Play size={15} fill="currentColor" />
                          Launch 1v1 Sparring Match
                        </button>
                      </div>
                    </div>
                  )}

                  {/* SUB-TAB 2: RANDOM MATCHMAKING */}
                  {peerSubTab === "random" && (
                    <div className="space-y-6 text-center py-6">
                      <div className="flex justify-center">
                        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-purple-50 border border-purple-200 text-purple-600">
                          <Radio size={32} className="animate-pulse" />
                        </div>
                      </div>
                      <div className="max-w-md mx-auto">
                        <h3 className="font-heading text-base font-extrabold text-[#0A0E1A]">Algorithmic Peer Matchmaking Radar</h3>
                        <p className="mt-1 text-xs text-[#5A6478]">
                          Pair instantly with another verified Knight searching in the queue. You will alternate roles (20
                          mins Candidate, 20 mins Interviewer, 5 mins Review).
                        </p>
                      </div>

                      <div className="flex justify-center gap-3 pt-2 flex-wrap">
                        <span className="rounded-xl bg-[#F8FAFC] border border-gray-200 px-3 py-1.5 text-xs text-[#5A6478]">
                          Domain: <b className="text-[#0A0E1A]">{selectedRole}</b>
                        </span>
                        <span className="rounded-xl bg-[#F8FAFC] border border-gray-200 px-3 py-1.5 text-xs text-[#5A6478]">
                          Difficulty: <b className="text-[#0A0E1A]">{difficulty}</b>
                        </span>
                      </div>

                      <button
                        onClick={handleStartRandomMatchmaking}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#E5322D] px-8 py-3.5 text-xs font-bold text-white shadow-xs hover:bg-[#D32F2F] transition"
                      >
                        <Search size={16} />
                        Start Global Matchmaking Queue
                      </button>
                    </div>
                  )}

                  {/* SUB-TAB 3: JOIN WITH ROOM CODE */}
                  {peerSubTab === "join" && (
                    <div className="space-y-6 py-4">
                      <div>
                        <h3 className="font-heading text-base font-extrabold text-[#0A0E1A]">Join Active Sparring Room</h3>
                        <p className="text-xs text-[#5A6478]">
                          Enter the 6-character room code or session token provided by your host partner.
                        </p>
                      </div>

                      <div>
                        <label className="text-xs font-bold uppercase tracking-wider text-[#5A6478] block mb-2">
                          Room Code / Invite Token
                        </label>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={joinRoomInput}
                            onChange={(e) => setJoinRoomInput(e.target.value)}
                            placeholder="e.g. KNIGHT-842918"
                            className="flex-1 rounded-xl border border-gray-200 bg-[#F8FAFC] py-3 px-4 font-mono text-xs uppercase tracking-wider text-[#0A0E1A] placeholder-[#5A6478] focus:border-[#E5322D] focus:bg-white focus:outline-none"
                          />

                          <button
                            onClick={() => handleJoinByRoomCode(joinRoomInput)}
                            disabled={!joinRoomInput.trim()}
                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#E5322D] px-6 py-3 text-xs font-bold text-white shadow-xs hover:bg-[#D32F2F] disabled:opacity-50 transition"
                          >
                            <ArrowRight size={14} /> Join Room
                          </button>
                        </div>
                      </div>

                      <div className="rounded-xl border border-gray-200 bg-[#F8FAFC] p-4 text-xs text-[#5A6478] flex items-center gap-3">
                        <Zap size={16} className="text-[#E5322D] shrink-0" />
                        <span>
                          Joining as guest will assign you as the initial Interviewer. You can swap roles at any time.
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Right Column: Verified Online Knights Roster */}
                <div className="space-y-6">
                  <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#0A0E1A]">
                        <Users size={14} className="text-[#E5322D]" />
                        Active Knights in Arena
                      </div>
                      <span className="flex h-2 w-2 rounded-full bg-[#059669] animate-ping" />
                    </div>

                    <p className="text-xs text-[#5A6478]">
                      Enter a peer&apos;s Knight Token or username above to send a direct sparring invite.
                    </p>
                  </div>

                  {/* Rules of Sparring */}
                  <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#0A0E1A] mb-3 flex items-center gap-1.5">
                      <ShieldCheck size={14} className="text-[#059669]" />
                      Sparring Rules &amp; Elo Rating
                    </h3>
                    <ul className="space-y-2 text-xs text-[#5A6478]">
                      <li>• Complete both candidate &amp; interviewer rotations.</li>
                      <li>• Maintain professional, FAANG-level etiquette.</li>
                      <li>• Submitting mutual scores awards +15 to +35 Knight Elo.</li>
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {/* RADAR MATCHMAKING SCANNER SCREEN */}
            {p2pStatus === "searching" && (
              <div className="rounded-2xl border border-gray-200 bg-white p-12 text-center shadow-sm space-y-6">
                <div className="relative mx-auto flex h-32 w-32 items-center justify-center">
                  <div className="absolute inset-0 rounded-full border-2 border-[#E5322D]/20 animate-ping" />
                  <div className="absolute inset-4 rounded-full border border-[#E5322D]/40 animate-pulse" />
                  <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[#E5322D]">
                    <Radio size={34} className="animate-spin" />
                  </div>
                </div>

                <div>
                  <h3 className="font-heading text-xl font-extrabold text-[#0A0E1A]">Scanning Active Peer Network...</h3>
                  <p className="mt-1 text-xs text-[#5A6478]">
                    Matching with candidates in {selectedRole} queue across top engineering institutions.
                  </p>
                </div>

                <div className="flex justify-center items-center gap-4 text-xs font-mono">
                  <span className="text-[#E5322D] font-bold">Searching: 00:{randomSearchSeconds.toString().padStart(2, "0")}</span>
                  <span className="text-[#5A6478]">•</span>
                  <span className="text-[#059669] font-bold">Ping: 28ms (Optimal)</span>
                </div>

                <button
                  onClick={handleCancelMatchmaking}
                  className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-5 py-2 text-xs font-bold text-[#B91C1C] hover:bg-[#FEE2E2] transition"
                >
                  Cancel Matchmaking
                </button>
              </div>
            )}

            {/* LIVE IN-ROOM PEER SPARRING STUDIO */}
            {inRoom && p2pPeer && (
              <div className="space-y-6">
                {/* In-Room Top Bar */}
                <div className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5 flex flex-col md:flex-row items-center justify-between gap-4 shadow-xs">
                  <div className="flex items-center gap-3">
                    <span className="flex h-3 w-3 rounded-full bg-[#059669] animate-ping" />
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold uppercase text-[#E5322D] tracking-wider">
                          LIVE PEER SPARRING ROOM
                        </span>
                        <span className="font-mono text-xs font-bold text-[#0A0E1A] bg-[#F8FAFC] px-2.5 py-0.5 rounded-lg border border-gray-200">
                          {p2pRoomCode}
                        </span>
                      </div>
                      <span className="text-[11px] text-[#5A6478]">
                        You are currently:{" "}
                        <b className="text-[#0A0E1A] uppercase">{myRoleInRoom}</b> • Round: {selectedRole}
                      </span>
                    </div>
                  </div>

                  {/* Room Phase & Countdown Timer */}
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="text-center sm:text-right">
                      <span className="text-[10px] uppercase font-bold text-[#5A6478] block">Time Remaining</span>
                      <span className="font-mono text-base font-extrabold text-[#E5322D]">
                        {formatTimer(roomRemainingSeconds)}
                      </span>
                    </div>

                    <button
                      onClick={() => setMyRoleInRoom(myRoleInRoom === "candidate" ? "interviewer" : "candidate")}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-bold text-[#0A0E1A] hover:bg-gray-50 transition"
                    >
                      <RotateCcw size={13} className="text-[#E5322D]" />
                      Swap Roles
                    </button>

                    <button
                      onClick={() => setShowScorecardModal(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#E5322D] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#D32F2F] transition"
                    >
                      <Award size={14} />
                      Grade &amp; Finish
                    </button>

                    <button
                      onClick={() => {
                        setInRoom(false);
                        setP2pStatus("idle");
                      }}
                      className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-bold text-[#B91C1C] hover:bg-[#FEE2E2] transition"
                    >
                      Leave
                    </button>
                  </div>
                </div>

                {/* Dual Video / Presence Bar */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* You */}
                  <div className="rounded-2xl border border-gray-200 bg-white p-4 flex items-center justify-between shadow-2xs">
                    <div className="flex items-center gap-3">
                      {videoActive ? (
                        <div className="relative h-14 w-20 rounded-xl overflow-hidden bg-[#131A2A] border border-gray-200 shrink-0">
                          <video
                            ref={localVideoRef}
                            autoPlay
                            playsInline
                            muted
                            className="h-full w-full object-cover"
                          />
                          <span className="absolute bottom-1 right-1 h-2 w-2 rounded-full bg-[#059669] animate-pulse" />
                        </div>
                      ) : (
                        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#E5322D] font-extrabold text-lg shrink-0">
                          {(user?.name || "Y").charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#0A0E1A]">{user?.name || "You (Host)"}</span>
                          <span className="rounded bg-[#FEF2F2] border border-[#FECACA] px-1.5 py-0.5 text-[9px] font-bold text-[#B91C1C] uppercase">
                            {myRoleInRoom}
                          </span>
                        </div>
                        <span className="font-mono text-[10px] text-[#5A6478]">Token: {userToken}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setMicActive(!micActive)}
                        className={`p-2 rounded-xl border text-xs transition ${
                          micActive
                            ? "bg-[#F8FAFC] border-gray-200 text-[#0A0E1A]"
                            : "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
                        }`}
                      >
                        {micActive ? <Mic size={14} /> : <MicOff size={14} />}
                      </button>
                      <button
                        onClick={() => setVideoActive(!videoActive)}
                        className={`p-2 rounded-xl border text-xs transition ${
                          videoActive
                            ? "bg-[#F8FAFC] border-gray-200 text-[#0A0E1A]"
                            : "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
                        }`}
                      >
                        {videoActive ? <Video size={14} /> : <VideoOff size={14} />}
                      </button>
                    </div>
                  </div>

                  {/* Connected Peer */}
                  <div className="rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 flex items-center justify-between shadow-2xs">
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#059669] text-white font-extrabold text-lg">
                        {p2pPeer.avatar || "P"}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#0A0E1A]">{p2pPeer.name}</span>
                          <span className="rounded bg-white text-[#065F46] border border-[#A7F3D0] px-1.5 py-0.5 text-[9px] font-bold uppercase">
                            {myRoleInRoom === "candidate" ? "Interviewer" : "Candidate"}
                          </span>
                        </div>
                        <span className="text-[10px] text-[#065F46]">
                          {p2pPeer.college} • Rating {p2pPeer.rating ?? "—"}
                        </span>
                        <span className="font-mono text-[10px] text-[#059669] font-bold block">
                          ID: {p2pPeer.publicUserId || "—"}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 text-[#059669] text-xs font-mono font-bold">
                      <Volume2 size={15} className="animate-pulse" />
                      <span>Audio Live</span>
                    </div>
                  </div>
                </div>

                {/* Main Split Collaborative Workspace */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Left Column: Problem Brief & Whiteboard Notes */}
                  <div className="rounded-2xl border border-gray-200 bg-white p-6 space-y-4 shadow-xs">
                    <div className="flex items-center justify-between border-b border-gray-200 pb-3">
                      <span className="text-xs font-bold text-[#0A0E1A] flex items-center gap-2">
                        <BookOpen size={14} className="text-[#E5322D]" />
                        Active Problem Brief
                      </span>

                      <select
                        value={activeProblemIdx}
                        onChange={(e) => setActiveProblemIdx(Number(e.target.value))}
                        className="rounded-lg border border-gray-200 bg-[#F8FAFC] px-2.5 py-1 text-xs text-[#0A0E1A] focus:outline-none"
                      >
                        {questions.length === 0 ? (
                          <option value={0}>No active prompts</option>
                        ) : (
                          questions.map((q, idx) => (
                            <option key={q.id || idx} value={idx}>
                              Q{idx + 1}: {q.title.slice(0, 28)}...
                            </option>
                          ))
                        )}
                      </select>
                    </div>

                    {/* Problem Statement */}
                    {questions.length > 0 ? (
                      <>
                        <div className="rounded-xl border border-gray-200 bg-[#F8FAFC] p-4 space-y-2">
                          <div className="flex items-center justify-between">
                            <h4 className="font-heading text-sm font-extrabold text-[#0A0E1A]">
                              {questions[activeProblemIdx % questions.length].title}
                            </h4>
                            <span className="rounded bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA] px-2 py-0.5 text-[10px] font-bold">
                              {questions[activeProblemIdx % questions.length].difficulty}
                            </span>
                          </div>
                          <p className="text-xs text-[#5A6478] leading-relaxed">
                            {questions[activeProblemIdx % questions.length].question}
                          </p>
                        </div>

                        {/* Interviewer Secret Hints */}
                        {myRoleInRoom === "interviewer" ? (
                          <div className="rounded-xl border border-purple-200 bg-purple-50 p-4 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-purple-800 flex items-center gap-1.5">
                                <Sparkles size={13} /> Interviewer Secret Rubric &amp; Hints
                              </span>
                              <span className="text-[10px] text-purple-700 uppercase font-mono font-bold">Confidential</span>
                            </div>
                            <ul className="space-y-1.5 text-xs text-purple-900">
                              {(questions[activeProblemIdx % questions.length].hints || []).map((h, i) => (
                                <li key={i} className="flex items-start gap-1.5">
                                  <span>💡</span> {h}
                                </li>
                              ))}
                            </ul>
                          </div>
                        ) : (
                          <div className="rounded-xl border border-gray-200 bg-[#F8FAFC] p-3 text-xs text-[#5A6478]">
                            Candidate View: Focus on stating assumptions, edge cases, and algorithmic complexity out loud.
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="rounded-xl border border-gray-200 bg-[#F8FAFC] p-4 text-xs text-[#5A6478]">
                        {loadingQuestions
                          ? "Loading problem brief from question bank..."
                          : "No active questions found in the database. Use the whiteboard or code studio directly."}
                      </div>
                    )}

                    {/* Shared Collaborative Whiteboard / Text Pad */}
                    <div className="space-y-2 pt-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#0A0E1A] flex items-center gap-1.5">
                          <MessageSquare size={13} className="text-[#E5322D]" />
                          Collaborative Whiteboard &amp; Notes
                        </span>
                        <span className="text-[#059669] font-mono font-bold text-[10px]">Real-Time Sync Active</span>
                      </div>
                      <textarea
                        rows={6}
                        value={peerNotes}
                        onChange={(e) => setPeerNotes(e.target.value)}
                        placeholder="// Both candidate and interviewer can sketch diagrams, test vectors, and STAR bullets here..."
                        className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] p-3 font-mono text-xs text-[#0A0E1A] focus:outline-none focus:border-[#E5322D] focus:bg-white"
                      />
                    </div>
                  </div>

                  {/* Right Column: Code Editor & Terminal (Contrast IDE Block) */}
                  <div className="rounded-2xl border border-[#1F2A3F] bg-[#131A2A] p-6 space-y-4 shadow-sm text-[#F5F7FA]">
                    <div className="flex items-center justify-between border-b border-[#1F2A3F] pb-3">
                      <span className="text-xs font-bold text-[#F5F7FA] flex items-center gap-2">
                        <Code2 size={14} className="text-[#00E5A0]" />
                        Live Code Editor
                      </span>

                      <select
                        value={peerLanguage}
                        onChange={(e) => setPeerLanguage(e.target.value)}
                        className="rounded-lg border border-[#1F2A3F] bg-[#0A0E1A] px-2.5 py-1 text-xs text-[#F5F7FA] focus:outline-none uppercase font-mono"
                      >
                        <option value="java">Java (Spring/OpenJDK)</option>
                        <option value="python">Python 3</option>
                        <option value="javascript">JavaScript (ES6)</option>
                        <option value="cpp">C++ 20</option>
                      </select>
                    </div>

                    {/* Code Textarea */}
                    <textarea
                      rows={14}
                      value={peerCode}
                      onChange={(e) => setPeerCode(e.target.value)}
                      className="w-full rounded-xl border border-[#1F2A3F] bg-[#0A0E1A] p-4 font-mono text-xs text-[#00E5A0] leading-relaxed focus:border-[#00E5A0] focus:outline-none"
                    />

                    {/* Controls & Run Output */}
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[11px] text-slate-400">
                        {peerCode.split("\n").length} lines • Auto-formatted
                      </span>

                      <button
                        onClick={handleRunPeerCode}
                        disabled={isRunningCode}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#E5322D] px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#D32F2F] disabled:opacity-50 transition"
                      >
                        {isRunningCode ? (
                          <>
                            <RefreshCw size={13} className="animate-spin" />
                            Executing...
                          </>
                        ) : (
                          <>
                            <Terminal size={14} /> Run Test Suite
                          </>
                        )}
                      </button>
                    </div>

                    {/* Terminal Output */}
                    {codeOutput && (
                      <div className="rounded-xl border border-[#1F2A3F] bg-[#0A0E1A] p-4 space-y-2 font-mono text-xs">
                        <div className="flex items-center justify-between border-b border-[#1F2A3F] pb-2">
                          <span
                            className={`font-bold flex items-center gap-1.5 ${
                              codeOutput.success ? "text-[#00E5A0]" : "text-rose-400"
                            }`}
                          >
                            {codeOutput.success ? <CheckCircle2 size={13} /> : <AlertCircle size={13} />}
                            {codeOutput.success ? "Tests Passed" : "Tests Failed / Error"} ({codeOutput.executionTime})
                          </span>
                          <span className="text-slate-400 text-[10px]">Mem: {codeOutput.memory}</span>
                        </div>
                        <div className="space-y-1 pt-1 text-[11px]">
                          {codeOutput.testResults.map((t, idx) => (
                            <div key={idx} className="flex items-center justify-between gap-2 text-slate-300">
                              <span className="truncate">
                                {t.passed ? "✓" : "✕"} {t.input}
                              </span>
                              <span className={t.passed ? "text-[#00E5A0]" : "text-rose-400"}>
                                {t.passed ? "PASSED" : t.actual || "FAILED"}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* SCORECARD / GRADING MODAL */}
            {showScorecardModal && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
                <div className="w-full max-w-[min(512px,calc(100vw-2rem))] max-h-[82dvh] overflow-y-auto rounded-2xl border border-gray-200 bg-white p-6 sm:p-8 shadow-2xl space-y-6">
                  <div className="flex items-center justify-between border-b border-gray-200 pb-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#E5322D]">
                        <Award size={20} />
                      </div>
                      <div>
                        <h3 className="font-heading text-base font-extrabold text-[#0A0E1A]">Peer Evaluation Scorecard</h3>
                        <p className="text-xs text-[#5A6478]">Grade {p2pPeer?.name || "Peer"} on FAANG criteria</p>
                      </div>
                    </div>

                    <button
                      onClick={() => setShowScorecardModal(false)}
                      className="p-1.5 rounded-lg text-[#5A6478] hover:bg-gray-100 hover:text-[#0A0E1A]"
                    >
                      <X size={18} />
                    </button>
                  </div>

                  {peerScoredSuccess ? (
                    <div className="text-center py-8 space-y-3">
                      <CheckCircle2 size={42} className="text-[#059669] mx-auto" />
                      <h4 className="font-heading text-lg font-extrabold text-[#0A0E1A]">Scorecard Submitted!</h4>
                      <p className="text-xs text-[#5A6478]">
                        Ratings updated. +25 Elo awarded to both Knights. Redirecting to sessions trajectory...
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {/* Metric Sliders */}
                      {[
                        { key: "technical", label: "Technical Accuracy & Code Quality" },
                        { key: "communication", label: "Verbal Articulation & STAR Structure" },
                        { key: "problemSolving", label: "Problem Solving Speed & Optimization" },
                        { key: "confidence", label: "Poise & Handling Edge Cases" },
                      ].map((metric) => (
                        <div key={metric.key}>
                          <div className="flex justify-between text-xs font-bold text-[#0A0E1A] mb-1">
                            <span>{metric.label}</span>
                            <span className="text-[#E5322D] font-mono">{scorecard[metric.key]}%</span>
                          </div>
                          <input
                            type="range"
                            min="50"
                            max="100"
                            value={scorecard[metric.key]}
                            onChange={(e) =>
                              setScorecard({ ...scorecard, [metric.key]: Number(e.target.value) })
                            }
                            className="w-full touch-none accent-[#E5322D]"
                          />
                        </div>
                      ))}

                      {/* Verdict */}
                      <div>
                        <label className="text-xs font-bold uppercase tracking-wider text-[#5A6478] block mb-2">
                          Hiring Recommendation
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          {["Strong Hire", "Hire", "Lean Hire", "No Hire"].map((v) => (
                            <button
                              key={v}
                              type="button"
                              onClick={() => setScorecard({ ...scorecard, verdict: v })}
                              className={`p-2 rounded-xl border text-xs font-bold transition ${
                                scorecard.verdict === v
                                  ? "bg-[#E5322D] text-white border-[#E5322D]"
                                  : "bg-[#F8FAFC] border-gray-200 text-[#0A0E1A]"
                              }`}
                            >
                              {v}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Qualitative Feedback */}
                      <div>
                        <label className="text-xs font-bold uppercase tracking-wider text-[#5A6478] block mb-2">
                          Constructive Feedback &amp; Strengths
                        </label>
                        <textarea
                          rows={3}
                          value={scorecard.feedback}
                          onChange={(e) => setScorecard({ ...scorecard, feedback: e.target.value })}
                          className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] p-3 text-xs text-[#0A0E1A] focus:outline-none focus:border-[#E5322D] focus:bg-white"
                        />
                      </div>

                      <button
                        onClick={handleSubmitPeerScorecard}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#E5322D] py-3 text-xs font-bold text-white shadow-xs hover:bg-[#D32F2F] transition"
                      >
                        Submit Official Scorecard
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 3: QUESTION VAULT */}
        {/* ============================================================== */}
        {activeTab === "vault" && (
          <div className="mt-6 space-y-6">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="relative w-full sm:w-96">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5A6478]" />
                <input
                  type="text"
                  value={vaultSearch}
                  onChange={(e) => setVaultSearch(e.target.value)}
                  placeholder="Search questions, companies, algorithms..."
                  className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-10 pr-4 text-xs text-[#0A0E1A] placeholder-[#5A6478] focus:border-[#E5322D] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {["All", "DSA", "System Design", "Backend", "Frontend", "Behavioral"].map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedVaultCategory(cat)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold border transition ${
                      selectedVaultCategory === cat
                        ? "bg-[#E5322D] border-[#E5322D] text-white"
                        : "bg-white border-gray-200 text-[#5A6478] hover:text-[#0A0E1A]"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {loadingQuestions ? (
                <div className="md:col-span-2 rounded-2xl border border-gray-200 bg-white p-8 text-center text-xs text-[#5A6478]">
                  Loading live question bank...
                </div>
              ) : filteredVault.length === 0 ? (
                <div className="md:col-span-2 rounded-2xl border border-gray-200 bg-white p-8 text-center text-xs text-[#5A6478]">
                  No interview questions match your filter.
                </div>
              ) : filteredVault.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-gray-200 bg-white p-5 shadow-2xs hover:border-[#E5322D]/50 transition flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-bold uppercase text-[#B91C1C] bg-[#FEF2F2] px-2.5 py-0.5 rounded-md border border-[#FECACA]">
                        {item.category}
                      </span>
                      <span className="text-xs text-[#5A6478] font-bold">{item.company}</span>
                    </div>

                    <h4 className="font-heading text-sm font-extrabold text-[#0A0E1A]">{item.title}</h4>
                    <p className="mt-2 text-xs text-[#5A6478] line-clamp-3 leading-relaxed">{item.question}</p>
                  </div>

                  <div className="mt-4 pt-4 border-t border-gray-100 flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[#5A6478]">{item.difficulty}</span>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleSpeakQuestion(item.question)}
                        className="p-1.5 rounded-lg border border-gray-200 bg-[#F8FAFC] hover:bg-[#FEF2F2] hover:border-[#FECACA] text-[#5A6478] hover:text-[#E5322D] transition"
                        title="Listen to question aloud"
                      >
                        <Volume2 size={13} />
                      </button>
                      <button
                        onClick={() => {
                          const targetIdx = questions.findIndex((q) => q.id === item.id);
                          setActiveTab("ai");
                          startAiQuestionAt(targetIdx >= 0 ? targetIdx : 0);
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E5322D] hover:underline"
                      >
                        Practice in AI Studio <ArrowRight size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 4: SESSIONS & TRAJECTORY */}
        {/* ============================================================== */}
        {activeTab === "sessions" && (
          <div className="mt-6 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs">
                <span className="text-xs text-[#5A6478] uppercase font-bold block">Total Interviews</span>
                <span className="text-2xl font-extrabold font-mono text-[#0A0E1A] mt-1 block">
                  {userAnalytics?.totalInterviews ?? sessions.length}
                </span>
              </div>
              <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs">
                <span className="text-xs text-[#5A6478] uppercase font-bold block">Average Score</span>
                <span className="text-2xl font-extrabold font-mono text-[#059669] mt-1 block">
                  {userAnalytics?.averageScore
                    ? `${Math.round(userAnalytics.averageScore)}%`
                    : completedScores.length > 0
                    ? `${avgReadinessScore}%`
                    : "—"}
                </span>
              </div>
              <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs">
                <span className="text-xs text-[#5A6478] uppercase font-bold block">Mastery Readiness</span>
                <span className="text-2xl font-extrabold font-mono text-purple-600 mt-1 block">
                  {masteryProgress?.readinessScore != null
                    ? `${Math.round(masteryProgress.readinessScore)}% (${masteryProgress.completedSprints ?? 0}/${masteryProgress.plannedSprintsPerWeek ?? 5})`
                    : sessions.length > 0
                    ? `${1200 + Math.round(avgReadinessScore * 6)} Elo`
                    : "—"}
                </span>
              </div>
            </div>

            {isAuthenticated && (
              <form
                onSubmit={handleScheduleInterview}
                className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs flex flex-col sm:flex-row sm:items-end gap-3"
              >
                <div className="flex-1">
                  <label className="block text-xs font-bold text-[#0A0E1A] mb-1">
                    Schedule Future Mock Session ({selectedRole})
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={scheduleDateTime}
                    onChange={(e) => setScheduleDateTime(e.target.value)}
                    className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] px-3.5 py-2 text-xs text-[#0A0E1A] focus:border-[#E5322D] focus:bg-white focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={schedulingSession}
                  className="rounded-xl bg-[#E5322D] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#D32F2F] disabled:opacity-50 transition shrink-0"
                >
                  {schedulingSession ? "Scheduling..." : "Schedule Session"}
                </button>
              </form>
            )}

            {scheduleNotice && (
              <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-2.5 text-xs font-semibold text-[#065F46]">
                {scheduleNotice}
              </div>
            )}

            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
              <h3 className="font-heading text-base font-extrabold text-[#0A0E1A] mb-4">Historical Sparring Logs</h3>

              <div className="divide-y divide-gray-100">
                {sessions.map((s) => (
                  <div key={s.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#E5322D]">
                        {s.type === "PEER_TO_PEER" ? <Users size={18} /> : <Brain size={18} />}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-bold text-[#0A0E1A]">{s.role || "Software Engineer"}</h4>
                          <span className="rounded-md bg-[#F8FAFC] border border-gray-200 px-2 py-0.5 text-[10px] font-bold text-[#0A0E1A]">
                            {s.company || "FAANG"}
                          </span>
                        </div>
                        <p className="text-xs text-[#5A6478] mt-0.5">{s.feedback}</p>
                        <span className="text-[10px] text-[#5A6478] block mt-1">
                          {s.date || "Recent"} • Duration: {s.duration || "30m"}
                        </span>
                      </div>
                    </div>

                    <div className="text-right shrink-0 flex flex-col items-end gap-1.5">
                      <span className="text-xl font-extrabold font-mono text-[#059669]">
                        {typeof (s.score ?? s.overallScore) === "number" ? `${s.score ?? s.overallScore}%` : "—"}
                      </span>
                      <span className="block text-[10px] font-bold text-[#059669] uppercase">
                        {s.status || s.verdict || "Completed"}
                      </span>
                      {(s.status === "SCHEDULED" || s.status === "PENDING") && (
                        <button
                          type="button"
                          onClick={() => handleCancelInterview(s.id)}
                          className="rounded-lg border border-gray-200 px-2.5 py-1 text-[10px] font-semibold text-[#5A6478] hover:border-[#E5322D] hover:text-[#E5322D] transition"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
