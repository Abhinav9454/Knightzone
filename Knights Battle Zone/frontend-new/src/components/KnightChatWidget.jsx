import React, { useState, useEffect, useRef, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Bot,
  MessageSquare,
  Send,
  X,
  Maximize2,
  Sparkles,
  ThumbsUp,
  ThumbsDown,
  Check,
  Copy,
  LifeBuoy,
  Clock,
  Star,
  Shield,
} from "lucide-react";
import { chatApi, liveChatApi } from "../services/api";
import { wsClient } from "../services/wsClient";
import { useAuth } from "../context/AuthContext";

const QUICK_PROMPTS = [
  { label: "Arena 1v1 Rules", query: "How do 1v1 Speed Coding battles work in Knightzone Arena?" },
  { label: "Proctoring Guide", query: "What are the full-screen proctoring and anti-cheat rules for live contests?" },
  { label: "ATS Resume Tips", query: "How does the Knight ATS Resume Strength Auditor score my resume?" },
  { label: "Complexity Cheat Sheet", query: "What is the time and space complexity of QuickSort vs MergeSort?" },
  { label: "Rating Calculation", query: "How are rating points and global leaderboard ranks calculated?" },
];

const createTimestamp = () => new Date().toISOString();
const createUserMessageId = () => "user-" + Date.now();

