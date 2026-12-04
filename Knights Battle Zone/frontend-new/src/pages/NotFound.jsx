import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Zap, Radio, RotateCcw, Clock } from "lucide-react";
import { KnightLogo } from "../components/svg";

export default function NotFound() {
  const navigate = useNavigate();
  const [teleportCountdown, setTeleportCountdown] = useState(15);
  const [autoRedirectPaused, setAutoRedirectPaused] = useState(false);
  const [pingCount, setPingCount] = useState(0);
  const [currentTime, setCurrentTime] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (autoRedirectPaused || teleportCountdown <= 0) return;
    const timer = setInterval(() => {
      setTeleportCountdown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [autoRedirectPaused, teleportCountdown]);

  useEffect(() => {
    if (!autoRedirectPaused && teleportCountdown === 0) {
      navigate("/dashboard");
    }
  }, [autoRedirectPaused, teleportCountdown, navigate]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
      const key = e.key.toLowerCase();
      if (key === "escape") navigate(-1);
      else if (key === "h") navigate("/dashboard");
      else if (key === "a") navigate("/arena");
      else if (key === "p") navigate("/problems");
      else if (key === " ") {
        e.preventDefault();
        setPingCount((c) => c + 1);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [navigate]);

  return (
    <div className="min-h-screen flex flex-col justify-between bg-[#F4F5F8] text-[#0A0E1A]">
      {/* Sticky Glass Header */}
      <header className="border-b border-gray-100 bg-white/95 backdrop-blur-xl px-4 sm:px-8 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <KnightLogo className="h-8 w-8" />
            <span className="font-heading text-lg font-black tracking-tight text-[#0A0E1A]">
              KNIGHT<span className="text-[#E5322D]">ZONE</span>
            </span>
            <span className="rounded-full border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 text-[10px] font-mono font-bold text-[#B91C1C]">
              404
            </span>
          </Link>

          <div className="flex items-center gap-2.5">
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-1 text-xs font-mono text-[#5A6478]">
              <Clock size={12} />
              {currentTime.toUTCString().slice(17, 25)} UTC
            </span>

            <div className="flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1 text-xs font-mono text-[#065F46]">
              <span>Redirect in {teleportCountdown}s</span>
              <button
                type="button"
                onClick={() => setAutoRedirectPaused(!autoRedirectPaused)}
                className="font-bold underline ml-1"
              >
                {autoRedirectPaused ? "Resume" : "Pause"}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-12 text-center">
        <div className="w-full max-w-lg rounded-2xl border border-[#E5E7EB] bg-white p-8 shadow-sm">
          <div className="mx-auto mb-4 inline-flex items-center gap-2 rounded-full border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-1 text-xs font-mono font-bold text-[#E5322D]">
            <Radio size={13} />
            ROUTE_UNRESOLVED · PINGS: {pingCount}
          </div>

          <h1 className="font-heading text-6xl sm:text-7xl font-black font-mono tracking-tight text-[#0A0E1A]">
            4<span className="text-[#E5322D]">0</span>4
          </h1>
          <h2 className="font-heading mt-2 text-xl font-bold text-[#0A0E1A]">
            Page Not Found
          </h2>
          <p className="mt-2 text-sm text-[#5A6478] leading-relaxed">
            The route you requested does not exist in the Knightzone workspace. Go back or jump directly to your dashboard.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-4 py-2.5 text-xs font-semibold text-[#0A0E1A] hover:bg-[#F8FAFC] transition"
            >
              <ArrowLeft size={14} />
              Go Back [ESC]
            </button>

            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#E5322D] px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#D32F2F] transition"
            >
              <Zap size={14} />
              Dashboard [H]
            </Link>

            <button
              type="button"
              onClick={() => setPingCount((c) => c + 1)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-4 py-2.5 text-xs font-semibold text-[#5A6478] hover:text-[#0A0E1A] transition"
            >
              <RotateCcw size={14} />
              Ping [Space]
            </button>
          </div>
        </div>
      </main>

      <footer className="border-t border-[#E5E7EB] bg-white py-3 px-4 sm:px-8 text-xs font-mono text-[#5A6478]">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>KNIGHTZONE · STATUS 404</span>
          <span>Shortcuts: [H] Dashboard · [A] Arena · [P] Problems · [ESC] Back</span>
        </div>
      </footer>
    </div>
  );
}
