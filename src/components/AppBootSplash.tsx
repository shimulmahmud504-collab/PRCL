import React, { useEffect, useState } from 'react';
import { QuttexBrandLogo } from './QuttexBrandLogo';

interface AppBootSplashProps {
  brandName?: string;
  isExiting?: boolean;
  isAuthenticated?: boolean;
}

export const AppBootSplash: React.FC<AppBootSplashProps> = ({
  brandName = 'Quttex',
  isExiting = false,
  isAuthenticated = false,
}) => {
  const cleanBrand = (brandName || 'Quttex').trim();
  const [progress, setProgress] = useState<number>(8);

  useEffect(() => {
    if (isExiting) {
      setProgress(100);
      return;
    }

    let rafId = 0;
    const startMs = performance.now();
    const targetDuration = 1000;

    const tick = (now: number) => {
      const elapsed = now - startMs;
      const ratio = Math.min(1, elapsed / targetDuration);
      // Smooth ease-out curve up to 96% until auth & config finish settling
      const eased = 1 - Math.pow(1 - ratio, 2.4);
      const nextPct = Math.min(96, Math.max(8, Math.round(8 + eased * 88)));
      setProgress(nextPct);
      if (ratio < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isExiting]);

  const stageStatus =
    progress < 38
      ? `Initializing ${cleanBrand} Engine`
      : progress < 78
      ? 'Synchronizing Real-Time Markets'
      : isAuthenticated
      ? 'Restoring Encrypted Session'
      : 'Ready to Launch';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`absolute inset-0 z-50 bg-[#0B0C10] flex flex-col items-center justify-center px-6 select-none transition-all duration-300 ease-out ${
        isExiting ? 'opacity-0 scale-[1.02] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Subtle Ambient Radial Depth */}
      <div
        aria-hidden="true"
        className="absolute w-88 h-88 rounded-full blur-3xl opacity-20 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle, rgba(42,211,101,0.5) 0%, rgba(255,255,255,0.08) 45%, transparent 72%)',
        }}
      />

      {/* Precision Orbital Loader Surrounding Official Quttex Emblem */}
      <div className="relative w-36 h-36 sm:w-40 sm:h-40 flex items-center justify-center mb-6">
        {/* Expanding Soft Pulse Halo */}
        <div
          aria-hidden="true"
          className="absolute inset-1 rounded-full border border-[#2AD365]/30 animate-gateway-pulse pointer-events-none"
        />

        {/* Dual Precision Orbital SVG Rings */}
        <svg
          viewBox="0 0 160 160"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="bootEmeraldArc" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#00F028" />
              <stop offset="65%" stopColor="#2AD365" />
              <stop offset="100%" stopColor="#E5E7EB" stopOpacity="0.8" />
            </linearGradient>
            <linearGradient id="bootSilverArc" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#F3F4F6" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#6B7280" stopOpacity="0.15" />
            </linearGradient>
          </defs>

          {/* Outer Static Hairline Track */}
          <circle
            cx="80"
            cy="80"
            r="75"
            fill="none"
            stroke="#1E222B"
            strokeWidth="1.5"
          />

          {/* Outer Rotating Emerald Arc */}
          <g className="animate-gateway-orbit">
            <circle
              cx="80"
              cy="80"
              r="75"
              fill="none"
              stroke="url(#bootEmeraldArc)"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeDasharray="125 350"
            />
          </g>

          {/* Inner Counter-Rotating Brushed Silver Arc */}
          <g className="animate-orbit-reverse">
            <circle
              cx="80"
              cy="80"
              r="67"
              fill="none"
              stroke="url(#bootSilverArc)"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeDasharray="82 340"
            />
          </g>
        </svg>

        {/* Official Circular Metallic Quttex Emblem */}
        <QuttexBrandLogo
          sizeClass="w-28 h-28 sm:w-31 sm:h-31"
          alt={`${cleanBrand} Official Emblem`}
          priority
          withShimmer
          className="shadow-[0_18px_50px_rgba(0,0,0,0.85)] ring-1 ring-white/25"
        />
      </div>

      {/* Brand Wordmark */}
      <h1 className="text-[26px] sm:text-[28px] font-extrabold tracking-tight text-white">
        {cleanBrand}
      </h1>

      {/* Dynamic Stage Subtitle */}
      <p className="text-xs sm:text-[13px] font-medium text-[#9CA3AF] mt-1.5 tracking-wide text-center">
        {stageStatus}
      </p>

      {/* Precision Progress Track + Tabular Readout */}
      <div className="w-56 sm:w-64 mt-6 space-y-2">
        <div className="w-full h-1.5 rounded-full bg-[#191C23] overflow-hidden border border-[#242833]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#16A34A] via-[#2AD365] to-[#00F028] transition-[width] duration-75"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="flex items-center justify-between text-[10.5px] font-mono-num tracking-wider text-[#6E7585] uppercase">
          <span>256-BIT SESSION</span>
          <span className="text-[#E5E7EB] font-semibold">{progress}%</span>
          <span>UTC SYNC</span>
        </div>
      </div>
    </div>
  );
};
