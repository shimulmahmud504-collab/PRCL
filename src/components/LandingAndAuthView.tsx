import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ALL_COUNTRIES, POPULAR_COUNTRIES } from '../data/countries';
import { TradingAsset } from '../types/trading';
import { AssetIcon } from './Icons';
import {
  formatFirebaseAuthError,
  registerWithEmailPassword,
  resetPasswordWithEmail,
  signInWithEmailPassword,
} from '../firebase';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Eye,
  EyeOff,
  Globe,
  Lock,
  Mail,
  Monitor,
  Search,
  Smartphone,
  User as UserIcon,
} from 'lucide-react';

export type PortalViewMode = 'landing' | 'login' | 'register' | 'terminal';

const HERO_IMG = '/src/assets/images/hero_trading_terminal_1796148477830.jpg';
const MOBILE_IMG = '/src/assets/images/mobile_trading_mockup_1796148477668.jpg';
const VAULT_IMG = '/src/assets/images/global_liquidity_vault_1796148478171.jpg';

function GoogleGIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.24 1.25-.96 2.31-2.04 3.02l3.3 2.56c1.92-1.77 3.04-4.38 3.04-7.48 0-.72-.06-1.42-.19-2.08H12z"
      />
      <path
        fill="#34A853"
        d="M12 22c2.75 0 5.06-.91 6.75-2.47l-3.3-2.56c-.91.61-2.08.98-3.45.98-2.65 0-4.9-1.79-5.7-4.2H2.89v2.64C4.57 19.72 8.02 22 12 22z"
      />
      <path
        fill="#4A90E2"
        d="M6.3 13.75A5.99 5.99 0 0 1 5.98 12c0-.61.11-1.2.32-1.75V7.61H2.89A9.97 9.97 0 0 0 2 12c0 1.61.39 3.14 1.09 4.39l3.21-2.64z"
      />
      <path
        fill="#FBBC05"
        d="M12 6.05c1.5 0 2.84.52 3.9 1.53l2.92-2.92C17.05 3.01 14.74 2 12 2 8.02 2 4.57 4.28 2.89 7.61l3.41 2.64c.8-2.41 3.05-4.2 5.7-4.2z"
      />
    </svg>
  );
}

interface MediaImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle: string;
}

const ResilientMediaImage: React.FC<MediaImageProps> = ({
  src,
  alt,
  className = '',
  fallbackTitle,
}) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`w-full h-full bg-gradient-to-br from-[#191C22] via-[#131519] to-[#0D1A12] flex flex-col items-center justify-center p-6 text-center ${className}`}
      >
        <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true" className="mb-3 opacity-80">
          <rect x="6" y="24" width="6" height="14" rx="2" fill="#2AD365" />
          <rect x="16" y="18" width="6" height="20" rx="2" fill="#FF5A65" />
          <rect x="26" y="12" width="6" height="26" rx="2" fill="#2AD365" />
          <rect x="36" y="8" width="6" height="30" rx="2" fill="#00F028" />
        </svg>
        <span className="text-xs font-semibold text-[#9CA3AF]">{fallbackTitle}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

function evaluatePasswordStrength(pw: string): {
  score: number;
  label: 'Too Short' | 'Weak' | 'Fair' | 'Strong';
  barColor: string;
  textColor: string;
} {
  if (pw.length === 0 || pw.length < 6) {
    return {
      score: pw.length === 0 ? 0 : 1,
      label: 'Too Short',
      barColor: 'bg-[#FF5A65]',
      textColor: 'text-[#FF5A65]',
    };
  }
  let points = 1;
  if (pw.length >= 8) points += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) points += 1;
  if (/[0-9]/.test(pw) || /[^A-Za-z0-9]/.test(pw)) points += 1;

  if (points <= 2) {
    return { score: 2, label: 'Weak', barColor: 'bg-[#F59E0B]', textColor: 'text-[#F59E0B]' };
  }
  if (points === 3) {
    return { score: 3, label: 'Fair', barColor: 'bg-[#4C7BFF]', textColor: 'text-[#4C7BFF]' };
  }
  return { score: 4, label: 'Strong', barColor: 'bg-[#00F028]', textColor: 'text-[#2AD365]' };
}

/* ============================================================================
 * 1. LANDING PAGE (ALL FEATURE/MARKET CLICKS ROUTE DIRECTLY TO REGISTRATION)
 * ============================================================================ */

interface LandingViewProps {
  brandName: string;
  assets: TradingAsset[];
  isPhoneFrame: boolean;
  frameMode: 'desktop' | 'phone';
  onChangeFrameMode: (mode: 'desktop' | 'phone') => void;
  onNavigateAuth: (mode: 'login' | 'register') => void;
}

