import { ShieldCheck } from "lucide-react";

/**
 * Light-only theme indicator / no-op slot.
 * Keeps existing imports working with zero dark-mode clutter.
 */
export default function ThemeToggle({ showLabel = false, className = "" }) {
  if (!showLabel) return null;

  return (
    <div
      className={`inline-flex items-center gap-2 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1.5 text-[11px] font-semibold text-[#065F46] ${className}`}
    >
      <ShieldCheck size={13} className="text-[#059669] shrink-0" />
      <span>Crisp Light Workspace</span>
    </div>
  );
}
