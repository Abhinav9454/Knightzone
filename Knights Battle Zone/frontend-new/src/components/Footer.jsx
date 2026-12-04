import { Link } from "react-router-dom";
import { ArrowUp, ShieldCheck } from "lucide-react";

const CURRENT_YEAR = new Date().getFullYear();

const FOOTER_COLUMNS = [
  {
    title: "Compete",
    links: [
      { label: "1v1 Battle Arena", to: "/arena" },
      { label: "Rated Contests", to: "/contests" },
      { label: "Global Leaderboard", to: "/leaderboard" },
      { label: "Inter-College Clash", to: "/inter-college" },
    ],
  },
  {
    title: "Practice",
    links: [
      { label: "Problem Catalog", to: "/problems" },
      { label: "Technical Quizzes", to: "/quizzes" },
      { label: "Knight Dashboard", to: "/dashboard" },
      { label: "Contributions", to: "/contributions" },
    ],
  },
  {
    title: "Career & AI",
    links: [
      { label: "Mock Interviews", to: "/mock-interviews" },
      { label: "ATS Resume Builder", to: "/resume-builder" },
      { label: "ATS Score Audit", to: "/resume-strength" },
      { label: "Careers & Jobs", to: "/jobs" },
    ],
  },
  {
    title: "Community",
    links: [
      { label: "Clubs & Guilds", to: "/clubs" },
      { label: "Knight AI & Live Chat", to: "/chat" },
      { label: "Verify Certificate", to: "/verify-cert" },
      { label: "Knight Profile", to: "/profile" },
    ],
  },
  {
    title: "Platform",
    links: [
      { label: "Create Account", to: "/register" },
      { label: "Sign In", to: "/login" },
      { label: "Admin Console", to: "/admin" },
      { label: "Platform Home", to: "/" },
    ],
  },
];

export default function Footer() {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer className="bg-[#2D2E37] text-[#D1D5DB] border-t border-white/10">
      <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
        {/* 5-Column Directory Grid */}
        <div className="grid grid-cols-2 gap-8 md:grid-cols-3 lg:grid-cols-5">
          {FOOTER_COLUMNS.map((col) => (
            <div key={col.title}>
              <h4 className="font-heading text-xs font-bold uppercase tracking-wider text-white mb-4">
                {col.title}
              </h4>
              <ul className="space-y-2.5">
                {col.links.map((item) => (
                  <li key={item.label}>
                    <Link
                      to={item.to}
                      className="text-sm text-[#9CA3AF] transition-colors hover:text-white"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Minimal Sub-Bar */}
        <div className="mt-10 flex flex-col gap-4 border-t border-white/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#9CA3AF]">
            <span className="font-heading text-sm font-extrabold tracking-tight text-white">
              KNIGHT<span className="text-[#E5322D]">ZONE</span>
            </span>
            <span className="text-white/20">·</span>
            <span>© {CURRENT_YEAR} Knightzone Workspace. All rights reserved.</span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0]/30 bg-[#059669]/15 px-2.5 py-0.5 text-[11px] font-medium text-[#A7F3D0]">
              <ShieldCheck size={12} />
              Sandboxed Judge
            </span>
          </div>

          <div className="flex items-center gap-3">
            {/* Back to Top Button */}
            <button
              type="button"
              onClick={scrollToTop}
              aria-label="Back to top"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#D1D5DB] transition hover:bg-white/10 hover:text-white"
            >
              <ArrowUp size={14} />
              <span>Top</span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
