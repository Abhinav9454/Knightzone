import React from "react";

export default function KnightLogo({ className = "w-8 h-8", animated = false }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${className} ${animated ? "hover:scale-105 transition-transform duration-200" : ""}`}
    >
      <defs>
        <linearGradient id="shieldGradRed" x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E5322D" />
          <stop offset="60%" stopColor="#DC2626" />
          <stop offset="100%" stopColor="#991B1B" />
        </linearGradient>
        <linearGradient id="swordGradLight" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#E2E8F0" />
        </linearGradient>
      </defs>

      {/* Outer Hex Shield */}
      <path
        d="M32 4L54 14V34C54 46.5 44.5 57 32 60C19.5 57 10 46.5 10 34V14L32 4Z"
        fill="url(#shieldGradRed)"
      />

      {/* Inner Inset Shield */}
      <path
        d="M32 9L49 17V33.5C49 43.5 41.5 52 32 54.5C22.5 52 15 43.5 15 33.5V17L32 9Z"
        fill="#0A0E1A"
      />

      {/* Left Blade */}
      <path
        d="M21 19L32 30L30 32L19 21L16 23L18 17L24 19L21 19Z"
        fill="url(#swordGradLight)"
      />
      {/* Right Blade */}
      <path
        d="M43 19L32 30L34 32L45 21L48 23L46 17L40 19L43 19Z"
        fill="url(#swordGradLight)"
      />

      {/* Knight Helm Visor */}
      <path
        d="M26 26H38L41 33H23L26 26Z"
        fill="#FFFFFF"
      />
      <line x1="28" y1="29.5" x2="36" y2="29.5" stroke="#E5322D" strokeWidth="1.6" strokeLinecap="round" />

      {/* Knight Chest Core */}
      <polygon
        points="32,37 36,43 32,49 28,43"
        fill="#E5322D"
      />
      <circle cx="32" cy="43" r="1.5" fill="#FFFFFF" />
    </svg>
  );
}
