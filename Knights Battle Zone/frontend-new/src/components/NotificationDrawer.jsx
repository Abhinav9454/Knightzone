import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  X,
  CheckCheck,
  Swords,
  Trophy,
  Flame,
  TrendingUp,
  ShieldCheck,
  Clock,
  ExternalLink,
} from "lucide-react";
import { notificationsApi } from "../services/api";
import { useAuth } from "../context/AuthContext";

function resolveNotificationTarget(type = "") {
  const upper = String(type || "").toUpperCase();
  if (upper.includes("DUEL") || upper.includes("MATCH")) {
    return { actionUrl: "/arena", actionLabel: "Open Arena" };
  }
  if (upper.includes("CONTEST") || upper.includes("PROCTOR")) {
    return { actionUrl: "/contests", actionLabel: "View Contests" };
  }
  if (upper.includes("RATING") || upper.includes("LEADERBOARD") || upper.includes("RANK")) {
    return { actionUrl: "/leaderboard", actionLabel: "View Standings" };
  }
  if (upper.includes("JOB") || upper.includes("PLACEMENT") || upper.includes("APPLICATION")) {
    return { actionUrl: "/jobs", actionLabel: "Open Placement Hub" };
  }
  if (upper.includes("BADGE") || upper.includes("ACHIEVEMENT")) {
    return { actionUrl: "/profile", actionLabel: "View Profile" };
  }
  return { actionUrl: "/dashboard", actionLabel: "View Details" };
}

