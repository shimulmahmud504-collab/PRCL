import React from 'react';

interface AppBootSplashProps {
  brandName?: string;
  isExiting?: boolean;
  isAuthenticated?: boolean;
}

export const AppBootSplash: React.FC<AppBootSplashProps> = ({
  brandName = 'Altrix',
  isExiting = false,
  isAuthenticated = false,
}) => {
  const cleanBrand = (brandName || 'Altrix').trim();

  return (
    <div
      role="status"
      aria-live="polite"
      className={`absolute inset-0 z-50 bg-[#0E1014] flex flex-col items-center justify-center px-6 select-none transition-all duration-300 ease-out ${
        isExiting ? 'opacity-0 scale-[1.02] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Ambient Radial Spotlight */}
      <div
        className="absolute w-72 h-72 rounded-full blur-3xl opacity-20 pointer-events-none"
        style={{ background: 'radial-gradient(circle, #00F028 0%, transparent 70%)' }}
      />

      {/* Animated Candlestick Crest */}
      <div className="relative w-24 h-24 rounded-[26px] bg-[#14171E] border border-[#242934] shadow-[0_18px_50px_rgba(0,0,0,0.65)] flex items-center justify-center mb-6">
        <div className="absolute inset-0 rounded-[26px] border border-[#00F028]/25 animate-gateway-pulse pointer-events-none" />

        <svg viewBox="0 0 64 64" className="w-13 h-13" aria-hidden="true">
          {/* Candle 1 */}
          <g className="animate-boot-candle" style={{ animationDelay: '0ms' }}>
            <line x1="14" y1="26" x2="14" y2="50" stroke="#2AD365" strokeWidth="1.8" strokeLinecap="round" />
            <rect x="10.5" y="32" width="7" height="13" rx="2" fill="#2AD365" />
          </g>
          {/* Candle 2 */}
          <g className="animate-boot-candle" style={{ animationDelay: '140ms' }}>
            <line x1="26" y1="20" x2="26" y2="48" stroke="#FF5A65" strokeWidth="1.8" strokeLinecap="round" />
            <rect x="22.5" y="27" width="7" height="14" rx="2" fill="#FF5A65" />
          </g>
          {/* Candle 3 */}
          <g className="animate-boot-candle" style={{ animationDelay: '280ms' }}>
            <line x1="38" y1="15" x2="38" y2="44" stroke="#00F028" strokeWidth="1.8" strokeLinecap="round" />
            <rect x="34.5" y="21" width="7" height="17" rx="2" fill="#00F028" />
          </g>
          {/* Candle 4 */}
          <g className="animate-boot-candle" style={{ animationDelay: '420ms' }}>
            <line x1="50" y1="10" x2="50" y2="39" stroke="#00F028" strokeWidth="1.8" strokeLinecap="round" />
            <rect x="46.5" y="15" width="7" height="18" rx="2" fill="#00F028" />
          </g>
        </svg>
      </div>

      {/* Brand Wordmark */}
      <h1 className="text-[26px] font-extrabold tracking-tight text-white">
        {cleanBrand}
      </h1>
      <p className="text-xs font-medium text-[#8B93A3] mt-1.5 tracking-wide">
        {isAuthenticated ? 'Restoring your trading terminal...' : 'Synchronizing live OTC markets...'}
      </p>

      {/* Smooth Progress Sweep Bar */}
      <div className="w-44 h-1 rounded-full bg-[#1C2029] overflow-hidden mt-6">
        <div className="w-1/2 h-full rounded-full bg-gradient-to-r from-[#16A34A] via-[#00F028] to-[#4ADE80] animate-boot-sweep" />
      </div>
    </div>
  );
};
