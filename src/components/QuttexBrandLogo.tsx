import React, { useState } from 'react';

export const QUTTEX_LOGO_URL =
  '/assets/aistudio/ff104038-e7a6-41e0-9549-035d02a52ecd_9b6a815f.png';

interface QuttexBrandLogoProps {
  sizeClass?: string;
  alt?: string;
  className?: string;
  priority?: boolean;
  withShimmer?: boolean;
}

export const QuttexBrandLogo: React.FC<QuttexBrandLogoProps> = ({
  sizeClass = 'w-9 h-9',
  alt = 'Quttex Logo',
  className = '',
  priority = false,
  withShimmer = false,
}) => {
  const [failed, setFailed] = useState(false);

  return (
    <span
      className={`relative inline-flex items-center justify-center rounded-full overflow-hidden shrink-0 bg-[#050608] ring-1 ring-white/15 shadow-[0_6px_18px_rgba(0,0,0,0.45)] select-none ${sizeClass} ${className}`}
    >
      {failed ? (
        <svg viewBox="0 0 40 40" className="w-[64%] h-[64%]" aria-hidden="true">
          <circle
            cx="18"
            cy="20"
            r="10"
            fill="none"
            stroke="#E5E7EB"
            strokeWidth="3.2"
          />
          <path
            d="M21 21 L30 30 M24 18 L31 11"
            stroke="#E5E7EB"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
      ) : (
        <img
          src={QUTTEX_LOGO_URL}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={priority ? 'high' : 'auto'}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover scale-[1.03]"
        />
      )}

      {withShimmer && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 bg-gradient-to-r from-transparent via-white/25 to-transparent animate-logo-sheen"
        />
      )}
    </span>
  );
};
