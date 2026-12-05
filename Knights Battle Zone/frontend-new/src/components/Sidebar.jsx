import { useState } from "react";
import { NavLink, Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Code2,
  Trophy,
  Gamepad2,
  Medal,
  ChevronRight,
  ShieldCheck,
  UserCheck,
  HelpCircle,
  Users,
  Briefcase,
  ShieldAlert,
  LogIn,
  X,
  Video,
  FileText,
  FileCheck,
  GraduationCap,
  GitPullRequest,
  Bot,
  LogOut,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { KnightLogo } from "./svg";

// Regular Candidate & Student Navigation (Preserved Structure)
const candidateNavigation = [
  {
    label: "OVERVIEW",
    items: [
      { name: "Dashboard", path: "/dashboard", icon: LayoutDashboard, accent: "#DC2626" },
    ],
  },
  {
    label: "COMPETE",
    items: [
      { name: "Problems", path: "/problems", icon: Code2, accent: "#2980B9" },
      { name: "Contests", path: "/contests", icon: Trophy, accent: "#E67E22" },
      { name: "Arena", path: "/arena", icon: Gamepad2, accent: "#DC2626" },
      { name: "Leaderboard", path: "/leaderboard", icon: Medal, accent: "#27AE60" },
      { name: "Inter-College", path: "/inter-college", icon: GraduationCap, accent: "#8E44AD" },
    ],
  },
  {
    label: "COMMUNITY & PRACTICE",
    items: [
      { name: "AI & Live Chat", path: "/chat", icon: Bot, accent: "#1ABC9C" },
      { name: "Quizzes", path: "/quizzes", icon: HelpCircle, accent: "#8E44AD" },
      { name: "Clubs & Guilds", path: "/clubs", icon: Users, accent: "#2980B9" },
      { name: "Squads & Teams", path: "/teams", icon: ShieldCheck, accent: "#2563EB" },
      { name: "Contributions", path: "/contributions", icon: GitPullRequest, accent: "#2C3E50" },
    ],
  },
  {
    label: "CAREER & PREPARATION",
    items: [
      { name: "Careers & Jobs", path: "/jobs", icon: Briefcase, accent: "#27AE60" },
      { name: "Mock Interviews", path: "/mock-interviews", icon: Video, accent: "#9B59B6" },
      { name: "Resume Builder", path: "/resume-builder", icon: FileText, accent: "#34495E" },
      { name: "ATS Resume Audit", path: "/resume-strength", icon: FileCheck, accent: "#0F766E" },
      { name: "Knight Profile", path: "/profile", icon: UserCheck, accent: "#2C3E50" },
    ],
  },
];

const Sidebar = ({ mobileOpen = false, onClose = () => {} }) => {
  const [isHovered, setIsHovered] = useState(false);
  const { user, role, isAdmin, isAuthenticated, logout } = useAuth();
  const location = useLocation();

  const navGroups = isAdmin
    ? [
        ...candidateNavigation,
        {
          label: "ADMINISTRATION",
          items: [
            {
              name: "Admin Console",
              path: "/admin",
              icon: ShieldAlert,
              isAdminOnly: true,
              accent: "#DC2626",
            },
          ],
        },
      ]
    : candidateNavigation;

  const isItemActive = (itemPath) => {
    const cur = location.pathname;
    if (itemPath === "/admin") {
      return cur === "/admin" || cur.startsWith("/admin/");
    }
    if (cur === itemPath) return true;
    if (itemPath !== "/dashboard" && cur.startsWith(itemPath)) {
      return true;
    }
    return false;
  };

  return (
    <>
      {/* ==================== MOBILE BACKDROP ==================== */}
      {mobileOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-50 bg-[#0A0E1A]/40 backdrop-blur-xs transition-opacity lg:hidden"
          aria-hidden="true"
        />
      )}

      {/* ==================== MOBILE SLIDE-OUT DRAWER (< lg) ==================== */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 max-w-[82vw] flex-col border-r border-[#E5E7EB] bg-white text-[#0A0E1A] shadow-2xl transition-transform duration-300 ease-in-out lg:hidden ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Mobile Brand Header */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#E5E7EB] bg-[#F8FAFC] px-4">
          <Link to="/" onClick={onClose} className="flex items-center gap-2.5">
            <KnightLogo className="h-8 w-8" animated />
            <div>
              <p className="font-heading text-sm font-black tracking-tight text-[#0A0E1A]">
                KNIGHT<span className="text-[#E5322D]">ZONE</span>
              </p>
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5A6478]">
                Think. Solve. Compete.
              </p>
            </div>
          </Link>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#E5E7EB] bg-white text-[#5A6478] transition hover:bg-[#F4F5F8] hover:text-[#0A0E1A]"
          >
            <X size={18} />
          </button>
        </div>

        {/* Mobile Navigation Links */}
        <nav className="flex-1 overflow-y-auto overflow-x-hidden py-3 px-3 no-scrollbar">
          <div className="space-y-4">
            {navGroups.map((group) => (
              <div key={group.label}>
                <p
                  className={`px-3 text-[10px] font-mono font-bold uppercase tracking-[0.16em] whitespace-nowrap ${
                    group.label === "ADMINISTRATION"
                      ? "text-[#E5322D]"
                      : "text-[#64748B]"
                  }`}
                >
                  {group.label}
                </p>

                <div className="mt-1.5 space-y-1">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = isItemActive(item.path);
                    const isAdminItem = item.isAdminOnly;

                    return (
                      <NavLink
                        key={item.name}
                        to={item.path}
                        onClick={onClose}
                        className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2 text-xs font-semibold transition-all duration-150 ${
                          active
                            ? "bg-[#FEF2F2] text-[#E5322D] border border-[#FECACA] shadow-2xs"
                            : "text-[#5A6478] hover:bg-[#F4F5F8] hover:text-[#0A0E1A] border border-transparent"
                        }`}
                      >
                        <span
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                          style={{
                            backgroundColor: active ? "#E5322D" : `${item.accent}12`,
                            color: active ? "#FFFFFF" : item.accent,
                          }}
                        >
                          <Icon size={15} />
                        </span>
                        <span className="flex-1 truncate">{item.name}</span>
                        {isAdminItem && (
                          <span className="text-[9px] font-mono font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]">
                            Admin
                          </span>
                        )}
                        <ChevronRight
                          size={14}
                          className={active ? "text-[#E5322D]" : "text-[#94A3B8] opacity-60"}
                        />
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </nav>

        {/* Mobile User Profile / Sign In Footer */}
        <div className="border-t border-[#E5E7EB] bg-[#F8FAFC] p-3">
          {isAuthenticated ? (
            <div className="space-y-2">
              <div className="flex items-center gap-3 rounded-xl border border-[#E5E7EB] bg-white p-2.5 shadow-2xs">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E5322D] text-xs font-black text-white">
                  {(user?.name || user?.email || "U").charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-[#0A0E1A]">
                    {user?.name || user?.email?.split("@")[0]}
                  </p>
                  <span
                    className={`inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded mt-0.5 border ${
                      isAdmin
                        ? "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
                        : "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                    }`}
                  >
                    {isAdmin ? <ShieldCheck size={10} /> : <UserCheck size={10} />}
                    {isAdmin ? "ADMINISTRATOR" : role}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  logout();
                  onClose();
                }}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] py-2 text-xs font-semibold text-[#B91C1C] transition hover:bg-[#FEE2E2]"
              >
                <LogOut size={14} />
                Logout
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              onClick={onClose}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#E5322D] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-sm transition hover:bg-[#D32F2F] w-full"
            >
              <LogIn size={15} />
              Sign In to Battle
            </Link>
          )}
        </div>
      </aside>

      {/* ==================== DESKTOP COLLAPSIBLE SIDEBAR (lg+) ==================== */}
      <aside
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className={`fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-[#E5E7EB] bg-white text-[#0A0E1A] transition-all duration-200 ease-out lg:flex overflow-hidden ${
          isHovered ? "w-64 shadow-xl" : "w-[72px] shadow-2xs"
        }`}
      >
        {/* Brand Header */}
        <Link
          to="/"
          className={`flex h-16 shrink-0 items-center border-b border-[#E5E7EB] transition-all duration-200 ${
            isHovered ? "gap-3 px-4" : "justify-center px-2"
          }`}
        >
          <div className="shrink-0">
            <KnightLogo
              className="h-9 w-9 transition-transform duration-200 hover:scale-105"
              animated
            />
          </div>

          {isHovered && (
            <div className="overflow-hidden whitespace-nowrap">
              <p className="font-heading text-base font-black tracking-tight text-[#0A0E1A]">
                KNIGHT<span className="text-[#E5322D]">ZONE</span>
              </p>
              <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#5A6478]">
                Think. Solve. Compete.
              </p>
            </div>
          )}
        </Link>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto overflow-x-hidden py-3 px-2 no-scrollbar">
          <div className="space-y-4">
            {navGroups.map((group) => (
              <div key={group.label}>
                {isHovered ? (
                  <p
                    className={`px-3 text-[10px] font-mono font-bold uppercase tracking-[0.16em] whitespace-nowrap ${
                      group.label === "ADMINISTRATION"
                        ? "text-[#E5322D]"
                        : "text-[#64748B]"
                    }`}
                  >
                    {group.label}
                  </p>
                ) : (
                  <div className="mx-auto my-1.5 h-px w-8 bg-[#E5E7EB]" />
                )}

                <div className="mt-1.5 space-y-1">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = isItemActive(item.path);
                    const isAdminItem = item.isAdminOnly;

                    return (
                      <NavLink
                        key={item.name}
                        to={item.path}
                        title={!isHovered ? item.name : undefined}
                        className={`flex items-center rounded-xl text-xs font-semibold transition-all duration-150 ${
                          isHovered
                            ? `gap-3 px-3 py-2 ${
                                active
                                  ? "bg-[#FEF2F2] text-[#E5322D] border border-[#FECACA] shadow-2xs"
                                  : "text-[#5A6478] hover:bg-[#F4F5F8] hover:text-[#0A0E1A] border border-transparent"
                              }`
                            : `h-11 w-11 justify-center mx-auto ${
                                active
                                  ? "bg-[#FEF2F2] text-[#E5322D] border border-[#FECACA] shadow-2xs"
                                  : "text-[#5A6478] hover:bg-[#F4F5F8] hover:text-[#0A0E1A] border border-transparent"
                              }`
                        }`}
                      >
                        <span
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors"
                          style={{
                            backgroundColor: active ? "#E5322D" : `${item.accent}14`,
                            color: active ? "#FFFFFF" : item.accent,
                          }}
                        >
                          <Icon size={16} />
                        </span>
                        {isHovered && (
                          <div className="flex-1 flex items-center justify-between min-w-0">
                            <span className="truncate">{item.name}</span>
                            {isAdminItem && (
                              <span className="text-[9px] font-mono font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA] ml-1.5 shrink-0">
                                Admin
                              </span>
                            )}
                          </div>
                        )}
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </nav>

        {/* Desktop User Status Card */}
        {isAuthenticated ? (
          <div className="border-t border-[#E5E7EB] bg-[#F8FAFC] p-2">
            {isHovered ? (
              <div className="space-y-2">
                <Link
                  to="/profile"
                  className="flex items-center gap-3 rounded-xl border border-[#E5E7EB] bg-white p-2.5 shadow-2xs transition hover:border-[#E5322D]"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E5322D] text-xs font-black text-white">
                    {(user?.name || user?.email || "U").charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1 overflow-hidden whitespace-nowrap">
                    <p className="truncate text-xs font-bold text-[#0A0E1A]">
                      {user?.name || user?.email?.split("@")[0]}
                    </p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span
                        className={`inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border ${
                          isAdmin
                            ? "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
                            : "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                        }`}
                      >
                        {isAdmin ? <ShieldCheck size={10} /> : <UserCheck size={10} />}
                        {isAdmin ? "ADMINISTRATOR" : role}
                      </span>
                    </div>
                  </div>
                </Link>
              </div>
            ) : (
              <div className="flex flex-col items-center">
                <Link
                  to="/profile"
                  title={`${user?.name || "Knight"} (${isAdmin ? "ADMIN" : role})`}
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E5322D] text-xs font-black text-white transition hover:bg-[#D32F2F] shadow-sm"
                >
                  {(user?.name || user?.email || "U").charAt(0).toUpperCase()}
                </Link>
              </div>
            )}
          </div>
        ) : (
          <div className="border-t border-[#E5E7EB] bg-[#F8FAFC] p-2">
            {isHovered ? (
              <Link
                to="/login"
                className="flex items-center justify-center gap-2 rounded-xl bg-[#E5322D] px-3 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-[#D32F2F] shadow-sm"
              >
                <LogIn size={14} />
                Sign In to Battle
              </Link>
            ) : (
              <Link
                to="/login"
                title="Sign In"
                className="flex h-11 w-11 items-center justify-center mx-auto rounded-xl bg-[#E5322D] text-white transition hover:bg-[#D32F2F] shadow-sm"
              >
                <LogIn size={16} />
              </Link>
            )}
          </div>
        )}
      </aside>
    </>
  );
};

export default Sidebar;
