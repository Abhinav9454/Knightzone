import { useState, useEffect, useRef, Suspense } from "react";
import { Outlet, Link, NavLink, useLocation } from "react-router-dom";
import {
  Menu,
  Search,
  Bell,
  LayoutGrid,
  LayoutDashboard,
  Code2,
  Swords,
  Trophy,
  UserCheck,
  Video,
  FileText,
  Users,
  Bot,
  HelpCircle,
  Megaphone,
  X,
} from "lucide-react";
import { systemConfigApi, notificationsApi } from "../services/api";
import { useAuth } from "../context/AuthContext";
import Sidebar from "./Sidebar";
import CommandPalette from "./CommandPalette";
import KnightChatWidget from "./KnightChatWidget";
import NotificationDrawer from "./NotificationDrawer";
import ErrorBoundary from "./ErrorBoundary";
import Footer from "./Footer";

const QUICK_GRID_ITEMS = [
  { label: "Dashboard", to: "/dashboard", icon: LayoutDashboard, color: "#DC2626" },
  { label: "Problems", to: "/problems", icon: Code2, color: "#2980B9" },
  { label: "1v1 Arena", to: "/arena", icon: Swords, color: "#DC2626" },
  { label: "Contests", to: "/contests", icon: Trophy, color: "#E67E22" },
  { label: "Quizzes", to: "/quizzes", icon: HelpCircle, color: "#8E44AD" },
  { label: "Interviews", to: "/mock-interviews", icon: Video, color: "#9B59B6" },
  { label: "Resume", to: "/resume-builder", icon: FileText, color: "#34495E" },
  { label: "Clubs", to: "/clubs", icon: Users, color: "#2980B9" },
  { label: "AI Chat", to: "/chat", icon: Bot, color: "#1ABC9C" },
];

const MOBILE_BOTTOM_TABS = [
  { label: "Home", to: "/dashboard", icon: LayoutDashboard },
  { label: "Problems", to: "/problems", icon: Code2 },
  { label: "Arena", to: "/arena", icon: Swords, badge: "LIVE", badgeTone: "emerald" },
  { label: "Contests", to: "/contests", icon: Trophy },
  { label: "Profile", to: "/profile", icon: UserCheck },
];

