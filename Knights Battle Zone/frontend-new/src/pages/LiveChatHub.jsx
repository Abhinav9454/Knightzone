import React, { useState, useEffect, useRef, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Bot,
  Send,
  ThumbsUp,
  ThumbsDown,
  Check,
  Copy,
  RotateCcw,
  LifeBuoy,
  Clock,
  Star,
  Download,
  AlertTriangle,
  Shield,
  BookOpen,
  ArrowRight,
  Plus,
} from "lucide-react";
import { chatApi, liveChatApi } from "../services/api";
import { wsClient } from "../services/wsClient";
import { useAuth } from "../context/AuthContext";

const nowTimestamp = () => new Date().toISOString();

const QUICK_KNOWLEDGE_TOPICS = [
  {
    title: "Live Contest Fullscreen & Anti-Cheat",
    query: "How does the anti-cheat and fullscreen proctoring work during live contests?",
    category: "Contests",
  },
  {
    title: "1v1 Speed Coding Arena Rules",
    query: "What are the rules and forfeit conditions in Knightzone 1v1 Arena?",
    category: "Arena",
  },
  {
    title: "ATS Resume Auditor Scoring",
    query: "How does the Knight ATS Resume Strength Auditor calculate the recruiter screening %?",
    category: "Resume",
  },
  {
    title: "Dynamic Programming Guide",
    query: "Can you explain the memoization vs tabulation approach in Dynamic Programming with an example?",
    category: "DSA",
  },
  {
    title: "Graph Traversal: BFS vs DFS",
    query: "When should I use BFS vs DFS in competitive programming?",
    category: "DSA",
  },
  {
    title: "Mock Interview Technical Prep",
    query: "What are the top 5 technical concepts asked in senior full-stack developer interviews?",
    category: "Career",
  },
];