export default function KnightChatWidget() {
  const { isAuthenticated } = useAuth();

  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("ai");

  const [sessionId] = useState(() => {
    const saved = localStorage.getItem("knight_chat_session");
    if (saved) return saved;
    const generated = "sess_" + Math.random().toString(36).slice(2, 10);
    localStorage.setItem("knight_chat_session", generated);
    return generated;
  });

  const [aiMessages, setAiMessages] = useState(() => [
    {
      id: "welcome",
      sender: "bot",
      text: "Hello Knight! I am your Knight AI Companion. Ask me about DSA algorithms, coding problems, contest rules, resume auditing, or platform features.",
      timestamp: createTimestamp(),
    },
  ]);
  const [aiInput, setAiInput] = useState("");
  const [isAiTyping, setIsAiTyping] = useState(false);
  const [copiedMessageId, setCopiedMessageId] = useState(null);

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
  const [liveError, setLiveError] = useState("");

  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    if (isOpen) scrollToBottom();
  }, [aiMessages, liveMessages, isOpen, activeTab, isAiTyping]);

  useEffect(() => {
    if (!isAuthenticated) return;
    let isMounted = true;
    chatApi
      .getHistory(sessionId)
      .then((history) => {
        if (!isMounted || !Array.isArray(history) || history.length === 0) return;
        const formatted = history.map((h, idx) => ({
          id: `hist-${idx}`,
          sender: h.sender === "user" ? "user" : "bot",
          text: h.text || h.message || "",
          timestamp: h.timestamp,
        }));
        setAiMessages(formatted);
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, [sessionId, isAuthenticated]);

  const loadLiveMessages = useCallback(async (convId) => {
    try {
      const msgs = await liveChatApi.getMessages(convId);
      if (Array.isArray(msgs)) setLiveMessages(msgs);
    } catch {}
  }, []);

  const loadLiveConversations = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const data = await liveChatApi.getMyConversations();
      if (Array.isArray(data)) {
        setMyConversations(data);
        const openConv = data.find((c) => c.status !== "CLOSED");
        if (openConv) {
          setActiveConversation(openConv);
          loadLiveMessages(openConv.id);
        }
      }
    } catch {}
  }, [isAuthenticated, loadLiveMessages]);

  useEffect(() => {
    if (activeTab === "live" && isOpen && isAuthenticated) {
      const t = setTimeout(() => {
        loadLiveConversations();
      }, 0);
      return () => clearTimeout(t);
    }
  }, [activeTab, isOpen, isAuthenticated, loadLiveConversations]);

  useEffect(() => {
    if (!isOpen || activeTab !== "live" || !activeConversation || activeConversation.status === "CLOSED") {
      return;
    }
    const convId = activeConversation.id;
    const unsubscribe = wsClient.subscribe(`/topic/live-chat/${convId}`, (incoming) => {
      if (!incoming || !incoming.id) return;
      setLiveMessages((prev) =>
        prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
      );
    });
    const interval = setInterval(() => {
      if (!wsClient.isConnected()) {
        loadLiveMessages(convId);
      }
    }, 12000);
    return () => {
      unsubscribe();
      clearInterval(interval);
    };
  }, [isOpen, activeTab, activeConversation, loadLiveMessages]);

  const handleSendAiMessage = async (customText = null) => {
    const textToSend = (customText || aiInput).trim();
    if (!textToSend || isAiTyping) return;

    const userMsg = {
      id: createUserMessageId(),
      sender: "user",
      text: textToSend,
      timestamp: createTimestamp(),
    };

    setAiMessages((prev) => [...prev, userMsg]);
    if (!customText) setAiInput("");
    setIsAiTyping(true);

    try {
      const res = await chatApi.sendMessage({
        message: textToSend,
        sessionId,
      });

      const replyText =
        res?.reply ||
        "I received your query. You can explore our Contest Arena, algorithmic problem bank, or test your ATS resume score in the workspace menu.";

      setAiMessages((prev) => [
        ...prev,
        {
          id: "bot-" + Date.now(),
          sender: "bot",
          text: replyText,
          timestamp: res?.timestamp || new Date().toISOString(),
        },
      ]);
    } catch (err) {
      const errMsg =
        err?.response?.data?.message ||
        "Knight AI is temporarily unreachable. Please try again or switch to Live Staff Chat.";
      setAiMessages((prev) => [
        ...prev,
        {
          id: "err-" + Date.now(),
          sender: "bot",
          isError: true,
          text: errMsg,
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setIsAiTyping(false);
    }
  };

  const handleAiFeedback = async (msgId, rating) => {
    try {
      await chatApi.sendFeedback({ sessionId, rating, comment: `Feedback for message ${msgId}` });
      setAiMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, feedbackGiven: rating } : m))
      );
    } catch {}
  };

  const handleCopyMessage = (msgId, text) => {
    navigator.clipboard.writeText(text);
    setCopiedMessageId(msgId);
    setTimeout(() => setCopiedMessageId(null), 2000);
  };

  const handleCreateSupportTicket = async (e) => {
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
      setLiveError("Failed to start support ticket. Please try again.");
    } finally {
      setIsSendingLive(false);
    }
  };

  const handleSendLiveMessage = async (e) => {
    e.preventDefault();
    if (!liveInput.trim() || !activeConversation || isSendingLive) return;
    try {
      setIsSendingLive(true);
      const sent = await liveChatApi.sendMessage(activeConversation.id, {
        message: liveInput.trim(),
        messageType: "TEXT",
      });
      setLiveMessages((prev) =>
        sent?.id && prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]
      );
      setLiveInput("");
    } catch (err) {
      setLiveError("Failed to send message: " + (err.response?.data?.message || err.message));
    } finally {
      setIsSendingLive(false);
    }
  };

  const handleCloseConversation = async () => {
    if (!activeConversation) return;
    try {
      await liveChatApi.closeConversation(activeConversation.id);
      setActiveConversation((prev) => ({ ...prev, status: "CLOSED" }));
      setShowFeedbackModal(true);
    } catch {
      setLiveError("Failed to close conversation.");
    }
  };

  const handleSubmitFeedback = async () => {
    if (!activeConversation) return;
    try {
      await liveChatApi.submitFeedback(activeConversation.id, {
        rating: feedbackRating,
        feedback: feedbackText,
      });
      setShowFeedbackModal(false);
      setActiveConversation(null);
      loadLiveConversations();
    } catch {}
  };

  return (
    <>
      {/* Floating Trigger Button */}
      {!isOpen && (
        <div className="fixed bottom-20 right-4 sm:bottom-6 sm:right-6 z-40">
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            className="group flex items-center gap-3 rounded-full border border-[#E5E7EB] bg-white p-2.5 pr-4 shadow-lg transition-all duration-150 hover:-translate-y-0.5 hover:border-[#E5322D]"
          >
            <div className="relative flex h-10 w-10 items-center justify-center rounded-full bg-[#E5322D] text-white shadow-sm">
              <Bot size={20} />
              <span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-[#059669]" />
            </div>

            <div className="hidden sm:block text-left">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-[#0A0E1A]">
                  Knight AI &amp; Support
                </span>
                <span className="rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-1.5 py-0.5 text-[9px] font-bold text-[#065F46]">
                  ONLINE
                </span>
              </div>
              <p className="text-[11px] text-[#5A6478] flex items-center gap-1">
                <Sparkles size={10} className="text-[#E5322D]" /> Instant DSA &amp; Help
              </p>
            </div>
          </button>
        </div>
      )}

      {/* Floating Chat Modal Panel */}
      {isOpen && (
        <div className="fixed bottom-20 right-4 sm:bottom-6 sm:right-6 z-50 flex h-[560px] max-h-[82dvh] w-[min(420px,calc(100vw-2rem))] flex-col rounded-2xl border border-[#E5E7EB] bg-white text-[#0A0E1A] shadow-2xl overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#F8FAFC] px-4 py-3">
            <div className="flex items-center gap-3">
              <div className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-[#E5322D]">
                {activeTab === "ai" ? <Bot size={19} /> : <LifeBuoy size={19} />}
                <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#059669]" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-heading text-xs font-bold text-[#0A0E1A]">
                    {activeTab === "ai" ? "Knight AI Companion" : "Live Human Support"}
                  </h3>
                  <span className="rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-1.5 py-0.5 text-[9px] font-bold text-[#065F46]">
                    READY
                  </span>
                </div>
                <p className="text-[11px] text-[#5A6478]">
                  {activeTab === "ai"
                    ? "DSA, Contests & Career Assistant"
                    : activeConversation
                    ? `Ticket #${activeConversation.id} · ${activeConversation.status}`
                    : "Connect with Staff & Moderators"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <Link
                to="/chat"
                onClick={() => setIsOpen(false)}
                title="Expand to Full Page Chat Hub"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5A6478] hover:bg-[#E5E7EB]/60 hover:text-[#0A0E1A] transition"
              >
                <Maximize2 size={15} />
              </Link>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close chat widget"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5A6478] hover:bg-[#E5E7EB]/60 hover:text-[#0A0E1A] transition"
              >
                <X size={17} />
              </button>
            </div>
          </div>

          {/* Mode Switcher Tabs */}
          <div className="flex border-b border-[#E5E7EB] bg-[#F8FAFC] p-1.5 gap-1.5">
            <button
              type="button"
              onClick={() => {
                setLiveError("");
                setActiveTab("ai");
              }}
              className={`flex-1 flex items-center justify-center gap-2 rounded-xl py-2 text-xs font-semibold transition ${
                activeTab === "ai"
                  ? "bg-[#E5322D] text-white shadow-2xs"
                  : "text-[#5A6478] hover:bg-white hover:text-[#0A0E1A]"
              }`}
            >
              <Bot size={14} /> Knight AI Bot
            </button>
            <button
              type="button"
              onClick={() => {
                setLiveError("");
                setActiveTab("live");
              }}
              className={`flex-1 flex items-center justify-center gap-2 rounded-xl py-2 text-xs font-semibold transition ${
                activeTab === "live"
                  ? "bg-[#E5322D] text-white shadow-2xs"
                  : "text-[#5A6478] hover:bg-white hover:text-[#0A0E1A]"
              }`}
            >
              <LifeBuoy size={14} /> Live Staff Chat
              {activeConversation && activeConversation.status !== "CLOSED" && (
                <span className="h-2 w-2 rounded-full bg-[#059669]" />
              )}
            </button>
          </div>

          {liveError && (
            <div className="flex items-center justify-between gap-2 border-b border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[11px] font-medium text-[#B91C1C]">
              <span>{liveError}</span>
              <button
                type="button"
                onClick={() => setLiveError("")}
                className="font-bold hover:underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* TAB 1: AI CHATBOT */}
          {activeTab === "ai" && (
            <div className="flex flex-1 flex-col overflow-hidden bg-[#F8FAFC]">
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {aiMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.sender === "user" ? "items-end" : "items-start"
                    }`}
                  >
                    <div className="flex items-end gap-2 max-w-[86%]">
                      {msg.sender === "bot" && (
                        <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#E5322D]">
                          <Bot size={13} />
                        </div>
                      )}

                      <div
                        className={`rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                          msg.sender === "user"
                            ? "bg-[#E5322D] text-white font-medium rounded-br-none shadow-2xs"
                            : msg.isError
                            ? "bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA] rounded-bl-none shadow-2xs"
                            : "bg-white text-[#0A0E1A] border border-[#E5E7EB] rounded-bl-none shadow-2xs"
                        }`}
                      >
                        <div className="whitespace-pre-wrap">{msg.text}</div>

                        {msg.sender === "bot" && msg.id !== "welcome" && !msg.isError && (
                          <div className="mt-2 flex items-center justify-between border-t border-[#E5E7EB] pt-1.5 text-[10px] text-[#5A6478]">
                            <span className="font-mono">
                              {new Date(msg.timestamp).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleCopyMessage(msg.id, msg.text)}
                                title="Copy"
                                className="hover:text-[#0A0E1A] p-0.5 rounded transition"
                              >
                                {copiedMessageId === msg.id ? (
                                  <Check size={12} className="text-[#059669]" />
                                ) : (
                                  <Copy size={12} />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAiFeedback(msg.id, 1)}
                                title="Helpful"
                                className={`p-0.5 rounded transition hover:text-[#059669] ${
                                  msg.feedbackGiven === 1 ? "text-[#059669]" : ""
                                }`}
                              >
                                <ThumbsUp size={12} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAiFeedback(msg.id, -1)}
                                title="Needs improvement"
                                className={`p-0.5 rounded transition hover:text-[#E5322D] ${
                                  msg.feedbackGiven === -1 ? "text-[#E5322D]" : ""
                                }`}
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
                  <div className="flex items-center gap-2 text-xs text-[#5A6478] pl-2">
                    <Bot size={14} className="text-[#E5322D] animate-bounce" />
                    <span className="font-mono text-[11px]">Knight AI is typing...</span>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Quick Prompts */}
              <div className="border-t border-[#E5E7EB] bg-white px-3 py-2 overflow-x-auto flex gap-1.5 no-scrollbar">
                {QUICK_PROMPTS.map((p, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSendAiMessage(p.query)}
                    className="flex shrink-0 items-center rounded-full border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-medium text-[#5A6478] hover:border-[#E5322D] hover:bg-[#FEF2F2] hover:text-[#E5322D] transition"
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {/* Input Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendAiMessage();
                }}
                className="border-t border-[#E5E7EB] bg-white p-3 flex items-center gap-2"
              >
                <input
                  type="text"
                  placeholder="Ask Knight AI any coding or contest question..."
                  value={aiInput}
                  onChange={(e) => setAiInput(e.target.value)}
                  className="flex-1 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 py-2 text-xs text-[#0A0E1A] placeholder-[#94A3B8] focus:border-[#E5322D] focus:bg-white focus:outline-none transition"
                />
                <button
                  type="submit"
                  disabled={!aiInput.trim() || isAiTyping}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E5322D] text-white hover:bg-[#D32F2F] disabled:opacity-40 transition"
                >
                  <Send size={15} />
                </button>
              </form>
            </div>
          )}

          {/* TAB 2: LIVE SUPPORT */}
          {activeTab === "live" && (
            <div className="flex flex-1 flex-col overflow-hidden bg-[#F8FAFC]">
              {!isAuthenticated ? (
                <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#FECACA] bg-[#FEF2F2] text-[#E5322D] mb-3">
                    <Shield size={24} />
                  </div>
                  <h4 className="font-heading text-sm font-bold text-[#0A0E1A]">
                    Login Required for Live Support
                  </h4>
                  <p className="text-xs text-[#5A6478] max-w-xs mt-1 mb-4 leading-relaxed">
                    Live Support connects you directly with Knightzone moderators. Please sign in to start a session.
                  </p>
                  <Link
                    to="/login"
                    onClick={() => setIsOpen(false)}
                    className="rounded-xl bg-[#E5322D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#D32F2F] transition"
                  >
                    Sign In
                  </Link>
                </div>
              ) : activeConversation ? (
                <div className="flex flex-1 flex-col overflow-hidden">
                  <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-white px-4 py-2 text-[11px]">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-[#E5322D]">
                        #{activeConversation.id}
                      </span>
                      <span className="rounded bg-[#F4F5F8] px-2 py-0.5 font-semibold uppercase text-[9px] text-[#5A6478]">
                        {activeConversation.category}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${
                          activeConversation.status === "WAITING"
                            ? "bg-amber-50 text-[#D97706] border border-amber-200"
                            : activeConversation.status === "ASSIGNED"
                            ? "bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]"
                            : "bg-[#F4F5F8] text-[#5A6478]"
                        }`}
                      >
                        {activeConversation.status}
                      </span>
                    </div>

                    {activeConversation.status !== "CLOSED" && (
                      <button
                        type="button"
                        onClick={handleCloseConversation}
                        className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-2 py-1 text-[10px] font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] transition"
                      >
                        Resolve &amp; Close
                      </button>
                    )}
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {liveMessages.length === 0 ? (
                      <div className="py-8 text-center text-xs text-[#5A6478]">
                        <Clock size={24} className="mx-auto mb-2 text-[#E5322D]" />
                        Ticket queued! A staff moderator will reply shortly.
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
                              {isMe ? "You" : m.senderName || "Support Agent"}
                            </span>
                            <div
                              className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                                isMe
                                  ? "bg-[#E5322D] text-white font-medium rounded-br-none"
                                  : "bg-white text-[#0A0E1A] border border-[#E5E7EB] rounded-bl-none shadow-2xs"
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

                  {activeConversation.status === "CLOSED" ? (
                    <div className="border-t border-[#E5E7EB] bg-white p-3 text-center">
                      <p className="text-xs text-[#5A6478] mb-2">This conversation is closed.</p>
                      <button
                        type="button"
                        onClick={() => setShowNewTicketModal(true)}
                        className="rounded-xl bg-[#E5322D] px-4 py-1.5 text-xs font-semibold text-white"
                      >
                        Start New Live Chat
                      </button>
                    </div>
                  ) : (
                    <form
                      onSubmit={handleSendLiveMessage}
                      className="border-t border-[#E5E7EB] bg-white p-3 flex items-center gap-2"
                    >
                      <input
                        type="text"
                        placeholder="Type message to human support..."
                        value={liveInput}
                        onChange={(e) => setLiveInput(e.target.value)}
                        className="flex-1 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 py-2 text-xs text-[#0A0E1A] placeholder-[#94A3B8] focus:border-[#E5322D] focus:bg-white focus:outline-none transition"
                      />
                      <button
                        type="submit"
                        disabled={!liveInput.trim() || isSendingLive}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E5322D] text-white hover:bg-[#D32F2F] disabled:opacity-40 transition"
                      >
                        <Send size={15} />
                      </button>
                    </form>
                  )}
                </div>
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#FECACA] bg-[#FEF2F2] text-[#E5322D] mb-3">
                    <LifeBuoy size={24} />
                  </div>
                  <h4 className="font-heading text-base font-bold text-[#0A0E1A]">
                    Live Support Desk
                  </h4>
                  <p className="text-xs text-[#5A6478] max-w-xs mt-1 mb-5 leading-relaxed">
                    Have a contest question, evaluation issue, or rating inquiry? Our team is here to help.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowNewTicketModal(true)}
                    className="flex items-center gap-2 rounded-xl bg-[#E5322D] px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#D32F2F] transition"
                  >
                    <MessageSquare size={14} /> Start Live Support Chat
                  </button>

                  {myConversations.length > 0 && (
                    <div className="mt-5 w-full text-left">
                      <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#5A6478] block mb-2">
                        Past Conversations ({myConversations.length})
                      </span>
                      <div className="max-h-32 overflow-y-auto space-y-2">
                        {myConversations.map((c) => (
                          <div
                            key={c.id}
                            onClick={() => {
                              setActiveConversation(c);
                              loadLiveMessages(c.id);
                            }}
                            className="flex items-center justify-between rounded-xl border border-[#E5E7EB] bg-white p-2.5 hover:border-[#E5322D] cursor-pointer transition text-xs"
                          >
                            <div>
                              <div className="font-bold text-[#0A0E1A]">Ticket #{c.id}</div>
                              <div className="text-[10px] text-[#5A6478] truncate max-w-[200px]">
                                {c.summary || c.category}
                              </div>
                            </div>
                            <span className="rounded bg-[#F4F5F8] px-2 py-0.5 text-[9px] uppercase font-bold text-[#5A6478]">
                              {c.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* New Ticket Modal */}
          {showNewTicketModal && (
            <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#0A0E1A]/45 p-4 backdrop-blur-xs">
              <div className="w-full rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-2xl space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-heading text-xs font-bold uppercase tracking-wider text-[#0A0E1A]">
                    Start Support Session
                  </h4>
                  <button
                    type="button"
                    onClick={() => setShowNewTicketModal(false)}
                    className="text-[#5A6478] hover:text-[#0A0E1A]"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-[#5A6478] mb-1">
                      Issue Category
                    </label>
                    <select
                      value={newTicketForm.category}
                      onChange={(e) =>
                        setNewTicketForm({ ...newTicketForm, category: e.target.value })
                      }
                      className="w-full rounded-xl border border-[#E5E7EB] bg-white p-2.5 text-xs text-[#0A0E1A] focus:outline-none focus:border-[#E5322D]"
                    >
                      <option value="GENERAL_QUERY">General Query / Question</option>
                      <option value="CONTEST_ISSUE">Live Contest / Code Judge Issue</option>
                      <option value="BUG_REPORT">Bug Report / Glitch</option>
                      <option value="ACCOUNT_BILLING">Account / Rating Discrepancy</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase text-[#5A6478] mb-1">
                      Priority Level
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {["NORMAL", "HIGH", "URGENT"].map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setNewTicketForm({ ...newTicketForm, priority: p })}
                          className={`rounded-xl border py-1.5 text-[10px] font-bold uppercase transition ${
                            newTicketForm.priority === p
                              ? "border-[#E5322D] bg-[#FEF2F2] text-[#E5322D]"
                              : "border-[#E5E7EB] bg-[#F8FAFC] text-[#5A6478]"
                          }`}
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase text-[#5A6478] mb-1">
                      Brief Description *
                    </label>
                    <textarea
                      rows={3}
                      required
                      placeholder="Briefly state what you need help with..."
                      value={newTicketForm.summary}
                      onChange={(e) =>
                        setNewTicketForm({ ...newTicketForm, summary: e.target.value })
                      }
                      className="w-full rounded-xl border border-[#E5E7EB] bg-white p-2.5 text-xs text-[#0A0E1A] placeholder-[#94A3B8] focus:outline-none focus:border-[#E5322D]"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowNewTicketModal(false)}
                    className="flex-1 rounded-xl border border-[#E5E7EB] bg-white py-2 text-xs font-semibold text-[#5A6478] hover:text-[#0A0E1A]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleCreateSupportTicket}
                    disabled={!newTicketForm.summary.trim() || isSendingLive}
                    className="flex-1 rounded-xl bg-[#E5322D] py-2 text-xs font-semibold text-white hover:bg-[#D32F2F] disabled:opacity-50"
                  >
                    Start Chat
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Feedback Modal */}
          {showFeedbackModal && (
            <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#0A0E1A]/45 p-4 backdrop-blur-xs">
              <div className="w-full rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-2xl text-center space-y-4">
                <Check size={28} className="mx-auto text-[#059669]" />
                <h4 className="font-heading text-sm font-bold text-[#0A0E1A]">
                  Chat Resolved! How was the support?
                </h4>
                <div className="flex justify-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setFeedbackRating(star)}
                      className="p-1 text-[#F59E0B] hover:scale-110 transition"
                    >
                      <Star
                        size={20}
                        className={star <= feedbackRating ? "fill-[#F59E0B]" : "text-[#CBD5E1]"}
                      />
                    </button>
                  ))}
                </div>
                <textarea
                  rows={2}
                  placeholder="Optional review feedback..."
                  value={feedbackText}
                  onChange={(e) => setFeedbackText(e.target.value)}
                  className="w-full rounded-xl border border-[#E5E7EB] bg-white p-2 text-xs text-[#0A0E1A] placeholder-[#94A3B8] focus:outline-none focus:border-[#E5322D]"
                />
                <button
                  type="button"
                  onClick={handleSubmitFeedback}
                  className="w-full rounded-xl bg-[#E5322D] py-2 text-xs font-semibold text-white hover:bg-[#D32F2F]"
                >
                  Submit &amp; Finish
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