const LandingViewInner: React.FC<LandingViewProps> = ({
  brandName,
  assets,
  isPhoneFrame,
  frameMode,
  onChangeFrameMode,
  onNavigateAuth,
}) => {
  const cleanBrand = (brandName || 'Altrix').trim();
  const topAssets = useMemo(() => assets.filter((a) => a.enabled !== false).slice(0, 8), [assets]);

  const goRegister = () => onNavigateAuth('register');

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="w-full h-full overflow-y-auto overflow-x-hidden bg-[#121315] text-[#F1F3F5]">
      {/* Top Bar Contract: 3 zones separated by gap-8 (wordmark, nav links, 1 primary action) */}
      <header
        className={`sticky top-0 z-40 bg-[#121315]/92 backdrop-blur-md border-b border-[#22252D] ${
          isPhoneFrame ? 'px-4 py-3' : 'px-5 lg:px-10 py-3.5'
        }`}
      >
        <div
          className={`mx-auto flex items-center justify-between gap-8 ${
            isPhoneFrame ? 'max-w-full' : 'max-w-[1200px]'
          }`}
        >
          {/* Zone 1: Single clean text wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('top');
            }}
            className="text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F028] rounded"
          >
            {cleanBrand}
          </a>

          {/* Zone 2: Clean single-line navigation links */}
          {!isPhoneFrame && (
            <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#9CA3AF]">
              <button
                type="button"
                onClick={() => scrollToSection('markets')}
                className="hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Markets
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('features')}
                className="hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Capabilities
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('security')}
                className="hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Security
              </button>
              <button
                type="button"
                onClick={() => onNavigateAuth('login')}
                className="hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Sign In
              </button>
            </nav>
          )}

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            {isPhoneFrame && (
              <button
                type="button"
                onClick={() => onNavigateAuth('login')}
                className="text-xs font-semibold text-[#D1D5DB] hover:text-white whitespace-nowrap shrink-0 cursor-pointer px-2 py-2"
              >
                Sign In
              </button>
            )}
            <button
              type="button"
              onClick={goRegister}
              className="px-4 py-2 text-xs font-bold bg-[#00F028] hover:bg-[#00DC25] active:scale-[0.98] text-[#051207] rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              Get Started
            </button>
          </div>
        </div>
      </header>

      <main
        id="top"
        className={isPhoneFrame ? 'px-4 py-6 space-y-10' : 'px-5 lg:px-10 py-10 lg:py-14 space-y-16'}
      >
        <div className={isPhoneFrame ? 'space-y-10' : 'max-w-[1200px] mx-auto space-y-20'}>
          {/* Frame Preview Switcher Toolbar (below header, desktop viewports only) */}
          {!isPhoneFrame && (
            <div className="hidden lg:flex items-center justify-between border-b border-[#1E2128] pb-4 animate-enter-up">
              <div className="flex items-center gap-2 text-xs text-[#8E94A0]">
                <span>Fixed Time</span>
                <span aria-hidden="true">·</span>
                <span>Forex</span>
                <span aria-hidden="true">·</span>
                <span>Crypto</span>
                <span aria-hidden="true">·</span>
                <span>Equities</span>
              </div>

              <div className="flex items-center gap-1 bg-[#181A1F] border border-[#262932] rounded-xl p-1">
                <button
                  type="button"
                  onClick={() => onChangeFrameMode('desktop')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                    frameMode === 'desktop'
                      ? 'bg-[#262932] text-white'
                      : 'text-[#8E94A0] hover:text-white'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>Desktop Frame</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeFrameMode('phone')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                    frameMode === 'phone'
                      ? 'bg-[#2AD365] text-[#07140B]'
                      : 'text-[#8E94A0] hover:text-white'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Phone Frame</span>
                </button>
              </div>
            </div>
          )}

          {/* ================= HERO SECTION ================= */}
          <section
            className={`grid gap-8 ${
              isPhoneFrame ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12 items-stretch'
            }`}
          >
            <div
              className={`${
                isPhoneFrame ? '' : 'lg:col-span-6 lg:py-4'
              } flex flex-col justify-between gap-6 animate-enter-up`}
            >
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-xs font-medium text-[#2AD365]">
                  <span>Fixed Time Terminal</span>
                  <span aria-hidden="true" className="text-[#4B5563]">·</span>
                  <span className="text-[#9CA3AF]">Multi-Currency Settlement</span>
                </div>

                <h1
                  className={`font-extrabold tracking-tight text-white leading-[1.08] [text-wrap:balance] ${
                    isPhoneFrame
                      ? 'text-[30px]'
                      : 'text-[clamp(2.25rem,4vw,3.55rem)] max-w-xl'
                  }`}
                >
                  Precision candlestick execution for disciplined traders.
                </h1>

                <p className="text-[15px] leading-relaxed text-[#A3A9B5] max-w-xl">
                  Trade global currencies, metals, crypto, and equities with millisecond candle updates, built-in Risk-Free Shields, and direct BDT, USD, USDT, and EUR wallet support.
                </p>
              </div>

              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={goRegister}
                    className="px-6 py-3 rounded-xl bg-[#00F028] hover:bg-[#00DC25] active:scale-[0.98] text-[#051207] font-bold text-sm inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span>Create Free Account</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigateAuth('login')}
                    className="px-5 py-3 rounded-xl bg-[#1A1C21] hover:bg-[#23262E] border border-[#2C303A] text-white font-semibold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span>Sign In</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#8A909E]">
                  <span>10,000 Demo balance unlocked after registration</span>
                  <span aria-hidden="true">·</span>
                  <span>Instant Google or Email signup</span>
                </div>
              </div>
            </div>

            {/* Hero Dominant Visual Focal Carrier (Click goes straight to Registration) */}
            <div
              onClick={goRegister}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  goRegister();
                }
              }}
              className={`${
                isPhoneFrame ? 'aspect-[16/10]' : 'lg:col-span-6 min-h-[340px]'
              } relative rounded-2xl overflow-hidden border border-[#262932] bg-[#16181D] animate-enter-up-delay-1 cursor-pointer group`}
            >
              <ResilientMediaImage
                src={HERO_IMG}
                alt={`${cleanBrand} desktop candlestick trading terminal`}
                fallbackTitle={`${cleanBrand} Trading Workstation`}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#121315]/90 via-[#121315]/20 to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-4">
                <div>
                  <div className="text-xs font-medium text-[#9CA3AF]">Featured Pair</div>
                  <div className="text-base font-bold text-white font-mono-num">
                    ANT OTC · 85% Payout
                  </div>
                </div>
                <span className="px-3.5 py-2 rounded-lg bg-[#16181D]/90 group-hover:bg-[#00F028] border border-[#2F333F] group-hover:border-[#00F028] text-xs font-semibold text-white group-hover:text-[#051207] whitespace-nowrap shrink-0 transition-colors">
                  Register to Trade
                </span>
              </div>
            </div>
          </section>

          {/* ================= QUANTITATIVE KPI STRIP ================= */}
          <section
            aria-label="Platform metrics"
            className={`grid border-y border-[#22252D] animate-enter-up-delay-2 ${
              isPhoneFrame
                ? 'grid-cols-2 divide-y divide-[#22252D]'
                : 'grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#22252D]'
            }`}
          >
            <div className="py-5 px-4">
              <div className="text-2xl font-extrabold text-white font-mono-num tabular-nums">
                95%
              </div>
              <div className="text-xs text-[#8E94A0] mt-1">Maximum asset return per trade</div>
            </div>
            <div className="py-5 px-4">
              <div className="text-2xl font-extrabold text-white font-mono-num tabular-nums">
                5s – 15m
              </div>
              <div className="text-xs text-[#8E94A0] mt-1">Fixed-time expiry horizons</div>
            </div>
            <div className="py-5 px-4">
              <div className="text-2xl font-extrabold text-white font-mono-num tabular-nums">
                BDT · USD · USDT
              </div>
              <div className="text-xs text-[#8E94A0] mt-1">Selectable wallet currencies &amp; EUR</div>
            </div>
            <div className="py-5 px-4">
              <div className="text-2xl font-extrabold text-[#2AD365] font-mono-num tabular-nums">
                0% Fee
              </div>
              <div className="text-xs text-[#8E94A0] mt-1">Zero order opening commission</div>
            </div>
          </section>

          {/* ================= MARKETS SECTION ================= */}
          <section id="markets" className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-xl lg:text-2xl font-bold text-white tracking-tight">
                  Active Market Instruments
                </h2>
                <p className="text-sm text-[#8E94A0] mt-1">
                  Create your free trading account to unlock live charts and fixed-time execution on all pairs.
                </p>
              </div>
              <button
                type="button"
                onClick={goRegister}
                className="text-xs font-semibold text-[#2AD365] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
              >
                Register to view all assets
              </button>
            </div>

            <div
              className={`grid gap-3 ${
                isPhoneFrame ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
              }`}
            >
              {topAssets.map((asset) => (
                <button
                  key={asset.id}
                  type="button"
                  onClick={goRegister}
                  className="p-4 rounded-2xl bg-[#16181D] hover:bg-[#1C1F26] border border-[#242730] text-left transition-colors cursor-pointer group"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <AssetIcon iconType={asset.iconType} className="w-8 h-8 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate">{asset.name}</div>
                        <div className="text-xs text-[#8A909E]">{asset.category}</div>
                      </div>
                    </div>
                    <span className="text-sm font-extrabold font-mono-num tabular-nums text-[#2AD365] shrink-0">
                      {asset.payout}%
                    </span>
                  </div>
                  <div className="mt-4 pt-3 border-t border-[#22252D] flex items-center justify-between text-xs font-mono-num tabular-nums">
                    <span className="text-[#A3A9B5]">
                      {asset.basePrice.toFixed(asset.decimals)}
                    </span>
                    <span
                      className={
                        asset.change24h >= 0 ? 'text-[#2AD365]' : 'text-[#FF5A65]'
                      }
                    >
                      {asset.change24h >= 0 ? '+' : ''}
                      {asset.change24h.toFixed(2)}%
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* ================= CAPABILITIES ASYMMETRIC BENTO ================= */}
          <section id="features" className="space-y-6">
            <div>
              <h2 className="text-xl lg:text-2xl font-bold text-white tracking-tight">
                Built for speed across desktop and mobile
              </h2>
              <p className="text-sm text-[#8E94A0] mt-1 max-w-2xl">
                Every workflow in {cleanBrand} keeps the chart centered while giving fast access to indicators, shields, and localized funding.
              </p>
            </div>

            <div
              className={`grid gap-6 ${
                isPhoneFrame ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12 items-stretch'
              }`}
            >
              {/* Left Column: Numbered Capabilities + Vault Card */}
              <div className={`${isPhoneFrame ? '' : 'lg:col-span-7'} flex flex-col gap-6`}>
                <div className="p-6 rounded-2xl bg-[#16181D] border border-[#242730] space-y-5">
                  <button
                    type="button"
                    onClick={goRegister}
                    className="w-full text-left space-y-1.5 cursor-pointer group"
                  >
                    <h3 className="text-base font-bold text-white group-hover:text-[#2AD365] transition-colors">
                      01. Multi-Timeframe Charting &amp; Technical Overlays
                    </h3>
                    <p className="text-sm text-[#9CA3AF] leading-relaxed">
                      Inspect 5s, 15s, 30s, 1m, 5m, and 15m candlesticks with interactive SMA, EMA, and Bollinger Band overlays that update without layout stutter.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={goRegister}
                    className="w-full text-left border-t border-[#22252D] pt-5 space-y-1.5 cursor-pointer group"
                  >
                    <h3 className="text-base font-bold text-white group-hover:text-[#2AD365] transition-colors">
                      02. Risk-Free Shields &amp; Boost Cubes
                    </h3>
                    <p className="text-sm text-[#9CA3AF] leading-relaxed">
                      Protect eligible positions with Risk-Free Shields so unfavorable expiries return your stake directly to your account balance.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={goRegister}
                    className="w-full text-left border-t border-[#22252D] pt-5 space-y-1.5 cursor-pointer group"
                  >
                    <h3 className="text-base font-bold text-white group-hover:text-[#2AD365] transition-colors">
                      03. Localized Wallets &amp; Instant Crypto QR Gateways
                    </h3>
                    <p className="text-sm text-[#9CA3AF] leading-relaxed">
                      Fund and withdraw using bKash, Nagad, or scanned Crypto/USDT QR wallets while viewing balances seamlessly in BDT, USD, USDT, or EUR.
                    </p>
                  </button>
                </div>

                {/* Global Vault Image Card */}
                <div
                  onClick={goRegister}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      goRegister();
                    }
                  }}
                  className="rounded-2xl overflow-hidden border border-[#242730] bg-[#16181D] hover:bg-[#1A1D24] transition-colors grid grid-cols-1 sm:grid-cols-5 items-stretch cursor-pointer"
                >
                  <div className="sm:col-span-2 min-h-[180px]">
                    <ResilientMediaImage
                      src={VAULT_IMG}
                      alt="Encrypted multi-currency settlement vault"
                      fallbackTitle="Segregated Settlement Vault"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="sm:col-span-3 p-6 flex flex-col justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold text-white">
                        04. Dedicated Vault Segregation
                      </h3>
                      <p className="text-sm text-[#9CA3AF] mt-1.5 leading-relaxed">
                        Transfer funds instantaneously between your active trading balance and protected Vault reserves without waiting periods.
                      </p>
                    </div>
                    <div>
                      <span className="text-xs font-bold text-[#2AD365] inline-flex items-center gap-1">
                        <span>Open Vault-ready account</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Pocket Phone Frame Showcase */}
              <div
                onClick={goRegister}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    goRegister();
                  }
                }}
                className={`${
                  isPhoneFrame ? '' : 'lg:col-span-5'
                } rounded-2xl border border-[#242730] bg-[#16181D] hover:bg-[#1A1D24] transition-colors p-6 flex flex-col justify-between gap-6 cursor-pointer`}
              >
                <div className="space-y-2">
                  <div className="text-xs font-medium text-[#2AD365]">
                    Responsive Desktop &amp; Phone Frame
                  </div>
                  <h3 className="text-lg font-bold text-white">
                    Trade seamlessly on any screen size
                  </h3>
                  <p className="text-sm text-[#9CA3AF] leading-relaxed">
                    Switch between full-screen multi-panel desktop control and ergonomic one-handed Phone Frame execution with unified cloud sync.
                  </p>
                </div>

                <div className="relative rounded-xl overflow-hidden border border-[#262932] aspect-[3/4] max-h-[380px] mx-auto w-full animate-float-subtle">
                  <ResilientMediaImage
                    src={MOBILE_IMG}
                    alt={`${cleanBrand} mobile phone trading frame preview`}
                    fallbackTitle={`${cleanBrand} Mobile Frame`}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#121315]/80 via-transparent to-transparent" />
                </div>

                {!isPhoneFrame && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onChangeFrameMode('phone');
                    }}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#1E2128] hover:bg-[#262A33] border border-[#2E323D] text-xs font-semibold text-white inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Smartphone className="w-4 h-4 text-[#2AD365]" />
                    <span>Preview Phone Frame Layout</span>
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* ================= SECURITY & TRUST PROOF SECTION ================= */}
          <section
            id="security"
            className="rounded-2xl border border-[#242730] bg-[#16181D] p-6 lg:p-8 space-y-6"
          >
            <div className="max-w-2xl">
              <h2 className="text-xl lg:text-2xl font-bold text-white tracking-tight">
                Account Integrity &amp; Security Architecture
              </h2>
              <p className="text-sm text-[#8E94A0] mt-1">
                Strict identity isolation, verified login sessions, and tamper-resistant client execution.
              </p>
            </div>

            <div
              className={`grid gap-6 pt-2 border-t border-[#22252D] ${
                isPhoneFrame ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-3'
              }`}
            >
              <div className="space-y-2">
                <div className="text-sm font-bold text-white">Verified Authentication</div>
                <p className="text-xs text-[#9CA3AF] leading-relaxed">
                  Register with Country, Name, and encrypted Password or sign in instantly with your verified Google account.
                </p>
              </div>
              <div className="space-y-2">
                <div className="text-sm font-bold text-white">Isolated Profile Records</div>
                <p className="text-xs text-[#9CA3AF] leading-relaxed">
                  Personal contact details and country settings remain strictly scoped to your authenticated user profile.
                </p>
              </div>
              <div className="space-y-2">
                <div className="text-sm font-bold text-white">2FA &amp; Risk Controls</div>
                <p className="text-xs text-[#9CA3AF] leading-relaxed">
                  Manage Two-Factor verification, password changes, and balance currency display from your Settings hub.
                </p>
              </div>
            </div>
          </section>

          {/* ================= FINAL CONVERSION BLOCK ================= */}
          <section className="rounded-2xl border border-[#262932] bg-gradient-to-br from-[#16191F] to-[#121614] p-6 lg:p-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <h2 className="text-2xl lg:text-3xl font-extrabold text-white tracking-tight [text-wrap:balance]">
                Ready to start trading on {cleanBrand}?
              </h2>
              <p className="text-sm text-[#9CA3AF]">
                Create your account with your Country and Name in under a minute to enter the live &amp; demo trading terminal.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={goRegister}
                className="px-6 py-3 rounded-xl bg-[#00F028] hover:bg-[#00DC25] active:scale-[0.98] text-[#051207] font-bold text-sm transition-all cursor-pointer whitespace-nowrap"
              >
                Create Free Account
              </button>
              <button
                type="button"
                onClick={() => onNavigateAuth('login')}
                className="px-5 py-3 rounded-xl bg-[#1D2027] hover:bg-[#262A34] border border-[#2E323D] text-white font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                Sign In
              </button>
            </div>
          </section>

          {/* ================= QUIET FOOTER ================= */}
          <footer className="border-t border-[#22252D] pt-6 pb-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#7E8490]">
            <div className="space-y-1">
              <div className="font-bold text-white text-sm">{cleanBrand}</div>
              <p>
                Trading fixed-time instruments involves financial risk. Practice responsibly on your Demo account before funding Live trades.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-5 shrink-0">
              <button
                type="button"
                onClick={() => onNavigateAuth('login')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={goRegister}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Register
              </button>
            </div>
          </footer>
        </div>
      </main>
    </div>
  );
};