const AppLayout = () => {
  const { user, isAuthenticated } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toolsGridOpen, setToolsGridOpen] = useState(false);
  const [publicConfig, setPublicConfig] = useState(null);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const gridRef = useRef(null);
  const location = useLocation();

  const closeMenu = () => setMenuOpen(false);

  useEffect(() => {
    if (!isAuthenticated || !user?.id) {
      return;
    }
    let active = true;
    const refreshUnread = () => {
      notificationsApi
        .getUnreadCount(user.id)
        .then((count) => {
          if (active && typeof count === "number") {
            setUnreadCount(Math.max(0, count));
          }
        })
        .catch(() => null);
    };
    refreshUnread();
    window.addEventListener("kbz:notifications-updated", refreshUnread);
    return () => {
      active = false;
      window.removeEventListener("kbz:notifications-updated", refreshUnread);
    };
  }, [isAuthenticated, user?.id, location.pathname]);

  useEffect(() => {
    let active = true;
    systemConfigApi
      .getPublicConfig()
      .then((cfg) => {
        if (active && cfg && typeof cfg === "object") {
          setPublicConfig(cfg);
        }
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, [location.pathname]);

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
    const handleOutside = (e) => {
      if (gridRef.current && !gridRef.current.contains(e.target)) {
        setToolsGridOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const displayUnreadCount = isAuthenticated && user?.id ? unreadCount : 0;

  return (
    <div className="min-h-screen bg-[#F4F5F8] text-[#0A0E1A]">
      {/* Global Command Palette Modal */}
      <CommandPalette isOpen={paletteOpen} onClose={() => setPaletteOpen(false)} />

      {/* Global Notifications Drawer */}
      <NotificationDrawer
        isOpen={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        onUnreadCountChange={setUnreadCount}
      />

      {/* Unified Desktop & Mobile Sidebar (Preserved Structure) */}
      <Sidebar mobileOpen={menuOpen} onClose={closeMenu} />

      {/* Desktop Sticky Top Header Action Bar (lg+) */}
      <div className="hidden lg:flex fixed top-3 right-6 z-30 items-center gap-2">
        <button
          type="button"
          onClick={() => setPaletteOpen(true)}
          className="flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-white/95 px-3.5 py-1.5 text-xs font-medium text-[#5A6478] backdrop-blur-xl transition hover:border-[#E5322D] hover:text-[#0A0E1A] shadow-2xs"
          title="Command Palette (Ctrl + K)"
        >
          <Search size={14} className="text-[#E5322D]" />
          <span>Search tools</span>
          <kbd className="rounded-full border border-[#E5E7EB] bg-[#F8FAFC] px-2 py-0.5 text-[10px] font-mono font-semibold text-[#5A6478]">
            Ctrl+K
          </kbd>
        </button>

        {/* All-Tools 3x3 Grid Button */}
        <div className="relative" ref={gridRef}>
          <button
            type="button"
            onClick={() => setToolsGridOpen((prev) => !prev)}
            aria-label="All workspaces"
            title="All Knightzone Tools"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E5E7EB] bg-white/95 text-[#5A6478] backdrop-blur-xl transition hover:border-[#CBD5E1] hover:text-[#0A0E1A] shadow-2xs"
          >
            <LayoutGrid size={16} />
          </button>

          {toolsGridOpen && (
            <div className="absolute right-0 top-full mt-2 w-[min(300px,calc(100vw-2rem))] rounded-2xl border border-[#E5E7EB] bg-white p-3 shadow-xl z-50">
              <p className="px-1.5 pb-2 text-[11px] font-mono font-bold uppercase tracking-wider text-[#5A6478]">
                Quick Switch
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {QUICK_GRID_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setToolsGridOpen(false)}
                      className="flex flex-col items-center justify-center gap-1.5 rounded-xl p-2.5 text-center transition hover:bg-[#F4F5F8]"
                    >
                      <span
                        className="flex h-8 w-8 items-center justify-center rounded-lg"
                        style={{ backgroundColor: `${item.color}14`, color: item.color }}
                      >
                        <Icon size={16} />
                      </span>
                      <span className="text-[11px] font-medium text-[#0A0E1A]">
                        {item.label}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setNotificationsOpen(true)}
          aria-label="Open notifications center"
          className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#E5E7EB] bg-white/95 text-[#5A6478] backdrop-blur-xl transition hover:border-[#E5322D] hover:text-[#0A0E1A] shadow-2xs"
          title="Battle Alerts & Notifications"
        >
          <Bell size={16} />
          {displayUnreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-[#E5322D] text-[10px] font-bold text-white">
              {displayUnreadCount > 99 ? "99+" : displayUnreadCount}
            </span>
          )}
        </button>
      </div>

      {/* Mobile & Tablet Top Glass Header (< lg) */}
      <header className="fixed inset-x-0 top-0 z-40 flex h-16 items-center justify-between border-b border-gray-100 bg-white/95 px-4 backdrop-blur-xl lg:hidden">
        <Link to="/" className="flex items-center gap-2">
          <span className="font-heading text-xl font-black tracking-tight text-[#0A0E1A]">
            KNIGHT<span className="text-[#E5322D]">ZONE</span>
          </span>
        </Link>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-label="Quick Search (Ctrl + K)"
            className="flex h-12 w-12 items-center justify-center rounded-xl text-[#5A6478] transition hover:bg-[#F4F5F8] hover:text-[#0A0E1A]"
          >
            <Search size={19} />
          </button>

          <button
            type="button"
            onClick={() => setNotificationsOpen(true)}
            aria-label="Notifications"
            className="relative flex h-12 w-12 items-center justify-center rounded-xl text-[#5A6478] transition hover:bg-[#F4F5F8] hover:text-[#0A0E1A]"
          >
            <Bell size={19} />
            {displayUnreadCount > 0 && (
              <span className="absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-[#E5322D]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open navigation menu"
            className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#E5E7EB] bg-white text-[#0A0E1A] transition hover:bg-[#F4F5F8]"
          >
            <Menu size={20} />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex min-h-screen flex-col pt-16 pb-16 sm:pb-0 lg:pl-[72px] lg:pt-0">
        {publicConfig?.maintenanceMode && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-xs font-semibold text-amber-900">
            Platform Maintenance Mode is active. Non-admin actions are temporarily restricted.
          </div>
        )}
        {publicConfig?.announcementBanner && !bannerDismissed && (
          <div className="flex items-center justify-center gap-3 bg-[#FEF2F2] border-b border-[#FECACA] px-4 py-2 text-xs font-medium text-[#991B1B]">
            <Megaphone size={14} className="shrink-0 text-[#E5322D]" />
            <span>{publicConfig.announcementBanner}</span>
            <button
              type="button"
              onClick={() => setBannerDismissed(true)}
              aria-label="Dismiss announcement"
              className="rounded-md p-0.5 hover:bg-white/70"
            >
              <X size={13} />
            </button>
          </div>
        )}
        <div className="flex-1">
          <ErrorBoundary resetKey={location.key || location.pathname}>
            <Suspense
              fallback={
                <div className="min-h-[60vh] flex items-center justify-center bg-[#F4F5F8]">
                  <div className="flex items-center gap-2.5 rounded-xl border border-[#E5E7EB] bg-white px-4 py-2.5 text-xs font-semibold text-[#5A6478] shadow-2xs">
                    <span className="h-3.5 w-3.5 rounded-full border-2 border-[#E5322D] border-t-transparent animate-spin" />
                    Loading view...
                  </div>
                </div>
              }
            >
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </div>
        <Footer />
      </div>

      {/* Mobile Bottom Navigation Bar (< sm) */}
      <nav
        aria-label="Mobile quick navigation"
        className="sm:hidden fixed bottom-0 inset-x-0 z-40 border-t border-gray-200/90 bg-white/95 backdrop-blur-xl pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 items-center">
          {MOBILE_BOTTOM_TABS.map((tab) => {
            const Icon = tab.icon;
            const active =
              location.pathname === tab.to ||
              (tab.to !== "/dashboard" && location.pathname.startsWith(tab.to));

            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 py-1.5 text-[10px] font-semibold transition ${
                  active ? "text-[#E5322D]" : "text-[#5A6478]"
                }`}
              >
                <div className="relative">
                  <Icon size={18} />
                  {tab.badge && (
                    <span
                      className={`absolute -top-1.5 -right-3 rounded-full px-1 text-[8px] font-bold uppercase leading-tight ${
                        tab.badgeTone === "emerald"
                          ? "bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]"
                          : "bg-amber-50 text-[#D97706] border border-amber-200"
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </div>
                <span>{tab.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>

      {/* Global Knight AI & Live Support Chat Widget */}
      <KnightChatWidget />
    </div>
  );
};

export default AppLayout;
