import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Menu,
  X,
  LogIn,
  UserPlus,
  LogOut,
  ShieldAlert,
  User as UserIcon,
  LayoutDashboard,
  Code2,
  Trophy,
  Briefcase,
  Bell,
  CheckCheck,
  Sword,
  Sparkles,
  Search,
  LayoutGrid,
  ChevronDown,
  Video,
  FileText,
  FileCheck,
  Bot,
  GraduationCap,
  Users,
  HelpCircle,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { notificationsApi } from "../services/api";
import CommandPalette from "./CommandPalette";

const DROPDOWN_CATEGORIES = [
  {
    name: "DSA Problems",
    desc: "Curated algorithmic tracks & test cases",
    to: "/problems",
    icon: Code2,
    color: "#2980B9",
  },
  {
    name: "1v1 Battle Arena",
    desc: "Live code duels & Elo matchmaking",
    to: "/arena",
    icon: Sword,
    color: "#DC2626",
  },
  {
    name: "Rated Contests",
    desc: "Weekly tournaments & speed sprints",
    to: "/contests",
    icon: Trophy,
    color: "#E67E22",
  },
  {
    name: "Mock Interviews",
    desc: "AI & peer technical interview rounds",
    to: "/mock-interviews",
    icon: Video,
    color: "#9B59B6",
  },
  {
    name: "ATS Resume Builder",
    desc: "Live PDF builder with instant ATS audit",
    to: "/resume-builder",
    icon: FileText,
    color: "#34495E",
  },
  {
    name: "ATS Score Audit",
    desc: "JD matching & keyword diagnostics",
    to: "/resume-strength",
    icon: FileCheck,
    color: "#0F766E",
  },
];

