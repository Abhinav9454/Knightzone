import { Link } from "react-router-dom";

export default function Button({
  children,
  to,
  variant = "primary",
  className = "",
  onClick,
  type = "button",
  disabled = false,
}) {
  const baseStyles =
    "inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DC2626] disabled:cursor-not-allowed disabled:opacity-50";

  const variants = {
    primary:
      "bg-[#E5322D] text-white hover:bg-[#D32F2F] shadow-sm shadow-[#E5322D]/20",
    secondary:
      "border border-[#E5E7EB] bg-white text-[#0A0E1A] hover:bg-[#F8FAFC] hover:border-[#CBD5E1] shadow-2xs",
    dark:
      "bg-[#0A0E1A] text-white hover:bg-[#1E293B] shadow-sm",
    outline:
      "border border-[#FECACA] bg-[#FEF2F2] text-[#E5322D] hover:bg-[#FEE2E2]",
    teal:
      "bg-[#0F766E] text-white hover:bg-[#0D655E] shadow-sm",
  };

  const classes = `${baseStyles} ${variants[variant] || variants.primary} ${className}`;

  if (to) {
    return (
      <Link to={to} className={classes}>
        {children}
      </Link>
    );
  }

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={classes}
    >
      {children}
    </button>
  );
}