export const LandingView = React.memo(LandingViewInner);

/* ============================================================================
 * 2. AUTHENTICATION PAGE (LOGIN & REGISTRATION WITH SEARCHABLE COUNTRY PICKER)
 * ============================================================================ */

export interface RegistrationPayload {
  fullName: string;
  country: string;
  email: string;
  emailVerified: boolean;
}

interface AuthScreenViewProps {
  mode: 'login' | 'register';
  brandName: string;
  isPhoneFrame: boolean;
  frameMode: 'desktop' | 'phone';
  onChangeFrameMode: (mode: 'desktop' | 'phone') => void;
  onSwitchMode: (mode: 'login' | 'register') => void;
  onBackToLanding: () => void;
  onGoogleSignIn: (pendingProfile?: { fullName?: string; country?: string }) => Promise<void>;
  onEmailAuthComplete: (payload: RegistrationPayload) => void;
}

const AuthScreenViewInner: React.FC<AuthScreenViewProps> = ({
  mode,
  brandName,
  isPhoneFrame,
  frameMode,
  onChangeFrameMode,
  onSwitchMode,
  onBackToLanding,
  onGoogleSignIn,
  onEmailAuthComplete,
}) => {
  const cleanBrand = (brandName || 'Altrix').trim();

  // Form Fields
  const [fullName, setFullName] = useState('');
  const [country, setCountry] = useState('Bangladesh');
  const [countryDropdownOpen, setCountryDropdownOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');
  const countryDropdownRef = useRef<HTMLDivElement | null>(null);
  const countrySearchInputRef = useRef<HTMLInputElement | null>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [agreedTerms, setAgreedTerms] = useState(true);

  // UI & Async Feedback States
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [forgotMode, setForgotMode] = useState(false);

  const pwStrength = evaluatePasswordStrength(password);

  // Close searchable country dropdown on outside click or Escape
  useEffect(() => {
    if (!countryDropdownOpen) return;
    const focusTimer = window.setTimeout(() => {
      countrySearchInputRef.current?.focus();
    }, 30);

    const handlePointerDown = (e: PointerEvent) => {
      if (
        countryDropdownRef.current &&
        !countryDropdownRef.current.contains(e.target as Node)
      ) {
        setCountryDropdownOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCountryDropdownOpen(false);
      }
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [countryDropdownOpen]);

  // Show a small popular list initially; search across all 195+ countries when typing
  const displayedCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) {
      return POPULAR_COUNTRIES;
    }
    return ALL_COUNTRIES.filter((c) => c.name.toLowerCase().includes(q));
  }, [countrySearch]);

  const resetMessages = () => {
    setErrorMsg(null);
    setInfoMsg(null);
  };

  const handleSwitch = (next: 'login' | 'register') => {
    resetMessages();
    setForgotMode(false);
    setCountryDropdownOpen(false);
    onSwitchMode(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    if (forgotMode) {
      setIsSubmitting(true);
      try {
        await resetPasswordWithEmail(cleanEmail);
        setInfoMsg(`Password reset instructions sent to ${cleanEmail}. Check your inbox.`);
        setForgotMode(false);
      } catch (err) {
        setErrorMsg(formatFirebaseAuthError(err));
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (mode === 'register') {
      const cleanName = fullName.trim();
      if (cleanName.length < 2) {
        setErrorMsg('Please enter your full name (at least 2 characters).');
        return;
      }
      if (!country) {
        setErrorMsg('Please select your country.');
        return;
      }
      if (password.length < 6) {
        setErrorMsg('Password must be at least 6 characters.');
        return;
      }
      if (!agreedTerms) {
        setErrorMsg('Please accept the Terms of Service and Risk Notice to register.');
        return;
      }

      setIsSubmitting(true);
      try {
        const { user } = await registerWithEmailPassword(cleanEmail, password, cleanName);
        onEmailAuthComplete({
          fullName: cleanName,
          country,
          email: user.email || cleanEmail,
          emailVerified: user.emailVerified,
        });
      } catch (err) {
        setErrorMsg(formatFirebaseAuthError(err));
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Login mode
    if (password.length < 1) {
      setErrorMsg('Please enter your password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const user = await signInWithEmailPassword(cleanEmail, password);
      onEmailAuthComplete({
        fullName: user.displayName || cleanEmail.split('@')[0] || 'Trader',
        country,
        email: user.email || cleanEmail,
        emailVerified: user.emailVerified,
      });
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleClick = async () => {
    resetMessages();
    setIsGoogleLoading(true);
    try {
      await onGoogleSignIn({
        fullName: fullName.trim() || undefined,
        country: mode === 'register' ? country : undefined,
      });
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err));
    } finally {
      setIsGoogleLoading(false);
    }
  };

  return (
    <div className="w-full h-full overflow-y-auto overflow-x-hidden bg-[#121315] text-[#F1F3F5] flex flex-col">
      {/* Compact Top Navigation Header */}
      <header
        className={`shrink-0 border-b border-[#22252D] bg-[#121315]/95 backdrop-blur-md ${
          isPhoneFrame ? 'px-4 py-3' : 'px-5 lg:px-10 py-3.5'
        }`}
      >
        <div
          className={`mx-auto flex items-center justify-between gap-4 ${
            isPhoneFrame ? 'max-w-full' : 'max-w-[1200px]'
          }`}
        >
          <button
            type="button"
            onClick={onBackToLanding}
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#9CA3AF] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to {cleanBrand}</span>
          </button>

          {!isPhoneFrame && (
            <div className="hidden lg:flex items-center gap-1 bg-[#181A1F] border border-[#262932] rounded-xl p-1">
              <button
                type="button"
                onClick={() => onChangeFrameMode('desktop')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  frameMode === 'desktop'
                    ? 'bg-[#262932] text-white'
                    : 'text-[#8E94A0] hover:text-white'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>Desktop</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeFrameMode('phone')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  frameMode === 'phone'
                    ? 'bg-[#2AD365] text-[#07140B]'
                    : 'text-[#8E94A0] hover:text-white'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Phone</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => handleSwitch(mode === 'register' ? 'login' : 'register')}
            className="text-xs font-semibold text-[#2AD365] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
          >
            {mode === 'register' ? 'Sign In' : 'Create Account'}
          </button>
        </div>
      </header>

      {/* Main Auth Body */}
      <div
        className={`flex-1 flex items-center justify-center ${
          isPhoneFrame ? 'p-4' : 'p-5 lg:p-10'
        }`}
      >
        <div
          className={`w-full ${
            isPhoneFrame
              ? 'max-w-full'
              : 'max-w-[1040px] grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch'
          } animate-fade-scale`}
        >
          {/* Desktop Left Architectural Visual Panel */}
          {!isPhoneFrame && (
            <div className="hidden lg:flex lg:col-span-6 relative rounded-3xl overflow-hidden border border-[#262932] bg-[#16181D] flex-col justify-between">
              <ResilientMediaImage
                src={mode === 'register' ? VAULT_IMG : HERO_IMG}
                alt={`${cleanBrand} account security`}
                fallbackTitle={`${cleanBrand} Trading Access`}
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#121315] via-[#121315]/55 to-[#121315]/25" />

              <div className="relative z-10 p-8">
                <div className="text-lg font-extrabold text-white tracking-tight">
                  {cleanBrand}
                </div>
              </div>

              <div className="relative z-10 p-8 space-y-5">
                <div className="space-y-2">
                  <h2 className="text-2xl font-extrabold text-white leading-snug [text-wrap:balance]">
                    {mode === 'register'
                      ? 'Create your multi-currency trader profile.'
                      : 'Welcome back to your trading desk.'}
                  </h2>
                  <p className="text-sm text-[#C1C7D0] leading-relaxed">
                    {mode === 'register'
                      ? 'Access fixed-time candlestick markets, Risk-Free Shields, and BDT, USD, USDT, or EUR wallets with one account.'
                      : 'Resume live candlestick charts, open positions, and wallet transfers from desktop or mobile.'}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-white/10 text-xs">
                  <div>
                    <div className="font-bold text-white font-mono-num">85% Payout</div>
                    <div className="text-[#9CA3AF] mt-0.5">ANT OTC &amp; top pairs</div>
                  </div>
                  <div>
                    <div className="font-bold text-[#2AD365] font-mono-num">10,000 Demo</div>
                    <div className="text-[#9CA3AF] mt-0.5">Instant risk-free practice</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Auth Form Container */}
          <div
            className={`${
              isPhoneFrame ? 'w-full' : 'lg:col-span-6'
            } rounded-3xl bg-[#16181D] border border-[#242730] ${
              isPhoneFrame ? 'p-5' : 'p-6 sm:p-8'
            } flex flex-col justify-between space-y-5`}
          >
            {/* Segmented Mode Switcher: Create Account vs Sign In */}
            <div className="space-y-4">
              <div className="grid grid-cols-2 p-1 rounded-xl bg-[#111215] border border-[#242730]">
                <button
                  type="button"
                  onClick={() => handleSwitch('register')}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    mode === 'register'
                      ? 'bg-[#242832] text-white'
                      : 'text-[#8A909E] hover:text-white'
                  }`}
                >
                  Create Account
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitch('login')}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    mode === 'login'
                      ? 'bg-[#242832] text-white'
                      : 'text-[#8A909E] hover:text-white'
                  }`}
                >
                  Sign In
                </button>
              </div>

              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                  {forgotMode
                    ? 'Reset your password'
                    : mode === 'register'
                    ? `Join ${cleanBrand}`
                    : `Sign in to ${cleanBrand}`}
                </h1>
                <p className="text-xs text-[#8E94A0] mt-1">
                  {forgotMode
                    ? 'Enter your account email and we will send reset instructions.'
                    : mode === 'register'
                    ? 'Select your country, enter your details, or continue with Google.'
                    : 'Use your email and password or continue with Google.'}
                </p>
              </div>
            </div>

            {/* Alerts */}
            {errorMsg && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-[#2A1519] border border-[#FF5A65]/40 text-xs text-[#FF858D] flex items-start gap-2.5 leading-relaxed"
              >
                <AlertCircle className="w-4 h-4 text-[#FF5A65] shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {infoMsg && (
              <div
                role="status"
                className="p-3 rounded-xl bg-[#132619] border border-[#2AD365]/40 text-xs text-[#69E892] flex items-start gap-2.5 leading-relaxed"
              >
                <CheckCircle2 className="w-4 h-4 text-[#2AD365] shrink-0 mt-0.5" />
                <span>{infoMsg}</span>
              </div>
            )}

            {/* Main Credentials Form */}
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5" noValidate>
              {mode === 'register' && !forgotMode && (
                <>
                  {/* Custom Searchable Country Dropdown (No Phone Numbers / Dial Codes) */}
                  <div ref={countryDropdownRef} className="relative">
                    <label
                      htmlFor="auth-country-btn"
                      className="block text-xs font-semibold text-[#B4BAC5] mb-1.5"
                    >
                      Country / Region
                    </label>
                    <button
                      id="auth-country-btn"
                      type="button"
                      aria-expanded={countryDropdownOpen}
                      aria-haspopup="listbox"
                      onClick={() => setCountryDropdownOpen((v) => !v)}
                      className="w-full h-11 px-3.5 rounded-xl bg-[#111215] border border-[#2B2E38] hover:border-[#3A3E4A] focus:border-[#2AD365] focus:outline-none text-sm text-white flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Globe className="w-4 h-4 text-[#7C828E] shrink-0" />
                        <span className="truncate">{country}</span>
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#7C828E] shrink-0 transition-transform ${
                          countryDropdownOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {countryDropdownOpen && (
                      <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 rounded-2xl bg-[#181A20] border border-[#2F333F] shadow-2xl overflow-hidden animate-fade-scale">
                        <div className="p-2.5 border-b border-[#242730]">
                          <div className="relative">
                            <Search className="w-3.5 h-3.5 text-[#7C828E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              ref={countrySearchInputRef}
                              id="auth-country-search"
                              type="text"
                              value={countrySearch}
                              onChange={(e) => setCountrySearch(e.target.value)}
                              placeholder="Search your country..."
                              className="w-full h-9 pl-8 pr-3 rounded-xl bg-[#111215] border border-[#2A2D37] focus:border-[#2AD365] focus:outline-none text-xs text-white placeholder:text-[#666C78]"
                            />
                          </div>
                          {!countrySearch.trim() && (
                            <div className="mt-1.5 px-1 text-[10.5px] text-[#7C828E]">
                              Popular countries · Type above to search all countries
                            </div>
                          )}
                        </div>

                        <div role="listbox" className="max-h-52 overflow-y-auto p-1.5 space-y-0.5">
                          {displayedCountries.length === 0 ? (
                            <div className="px-3 py-4 text-center text-xs text-[#8A909E]">
                              No matching country found
                            </div>
                          ) : (
                            displayedCountries.map((c) => {
                              const active = c.name === country;
                              return (
                                <button
                                  key={c.code}
                                  type="button"
                                  role="option"
                                  aria-selected={active}
                                  onClick={() => {
                                    setCountry(c.name);
                                    setCountryDropdownOpen(false);
                                    setCountrySearch('');
                                  }}
                                  className={`w-full px-3 py-2 rounded-xl text-left text-xs font-medium flex items-center justify-between cursor-pointer transition-colors ${
                                    active
                                      ? 'bg-[#152B1C] text-[#2AD365] font-semibold'
                                      : 'text-[#E5E7EB] hover:bg-[#22252E]'
                                  }`}
                                >
                                  <span>{c.name}</span>
                                  {active && <Check className="w-3.5 h-3.5 text-[#2AD365]" />}
                                </button>
                              );
                            })
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Full Name */}
                  <div>
                    <label
                      htmlFor="auth-fullname"
                      className="block text-xs font-semibold text-[#B4BAC5] mb-1.5"
                    >
                      Full Name
                    </label>
                    <div className="relative">
                      <UserIcon className="w-4 h-4 text-[#7C828E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="auth-fullname"
                        type="text"
                        autoComplete="name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Enter your full name"
                        maxLength={80}
                        className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#111215] border border-[#2B2E38] focus:border-[#2AD365] focus:outline-none text-sm text-white placeholder:text-[#5E6470]"
                      />
                    </div>
                  </div>
                </>
              )}

              {/* Email */}
              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-semibold text-[#B4BAC5] mb-1.5"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#7C828E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    maxLength={120}
                    className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#111215] border border-[#2B2E38] focus:border-[#2AD365] focus:outline-none text-sm text-white placeholder:text-[#5E6470]"
                  />
                </div>
              </div>

              {/* Password */}
              {!forgotMode && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="auth-password"
                      className="text-xs font-semibold text-[#B4BAC5]"
                    >
                      Password
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          resetMessages();
                          setForgotMode(true);
                        }}
                        className="text-[11px] font-semibold text-[#2AD365] hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>

                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#7C828E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={
                        mode === 'register' ? 'Create password (min 6 chars)' : 'Enter your password'
                      }
                      maxLength={100}
                      className="w-full h-11 pl-10 pr-11 rounded-xl bg-[#111215] border border-[#2B2E38] focus:border-[#2AD365] focus:outline-none text-sm text-white placeholder:text-[#5E6470]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-[#8A909E] hover:text-white absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  {/* Password strength indicator for Registration */}
                  {mode === 'register' && password.length > 0 && (
                    <div className="mt-2 space-y-1">
                      <div className="grid grid-cols-4 gap-1.5">
                        {[1, 2, 3, 4].map((step) => (
                          <div
                            key={step}
                            className={`h-1 rounded-full transition-colors ${
                              pwStrength.score >= step ? pwStrength.barColor : 'bg-[#262932]'
                            }`}
                          />
                        ))}
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[#8A909E]">Password strength</span>
                        <span className={`font-semibold ${pwStrength.textColor}`}>
                          {pwStrength.label}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Terms Checkbox for Registration */}
              {mode === 'register' && !forgotMode && (
                <label className="flex items-start gap-2.5 pt-0.5 cursor-pointer select-none">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={agreedTerms}
                    onClick={() => setAgreedTerms((v) => !v)}
                    className={`mt-0.5 w-4.5 h-4.5 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                      agreedTerms
                        ? 'bg-[#00F028] border-[#00F028] text-[#051207]'
                        : 'bg-[#111215] border-[#363A46] text-transparent'
                    }`}
                  >
                    <Check className="w-3 h-3 stroke-[3]" />
                  </button>
                  <span className="text-[11.5px] text-[#9CA3AF] leading-snug">
                    I confirm I am 18+ years old and agree to {cleanBrand} Terms of Service and trading risk disclosure.
                  </span>
                </label>
              )}

              <button
                type="submit"
                disabled={isSubmitting || isGoogleLoading}
                className="w-full h-11 rounded-xl bg-[#00F028] hover:bg-[#00DC25] active:scale-[0.99] disabled:opacity-60 text-[#051207] font-bold text-sm transition-all cursor-pointer"
              >
                {isSubmitting
                  ? 'Please wait...'
                  : forgotMode
                  ? 'Send Password Reset Link'
                  : mode === 'register'
                  ? 'Create Trading Account'
                  : 'Sign In to Terminal'}
              </button>

              {forgotMode && (
                <button
                  type="button"
                  onClick={() => {
                    resetMessages();
                    setForgotMode(false);
                  }}
                  className="w-full h-10 rounded-xl bg-[#1D2027] hover:bg-[#252831] text-xs font-semibold text-[#D1D5DB] cursor-pointer"
                >
                  Back to Password Sign In
                </button>
              )}
            </form>

            {/* Google Sign-In Divider & Button */}
            {!forgotMode && (
              <div className="space-y-3">
                <div className="relative flex items-center justify-center">
                  <div className="border-t border-[#242730] w-full" />
                  <span className="px-3 text-[11px] font-medium text-[#7C828E] bg-[#16181D] whitespace-nowrap">
                    or continue with
                  </span>
                  <div className="border-t border-[#242730] w-full" />
                </div>

                <button
                  type="button"
                  disabled={isSubmitting || isGoogleLoading}
                  onClick={() => void handleGoogleClick()}
                  className="w-full h-11 rounded-xl bg-[#1D2027] hover:bg-[#252933] active:scale-[0.99] disabled:opacity-60 border border-[#2F3440] text-white font-semibold text-sm flex items-center justify-center gap-2.5 transition-all cursor-pointer"
                >
                  <GoogleGIcon />
                  <span>
                    {isGoogleLoading
                      ? 'Connecting to Google...'
                      : mode === 'register'
                      ? 'Sign up with Google'
                      : 'Sign in with Google'}
                  </span>
                </button>
              </div>
            )}

            {/* Bottom Switch Footer */}
            <div className="pt-2 border-t border-[#22252D] flex flex-wrap items-center justify-between gap-2 text-xs text-[#8E94A0]">
              {mode === 'register' ? (
                <>
                  <span>Already have an account?</span>
                  <button
                    type="button"
                    onClick={() => handleSwitch('login')}
                    className="font-bold text-white hover:text-[#2AD365] cursor-pointer"
                  >
                    Sign In
                  </button>
                </>
              ) : (
                <>
                  <span>New to {cleanBrand}?</span>
                  <button
                    type="button"
                    onClick={() => handleSwitch('register')}
                    className="font-bold text-white hover:text-[#2AD365] cursor-pointer"
                  >
                    Create Free Account
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const AuthScreenView = React.memo(AuthScreenViewInner);
