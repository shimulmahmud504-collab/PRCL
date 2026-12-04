import React, { useEffect, useRef, useState } from 'react';
import { IndicatorType, TradingMode } from '../types/trading';
import {
  Activity,
  Award,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Info,
  LineChart,
  Shield,
  Sparkles,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import { areModalPropsEqual } from '../utils/memoModal';

export interface MarketPurchaseItem {
  id: string;
  title: string;
  category: string;
  priceLabel: string;
  acquiredAt: string;
  active: boolean;
}

interface MarketViewProps {
  isOpen: boolean;
  onClose: () => void;
  isPhoneFrame: boolean;
  activeBalance: number;
  accountType: 'demo' | 'live';
  currency?: string;
  allowFreeShieldClaim?: boolean;
  riskFreeShields: number;
  riskFreeEnabled: boolean;
  onToggleRiskFree: () => void;
  onAddShields: (count: number, costBdt: number, title: string) => boolean;
  activeIndicators: IndicatorType[];
  onToggleIndicator: (ind: IndicatorType) => void;
  onApplyPreset: (indicators: IndicatorType[], enableSignals: boolean, label: string) => void;
  showSignals: boolean;
  onToggleSignals: () => void;
  payoutBoostPercent: number;
  onActivatePayoutBoost: (percent: number, costBdt: number, title: string) => boolean;
  purchases: MarketPurchaseItem[];
  onSwitchMode: (mode: TradingMode) => void;
  onBackToChart: () => void;
}

type MarketSubPage =
  | 'main'
  | 'purchases'
  | 'conditions'
  | 'signals'
  | 'shields'
  | 'indicators'
  | 'info';

/* ---------------- Custom Screenshot-Matched Graphics ---------------- */

const ForexBannerGraphics: React.FC = () => (
  <div className="relative w-[138px] h-[116px] shrink-0 select-none pointer-events-none overflow-hidden">
    {/* Top-right partial icon */}
    <div className="absolute -top-3 right-1 w-12 h-12 rounded-2xl bg-[#16171B] border border-[#30333C] shadow-lg rotate-[12deg] flex items-center justify-center">
      <svg viewBox="0 0 32 32" className="w-7 h-7">
        <path
          d="M7 11c5-3 13-3 18 0M16 11v12M10 17c4-2 8-2 12 0"
          fill="none"
          stroke="#FF5C28"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
    </div>

    {/* AD dark 3D tile */}
    <div className="absolute top-2 right-7 w-[58px] h-[58px] rounded-[16px] bg-gradient-to-br from-[#23252C] to-[#121317] border border-[#353842] shadow-[0_10px_22px_rgba(0,0,0,0.65)] rotate-[12deg] flex items-center justify-center">
      <svg viewBox="0 0 40 40" className="w-9 h-9">
        <polygon points="20,4 24,9 16,9" fill="#FF6B2B" />
        <text
          x="20"
          y="27"
          textAnchor="middle"
          fill="#FF5C28"
          fontSize="14"
          fontWeight="800"
          fontFamily="Plus Jakarta Sans, sans-serif"
          letterSpacing="-0.5"
        >
          AD
        </text>
        <polygon points="20,36 24,31 16,31" fill="#FF6B2B" opacity="0.85" />
      </svg>
    </div>

    {/* MACD dark 3D tile */}
    <div className="absolute top-7 left-1 w-[58px] h-[58px] rounded-[16px] bg-gradient-to-br from-[#24262D] to-[#111216] border border-[#353842] shadow-[0_12px_26px_rgba(0,0,0,0.75)] -rotate-[10deg] flex items-center justify-center">
      <div className="text-center leading-[1.02] font-extrabold text-[13px] tracking-tight text-[#FF6B2B]">
        <div>MA</div>
        <div>CD</div>
      </div>
    </div>

    {/* Striped Orange Cloud / Wave Tile */}
    <div className="absolute -bottom-2 right-2 w-[62px] h-[62px] rounded-[17px] bg-gradient-to-br from-[#24262D] to-[#111216] border border-[#353842] shadow-[0_12px_26px_rgba(0,0,0,0.75)] rotate-[8deg] flex items-center justify-center">
      <svg viewBox="0 0 44 44" className="w-10 h-10">
        <defs>
          <pattern id="cloudStripes" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">
            <rect width="2.2" height="4" fill="#FF5A26" />
          </pattern>
        </defs>
        <path
          d="M11 30h21a7 7 0 0 0 1.4-13.86A9.5 9.5 0 0 0 15 14a7.5 7.5 0 0 0-4 16z"
          fill="url(#cloudStripes)"
          stroke="#FF6E38"
          strokeWidth="1.6"
        />
      </svg>
    </div>
  </div>
);

const SignalsBannerGraphics: React.FC = () => (
  <div className="relative w-[138px] h-[116px] shrink-0 select-none pointer-events-none overflow-hidden">
    <div className="absolute top-2 right-7 w-[58px] h-[58px] rounded-[16px] bg-gradient-to-br from-[#23252C] to-[#121317] border border-[#353842] shadow-[0_10px_22px_rgba(0,0,0,0.65)] rotate-[12deg] flex items-center justify-center">
      <span className="text-[13px] font-extrabold text-[#22E628]">RSI</span>
    </div>
    <div className="absolute top-7 left-1 w-[58px] h-[58px] rounded-[16px] bg-gradient-to-br from-[#24262D] to-[#111216] border border-[#353842] shadow-[0_12px_26px_rgba(0,0,0,0.75)] -rotate-[10deg] flex items-center justify-center">
      <span className="text-[13px] font-extrabold text-[#00F028]">+5%</span>
    </div>
    <div className="absolute -bottom-2 right-2 w-[62px] h-[62px] rounded-[17px] bg-gradient-to-br from-[#24262D] to-[#111216] border border-[#353842] shadow-[0_12px_26px_rgba(0,0,0,0.75)] rotate-[8deg] flex items-center justify-center">
      <svg viewBox="0 0 40 40" className="w-9 h-9">
        <path
          d="M8 26l8-9 6 6 10-11M25 12h7v7"
          fill="none"
          stroke="#22E628"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  </div>
);

const SquircleBadge: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="w-[116px] h-[116px] rounded-[30px] bg-gradient-to-b from-[#1A1C21] to-[#131418] border-[2.5px] border-[#2C2F37] shadow-[0_14px_30px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.06)] flex items-center justify-center shrink-0">
    {children}
  </div>
);