export default function LiveChatHub() {
  const { isAuthenticated } = useAuth();

  const [activeChannel, setActiveChannel] = useState("ai"); // "ai" | "live" | "faqs"

  // AI Chat State
  const [sessionId, setSessionId] = useState(() => {
    const saved = localStorage.getItem("knight_chat_session");
    if (saved) return saved;
    const generated = "sess_" + Math.random().toString(36).slice(2, 10);
    localStorage.setItem("knight_chat_session", generated);
    return generated;
  });

  const [aiMessages, setAiMessages] = useState(() => [
    {
      id: "welcome-hub",
      sender: "bot",
      text: "⚔️ **Welcome to Knightzone Command Hub & Intelligence Center!**\n\nI am your dedicated **Knight AI Companion**. You can query me on algorithm design, contest problem analysis, live quiz strategies, resume screening criteria, or platform support.\n\nType your query below or pick a topic from the sidebar!",
      timestamp: nowTimestamp(),
    },
  ]);
  const [aiInput, setAiInput] = useState("");
  const [isAiTyping, setIsAiTyping] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  // Live Support State
  const [myConversations, setMyConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [liveMessages, setLiveMessages] = useState([]);
  const [liveInput, setLiveInput] = useState("");
  const [isSendingLive, setIsSendingLive] = useState(false);
  const [showNewTicketModal, setShowNewTicketModal] = useState(false);
  const [newTicketForm, setNewTicketForm] = useState({
    category: "GENERAL_QUERY",
    priority: "NORMAL",
    summary: "",
  });
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [feedbackRating, setFeedbackRating] = useState(5);
  const [feedbackText, setFeedbackText] = useState("");
  const [hubError, setHubError] = useState("");
  const [confirmClearAi, setConfirmClearAi] = useState(false);

  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [aiMessages, liveMessages, isAiTyping, activeChannel]);

  // Load past AI history
  useEffect(() => {
    if (!isAuthenticated) return;
    chatApi
      .getHistory(sessionId)
      .then((history) => {
        if (Array.isArray(history) && history.length > 0) {
          setAiMessages(
            history.map((h, idx) => ({
              id: `hist-${idx}`,
              sender: h.sender === "user" ? "user" : "bot",
              text: h.text || h.message || "",
              timestamp: h.timestamp,
            }))
          );
        }
      })
      .catch(() => {});
  }, [sessionId, isAuthenticated]);

  const loadLiveMessages = useCallback(async (convId) => {
    try {
      const [msgs, conv] = await Promise.allSettled([
        liveChatApi.getMessages(convId),
        liveChatApi.getConversation(convId),
      ]);
      if (msgs.status === "fulfilled" && Array.isArray(msgs.value)) {
        setLiveMessages(msgs.value);
      }
      if (conv.status === "fulfilled" && conv.value?.id) {
        setActiveConversation((prev) =>
          prev && prev.id === conv.value.id ? { ...prev, ...conv.value } : prev
        );
      }
    } catch {}
  }, []);

  // Load Live Conversations
  const loadConversations = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const data = await liveChatApi.getMyConversations();
      if (Array.isArray(data)) {
        setMyConversations(data);
        if (!activeConversation && data.length > 0) {
          const openOne = data.find((c) => c.status !== "CLOSED") || data[0];
          setActiveConversation(openOne);
          loadLiveMessages(openOne.id);
        }
      }
    } catch {}
  }, [isAuthenticated, activeConversation, loadLiveMessages]);

  useEffect(() => {
    if (activeChannel === "live" && isAuthenticated) {
      const t = setTimeout(() => {
        loadConversations();
      }, 0);
      return () => clearTimeout(t);
    }
  }, [activeChannel, isAuthenticated, loadConversations]);

  // Real-time STOMP live chat updates with quiet fallback poll when socket is disconnected
  useEffect(() => {
    if (activeChannel !== "live" || !activeConversation?.id || activeConversation.status === "CLOSED") {
      return;
    }
    const conversationId = activeConversation.id;
    const unsubscribe = wsClient.subscribe(`/topic/live-chat/${conversationId}`, (incoming) => {
      if (!incoming || typeof incoming !== "object") return;
      if (incoming.type === "TYPING") return;
      if (incoming.status === "CLOSED") {
        setActiveConversation((prev) => (prev ? { ...prev, status: "CLOSED" } : prev));
        return;
      }
      if (incoming.id || incoming.message) {
        setLiveMessages((prev) => {
          if (incoming.id && prev.some((m) => m.id === incoming.id)) return prev;
          return [...prev, incoming];
        });
      }
    });
    const backupInterval = setInterval(() => {
      if (!wsClient.isConnected()) {
        loadLiveMessages(conversationId);
      }
    }, 12000);
    return () => {
      unsubscribe();
      clearInterval(backupInterval);
    };
  }, [activeChannel, activeConversation?.id, activeConversation?.status, loadLiveMessages]);

  // Send AI Message
  const handleSendAi = async (customText = null) => {
    const textToSend = (customText || aiInput).trim();
    if (!textToSend || isAiTyping) return;

    const userMsg = {
      id: "user-" + Date.now(),
      sender: "user",
      text: textToSend,
      timestamp: new Date().toISOString(),
    };

    setAiMessages((prev) => [...prev, userMsg]);
    if (!customText) setAiInput("");
    setIsAiTyping(true);

    try {
      const res = await chatApi.sendMessage({ message: textToSend, sessionId });
      setAiMessages((prev) => [
        ...prev,
        {
          id: "bot-" + Date.now(),
          sender: "bot",
          text: res?.reply || "I have received your inquiry.",
          timestamp: res?.timestamp || new Date().toISOString(),
        },
      ]);
    } catch (err) {
      setAiMessages((prev) => [
        ...prev,
        {
          id: "bot-" + Date.now(),
          sender: "bot",
          isError: true,
          text: `Knight AI is currently unavailable (${err?.message || "request failed"}). Please try again or switch to Live Staff Support Desk.`,
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setIsAiTyping(false);
    }
  };

  // Clear AI chat
  const handleClearAi = () => {
    setConfirmClearAi(false);
    const newSess = "sess_" + Math.random().toString(36).slice(2, 10);
    setSessionId(newSess);
    localStorage.setItem("knight_chat_session", newSess);
    setAiMessages([
      {
        id: "welcome-fresh",
        sender: "bot",
        text: "Chat cleared! How can I assist you with code, contests, or resumes today?",
        timestamp: new Date().toISOString(),
      },
    ]);
  };

  // Export AI Chat as TXT
  const handleExportChat = () => {
    const text = aiMessages
      .map(
        (m) =>
          `[${new Date(m.timestamp).toLocaleTimeString()}] ${m.sender.toUpperCase()}:\n${m.text}\n`
      )
      .join("\n----------------------------------------\n\n");
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `knightzone_chat_${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Create Support Ticket
  const handleCreateTicket = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) return;
    try {
      setIsSendingLive(true);
      const conv = await liveChatApi.createConversation({
        category: newTicketForm.category,
        priority: newTicketForm.priority,
        summary: newTicketForm.summary.trim(),
        sourcePage: window.location.pathname,
      });
      setShowNewTicketModal(false);
      setNewTicketForm({ category: "GENERAL_QUERY", priority: "NORMAL", summary: "" });
      setActiveConversation(conv);
      setMyConversations((prev) => [conv, ...prev]);
      loadLiveMessages(conv.id);
    } catch {
      setHubError("Failed to create ticket.");
    } finally {
      setIsSendingLive(false);
    }
  };

  // Send message in live chat
  const handleSendLive = async (e) => {
    e.preventDefault();
    if (!liveInput.trim() || !activeConversation || isSendingLive) return;
    try {
      setIsSendingLive(true);
      const sent = await liveChatApi.sendMessage(activeConversation.id, {
        message: liveInput.trim(),
        messageType: "TEXT",
      });
      setLiveMessages((prev) => {
        if (sent?.id && prev.some((m) => m.id === sent.id)) return prev;
        return [...prev, sent];
      });
      setLiveInput("");
    } catch (err) {
      setHubError("Failed to send message: " + (err.response?.data?.message || err.message));
    } finally {
      setIsSendingLive(false);
    }
  };

  // Close live ticket
  const handleCloseTicket = async () => {
    if (!activeConversation) return;
    try {
      await liveChatApi.closeConversation(activeConversation.id);
      setActiveConversation((prev) => ({ ...prev, status: "CLOSED" }));
      setShowFeedbackModal(true);
    } catch {
      setHubError("Failed to close conversation.");
    }
  };

  // Submit feedback
  const handleSubmitFeedback = async () => {
    if (!activeConversation) return;
    try {
      await liveChatApi.submitFeedback(activeConversation.id, {
        rating: feedbackRating,
        feedback: feedbackText,
      });
      setShowFeedbackModal(false);
      setActiveConversation(null);
      loadConversations();
    } catch {}
  };

  return (
    <div className="min-h-screen bg-[#F4F5F8] text-[#0A0E1A]">
      {/* Top Banner / Header */}
      <div className="border-b border-gray-200 bg-white/95 px-4 sm:px-6 py-4 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#E5322D]">
              <Bot size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-heading text-lg font-extrabold tracking-tight text-[#0A0E1A]">
                  Knight Intelligence &amp; Support Hub
                </h1>
                <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[10px] font-bold text-[#065F46] border border-[#A7F3D0] flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#059669] animate-pulse" />
                  LIVE ENGINE
                </span>
              </div>
              <p className="text-xs text-[#5A6478]">
                AI-Powered Code &amp; Algorithmic Companion • Human Moderator Live Support
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportChat}
              className="flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-[#5A6478] hover:bg-gray-50 hover:text-[#0A0E1A] transition"
            >
              <Download size={14} /> Export Log
            </button>
            {confirmClearAi ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleClearAi}
                  className="rounded-xl bg-[#E5322D] px-3 py-2 text-xs font-bold text-white hover:bg-[#D32F2F] transition"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearAi(false)}
                  className="rounded-xl border border-gray-200 bg-white px-2.5 py-2 text-xs font-semibold text-[#5A6478] hover:text-[#0A0E1A] transition"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearAi(true)}
                className="flex items-center gap-1.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] transition"
              >
                <RotateCcw size={14} /> New Session
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Workspace: 3 Columns Layout */}
      <div className="mx-auto max-w-7xl p-4 lg:p-6">
        {hubError && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs font-medium text-[#B91C1C]">
            <span>{hubError}</span>
            <button
              type="button"
              onClick={() => setHubError("")}
              className="font-bold hover:underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:h-[calc(100vh-140px)] min-h-[620px]">
          {/* ============================================================== */}
          {/* LEFT COLUMN: Channels & Tickets Navigation (3 cols)            */}
          {/* ============================================================== */}
          <div className="lg:col-span-3 flex flex-col rounded-2xl border border-gray-200 bg-white p-4 shadow-xs space-y-5 overflow-hidden">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#5A6478] block mb-2 px-1">
                Communication Channels
              </span>
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => setActiveChannel("ai")}
                  className={`w-full flex items-center justify-between rounded-xl px-3.5 py-3 text-xs font-semibold transition ${
                    activeChannel === "ai"
                      ? "bg-[#E5322D] text-white shadow-xs font-bold"
                      : "text-[#5A6478] hover:bg-gray-100 hover:text-[#0A0E1A]"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Bot size={18} />
                    <span>Knight AI Assistant</span>
                  </div>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[9px] uppercase font-mono ${
                      activeChannel === "ai" ? "bg-white/20 text-white" : "bg-gray-100 text-[#5A6478]"
                    }`}
                  >
                    24/7
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveChannel("live")}
                  className={`w-full flex items-center justify-between rounded-xl px-3.5 py-3 text-xs font-semibold transition ${
                    activeChannel === "live"
                      ? "bg-[#E5322D] text-white shadow-xs font-bold"
                      : "text-[#5A6478] hover:bg-gray-100 hover:text-[#0A0E1A]"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <LifeBuoy size={18} />
                    <span>Live Staff Support</span>
                  </div>
                  {activeConversation && activeConversation.status !== "CLOSED" && (
                    <span className="h-2 w-2 rounded-full bg-[#059669]" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setActiveChannel("faqs")}
                  className={`w-full flex items-center justify-between rounded-xl px-3.5 py-3 text-xs font-semibold transition ${
                    activeChannel === "faqs"
                      ? "bg-[#E5322D] text-white shadow-xs font-bold"
                      : "text-[#5A6478] hover:bg-gray-100 hover:text-[#0A0E1A]"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <BookOpen size={18} />
                    <span>Knowledge &amp; FAQs</span>
                  </div>
                </button>
              </div>
            </div>

            {/* Live Support Tickets List if in Live Mode */}
            {activeChannel === "live" && (
              <div className="flex-1 flex flex-col overflow-hidden border-t border-gray-200 pt-4">
                <div className="flex items-center justify-between mb-2 px-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#5A6478]">
                    Your Support Tickets
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowNewTicketModal(true)}
                    className="flex items-center gap-1 text-[11px] font-bold text-[#E5322D] hover:underline"
                  >
                    <Plus size={12} /> New Ticket
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                  {myConversations.length === 0 ? (
                    <div className="py-6 text-center text-[11px] text-[#5A6478]">
                      No tickets open. Click &quot;New Ticket&quot; to chat with human staff.
                    </div>
                  ) : (
                    myConversations.map((c) => (
                      <div
                        key={c.id}
                        onClick={() => {
                          setActiveConversation(c);
                          loadLiveMessages(c.id);
                        }}
                        className={`rounded-xl border p-3 cursor-pointer transition text-xs ${
                          activeConversation?.id === c.id
                            ? "border-[#E5322D] bg-[#FEF2F2]"
                            : "border-gray-200 bg-[#F8FAFC] hover:border-gray-300"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-mono font-bold text-[#0A0E1A]">Ticket #{c.id}</span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase border ${
                              c.status === "WAITING"
                                ? "bg-amber-50 text-amber-800 border-amber-200"
                                : c.status === "ASSIGNED"
                                ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                                : "bg-gray-100 text-[#5A6478] border-gray-200"
                            }`}
                          >
                            {c.status}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#5A6478] line-clamp-1">
                          {c.summary || c.category}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* System Status Footnote */}
            <div className="mt-auto border-t border-gray-200 pt-3 text-[10px] text-[#5A6478] space-y-1">
              <div className="flex items-center justify-between">
                <span>AI Gateway</span>
                <span className="font-bold text-[#059669]">OPERATIONAL</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Support Queue</span>
                <span className="font-bold text-[#0A0E1A]">ACTIVE</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Session ID</span>
                <span className="font-mono text-[#0A0E1A] truncate max-w-[100px]">{sessionId}</span>
              </div>
            </div>
          </div>

          {/* ============================================================== */}
          {/* CENTER COLUMN: Main Chat Conversation View (6 cols)            */}
          {/* ============================================================== */}
          <div className="lg:col-span-6 flex flex-col rounded-2xl border border-gray-200 bg-white shadow-xs overflow-hidden min-h-[500px]">
            {/* ----------------- AI CHATBOT MODE ----------------- */}
            {activeChannel === "ai" && (
              <div className="flex flex-1 flex-col overflow-hidden">
                {/* Chat Feed */}
                <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#F8FAFC]">
                  {aiMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${
                        msg.sender === "user" ? "items-end" : "items-start"
                      }`}
                    >
                      <div className="flex items-end gap-2.5 max-w-[88%]">
                        {msg.sender === "bot" && (
                          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#E5322D]">
                            <Bot size={15} />
                          </div>
                        )}

                        <div
                          className={`rounded-2xl p-4 text-xs leading-relaxed transition ${
                            msg.sender === "user"
                              ? "bg-[#E5322D] text-white font-medium rounded-br-none shadow-xs"
                              : msg.isError
                              ? "bg-red-50 text-red-700 border border-red-200 rounded-bl-none shadow-2xs"
                              : "bg-white text-[#0A0E1A] border border-gray-200 rounded-bl-none shadow-2xs"
                          }`}
                        >
                          <div className="whitespace-pre-wrap font-sans">{msg.text}</div>

                          {msg.sender === "bot" && (
                            <div className="mt-3 flex items-center justify-between border-t border-gray-100 pt-2 text-[10px] text-[#5A6478]">
                              <span>
                                {new Date(msg.timestamp).toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard.writeText(msg.text);
                                    setCopiedId(msg.id);
                                    setTimeout(() => setCopiedId(null), 2000);
                                  }}
                                  className="hover:text-[#0A0E1A] p-1 rounded transition"
                                  title="Copy text"
                                >
                                  {copiedId === msg.id ? (
                                    <Check size={12} className="text-[#059669]" />
                                  ) : (
                                    <Copy size={12} />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    chatApi.sendFeedback({ sessionId, rating: 1, comment: "Good" })
                                  }
                                  className="hover:text-[#059669] p-1 rounded transition"
                                  title="Helpful"
                                >
                                  <ThumbsUp size={12} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    chatApi.sendFeedback({ sessionId, rating: -1, comment: "Needs work" })
                                  }
                                  className="hover:text-[#E5322D] p-1 rounded transition"
                                  title="Not helpful"
                                >
                                  <ThumbsDown size={12} />
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}

                  {isAiTyping && (
                    <div className="flex items-center gap-2.5 text-xs text-[#5A6478] pl-2">
                      <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#FEF2F2] text-[#E5322D]">
                        <Bot size={15} className="animate-spin" />
                      </div>
                      <span className="font-mono text-xs">Knight AI is thinking &amp; coding...</span>
                    </div>
                  )}

                  <div ref={messagesEndRef} />
                </div>

                {/* Input Area */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSendAi();
                  }}
                  className="border-t border-gray-200 bg-white p-4 flex items-center gap-3"
                >
                  <input
                    type="text"
                    placeholder="Ask about DSA, contests, resume audits, or coding tips..."
                    value={aiInput}
                    onChange={(e) => setAiInput(e.target.value)}
                    className="flex-1 rounded-xl border border-gray-200 bg-[#F8FAFC] px-4 py-2.5 text-xs text-[#0A0E1A] placeholder-[#5A6478] focus:border-[#E5322D] focus:bg-white focus:outline-none transition"
                  />
                  <button
                    type="submit"
                    disabled={!aiInput.trim() || isAiTyping}
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E5322D] text-white hover:bg-[#D32F2F] disabled:opacity-40 transition shadow-xs"
                  >
                    <Send size={16} />
                  </button>
                </form>
              </div>
            )}

            {/* ----------------- LIVE STAFF SUPPORT MODE ----------------- */}
            {activeChannel === "live" && (
              <div className="flex flex-1 flex-col overflow-hidden">
                {!isAuthenticated ? (
                  <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                    <Shield size={42} className="text-[#E5322D] mb-3" />
                    <h3 className="font-heading text-base font-extrabold text-[#0A0E1A]">Authentication Required</h3>
                    <p className="text-xs text-[#5A6478] max-w-sm mt-1 mb-6 leading-relaxed">
                      Please sign in with your Knightzone account to open a direct live channel with our mentors and technical support staff.
                    </p>
                    <Link
                      to="/login"
                      className="rounded-xl bg-[#E5322D] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#D32F2F] transition"
                    >
                      Login Now
                    </Link>
                  </div>
                ) : activeConversation ? (
                  <div className="flex flex-1 flex-col overflow-hidden">
                    {/* Ticket Header Bar */}
                    <div className="flex items-center justify-between border-b border-gray-200 bg-white px-5 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono font-bold text-sm text-[#E5322D]">
                          #{activeConversation.id}
                        </span>
                        <span className="rounded bg-gray-100 border border-gray-200 px-2 py-0.5 text-[10px] font-bold uppercase text-[#5A6478]">
                          {activeConversation.category}
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase border ${
                            activeConversation.status === "WAITING"
                              ? "bg-amber-50 text-amber-800 border-amber-200"
                              : activeConversation.status === "ASSIGNED"
                              ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                              : "bg-gray-100 text-[#5A6478] border-gray-200"
                          }`}
                        >
                          {activeConversation.status}
                        </span>
                      </div>

                      {activeConversation.status !== "CLOSED" && (
                        <button
                          type="button"
                          onClick={handleCloseTicket}
                          className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-1.5 text-xs font-bold text-[#B91C1C] hover:bg-[#FEE2E2] transition"
                        >
                          Resolve &amp; Close Ticket
                        </button>
                      )}
                    </div>

                    {/* Messages List */}
                    <div className="flex-1 overflow-y-auto p-5 space-y-3.5 bg-[#F8FAFC]">
                      {liveMessages.length === 0 ? (
                        <div className="py-12 text-center text-xs text-[#5A6478]">
                          <Clock size={28} className="mx-auto mb-2 text-[#E5322D] animate-pulse" />
                          Waiting for staff response. A mentor will join your ticket shortly.
                        </div>
                      ) : (
                        liveMessages.map((m) => {
                          const isMe = m.senderType === "USER";
                          return (
                            <div
                              key={m.id}
                              className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}
                            >
                              <span className="text-[10px] text-[#5A6478] mb-1 px-1">
                                {isMe ? "You" : m.senderName || "Support Moderator"}
                              </span>
                              <div
                                className={`max-w-[85%] rounded-2xl p-3.5 text-xs leading-relaxed ${
                                  isMe
                                    ? "bg-[#E5322D] text-white font-medium rounded-br-none shadow-xs"
                                    : "bg-white text-[#0A0E1A] border border-gray-200 rounded-bl-none shadow-2xs"
                                }`}
                              >
                                {m.messageText}
                              </div>
                            </div>
                          );
                        })
                      )}
                      <div ref={messagesEndRef} />
                    </div>

                    {/* Input or Closed Notice */}
                    {activeConversation.status === "CLOSED" ? (
                      <div className="border-t border-gray-200 bg-white p-4 text-center">
                        <p className="text-xs text-[#5A6478] mb-2">This support session is closed.</p>
                        <button
                          type="button"
                          onClick={() => setShowNewTicketModal(true)}
                          className="rounded-xl bg-[#E5322D] px-4 py-2 text-xs font-bold text-white hover:bg-[#D32F2F]"
                        >
                          Open Another Ticket
                        </button>
                      </div>
                    ) : (
                      <form
                        onSubmit={handleSendLive}
                        className="border-t border-gray-200 bg-white p-4 flex items-center gap-3"
                      >
                        <input
                          type="text"
                          placeholder="Type response to staff support..."
                          value={liveInput}
                          onChange={(e) => setLiveInput(e.target.value)}
                          className="flex-1 rounded-xl border border-gray-200 bg-[#F8FAFC] px-4 py-2.5 text-xs text-[#0A0E1A] placeholder-[#5A6478] focus:border-[#E5322D] focus:bg-white focus:outline-none transition"
                        />
                        <button
                          type="submit"
                          disabled={!liveInput.trim() || isSendingLive}
                          className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E5322D] text-white hover:bg-[#D32F2F] disabled:opacity-40 transition"
                        >
                          <Send size={16} />
                        </button>
                      </form>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                    <LifeBuoy size={42} className="text-[#E5322D] mb-3" />
                    <h3 className="font-heading text-base font-extrabold text-[#0A0E1A]">Live Staff Support Desk</h3>
                    <p className="text-xs text-[#5A6478] max-w-sm mt-1 mb-6 leading-relaxed">
                      Connect with human organizers, judges, and mentors for immediate support during live coding contests or platform queries.
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowNewTicketModal(true)}
                      className="rounded-xl bg-[#E5322D] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#D32F2F] shadow-xs transition"
                    >
                      Create Support Ticket
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* ----------------- FAQS & KNOWLEDGE MODE ----------------- */}
            {activeChannel === "faqs" && (
              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                <h3 className="text-sm font-bold uppercase tracking-wider text-[#0A0E1A] mb-2">
                  Frequently Asked Questions
                </h3>
                <div className="space-y-3">
                  {QUICK_KNOWLEDGE_TOPICS.map((topic, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl border border-gray-200 bg-[#F8FAFC] p-4 hover:border-[#E5322D]/40 transition"
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-bold text-[#0A0E1A]">{topic.title}</span>
                        <span className="rounded bg-[#FEF2F2] border border-[#FECACA] px-2 py-0.5 text-[9px] uppercase font-bold text-[#B91C1C]">
                          {topic.category}
                        </span>
                      </div>
                      <p className="text-xs text-[#5A6478] mb-3">{topic.query}</p>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveChannel("ai");
                          handleSendAi(topic.query);
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E5322D] hover:underline"
                      >
                        Ask Knight AI <ArrowRight size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* ============================================================== */}
          {/* RIGHT COLUMN: Quick Prompts & Platform Guidelines (3 cols)    */}
          {/* ============================================================== */}
          <div className="lg:col-span-3 flex flex-col rounded-2xl border border-gray-200 bg-white p-5 shadow-xs space-y-5 overflow-y-auto">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#5A6478] block mb-2">
                Quick Prompts
              </span>
              <div className="space-y-2">
                {QUICK_KNOWLEDGE_TOPICS.slice(0, 4).map((t, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setActiveChannel("ai");
                      handleSendAi(t.query);
                    }}
                    className="w-full text-left rounded-xl border border-gray-200 bg-[#F8FAFC] p-3 hover:border-[#E5322D]/50 hover:bg-[#FEF2F2]/40 transition group"
                  >
                    <div className="text-xs font-bold text-[#0A0E1A] group-hover:text-[#E5322D] transition">
                      {t.title}
                    </div>
                    <div className="text-[10px] text-[#5A6478] mt-0.5 line-clamp-1">{t.query}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-gray-200 pt-4 space-y-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#5A6478] block">
                Platform Navigation
              </span>
              <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
                <Link
                  to="/contests"
                  className="rounded-xl border border-gray-200 bg-[#F8FAFC] p-2.5 text-center text-[#0A0E1A] hover:text-[#E5322D] hover:border-[#E5322D]/40 transition"
                >
                  Contests
                </Link>
                <Link
                  to="/arena"
                  className="rounded-xl border border-gray-200 bg-[#F8FAFC] p-2.5 text-center text-[#0A0E1A] hover:text-[#E5322D] hover:border-[#E5322D]/40 transition"
                >
                  1v1 Arena
                </Link>
                <Link
                  to="/quizzes"
                  className="rounded-xl border border-gray-200 bg-[#F8FAFC] p-2.5 text-center text-[#0A0E1A] hover:text-[#E5322D] hover:border-[#E5322D]/40 transition"
                >
                  Quizzes
                </Link>
                <Link
                  to="/resume-strength"
                  className="rounded-xl border border-gray-200 bg-[#F8FAFC] p-2.5 text-center text-[#0A0E1A] hover:text-[#E5322D] hover:border-[#E5322D]/40 transition"
                >
                  ATS Auditor
                </Link>
              </div>
            </div>

            <div className="border-t border-gray-200 pt-4">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#5A6478] block mb-2">
                Live Proctoring Policy
              </span>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-[11px] text-amber-900 space-y-1.5 leading-relaxed">
                <div className="font-bold text-amber-800 flex items-center gap-1.5">
                  <AlertTriangle size={13} className="text-amber-600" /> Strict 3-Strike Rule
                </div>
                <div>Exiting full-screen or switching tabs 3 times triggers permanent disqualification from live contests &amp; quizzes.</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* New Ticket Modal */}
      {showNewTicketModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-[min(448px,calc(100vw-2rem))] max-h-[82dvh] overflow-y-auto rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl space-y-4">
            <h4 className="font-heading text-sm font-extrabold uppercase tracking-wider text-[#0A0E1A]">
              Open Support Ticket
            </h4>
            <div className="space-y-3">
              <div>
                <label className="block text-[10px] font-bold uppercase text-[#5A6478] mb-1">
                  Category
                </label>
                <select
                  value={newTicketForm.category}
                  onChange={(e) => setNewTicketForm({ ...newTicketForm, category: e.target.value })}
                  className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] p-3 text-xs text-[#0A0E1A]"
                >
                  <option value="GENERAL_QUERY">General Query</option>
                  <option value="CONTEST_ISSUE">Contest / Problem Issue</option>
                  <option value="BUG_REPORT">Bug Report</option>
                  <option value="ACCOUNT_BILLING">Account / Rating</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-[#5A6478] mb-1">
                  Priority
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {["NORMAL", "HIGH", "URGENT"].map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setNewTicketForm({ ...newTicketForm, priority: p })}
                      className={`rounded-xl border py-2 text-xs font-bold uppercase transition ${
                        newTicketForm.priority === p
                          ? "border-[#E5322D] bg-[#FEF2F2] text-[#B91C1C]"
                          : "border-gray-200 bg-white text-[#5A6478]"
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-[#5A6478] mb-1">
                  Issue Summary *
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Describe your issue in detail..."
                  value={newTicketForm.summary}
                  onChange={(e) => setNewTicketForm({ ...newTicketForm, summary: e.target.value })}
                  className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] p-3 text-xs text-[#0A0E1A] placeholder-[#5A6478]"
                />
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowNewTicketModal(false)}
                className="flex-1 rounded-xl border border-gray-200 bg-white py-2.5 text-xs font-semibold text-[#5A6478] hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreateTicket}
                disabled={!newTicketForm.summary.trim() || isSendingLive}
                className="flex-1 rounded-xl bg-[#E5322D] py-2.5 text-xs font-bold text-white hover:bg-[#D32F2F] disabled:opacity-50"
              >
                Submit Ticket
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Feedback Modal */}
      {showFeedbackModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-[min(448px,calc(100vw-2rem))] max-h-[82dvh] overflow-y-auto rounded-2xl border border-gray-200 bg-white p-6 text-center space-y-4 shadow-2xl">
            <Check size={36} className="mx-auto text-[#059669]" />
            <h4 className="font-heading text-base font-extrabold text-[#0A0E1A]">Ticket Resolved!</h4>
            <p className="text-xs text-[#5A6478]">How would you rate the support received?</p>
            <div className="flex justify-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setFeedbackRating(star)}
                  className="p-1 text-amber-400 hover:scale-125 transition"
                >
                  <Star
                    size={24}
                    className={star <= feedbackRating ? "fill-amber-400" : "text-gray-300"}
                  />
                </button>
              ))}
            </div>
            <textarea
              rows={2}
              placeholder="Optional remarks..."
              value={feedbackText}
              onChange={(e) => setFeedbackText(e.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] p-3 text-xs text-[#0A0E1A]"
            />
            <button
              type="button"
              onClick={handleSubmitFeedback}
              className="w-full rounded-xl bg-[#E5322D] py-2.5 text-xs font-bold text-white hover:bg-[#D32F2F]"
            >
              Submit &amp; Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
