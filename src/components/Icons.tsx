import React, { useId } from 'react';
import { TradingAsset } from '../types/trading';

/**
 * Custom stylized trader avatar matching the green-hooded mascot with sunglasses
 * and level badge '6' + green triangle from the reference screenshot.
 */
export const TraderAvatarPortrait: React.FC<{ className?: string }> = ({
  className = 'w-full h-full',
}) => (
  <svg viewBox="0 0 64 64" className={className}>
    <defs>
      <linearGradient id="hoodGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#6D44B8" />
        <stop offset="100%" stopColor="#3B1F6E" />
      </linearGradient>
      <linearGradient id="faceGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#9ED344" />
        <stop offset="100%" stopColor="#65A324" />
      </linearGradient>
    </defs>
    <circle cx="32" cy="32" r="32" fill="url(#hoodGrad)" />
    {/* Hoodie shoulders */}
    <path d="M10 62 C12 45, 52 45, 54 62 Z" fill="#5A379E" stroke="#C084FC" strokeWidth="0.9" />
    {/* Hood rim */}
    <ellipse cx="32" cy="31" rx="19" ry="20" fill="#2A184C" />
    {/* Character head */}
    <ellipse cx="32" cy="32" rx="15" ry="15.5" fill="url(#faceGrad)" />
    {/* Sunglasses */}
    <rect x="19" y="26" width="11.5" height="7" rx="3" fill="#16181D" stroke="#D1D5DB" strokeWidth="1.3" />
    <rect x="33.5" y="26" width="11.5" height="7" rx="3" fill="#16181D" stroke="#D1D5DB" strokeWidth="1.3" />
    <line x1="30.5" y1="29" x2="33.5" y2="29" stroke="#D1D5DB" strokeWidth="1.3" />
    {/* Smile */}
    <path d="M26 39 Q32 43 38 39" fill="none" stroke="#2D4A10" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const TraderAvatarBadge: React.FC<{ level?: number; size?: 'sm' | 'md' }> = ({
  level = 6,
  size = 'md',
}) => {
  const dim = size === 'sm' ? 'w-9 h-9' : 'w-10 h-10';
  return (
    <div className={`relative ${dim} shrink-0 select-none`}>
      <div className="w-full h-full rounded-full overflow-hidden border border-[#2F3239] bg-gradient-to-br from-[#6B3FA0] via-[#4D2E82] to-[#231B3C] flex items-center justify-center shadow-inner">
        <TraderAvatarPortrait className="w-full h-full" />
      </div>
      {/* Top-right level badge */}
      <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#00F028] text-[#081209] text-[10px] font-extrabold flex items-center justify-center leading-none ring-2 ring-[#151619]">
        {level}
      </span>
      {/* Bottom-left green up triangle */}
      <span className="absolute -bottom-0.5 -left-0.5 flex items-center justify-center">
        <svg width="10" height="9" viewBox="0 0 10 9">
          <path d="M5 0.5 L9.5 8.5 L0.5 8.5 Z" fill="#00F028" stroke="#151619" strokeWidth="1.2" />
        </svg>
      </span>
    </div>
  );
};

type CurrencyFlagCode =
  | 'AUD'
  | 'CAD'
  | 'CHF'
  | 'COP'
  | 'EGP'
  | 'EUR'
  | 'GBP'
  | 'IDR'
  | 'INR'
  | 'JPY'
  | 'MXN'
  | 'NZD'
  | 'PHP'
  | 'PKR'
  | 'USD';

const PAIR_FLAG_MAP: Record<Exclude<TradingAsset['iconType'], 'ant'>, [CurrencyFlagCode, CurrencyFlagCode]> = {
  audcad: ['AUD', 'CAD'],
  audchf: ['AUD', 'CHF'],
  audjpy: ['AUD', 'JPY'],
  audnzd: ['AUD', 'NZD'],
  audusd: ['AUD', 'USD'],
  cadchf: ['CAD', 'CHF'],
  cadjpy: ['CAD', 'JPY'],
  chfjpy: ['CHF', 'JPY'],
  euraud: ['EUR', 'AUD'],
  eurcad: ['EUR', 'CAD'],
  eurchf: ['EUR', 'CHF'],
  eurgbp: ['EUR', 'GBP'],
  eurjpy: ['EUR', 'JPY'],
  eurusd: ['EUR', 'USD'],
  gbpaud: ['GBP', 'AUD'],
  gbpcad: ['GBP', 'CAD'],
  gbpchf: ['GBP', 'CHF'],
  gbpjpy: ['GBP', 'JPY'],
  gbpnzd: ['GBP', 'NZD'],
  gbpusd: ['GBP', 'USD'],
  usdcad: ['USD', 'CAD'],
  usdchf: ['USD', 'CHF'],
  usdcop: ['USD', 'COP'],
  usdegp: ['USD', 'EGP'],
  usdidr: ['USD', 'IDR'],
  usdinr: ['USD', 'INR'],
  usdmxn: ['USD', 'MXN'],
  usdphp: ['USD', 'PHP'],
  usdpkr: ['USD', 'PKR'],
};

function renderMiniFlagContent(code: CurrencyFlagCode) {
  switch (code) {
    case 'AUD':
      return (
        <g>
          <rect width="20" height="20" fill="#012169" />
          {/* Mini Union Jack canton */}
          <rect width="10" height="10" fill="#012169" />
          <path d="M0 0 L10 10 M10 0 L0 10" stroke="#FFFFFF" strokeWidth="1.8" />
          <path d="M0 0 L10 10 M10 0 L0 10" stroke="#C8102E" strokeWidth="0.85" />
          <path d="M5 0 V10 M0 5 H10" stroke="#FFFFFF" strokeWidth="2.8" />
          <path d="M5 0 V10 M0 5 H10" stroke="#C8102E" strokeWidth="1.5" />
          {/* Commonwealth Star & Southern Cross */}
          <circle cx="5" cy="15" r="1.6" fill="#FFFFFF" />
          <circle cx="15" cy="5.2" r="1.1" fill="#FFFFFF" />
          <circle cx="17.2" cy="9.2" r="1.0" fill="#FFFFFF" />
          <circle cx="13.5" cy="10.2" r="1.0" fill="#FFFFFF" />
          <circle cx="15" cy="14.8" r="1.1" fill="#FFFFFF" />
        </g>
      );
    case 'NZD':
      return (
        <g>
          <rect width="20" height="20" fill="#012169" />
          <rect width="10" height="10" fill="#012169" />
          <path d="M0 0 L10 10 M10 0 L0 10" stroke="#FFFFFF" strokeWidth="1.8" />
          <path d="M0 0 L10 10 M10 0 L0 10" stroke="#C8102E" strokeWidth="0.85" />
          <path d="M5 0 V10 M0 5 H10" stroke="#FFFFFF" strokeWidth="2.8" />
          <path d="M5 0 V10 M0 5 H10" stroke="#C8102E" strokeWidth="1.5" />
          <circle cx="15" cy="5" r="1.35" fill="#C8102E" stroke="#FFFFFF" strokeWidth="0.55" />
          <circle cx="17" cy="9.4" r="1.2" fill="#C8102E" stroke="#FFFFFF" strokeWidth="0.55" />
          <circle cx="12.8" cy="10.2" r="1.2" fill="#C8102E" stroke="#FFFFFF" strokeWidth="0.55" />
          <circle cx="15" cy="15.2" r="1.4" fill="#C8102E" stroke="#FFFFFF" strokeWidth="0.55" />
        </g>
      );
    case 'CAD':
      return (
        <g>
          <rect width="20" height="20" fill="#FFFFFF" />
          <rect x="0" y="0" width="5.2" height="20" fill="#D80621" />
          <rect x="14.8" y="0" width="5.2" height="20" fill="#D80621" />
          <path
            d="M10 4.5 L11.1 7.6 L13.4 6.9 L12.2 9.8 L14.1 10.6 L11.4 12.1 L11.8 14.3 L10.3 13.7 V16.2 H9.7 V13.7 L8.2 14.3 L8.6 12.1 L5.9 10.6 L7.8 9.8 L6.6 6.9 L8.9 7.6 Z"
            fill="#D80621"
          />
        </g>
      );
    case 'CHF':
      return (
        <g>
          <rect width="20" height="20" fill="#DA291C" />
          <rect x="8.1" y="4.2" width="3.8" height="11.6" rx="0.4" fill="#FFFFFF" />
          <rect x="4.2" y="8.1" width="11.6" height="3.8" rx="0.4" fill="#FFFFFF" />
        </g>
      );
    case 'JPY':
      return (
        <g>
          <rect width="20" height="20" fill="#FFFFFF" />
          <circle cx="10" cy="10" r="4.6" fill="#BC002D" />
        </g>
      );
    case 'EUR':
      return (
        <g>
          <rect width="20" height="20" fill="#003399" />
          <circle cx="10" cy="4.3" r="0.8" fill="#FFCC00" />
          <circle cx="12.85" cy="5.1" r="0.8" fill="#FFCC00" />
          <circle cx="14.9" cy="7.15" r="0.8" fill="#FFCC00" />
          <circle cx="15.7" cy="10" r="0.8" fill="#FFCC00" />
          <circle cx="14.9" cy="12.85" r="0.8" fill="#FFCC00" />
          <circle cx="12.85" cy="14.9" r="0.8" fill="#FFCC00" />
          <circle cx="10" cy="15.7" r="0.8" fill="#FFCC00" />
          <circle cx="7.15" cy="14.9" r="0.8" fill="#FFCC00" />
          <circle cx="5.1" cy="12.85" r="0.8" fill="#FFCC00" />
          <circle cx="4.3" cy="10" r="0.8" fill="#FFCC00" />
          <circle cx="5.1" cy="7.15" r="0.8" fill="#FFCC00" />
          <circle cx="7.15" cy="5.1" r="0.8" fill="#FFCC00" />
        </g>
      );
    case 'GBP':
      return (
        <g>
          <rect width="20" height="20" fill="#012169" />
          <path d="M0 0 L20 20 M20 0 L0 20" stroke="#FFFFFF" strokeWidth="3.2" />
          <path d="M0 0 L20 20 M20 0 L0 20" stroke="#C8102E" strokeWidth="1.5" />
          <path d="M10 0 V20 M0 10 H20" stroke="#FFFFFF" strokeWidth="5.2" />
          <path d="M10 0 V20 M0 10 H20" stroke="#C8102E" strokeWidth="2.8" />
        </g>
      );
    case 'USD':
      return (
        <g>
          <rect width="20" height="20" fill="#FFFFFF" />
          <rect y="0" width="20" height="2.8" fill="#B22234" />
          <rect y="5.6" width="20" height="2.8" fill="#B22234" />
          <rect y="11.2" width="20" height="2.8" fill="#B22234" />
          <rect y="16.8" width="20" height="3.2" fill="#B22234" />
          <rect width="10.5" height="11.2" fill="#3C3B6E" />
          <circle cx="2.6" cy="2.6" r="0.7" fill="#FFFFFF" />
          <circle cx="5.3" cy="2.6" r="0.7" fill="#FFFFFF" />
          <circle cx="8" cy="2.6" r="0.7" fill="#FFFFFF" />
          <circle cx="3.9" cy="5.5" r="0.7" fill="#FFFFFF" />
          <circle cx="6.7" cy="5.5" r="0.7" fill="#FFFFFF" />
          <circle cx="2.6" cy="8.4" r="0.7" fill="#FFFFFF" />
          <circle cx="5.3" cy="8.4" r="0.7" fill="#FFFFFF" />
          <circle cx="8" cy="8.4" r="0.7" fill="#FFFFFF" />
        </g>
      );
    case 'MXN':
      return (
        <g>
          <rect x="0" width="6.7" height="20" fill="#006847" />
          <rect x="6.7" width="6.6" height="20" fill="#FFFFFF" />
          <rect x="13.3" width="6.7" height="20" fill="#CE1126" />
          <circle cx="10" cy="10" r="2.1" fill="#8B5A2B" />
        </g>
      );
    case 'IDR':
      return (
        <g>
          <rect y="0" width="20" height="10" fill="#CE1126" />
          <rect y="10" width="20" height="10" fill="#FFFFFF" />
        </g>
      );
    case 'EGP':
      return (
        <g>
          <rect y="0" width="20" height="6.7" fill="#CE1126" />
          <rect y="6.7" width="20" height="6.6" fill="#FFFFFF" />
          <rect y="13.3" width="20" height="6.7" fill="#000000" />
          <rect x="8.7" y="7.8" width="2.6" height="4.4" rx="0.6" fill="#C09300" />
        </g>
      );
    case 'PKR':
      return (
        <g>
          <rect x="0" width="5" height="20" fill="#FFFFFF" />
          <rect x="5" width="15" height="20" fill="#01411C" />
          <circle cx="12.6" cy="10" r="4.2" fill="#FFFFFF" />
          <circle cx="13.9" cy="8.9" r="3.4" fill="#01411C" />
          <circle cx="14.7" cy="8.1" r="1.05" fill="#FFFFFF" />
        </g>
      );
    case 'COP':
      return (
        <g>
          <rect y="0" width="20" height="10" fill="#FCD116" />
          <rect y="10" width="20" height="5" fill="#003893" />
          <rect y="15" width="20" height="5" fill="#CE1126" />
        </g>
      );
    case 'PHP':
      return (
        <g>
          <rect y="0" width="20" height="10" fill="#0038A8" />
          <rect y="10" width="20" height="10" fill="#CE1126" />
          <polygon points="0,0 10.5,10 0,20" fill="#FFFFFF" />
          <circle cx="3.8" cy="10" r="2.0" fill="#FCD116" />
        </g>
      );
    case 'INR':
      return (
        <g>
          <rect y="0" width="20" height="6.7" fill="#FF9933" />
          <rect y="6.7" width="20" height="6.6" fill="#FFFFFF" />
          <rect y="13.3" width="20" height="6.7" fill="#138808" />
          <circle cx="10" cy="10" r="2.2" fill="none" stroke="#000080" strokeWidth="1.1" />
          <circle cx="10" cy="10" r="0.7" fill="#000080" />
        </g>
      );
  }
}

const DualFlagBadge: React.FC<{
  base: CurrencyFlagCode;
  quote: CurrencyFlagCode;
  className?: string;
}> = ({ base, quote, className = 'w-8 h-8' }) => {
  const uid = useId().replace(/:/g, '');
  const baseClip = `flag-base-${uid}`;
  const quoteClip = `flag-quote-${uid}`;

  return (
    <svg viewBox="0 0 32 32" className={`${className} shrink-0 select-none`} aria-hidden="true">
      <defs>
        <clipPath id={baseClip}>
          <rect x="0" y="0" width="20" height="20" rx="4" />
        </clipPath>
        <clipPath id={quoteClip}>
          <rect x="11" y="11" width="20" height="20" rx="4" />
        </clipPath>
      </defs>
      {/* Top-left Base Currency Flag */}
      <g clipPath={`url(#${baseClip})`} transform="translate(1, 1) scale(0.95)">
        {renderMiniFlagContent(base)}
      </g>
      {/* Dark separation halo around front flag */}
      <rect x="9.5" y="9.5" width="21.8" height="21.8" rx="4.8" fill="#141518" />
      {/* Bottom-right Quote Currency Flag */}
      <g clipPath={`url(#${quoteClip})`}>
        <g transform="translate(11, 11)">{renderMiniFlagContent(quote)}</g>
      </g>
    </svg>
  );
};

export const AssetIcon: React.FC<{ iconType: TradingAsset['iconType']; className?: string }> = ({
  iconType,
  className = 'w-6 h-6',
}) => {
  if (iconType === 'ant') {
    return (
      <div
        className={`${className} rounded-lg bg-[#D86E34] flex items-center justify-center shrink-0 shadow-sm`}
      >
        <svg viewBox="0 0 24 24" className="w-[72%] h-[72%]" aria-hidden="true">
          <g stroke="#FFFFFF" strokeWidth="1.75" strokeLinecap="round">
            <line x1="12" y1="3.2" x2="12" y2="9.2" />
            <line x1="12" y1="14.8" x2="12" y2="20.8" />
            <line x1="3.2" y1="12" x2="9.2" y2="12" />
            <line x1="14.8" y1="12" x2="20.8" y2="12" />
            <line x1="5.8" y1="5.8" x2="10" y2="10" />
            <line x1="14" y1="14" x2="18.2" y2="18.2" />
            <line x1="18.2" y1="5.8" x2="14" y2="10" />
            <line x1="10" y1="14" x2="5.8" y2="18.2" />
            <line x1="8.6" y1="3.9" x2="10.8" y2="9.4" />
            <line x1="13.2" y1="14.6" x2="15.4" y2="20.1" />
            <line x1="3.9" y1="8.6" x2="9.4" y2="10.8" />
            <line x1="14.6" y1="13.2" x2="20.1" y2="15.4" />
            <line x1="15.4" y1="3.9" x2="13.2" y2="9.4" />
            <line x1="10.8" y1="14.6" x2="8.6" y2="20.1" />
            <line x1="20.1" y1="8.6" x2="14.6" y2="10.8" />
            <line x1="9.4" y1="13.2" x2="3.9" y2="15.4" />
          </g>
        </svg>
      </div>
    );
  }

  const pair = PAIR_FLAG_MAP[iconType] ?? ['EUR', 'GBP'];
  return <DualFlagBadge base={pair[0]} quote={pair[1]} className={className} />;
};

