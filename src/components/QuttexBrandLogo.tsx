import React, { useState } from 'react';

export const QUTTEX_LOGO_URL = '/assets/quttex-emblem-v3.png';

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
      className={`relative inline-flex items-center justify-center rounded-full overflow-hidden shrink-0 bg-black ring-1 ring-white/10 shadow-[0_6px_18px_rgba(0,0,0,0.45)] select-none ${sizeClass} ${className}`}
    >
      {failed ? (
        <svg viewBox="0 0 40 40" className="w-[72%] h-[72%]" aria-hidden="true">
          <circle
            cx="20"
            cy="20"
            r="17"
            fill="none"
            stroke="#D1D5DB"
            strokeWidth="1.5"
          />
          <circle
            cx="17"
            cy="19"
            r="8.5"
            fill="none"
            stroke="#F3F4F6"
            strokeWidth="3"
          />
          <path
            d="M19 19 L28 28 M21 17 L29 9"
            stroke="#F3F4F6"
            strokeWidth="2.8"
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
          className="w-full h-full object-contain scale-100"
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