const ALL_TOOLS_GRID = [
  { label: "Dashboard", to: "/dashboard", icon: LayoutDashboard, color: "#DC2626" },
  { label: "Problems", to: "/problems", icon: Code2, color: "#2980B9" },
  { label: "1v1 Arena", to: "/arena", icon: Sword, color: "#DC2626" },
  { label: "Contests", to: "/contests", icon: Trophy, color: "#E67E22" },
  { label: "Quizzes", to: "/quizzes", icon: HelpCircle, color: "#8E44AD" },
  { label: "Interviews", to: "/mock-interviews", icon: Video, color: "#9B59B6" },
  { label: "Resume", to: "/resume-builder", icon: FileText, color: "#34495E" },
  { label: "Clubs", to: "/clubs", icon: Users, color: "#2980B9" },
  { label: "AI Chat", to: "/chat", icon: Bot, color: "#1ABC9C" },
];

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [toolsDropdownOpen, setToolsDropdownOpen] = useState(false);
  const [allToolsOpen, setAllToolsOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);

  const { user, isAdmin, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const notifRef = useRef(null);
  const dropdownRef = useRef(null);
  const gridRef = useRef(null);

  const closeMenu = () => setMenuOpen(false);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    if (isAuthenticated && user?.id) {
      notificationsApi
        .getForUser(user.id)
        .then((data) => {
          if (Array.isArray(data) && data.length > 0) {
            setNotifications(
              data.map((n) => ({
                id: n.id,
                title: n.type || "Knight Notification",
                message: n.message,
                type: n.type || "GENERAL",
                isRead: n.isRead || false,
                path: n.type === "JOB" ? "/jobs" : n.type === "ARENA" ? "/arena" : "/dashboard",
                timeAgo: "Recently",
              }))
            );
          }
        })
        .catch(() => null);
    }
  }, [isAuthenticated, user?.id]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setToolsDropdownOpen(false);
      }
      if (gridRef.current && !gridRef.current.contains(e.target)) {
        setAllToolsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleMarkAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const handleNotificationClick = (notif) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notif.id ? { ...n, isRead: true } : n))
    );
    setNotifOpen(false);
    if (notif.path) navigate(notif.path);
  };

  const getNotifIcon = (type) => {
    switch (type) {
      case "ARENA":
        return <Sword size={14} className="text-[#DC2626]" />;
      case "CONTEST":
        return <Trophy size={14} className="text-[#D97706]" />;
      case "JOB":
        return <Briefcase size={14} className="text-[#2563EB]" />;
      default:
        return <Sparkles size={14} className="text-[#059669]" />;
    }
  };

  return (
    <>
      <CommandPalette isOpen={paletteOpen} onClose={() => setPaletteOpen(false)} />

      <header className="sticky top-0 z-40 h-16 border-b border-gray-100 bg-white/95 backdrop-blur-xl">
        <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-8">
          {/* Left: Clean Wordmark + Desktop Category Links */}
          <div className="flex items-center gap-8">
            <Link
              to="/"
              onClick={closeMenu}
              className="flex items-center gap-2 shrink-0"
            >
              <span className="font-heading text-2xl sm:text-3xl font-black tracking-tight text-[#0A0E1A]">
                KNIGHT<span className="text-[#E5322D]">ZONE</span>
              </span>
            </Link>

            <div className="hidden md:flex items-center gap-1">
              <Link
                to="/problems"
                className="rounded-lg px-3 py-2 text-sm font-medium text-[#5A6478] transition hover:bg-[#F4F5F8] hover:text-[#0A0E1A]"
              >
                Problems
              </Link>
              <Link
                to="/arena"
                className="rounded-lg px-3 py-2 text-sm font-medium text-[#5A6478] transition hover:bg-[#F4F5F8] hover:text-[#0A0E1A]"
              >
                1v1 Arena
              </Link>
              <Link
                to="/contests"
                className="rounded-lg px-3 py-2 text-sm font-medium text-[#5A6478] transition hover:bg-[#F4F5F8] hover:text-[#0A0E1A]"
              >
                Contests
              </Link>

              {/* Bounded Workspace Dropdown */}
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setToolsDropdownOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium text-[#5A6478] transition hover:bg-[#F4F5F8] hover:text-[#0A0E1A]"
                  aria-expanded={toolsDropdownOpen}
                >
                  <span>Workspaces</span>
                  <ChevronDown
                    size={14}
                    className={`transition-transform ${toolsDropdownOpen ? "rotate-180" : ""}`}
                  />
                </button>

                {toolsDropdownOpen && (
                  <div className="absolute left-0 top-full mt-2 w-[min(460px,calc(100vw-2rem))] rounded-2xl border border-[#E5E7EB] bg-white p-3 shadow-xl z-50">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {DROPDOWN_CATEGORIES.map((item) => {
                        const Icon = item.icon;
                        return (
                          <Link
                            key={item.name}
                            to={item.to}
                            onClick={() => setToolsDropdownOpen(false)}
                            className="flex items-start gap-3 rounded-xl p-2.5 transition hover:bg-[#F8FAFC]"
                          >
                            <span
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                              style={{ backgroundColor: `${item.color}14`, color: item.color }}
                            >
                              <Icon size={16} />
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#0A0E1A]">
                                {item.name}
                              </p>
                              <p className="text-[11px] text-[#5A6478] line-clamp-1">
                                {item.desc}
                              </p>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <Link
                to="/leaderboard"
                className="rounded-lg px-3 py-2 text-sm font-medium text-[#5A6478] transition hover:bg-[#F4F5F8] hover:text-[#0A0E1A]"
              >
                Leaderboard
              </Link>
            </div>
          </div>

          {/* Right: Pill Search + All-Tools 3x3 Grid + Auth + Mobile Hamburger */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            {/* Pill Search Trigger */}
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hidden sm:inline-flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 py-1.5 text-xs font-medium text-[#5A6478] transition hover:border-[#E5322D] hover:bg-white hover:text-[#0A0E1A]"
              title="Search tools (Ctrl + K)"
            >
              <Search size={14} className="text-[#E5322D]" />
              <span>Search tools</span>
              <kbd className="hidden lg:inline-block rounded-full border border-[#E5E7EB] bg-white px-2 py-0.5 text-[10px] font-mono font-semibold text-[#5A6478]">
                Ctrl+K
              </kbd>
            </button>

            {/* All-Tools 3x3 Grid Switcher */}
            <div className="relative hidden sm:block" ref={gridRef}>
              <button
                type="button"
                onClick={() => setAllToolsOpen((prev) => !prev)}
                aria-label="All tools"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#5A6478] transition hover:border-[#CBD5E1] hover:text-[#0A0E1A]"
                title="All Knightzone Tools"
              >
                <LayoutGrid size={16} />
              </button>

              {allToolsOpen && (
                <div className="absolute right-0 top-full mt-2 w-[min(300px,calc(100vw-2rem))] rounded-2xl border border-[#E5E7EB] bg-white p-3 shadow-xl z-50">
                  <p className="px-1.5 pb-2 text-[11px] font-mono font-bold uppercase tracking-wider text-[#5A6478]">
                    All Workspaces
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {ALL_TOOLS_GRID.map((tool) => {
                      const Icon = tool.icon;
                      return (
                        <Link
                          key={tool.label}
                          to={tool.to}
                          onClick={() => setAllToolsOpen(false)}
                          className="flex flex-col items-center justify-center gap-1.5 rounded-xl p-2.5 text-center transition hover:bg-[#F4F5F8]"
                        >
                          <span
                            className="flex h-8 w-8 items-center justify-center rounded-lg"
                            style={{ backgroundColor: `${tool.color}14`, color: tool.color }}
                          >
                            <Icon size={16} />
                          </span>
                          <span className="text-[11px] font-medium text-[#0A0E1A]">
                            {tool.label}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {isAuthenticated ? (
              <div className="hidden md:flex items-center gap-2">
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0A0E1A] transition hover:border-[#E5322D] hover:text-[#E5322D]"
                >
                  <LayoutDashboard size={14} />
                  Dashboard
                </Link>

                {/* Notification Bell */}
                <div className="relative" ref={notifRef}>
                  <button
                    type="button"
                    onClick={() => setNotifOpen((prev) => !prev)}
                    aria-label="Notifications"
                    className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#5A6478] transition hover:text-[#0A0E1A]"
                  >
                    <Bell size={16} />
                    {unreadCount > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#E5322D] text-[9px] font-bold text-white">
                        {unreadCount}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <div className="absolute right-0 mt-2 w-[min(360px,calc(100vw-2rem))] rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-xl z-50">
                      <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB] mb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#0A0E1A]">
                            Notifications
                          </span>
                          {unreadCount > 0 && (
                            <span className="rounded-full bg-[#FEF2F2] border border-[#FECACA] px-2 py-0.5 text-[10px] font-semibold text-[#E5322D]">
                              {unreadCount} new
                            </span>
                          )}
                        </div>
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={handleMarkAllRead}
                            className="text-[11px] font-semibold text-[#E5322D] hover:underline inline-flex items-center gap-1"
                          >
                            <CheckCheck size={12} /> Mark all read
                          </button>
                        )}
                      </div>

                      <div className="max-h-72 overflow-y-auto space-y-2 py-1">
                        {notifications.map((notif) => (
                          <button
                            type="button"
                            key={notif.id}
                            onClick={() => handleNotificationClick(notif)}
                            className={`flex w-full items-start gap-3 p-2.5 rounded-xl text-left transition border ${
                              notif.isRead
                                ? "bg-white border-[#E5E7EB] text-[#5A6478]"
                                : "bg-[#FEF2F2]/60 border-[#FECACA] text-[#0A0E1A]"
                            }`}
                          >
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F8FAFC] border border-[#E5E7EB]">
                              {getNotifIcon(notif.type)}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <h4 className="text-xs font-semibold text-[#0A0E1A] truncate">
                                  {notif.title}
                                </h4>
                                <span className="text-[10px] text-[#5A6478] shrink-0 font-mono">
                                  {notif.timeAgo}
                                </span>
                              </div>
                              <p className="text-[11px] text-[#5A6478] line-clamp-2 mt-0.5">
                                {notif.message}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <Link
                  to="/profile"
                  className="inline-flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-semibold text-[#0A0E1A] hover:border-[#CBD5E1]"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#E5322D] text-[11px] font-bold text-white">
                    {(user?.name || user?.email || "K").charAt(0).toUpperCase()}
                  </span>
                  <span className="max-w-[90px] truncate">
                    {user?.name || user?.email?.split("@")[0]}
                  </span>
                </Link>

                <button
                  type="button"
                  onClick={logout}
                  className="inline-flex items-center gap-1 rounded-full border border-[#FECACA] bg-[#FEF2F2] px-3 py-1.5 text-xs font-semibold text-[#B91C1C] transition hover:bg-[#FEE2E2]"
                >
                  <LogOut size={13} />
                  Logout
                </button>
              </div>
            ) : (
              <div className="hidden md:flex items-center gap-2">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-[#5A6478] transition hover:bg-[#F4F5F8] hover:text-[#0A0E1A]"
                >
                  <LogIn size={14} />
                  Log in
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#E5322D] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#D32F2F]"
                >
                  Get started
                  <UserPlus size={14} />
                </Link>
              </div>
            )}

            {/* Mobile Hamburger (48px x 48px touch target) */}
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#E5E7EB] bg-white text-[#0A0E1A] transition hover:bg-[#F4F5F8] md:hidden"
            >
              <Menu size={20} />
            </button>
          </div>
        </nav>
      </header>

      {/* Mobile Slide-In Right Drawer (max-w-[82vw]) */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            onClick={closeMenu}
            className="fixed inset-0 bg-[#0A0E1A]/40 backdrop-blur-xs"
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 right-0 flex w-80 max-w-[82vw] flex-col border-l border-[#E5E7EB] bg-white shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-[#E5E7EB] px-4">
              <span className="font-heading text-lg font-black tracking-tight text-[#0A0E1A]">
                KNIGHT<span className="text-[#E5322D]">ZONE</span>
              </span>
              <button
                type="button"
                onClick={closeMenu}
                aria-label="Close menu"
                className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#E5E7EB] text-[#5A6478] hover:text-[#0A0E1A]"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              <button
                type="button"
                onClick={() => {
                  closeMenu();
                  setPaletteOpen(true);
                }}
                className="flex min-h-[48px] w-full items-center gap-3 rounded-full border border-[#E5E7EB] bg-[#F8FAFC] px-4 text-xs font-semibold text-[#5A6478]"
              >
                <Search size={16} className="text-[#E5322D]" />
                <span>Search tools & pages...</span>
              </button>

              <div className="pt-2 space-y-1">
                {[
                  { label: "Dashboard", to: "/dashboard", icon: LayoutDashboard },
                  { label: "DSA Problems", to: "/problems", icon: Code2 },
                  { label: "1v1 Battle Arena", to: "/arena", icon: Sword },
                  { label: "Rated Contests", to: "/contests", icon: Trophy },
                  { label: "Leaderboard", to: "/leaderboard", icon: GraduationCap },
                  { label: "Mock Interviews", to: "/mock-interviews", icon: Video },
                  { label: "ATS Resume Builder", to: "/resume-builder", icon: FileText },
                  { label: "Jobs & Placements", to: "/jobs", icon: Briefcase },
                ].map((link) => {
                  const Icon = link.icon;
                  return (
                    <Link
                      key={link.to}
                      to={link.to}
                      onClick={closeMenu}
                      className="flex min-h-[48px] items-center gap-3 rounded-xl px-3.5 text-sm font-semibold text-[#0A0E1A] hover:bg-[#F4F5F8]"
                    >
                      <Icon size={17} className="text-[#E5322D]" />
                      <span>{link.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-[#E5E7EB] p-4 space-y-2 bg-[#F8FAFC]">
              {isAuthenticated ? (
                <>
                  <Link
                    to="/profile"
                    onClick={closeMenu}
                    className="flex min-h-[48px] items-center gap-3 rounded-xl border border-[#E5E7EB] bg-white px-4 text-xs font-semibold text-[#0A0E1A]"
                  >
                    <UserIcon size={16} className="text-[#E5322D]" />
                    <span>{user?.name || "Knight Profile"}</span>
                    {isAdmin && (
                      <span className="ml-auto inline-flex items-center gap-1 rounded bg-[#FEF2F2] px-2 py-0.5 text-[10px] font-bold text-[#B91C1C]">
                        <ShieldAlert size={11} /> ADMIN
                      </span>
                    )}
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      closeMenu();
                      logout();
                    }}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-xs font-semibold text-[#B91C1C]"
                  >
                    <LogOut size={15} /> Logout
                  </button>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to="/login"
                    onClick={closeMenu}
                    className="flex min-h-[48px] items-center justify-center rounded-xl border border-[#E5E7EB] bg-white text-xs font-semibold text-[#0A0E1A]"
                  >
                    Log in
                  </Link>
                  <Link
                    to="/register"
                    onClick={closeMenu}
                    className="flex min-h-[48px] items-center justify-center rounded-xl bg-[#E5322D] text-xs font-semibold text-white"
                  >
                    Get started
                  </Link>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
