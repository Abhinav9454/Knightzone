import React, { useState, useEffect, useRef } from "react";
import {
  LifeBuoy,
  MessageSquare,
  Send,
  CheckCircle2,
  RefreshCw,
} from "lucide-react";
import { liveChatApi } from "../../services/api";
import { wsClient } from "../../services/wsClient";

export default function SupportDeskWorkspace({
  supportQueue = [],
  onRefresh = () => {},
  showNotification = () => {},
  currentUser = null,
}) {
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [ticketMessages, setTicketMessages] = useState([]);
  const [adminReplyText, setAdminReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [ticketMessages]);

  const handleSelectTicket = async (ticket) => {
    setSelectedTicket(ticket);
    try {
      const msgs = await liveChatApi.getMessages(ticket.id);
      setTicketMessages(Array.isArray(msgs) ? msgs : []);
    } catch {
      setTicketMessages([]);
    }
  };

  // Subscribe to real-time queue updates via STOMP
  useEffect(() => {
    const unsubscribeQueue = wsClient.subscribe("/topic/live-chat/queue", () => {
      onRefresh();
    });
    return () => unsubscribeQueue();
  }, [onRefresh]);

  // Subscribe to selected ticket messages via STOMP (backup poll only when socket disconnected)
  useEffect(() => {
    if (!selectedTicket || selectedTicket.status === "CLOSED") return;
    const ticketId = selectedTicket.id;
    const unsubscribeTicket = wsClient.subscribe(`/topic/live-chat/${ticketId}`, (incoming) => {
      if (!incoming || !incoming.id) return;
      setTicketMessages((prev) =>
        prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
      );
    });
    const interval = setInterval(async () => {
      if (wsClient.isConnected()) return;
      try {
        const msgs = await liveChatApi.getMessages(ticketId);
        if (Array.isArray(msgs)) {
          setTicketMessages(msgs);
        }
      } catch {}
    }, 12000);
    return () => {
      unsubscribeTicket();
      clearInterval(interval);
    };
  }, [selectedTicket]);

  const handleAssignToMe = async (ticketId) => {
    try {
      await liveChatApi.assignConversation(ticketId);
      showNotification(`Ticket #${ticketId} assigned to you.`);
      onRefresh();
      if (selectedTicket?.id === ticketId) {
        setSelectedTicket((prev) => ({
          ...prev,
          status: "ASSIGNED",
          assignedAgentName: currentUser?.name || "Staff Admin",
        }));
      }
    } catch {
      showNotification("Failed to assign ticket", true);
    }
  };

  const handleSendReply = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!adminReplyText.trim() || !selectedTicket || sendingReply) return;
    try {
      setSendingReply(true);
      const sent = await liveChatApi.sendMessage(selectedTicket.id, {
        message: adminReplyText.trim(),
        messageType: "TEXT",
      });
      setTicketMessages((prev) =>
        sent?.id && prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]
      );
      setAdminReplyText("");
      showNotification("Staff reply dispatched to user!");
    } catch (err) {
      showNotification("Failed to send message: " + (err.response?.data?.message || err.message), true);
    } finally {
      setSendingReply(false);
    }
  };

  const handleCloseTicket = async (ticketId) => {
    try {
      await liveChatApi.closeConversation(ticketId);
      showNotification(`Ticket #${ticketId} resolved and closed.`);
      onRefresh();
      if (selectedTicket?.id === ticketId) {
        setSelectedTicket((prev) => ({ ...prev, status: "CLOSED" }));
      }
    } catch {
      showNotification("Failed to close ticket", true);
    }
  };

  const filteredQueue = supportQueue.filter((t) => {
    if (statusFilter === "ALL") return true;
    return t.status === statusFilter;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-heading text-xl font-extrabold text-[#0A0E1A] flex items-center gap-2.5">
            <LifeBuoy size={22} className="text-[#E5322D]" /> Live Support &amp; Moderation Desk
          </h2>
          <p className="text-xs text-[#5A6478] mt-0.5">
            Real-time incoming support tickets from live coding contests, code judge evaluation, and user queries.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs font-bold text-[#0A0E1A] hover:bg-gray-50 transition shadow-2xs"
        >
          <RefreshCw size={14} className="text-[#059669]" /> Refresh Queue
        </button>
      </div>

      {/* 2-Columns Desk Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[600px]">
        {/* Left: Queue List (5 cols) */}
        <div className="lg:col-span-5 rounded-2xl border border-gray-200 bg-white p-5 flex flex-col space-y-4 shadow-xs overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#5A6478]">
              Active Tickets Queue ({supportQueue.length})
            </span>
            <div className="flex gap-1 text-[10px] font-bold">
              {["ALL", "WAITING", "ASSIGNED", "CLOSED"].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className={`rounded-lg px-2 py-0.5 uppercase transition border ${
                    statusFilter === s
                      ? "bg-[#E5322D] border-[#E5322D] text-white"
                      : "bg-[#F8FAFC] border-gray-200 text-[#5A6478] hover:text-[#0A0E1A]"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto space-y-3 pr-1">
            {filteredQueue.length === 0 ? (
              <div className="py-20 text-center text-xs text-[#5A6478]">
                <CheckCircle2 size={36} className="mx-auto mb-2 text-[#059669]" />
                No tickets matching current filter. All users are assisted!
              </div>
            ) : (
              filteredQueue.map((t) => (
                <div
                  key={t.id}
                  onClick={() => handleSelectTicket(t)}
                  className={`rounded-xl border p-4 cursor-pointer transition ${
                    selectedTicket?.id === t.id
                      ? "border-[#E5322D] bg-[#FEF2F2]/60 shadow-2xs"
                      : "border-gray-200 bg-[#F8FAFC] hover:border-gray-300"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-xs text-[#E5322D]">#{t.id}</span>
                      <span className="font-bold text-xs text-[#0A0E1A] truncate max-w-[150px]">
                        {t.requesterName || "User #" + t.requesterUserId}
                      </span>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase border ${
                        t.status === "WAITING"
                          ? "bg-amber-50 text-amber-800 border-amber-200"
                          : t.status === "ASSIGNED"
                          ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                          : "bg-gray-100 text-[#5A6478] border-gray-200"
                      }`}
                    >
                      {t.status}
                    </span>
                  </div>

                  <p className="text-xs text-[#0A0E1A] line-clamp-2 leading-relaxed mb-3">
                    {t.summary || t.category}
                  </p>

                  <div className="flex items-center justify-between text-[10px] text-[#5A6478] border-t border-gray-200 pt-2">
                    <span className="font-bold uppercase">{t.category}</span>
                    <span className="font-mono">{t.priority} priority</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right: Response Console (7 cols) */}
        <div className="lg:col-span-7 rounded-2xl border border-gray-200 bg-white flex flex-col shadow-xs overflow-hidden">
          {selectedTicket ? (
            <div className="flex flex-1 flex-col overflow-hidden">
              {/* Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 bg-white px-6 py-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h3 className="font-heading text-sm font-extrabold text-[#0A0E1A]">
                      Ticket #{selectedTicket.id} • {selectedTicket.requesterName}
                    </h3>
                    <span className="rounded bg-[#FEF2F2] border border-[#FECACA] px-2 py-0.5 text-[9px] font-bold uppercase text-[#B91C1C]">
                      {selectedTicket.category}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#5A6478] mt-0.5">
                    Assigned Agent: <strong className="text-[#0A0E1A]">{selectedTicket.assignedAgentName || "Unassigned"}</strong>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {selectedTicket.status === "WAITING" && (
                    <button
                      type="button"
                      onClick={() => handleAssignToMe(selectedTicket.id)}
                      className="rounded-xl bg-[#E5322D] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#D32F2F] transition"
                    >
                      Assign to Me
                    </button>
                  )}
                  {selectedTicket.status !== "CLOSED" && (
                    <button
                      type="button"
                      onClick={() => handleCloseTicket(selectedTicket.id)}
                      className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-1.5 text-xs font-bold text-[#B91C1C] hover:bg-[#FEE2E2] transition"
                    >
                      Resolve &amp; Close
                    </button>
                  )}
                </div>
              </div>

              {/* Messages Thread */}
              <div className="flex-1 overflow-y-auto p-6 space-y-3.5 bg-[#F8FAFC]">
                {ticketMessages.length === 0 ? (
                  <div className="py-16 text-center text-xs text-[#5A6478]">
                    No messages in this ticket yet.
                  </div>
                ) : (
                  ticketMessages.map((m) => {
                    const isStaff = m.senderType === "AGENT";
                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col ${isStaff ? "items-end" : "items-start"}`}
                      >
                        <span className="text-[10px] text-[#5A6478] mb-1 px-1">
                          {isStaff ? "Staff Moderator" : m.senderName || "User"}
                        </span>
                        <div
                          className={`max-w-[85%] rounded-2xl p-4 text-xs leading-relaxed ${
                            isStaff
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

              {/* Reply Bar */}
              {selectedTicket.status === "CLOSED" ? (
                <div className="border-t border-gray-200 bg-white p-4 text-center text-xs text-[#5A6478]">
                  This support ticket is resolved and closed.
                </div>
              ) : (
                <form
                  onSubmit={handleSendReply}
                  className="border-t border-gray-200 bg-white p-4 flex items-center gap-3"
                >
                  <input
                    type="text"
                    placeholder="Type official staff response to the user..."
                    value={adminReplyText}
                    onChange={(e) => setAdminReplyText(e.target.value)}
                    className="flex-1 rounded-xl border border-gray-200 bg-[#F8FAFC] px-4 py-2.5 text-xs text-[#0A0E1A] placeholder-[#5A6478] focus:border-[#E5322D] focus:bg-white focus:outline-none transition"
                  />
                  <button
                    type="submit"
                    disabled={!adminReplyText.trim() || sendingReply}
                    className="flex h-10 items-center gap-2 rounded-xl bg-[#E5322D] px-5 text-xs font-bold text-white hover:bg-[#D32F2F] disabled:opacity-40 transition shadow-xs"
                  >
                    <Send size={15} /> Send Reply
                  </button>
                </form>
              )}
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-[#5A6478]">
              <MessageSquare size={42} className="text-gray-300 mb-3" />
              <h4 className="font-heading text-base font-extrabold text-[#0A0E1A]">Select a Ticket from the Queue</h4>
              <p className="text-xs max-w-sm mt-1 leading-relaxed">
                Click any incoming user support ticket on the left to read their inquiry, assign moderator, and reply directly.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