const MarketViewInner: React.FC<MarketViewProps> = ({
  isOpen,
  onClose,
  isPhoneFrame,
  activeBalance,
  accountType,
  currency = 'BDT',
  allowFreeShieldClaim = true,
  riskFreeShields,
  riskFreeEnabled,
  onToggleRiskFree,
  onAddShields,
  activeIndicators,
  onToggleIndicator,
  onApplyPreset,
  showSignals,
  onToggleSignals,
  payoutBoostPercent,
  onActivatePayoutBoost,
  purchases,
  onSwitchMode,
  onBackToChart,
}) => {
  const [subPage, setSubPage] = useState<MarketSubPage>('main');
  const [carouselIdx, setCarouselIdx] = useState<number>(0);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const [claimedFreeBoost, setClaimedFreeBoost] = useState(false);
  const [claimedFreeShield, setClaimedFreeShield] = useState(false);
  const feedbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  if (!isOpen) return null;

  const handleClose = () => {
    setSubPage('main');
    setFeedbackBanner(null);
    onClose();
  };

  const showFeedback = (msg: string) => {
    setFeedbackBanner(msg);
    if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedbackBanner((curr) => (curr === msg ? null : curr));
    }, 3200);
  };

  const wrapperClass = isPhoneFrame
    ? 'absolute inset-x-0 top-0 bottom-11 z-40 bg-[#121315] flex flex-col overflow-hidden'
    : 'lg:fixed lg:inset-0 lg:z-50 lg:bg-black/80 lg:flex lg:items-center lg:justify-center lg:p-6 fixed inset-x-0 top-0 bottom-11 z-40 bg-[#121315] flex flex-col overflow-hidden';

  const cardShellClass = isPhoneFrame
    ? 'w-full h-full bg-[#121315] flex flex-col overflow-hidden'
    : 'w-full h-full lg:h-auto lg:max-h-[88vh] lg:max-w-[700px] bg-[#121315] lg:rounded-3xl lg:shadow-2xl flex flex-col overflow-hidden';

  const subTitles: Record<MarketSubPage, string> = {
    main: 'Market',
    purchases: 'My Purchases & Rewards',
    conditions: 'Trading Conditions',
    signals: 'Signals & Strategies',
    shields: 'Risk-Free & Shields',
    indicators: 'Indicators & Tools',
    info: 'About Market',
  };

  return (
    <div className={wrapperClass}>
      <div className={cardShellClass}>
        {/* Header (exact screenshot match: Bold Market on left, (i) + X on right) */}
        <div className="px-4 pt-3.5 pb-2.5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {subPage !== 'main' && (
              <button
                type="button"
                onClick={() => {
                  setSubPage('main');
                  setFeedbackBanner(null);
                }}
                aria-label="Back to Market"
                className="w-8 h-8 rounded-xl bg-[#1D1F24] hover:bg-[#262930] text-white flex items-center justify-center cursor-pointer shrink-0"
              >
                <ChevronLeft className="w-4.5 h-4.5" />
              </button>
            )}
            <h1 className="text-[24px] font-bold text-white tracking-tight truncate">
              {subTitles[subPage]}
            </h1>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setSubPage((p) => (p === 'info' ? 'main' : 'info'))}
              aria-label="Market Info"
              className={`w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer transition-colors ${
                subPage === 'info'
                  ? 'bg-[#262930] text-[#2AD365]'
                  : 'hover:bg-[#1D1F24] text-white'
              }`}
            >
              <Info className="w-5.5 h-5.5 stroke-[1.8]" />
            </button>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close Market"
              className="w-9 h-9 rounded-xl hover:bg-[#1D1F24] text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-5.5 h-5.5" />
            </button>
          </div>
        </div>

        {/* Feedback Toast inside Market */}
        {feedbackBanner && (
          <div className="mx-4 mb-2 px-3.5 py-2 rounded-xl bg-[#13291A] border border-[#2AD365]/40 text-xs text-[#2AD365] font-semibold flex items-center gap-2 shrink-0">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedbackBanner}</span>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 pb-6">
          {/* ================= MAIN MARKET SCREEN ================= */}
          {subPage === 'main' && (
            <div className="space-y-3 pt-0.5">
              {/* Top Action Row: My Purchases & Rewards */}
              <button
                type="button"
                onClick={() => setSubPage('purchases')}
                className="w-full px-4 py-3.5 rounded-2xl bg-[#1B1C20] hover:bg-[#22242A] border border-[#24262C] flex items-center justify-between transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-[14.5px] font-semibold text-white">
                    My Purchases &amp; Rewards
                  </span>
                  {(riskFreeShields > 0 || payoutBoostPercent > 0 || activeIndicators.length > 0) && (
                    <span className="px-2 py-0.5 rounded-full bg-[#2AD365]/15 text-[#2AD365] text-[10.5px] font-bold font-mono-num">
                      {purchases.length + riskFreeShields} active
                    </span>
                  )}
                </div>
                <ChevronRight className="w-4.5 h-4.5 text-[#8D929D]" />
              </button>

              {/* Promotional Carousel Banner */}
              <div>
                <div
                  onClick={() => {
                    if (carouselIdx === 0) {
                      setSubPage('indicators');
                    } else {
                      setSubPage('conditions');
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      setSubPage(carouselIdx === 0 ? 'indicators' : 'conditions');
                    }
                  }}
                  style={{
                    background:
                      carouselIdx === 0
                        ? 'linear-gradient(112deg, #1E1F24 0%, #31343C 36%, #5D636D 68%, #343841 100%)'
                        : 'linear-gradient(112deg, #1A211D 0%, #24362B 42%, #2F4F3B 74%, #1C2720 100%)',
                  }}
                  className="w-full rounded-2xl border border-[#2B2E36] pl-5 pr-2 py-2.5 min-h-[124px] flex items-center justify-between gap-2 overflow-hidden cursor-pointer hover:brightness-105 transition-all"
                >
                  {carouselIdx === 0 ? (
                    <>
                      <div className="min-w-0 py-1.5">
                        <div className="text-[19px] font-bold text-white leading-tight">
                          Forex
                        </div>
                        <p className="text-[12.5px] text-[#E5E7EB]/90 mt-1.5 leading-snug max-w-[195px]">
                          Professional tools to help you predict market trends
                        </p>
                      </div>
                      <ForexBannerGraphics />
                    </>
                  ) : (
                    <>
                      <div className="min-w-0 py-1.5">
                        <div className="text-[19px] font-bold text-white leading-tight">
                          VIP Payout Boost
                        </div>
                        <p className="text-[12.5px] text-[#E5E7EB]/90 mt-1.5 leading-snug max-w-[195px]">
                          Boost returns up to +5% &amp; unlock live AI signals
                        </p>
                      </div>
                      <SignalsBannerGraphics />
                    </>
                  )}
                </div>

                {/* Carousel Controls (<  • •  >) */}
                <div className="flex items-center justify-between px-1 pt-2 pb-1">
                  <button
                    type="button"
                    onClick={() => setCarouselIdx((i) => (i === 0 ? 1 : 0))}
                    aria-label="Previous Slide"
                    className="w-7 h-7 rounded-lg hover:bg-[#1E2025] text-[#D1D5DB] flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <div className="flex items-center gap-2">
                    {[0, 1].map((dot) => (
                      <button
                        key={dot}
                        type="button"
                        onClick={() => setCarouselIdx(dot)}
                        aria-label={`Slide ${dot + 1}`}
                        className={`w-2 h-2 rounded-full transition-colors cursor-pointer ${
                          carouselIdx === dot ? 'bg-[#00F028]' : 'bg-[#3A3D45]'
                        }`}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setCarouselIdx((i) => (i === 1 ? 0 : 1))}
                    aria-label="Next Slide"
                    className="w-7 h-7 rounded-lg hover:bg-[#1E2025] text-[#D1D5DB] flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* 4 Large Feature Category Cards (1 in screenshot + 3 matching cards below) */}
              <div
                className={`grid gap-3 ${
                  !isPhoneFrame ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
                }`}
              >
                {/* Card 1: Trading Conditions (Exact screenshot card) */}
                <button
                  type="button"
                  onClick={() => setSubPage('conditions')}
                  className="p-5 rounded-2xl bg-[#1B1C20] hover:bg-[#22242A] border border-[#24262C] min-h-[214px] flex flex-col justify-between text-left transition-colors cursor-pointer group"
                >
                  <div className="w-full flex justify-end pr-3 pt-1">
                    <SquircleBadge>
                      {/* Double upward neon-green hollow chevrons */}
                      <svg viewBox="0 0 64 64" className="w-16 h-16">
                        <path
                          d="M16 30L32 16L48 30L43.5 34.5L32 24.5L20.5 34.5Z"
                          fill="none"
                          stroke="#22E628"
                          strokeWidth="3.2"
                          strokeLinejoin="round"
                        />
                        <path
                          d="M16 45L32 31L48 45L43.5 49.5L32 39.5L20.5 49.5Z"
                          fill="none"
                          stroke="#22E628"
                          strokeWidth="3.2"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </SquircleBadge>
                  </div>

                  <div className="mt-3">
                    <div className="text-[17.5px] font-bold text-white leading-snug group-hover:text-[#2AD365] transition-colors">
                      Trading Conditions
                    </div>
                    <p className="text-[12.5px] text-[#8D929D] mt-1 leading-snug">
                      Features that provide more beneficial trading conditions
                    </p>
                  </div>
                </button>

                {/* Card 2: Signals & Strategies (Matches bottom green-arrow peek in screenshot) */}
                <button
                  type="button"
                  onClick={() => setSubPage('signals')}
                  className="p-5 rounded-2xl bg-[#1B1C20] hover:bg-[#22242A] border border-[#24262C] min-h-[214px] flex flex-col justify-between text-left transition-colors cursor-pointer group"
                >
                  <div className="w-full flex justify-end pr-3 pt-1">
                    <SquircleBadge>
                      {/* Neon-green dip-and-breakout trend arrows */}
                      <svg viewBox="0 0 64 64" className="w-16 h-16">
                        <path
                          d="M14 24L25 36L35 26L48 26"
                          fill="none"
                          stroke="#22E628"
                          strokeWidth="4.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <path
                          d="M40 18L49 26L40 34"
                          fill="none"
                          stroke="#22E628"
                          strokeWidth="4.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <circle cx="25" cy="44" r="3" fill="#22E628" opacity="0.65" />
                      </svg>
                    </SquircleBadge>
                  </div>

                  <div className="mt-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[17.5px] font-bold text-white leading-snug group-hover:text-[#2AD365] transition-colors">
                        Signals &amp; Strategies
                      </span>
                      {showSignals && (
                        <span className="text-[10.5px] font-bold text-[#2AD365]">ACTIVE</span>
                      )}
                    </div>
                    <p className="text-[12.5px] text-[#8D929D] mt-1 leading-snug">
                      Automated technical setups and live entry triggers
                    </p>
                  </div>
                </button>

                {/* Card 3: Risk-Free & Shields */}
                <button
                  type="button"
                  onClick={() => setSubPage('shields')}
                  className="p-5 rounded-2xl bg-[#1B1C20] hover:bg-[#22242A] border border-[#24262C] min-h-[214px] flex flex-col justify-between text-left transition-colors cursor-pointer group"
                >
                  <div className="w-full flex justify-end pr-3 pt-1">
                    <SquircleBadge>
                      {/* Neon-green protective shield outline */}
                      <svg viewBox="0 0 64 64" className="w-16 h-16">
                        <path
                          d="M32 11L49 18V31C49 42.5 41.4 50.8 32 54C22.6 50.8 15 42.5 15 31V18L32 11Z"
                          fill="none"
                          stroke="#22E628"
                          strokeWidth="3.5"
                          strokeLinejoin="round"
                        />
                        <path
                          d="M24 32.5L29.5 38L41 26.5"
                          fill="none"
                          stroke="#22E628"
                          strokeWidth="3.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </SquircleBadge>
                  </div>

                  <div className="mt-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[17.5px] font-bold text-white leading-snug group-hover:text-[#2AD365] transition-colors">
                        Risk-Free &amp; Shields
                      </span>
                      <span className="text-[11px] font-mono-num font-bold text-[#38BDF8]">
                        {riskFreeShields} left
                      </span>
                    </div>
                    <p className="text-[12.5px] text-[#8D929D] mt-1 leading-snug">
                      Protect your active trades from unexpected market reversals
                    </p>
                  </div>
                </button>

                {/* Card 4: Indicators & Tools */}
                <button
                  type="button"
                  onClick={() => setSubPage('indicators')}
                  className="p-5 rounded-2xl bg-[#1B1C20] hover:bg-[#22242A] border border-[#24262C] min-h-[214px] flex flex-col justify-between text-left transition-colors cursor-pointer group"
                >
                  <div className="w-full flex justify-end pr-3 pt-1">
                    <SquircleBadge>
                      {/* Neon-green chart bars + trend line */}
                      <svg viewBox="0 0 64 64" className="w-16 h-16">
                        <rect
                          x="15"
                          y="34"
                          width="7"
                          height="16"
                          rx="2.5"
                          fill="none"
                          stroke="#22E628"
                          strokeWidth="3"
                        />
                        <rect
                          x="28.5"
                          y="26"
                          width="7"
                          height="24"
                          rx="2.5"
                          fill="none"
                          stroke="#22E628"
                          strokeWidth="3"
                        />
                        <rect
                          x="42"
                          y="17"
                          width="7"
                          height="33"
                          rx="2.5"
                          fill="none"
                          stroke="#22E628"
                          strokeWidth="3"
                        />
                        <path
                          d="M14 25L27 17L36 21L49 11"
                          fill="none"
                          stroke="#22E628"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </SquircleBadge>
                  </div>

                  <div className="mt-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[17.5px] font-bold text-white leading-snug group-hover:text-[#2AD365] transition-colors">
                        Indicators &amp; Tools
                      </span>
                      {activeIndicators.length > 0 && (
                        <span className="text-[11px] font-mono-num font-bold text-[#2AD365]">
                          {activeIndicators.length} ON
                        </span>
                      )}
                    </div>
                    <p className="text-[12.5px] text-[#8D929D] mt-1 leading-snug">
                      Unlock pro overlays, multi-MA suites, and chart analyzers
                    </p>
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* ================= SUB-PAGE: MY PURCHASES & REWARDS ================= */}
          {subPage === 'purchases' && (
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3.5 rounded-2xl bg-[#1B1C20] border border-[#25272D]">
                  <div className="text-[11px] text-[#8D929D]">Active Shields</div>
                  <div className="text-xl font-extrabold text-[#38BDF8] font-mono-num mt-0.5">
                    {riskFreeShields}
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-[#1B1C20] border border-[#25272D]">
                  <div className="text-[11px] text-[#8D929D]">Payout Boost</div>
                  <div className="text-xl font-extrabold text-[#2AD365] font-mono-num mt-0.5">
                    +{payoutBoostPercent}%
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#1B1C20] border border-[#25272D] flex items-center justify-between">
                <div>
                  <div className="text-sm font-bold text-white">Risk-Free Trade Protection</div>
                  <div className="text-xs text-[#8D929D]">
                    {riskFreeEnabled
                      ? 'Currently ON for your next trade'
                      : 'Toggle ON to insure your next trade'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (riskFreeShields <= 0) {
                      showFeedback('No active Risk-Free Shields available yet.');
                      return;
                    }
                    onToggleRiskFree();
                    showFeedback(
                      !riskFreeEnabled
                        ? 'Risk-Free protection enabled on trade bar'
                        : 'Risk-Free protection paused'
                    );
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                    riskFreeEnabled
                      ? 'bg-[#38BDF8] text-[#05141D]'
                      : 'bg-[#26282E] hover:bg-[#31343C] text-white'
                  }`}
                >
                  {riskFreeEnabled ? 'Active' : 'Enable'}
                </button>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#8D929D] px-1">
                  Unlocked Items ({purchases.length})
                </div>
                {purchases.length === 0 ? (
                  <div className="p-5 rounded-2xl bg-[#1B1C20] border border-[#25272D] text-center space-y-2">
                    <Award className="w-7 h-7 text-[#4E535E] mx-auto" />
                    <div className="text-xs font-semibold text-[#D1D5DB]">
                      No Market purchases yet
                    </div>
                    <p className="text-[11px] text-[#8D929D]">
                      Claim your free Level 6 Risk-Free Shield or activate a Payout Booster from Market.
                    </p>
                  </div>
                ) : (
                  purchases.map((item) => (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-2xl bg-[#1B1C20] border border-[#25272D] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate">{item.title}</div>
                        <div className="text-[11px] text-[#8D929D]">
                          {item.category} · {item.acquiredAt}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-xs font-bold text-[#2AD365] font-mono-num">
                          {item.priceLabel}
                        </div>
                        <div className="text-[10px] text-[#8D929D]">
                          {item.active ? 'Active' : 'Claimed'}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* ================= SUB-PAGE: TRADING CONDITIONS ================= */}
          {subPage === 'conditions' && (
            <div className="space-y-3 pt-1">
              <div className="p-3.5 rounded-2xl bg-[#1B1C20] border border-[#25272D] flex items-center justify-between text-xs">
                <span className="text-[#8D929D]">
                  Available ({accountType === 'demo' ? 'Demo' : currency}):
                </span>
                <span className="font-bold text-white font-mono-num">
                  {currency} {activeBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </span>
              </div>

              {[
                {
                  id: 'boost-2',
                  title: '+2% Payout Booster',
                  desc: 'Increases Fixed Time & OTC payouts by +2% across all pairs.',
                  cost: 0,
                  boost: 2,
                  badge: claimedFreeBoost && payoutBoostPercent >= 2 ? 'Active' : 'Free Perk',
                },
                {
                  id: 'boost-3',
                  title: '+3% Pro Yield Upgrade',
                  desc: 'Boost asset profitability (e.g., Gold OTC up to 98% payout).',
                  cost: 350,
                  boost: 3,
                  badge: `${currency} 350`,
                },
                {
                  id: 'boost-5',
                  title: '+5% VIP Maximum Yield',
                  desc: 'Unlock highest return rates & priority trade settlement.',
                  cost: 750,
                  boost: 5,
                  badge: `${currency} 750`,
                },
              ].map((offer) => {
                const isActive = payoutBoostPercent >= offer.boost;
                return (
                  <div
                    key={offer.id}
                    className="p-4 rounded-2xl bg-[#1B1C20] border border-[#25272D] space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-white flex items-center gap-1.5">
                          <Zap className="w-4 h-4 text-[#2AD365]" />
                          <span>{offer.title}</span>
                        </div>
                        <p className="text-xs text-[#8D929D] mt-1">{offer.desc}</p>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-[#24272E] text-[11px] font-bold font-mono-num text-[#2AD365] shrink-0">
                        {offer.badge}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={isActive}
                      onClick={() => {
                        const ok = onActivatePayoutBoost(offer.boost, offer.cost, offer.title);
                        if (ok) {
                          if (offer.cost === 0) setClaimedFreeBoost(true);
                          showFeedback(`${offer.title} activated on all assets!`);
                        } else {
                          showFeedback('Insufficient balance for this booster.');
                        }
                      }}
                      className={`w-full h-10 rounded-xl font-bold text-xs transition-colors ${
                        isActive
                          ? 'bg-[#262930] text-[#2AD365] cursor-default'
                          : 'bg-[#00F028] hover:bg-[#00DC25] text-[#051207] cursor-pointer'
                      }`}
                    >
                      {isActive
                        ? 'Currently Active on Terminal'
                        : offer.cost === 0
                        ? 'Activate Free +2% Boost'
                        : `Activate for ${currency} ${offer.cost}`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* ================= SUB-PAGE: SIGNALS & STRATEGIES ================= */}
          {subPage === 'signals' && (
            <div className="space-y-3 pt-1">
              <div className="p-4 rounded-2xl bg-[#1B1C20] border border-[#25272D] flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-white flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#2AD365]" />
                    <span>Live Chart Signals</span>
                  </div>
                  <p className="text-xs text-[#8D929D] mt-0.5">
                    Display real-time RSI + momentum Buy/Sell cues on the chart
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onToggleSignals();
                    showFeedback(
                      !showSignals ? 'Live Chart Signals enabled' : 'Live Chart Signals hidden'
                    );
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer shrink-0 ${
                    showSignals
                      ? 'bg-[#2AD365] text-[#07140B]'
                      : 'bg-[#262930] hover:bg-[#31353E] text-white'
                  }`}
                >
                  {showSignals ? 'ON' : 'Enable'}
                </button>
              </div>

              {[
                {
                  name: 'Scalp Momentum (5s–1m)',
                  desc: 'Pairs EMA (9) fast crossover with Live Signals for quick entries.',
                  indicators: ['ema'] as IndicatorType[],
                  signals: true,
                },
                {
                  name: 'Trend Rider (1m–5m)',
                  desc: 'Combines SMA (14) & EMA (9) ribbon to follow clean market trends.',
                  indicators: ['sma', 'ema'] as IndicatorType[],
                  signals: true,
                },
                {
                  name: 'Bollinger Reversal',
                  desc: 'Spot overextended wicks touching Bollinger Bands (20, 2).',
                  indicators: ['bollinger'] as IndicatorType[],
                  signals: true,
                },
              ].map((strat) => (
                <div
                  key={strat.name}
                  className="p-4 rounded-2xl bg-[#1B1C20] border border-[#25272D] space-y-3"
                >
                  <div>
                    <div className="text-sm font-bold text-white flex items-center gap-1.5">
                      <TrendingUp className="w-4 h-4 text-[#2AD365]" />
                      <span>{strat.name}</span>
                    </div>
                    <p className="text-xs text-[#8D929D] mt-1">{strat.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onApplyPreset(strat.indicators, strat.signals, strat.name);
                      handleClose();
                      onBackToChart();
                    }}
                    className="w-full h-10 rounded-xl bg-[#26282F] hover:bg-[#2AD365] hover:text-[#07140B] text-white font-bold text-xs transition-colors cursor-pointer"
                  >
                    Apply Strategy to Live Chart
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* ================= SUB-PAGE: RISK-FREE & SHIELDS ================= */}
          {subPage === 'shields' && (
            <div className="space-y-3 pt-1">
              <div className="p-4 rounded-2xl bg-[#1B1C20] border border-[#25272D] flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-[#38BDF8]/15 border border-[#38BDF8]/30 flex items-center justify-center">
                    <Shield className="w-5.5 h-5.5 text-[#38BDF8]" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-white">Your Active Shields</div>
                    <div className="text-xs text-[#8D929D]">
                      100% stake refund if an insured trade loses
                    </div>
                  </div>
                </div>
                <span className="text-2xl font-extrabold text-[#38BDF8] font-mono-num">
                  {riskFreeShields}
                </span>
              </div>

              {[
                {
                  count: 1,
                  cost: 0,
                  title: 'Level 6 Free Risk-Free Shield',
                  desc: `Complimentary trader shield (up to ${currency} 500 trade protection).`,
                  btnText: allowFreeShieldClaim
                    ? claimedFreeShield
                      ? 'Claim +1 Shield'
                      : 'Claim Free Shield'
                    : 'Free Claims Paused',
                  disabled: !allowFreeShieldClaim,
                },
                {
                  count: 3,
                  cost: 450,
                  title: '3x Shield Pack',
                  desc: 'Protect 3 consecutive trades from downside volatility.',
                  btnText: `Get 3 Shields · ${currency} 450`,
                  disabled: false,
                },
                {
                  count: 5,
                  cost: 700,
                  title: '5x Pro Protection Bundle',
                  desc: 'Best value shield bundle for active trading sessions.',
                  btnText: `Get 5 Shields · ${currency} 700`,
                  disabled: false,
                },
              ].map((pack) => (
                <div
                  key={pack.title}
                  className="p-4 rounded-2xl bg-[#1B1C20] border border-[#25272D] space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="text-sm font-bold text-white">{pack.title}</div>
                    <span className="text-xs font-bold font-mono-num text-[#38BDF8]">
                      +{pack.count} Shield{pack.count > 1 ? 's' : ''}
                    </span>
                  </div>
                  <p className="text-xs text-[#8D929D]">{pack.desc}</p>
                  <button
                    type="button"
                    disabled={pack.disabled}
                    onClick={() => {
                      if (pack.disabled) return;
                      const ok = onAddShields(pack.count, pack.cost, pack.title);
                      if (ok) {
                        if (pack.cost === 0) setClaimedFreeShield(true);
                        showFeedback(`+${pack.count} Risk-Free Shield added!`);
                      } else {
                        showFeedback('Insufficient balance for this shield pack.');
                      }
                    }}
                    className={`w-full h-10 rounded-xl font-bold text-xs transition-colors ${
                      pack.disabled
                        ? 'bg-[#24262C] text-[#6B707B] cursor-not-allowed'
                        : pack.cost === 0
                        ? 'bg-[#00F028] hover:bg-[#00DC25] text-[#051207] cursor-pointer'
                        : 'bg-[#26282F] hover:bg-[#31353E] text-white cursor-pointer'
                    }`}
                  >
                    {pack.btnText}
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* ================= SUB-PAGE: INDICATORS & TOOLS ================= */}
          {subPage === 'indicators' && (
            <div className="space-y-3 pt-1">
              <div className="p-4 rounded-2xl bg-[#1B1C20] border border-[#25272D] flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-white">Forex Market Mode</div>
                  <div className="text-xs text-[#8D929D]">
                    Switch chart instantly to Forex currency pairs
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onSwitchMode('Forex');
                    handleClose();
                    onBackToChart();
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#00F028] hover:bg-[#00DC25] text-[#051207] font-bold text-xs cursor-pointer shrink-0"
                >
                  Open Forex
                </button>
              </div>

              {(
                [
                  {
                    id: 'sma',
                    label: 'SMA',
                    name: 'SMA (14) Trend Line',
                    desc: 'Smooth 14-period Simple Moving Average plotted directly over candles.',
                  },
                  {
                    id: 'ema',
                    label: 'EMA',
                    name: 'EMA (9) Fast Momentum',
                    desc: 'Responsive Exponential Moving Average for spotting rapid price turns.',
                  },
                  {
                    id: 'bollinger',
                    label: 'Bollinger',
                    name: 'Bollinger Bands (20, 2)',
                    desc: 'Dynamic volatility envelope showing overbought & oversold channels.',
                  },
                ] as { id: IndicatorType; label: string; name: string; desc: string }[]
              ).map((ind) => {
                const enabled = activeIndicators.includes(ind.id);
                return (
                  <div
                    key={ind.id}
                    className="p-4 rounded-2xl bg-[#1B1C20] border border-[#25272D] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white flex items-center gap-2">
                        <Activity className="w-4 h-4 text-[#2AD365] shrink-0" />
                        <span className="truncate">{ind.name}</span>
                      </div>
                      <p className="text-xs text-[#8D929D] mt-1">{ind.desc}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onToggleIndicator(ind.id);
                        showFeedback(
                          `${ind.label} ${enabled ? 'removed from' : 'added to'} live chart`
                        );
                      }}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0 transition-colors ${
                        enabled
                          ? 'bg-[#2AD365] text-[#07140B]'
                          : 'bg-[#26282F] hover:bg-[#31353E] text-white'
                      }`}
                    >
                      {enabled && <Check className="w-3.5 h-3.5" />}
                      <span>{enabled ? 'Active' : 'Add'}</span>
                    </button>
                  </div>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  handleClose();
                  onBackToChart();
                }}
                className="w-full h-11 rounded-xl bg-[#2AD365] hover:bg-[#22BF59] text-[#07140B] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <LineChart className="w-4 h-4" />
                <span>View Indicators on Live Chart</span>
              </button>
            </div>
          )}

          {/* ================= SUB-PAGE: MARKET INFO ================= */}
          {subPage === 'info' && (
            <div className="space-y-3 pt-1">
              <div className="p-4 rounded-2xl bg-[#1B1C20] border border-[#25272D] space-y-2">
                <div className="text-sm font-bold text-white">How Market Features Work</div>
                <p className="text-xs text-[#8D929D] leading-relaxed">
                  Market gives you instant access to Trading Conditions upgrades, automated
                  Signals &amp; Strategies, Risk-Free Shields, and pro technical Indicators that
                  sync directly with your live trading chart.
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-[#1B1C20] border border-[#25272D] space-y-2">
                <div className="text-sm font-bold text-white">Demo &amp; Live Account Sync</div>
                <p className="text-xs text-[#8D929D] leading-relaxed">
                  All active shields, payout boosters, and indicator presets work across both Demo
                  Account and {currency} Account sessions in real time.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubPage('main')}
                className="w-full h-10 rounded-xl bg-[#26282F] hover:bg-[#31353E] text-white font-bold text-xs cursor-pointer"
              >
                Back to Market
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const MarketView = React.memo(MarketViewInner, areModalPropsEqual);