export default function NotificationDrawer({ isOpen, onClose, onUnreadCountChange }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [filter, setFilter] = useState("ALL");

  useEffect(() => {
    if (!user?.id) {
      return;
    }
    let active = true;
    notificationsApi
      .getNotifications(user.id)
      .then((data) => {
        if (!active) return;
        const rows = Array.isArray(data) ? data : [];
        const mapped = rows.map((n) => {
          const target = resolveNotificationTarget(n.type);
          return {
            id: "backend-" + n.id,
            rawId: n.id,
            type: n.type || "SYSTEM_ALERT",
            title: n.title || "Knightzone System Alert",
            message: n.message || n.content || "Notification update",
            timestamp: n.createdAt
              ? new Date(n.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
              : "Recent",
            read: Boolean(n.isRead ?? n.read),
            actionUrl: n.actionUrl || target.actionUrl,
            actionLabel: n.actionLabel || target.actionLabel,
            badgeColor: "text-[#B91C1C] bg-[#FEF2F2] border-[#FECACA]",
          };
        });
        setNotifications(mapped);
        onUnreadCountChange?.(mapped.filter((item) => !item.read).length);
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, [user?.id, isOpen, onUnreadCountChange]);

  const visibleNotifications = user?.id ? notifications : [];
  const unreadCount = visibleNotifications.filter((n) => !n.read).length;

  const markAllAsRead = async () => {
    const previous = notifications;
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    onUnreadCountChange?.(0);
    if (user?.id) {
      try {
        await notificationsApi.markRead(null, user.id);
        window.dispatchEvent(new CustomEvent("kbz:notifications-updated"));
      } catch {
        setNotifications(previous);
        onUnreadCountChange?.(previous.filter((n) => !n.read).length);
      }
    }
  };

  const markAsRead = async (itemOrId) => {
    const targetId = typeof itemOrId === "object" ? itemOrId.id : itemOrId;
    const rawId = typeof itemOrId === "object" ? itemOrId.rawId : null;
    const existing = notifications.find((n) => n.id === targetId);
    if (!existing || existing.read) return;

    const updated = notifications.map((n) => (n.id === targetId ? { ...n, read: true } : n));
    setNotifications(updated);
    onUnreadCountChange?.(updated.filter((n) => !n.read).length);

    if (user?.id && rawId != null) {
      try {
        await notificationsApi.markRead(rawId, user.id);
        window.dispatchEvent(new CustomEvent("kbz:notifications-updated"));
      } catch {
        setNotifications(notifications);
        onUnreadCountChange?.(notifications.filter((n) => !n.read).length);
      }
    }
  };

  const filtered = visibleNotifications.filter((n) => {
    if (filter === "ALL") return true;
    if (filter === "UNREAD") return !n.read;
    if (filter === "DUELS") return n.type === "DUEL_INVITE";
    if (filter === "CONTESTS") return n.type === "CONTEST_ALERT";
    return true;
  });

  const getIcon = (type) => {
    switch (type) {
      case "DUEL_INVITE":
        return <Swords size={16} className="text-[#D97706]" />;
      case "CONTEST_ALERT":
        return <Trophy size={16} className="text-[#059669]" />;
      case "STREAK_WARNING":
        return <Flame size={16} className="text-[#E5322D]" />;
      case "RATING_UPDATE":
        return <TrendingUp size={16} className="text-[#059669]" />;
      case "PROCTORING_AUDIT":
        return <ShieldCheck size={16} className="text-[#2563EB]" />;
      default:
        return <Bell size={16} className="text-[#0A0E1A]" />;
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-[#0A0E1A]/40 backdrop-blur-xs transition-opacity"
      />

      <div className="fixed inset-y-0 right-0 flex max-w-full pl-8">
        <aside
          aria-label="Notification center"
          className="w-screen max-w-[min(420px,calc(100vw-2rem))] border-l border-[#E5E7EB] bg-white text-[#0A0E1A] shadow-2xl flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
            <div className="flex items-center gap-2.5">
              <div className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-[#E5322D]">
                <Bell size={18} />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#E5322D] text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </div>
              <div>
                <h3 className="font-heading text-sm font-bold text-[#0A0E1A]">
                  Notifications Center
                </h3>
                <p className="text-[11px] text-[#5A6478]">
                  {unreadCount > 0 ? `${unreadCount} unread battle alerts` : "All caught up"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllAsRead}
                  className="flex items-center gap-1 text-[11px] font-semibold text-[#E5322D] hover:underline"
                >
                  <CheckCheck size={14} />
                  Mark Read
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#5A6478] hover:bg-[#F4F5F8] hover:text-[#0A0E1A] transition"
                aria-label="Close notifications drawer"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex gap-1.5 border-b border-[#E5E7EB] bg-[#F8FAFC] px-4 py-2.5 overflow-x-auto no-scrollbar">
            {["ALL", "UNREAD", "DUELS", "CONTESTS"].map((t) => (
              <button
                type="button"
                key={t}
                onClick={() => setFilter(t)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold tracking-wide transition shrink-0 ${
                  filter === t
                    ? "bg-[#E5322D] text-white"
                    : "bg-white border border-[#E5E7EB] text-[#5A6478] hover:text-[#0A0E1A]"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {/* Notification List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {filtered.length === 0 ? (
              <div className="py-20 text-center">
                <Bell className="mx-auto text-[#94A3B8]" size={36} />
                <p className="mt-3 font-bold text-[#0A0E1A] text-sm">No notifications found</p>
                <p className="mt-1 text-xs text-[#5A6478]">
                  You have cleared all alerts in this category.
                </p>
              </div>
            ) : (
              filtered.map((item) => (
                <div
                  key={item.id}
                  onClick={() => markAsRead(item)}
                  className={`relative rounded-xl border p-4 transition cursor-pointer ${
                    item.read
                      ? "border-[#E5E7EB] bg-[#F8FAFC]/70 opacity-85 hover:opacity-100"
                      : "border-[#FECACA] bg-white shadow-2xs hover:border-[#E5322D]"
                  }`}
                >
                  {!item.read && (
                    <span className="absolute top-3.5 right-3.5 h-2 w-2 rounded-full bg-[#E5322D]" />
                  )}

                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#F8FAFC]">
                      {getIcon(item.type)}
                    </div>

                    <div className="flex-1 min-w-0 pr-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${item.badgeColor}`}>
                          {item.type.replace("_", " ")}
                        </span>
                        <span className="text-[10px] text-[#5A6478] flex items-center gap-1 font-mono">
                          <Clock size={10} /> {item.timestamp}
                        </span>
                      </div>

                      <h4 className="mt-1.5 text-xs font-bold text-[#0A0E1A] leading-snug">
                        {item.title}
                      </h4>

                      <p className="mt-1 text-xs leading-relaxed text-[#5A6478]">
                        {item.message}
                      </p>

                      {item.actionUrl && (
                        <div className="mt-3">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onClose();
                              navigate(item.actionUrl);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#0A0E1A] hover:border-[#E5322D] hover:bg-[#FEF2F2] hover:text-[#E5322D] transition"
                          >
                            <span>{item.actionLabel}</span>
                            <ExternalLink size={12} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
