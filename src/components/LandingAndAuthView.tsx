import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ALL_COUNTRIES, POPULAR_COUNTRIES } from '../data/countries';
import { TradingAsset } from '../types/trading';
import { AssetIcon } from './Icons';
import { QuttexBrandLogo } from './QuttexBrandLogo';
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
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Eye,
  EyeOff,
  Globe,
  LogIn,
  Monitor,
  Search,
  Send,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';

export type PortalViewMode = 'landing' | 'login' | 'register' | 'terminal';

const MOBILE_IMG = '/assets/quttex-showcase-mobile-v3.jpg';
const VAULT_IMG = '/assets/quttex-showcase-vault-v3.jpg';
const ANALYTICS_IMG = '/src/assets/images/quttex_analytics_indicators_1796411591283.jpg';
const PAYOUTS_IMG = '/assets/quttex-showcase-payouts-v3.jpg';
const SHIELD_IMG = '/src/assets/images/quttex_risk_shield_1796411591091.jpg';
const DESK_IMG = '/src/assets/images/quttex_ai_desk_1796411592623.jpg';
const LIQUIDITY_IMG = '/src/assets/images/quttex_global_liquidity_1796411592200.jpg';
const VIP_IMG = '/assets/quttex-showcase-vip-v3.jpg';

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
  priority?: boolean;
}

const ResilientMediaImage: React.FC<MediaImageProps> = ({
  src,
  alt,
  className = '',
  fallbackTitle,
  priority = false,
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
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={priority ? 'high' : 'auto'}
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
 * 1. LANDING PAGE (SMOOTH GPU SCROLL REVEAL + EXECUTIVE MODAL + ZERO LAG)
 * ============================================================================ */

interface ScrollRevealProps {
  children: React.ReactNode;
  className?: string;
  delayClass?: 'delay-0' | 'delay-75' | 'delay-150' | 'delay-200';
}

const ScrollReveal: React.FC<ScrollRevealProps> = ({
  children,
  className = '',
  delayClass = 'delay-0',
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -28px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`scroll-reveal ${delayClass} ${visible ? 'is-visible' : ''} ${className}`}
    >
      {children}
    </div>
  );
};

interface QuttexHeroWorkstationProps {
  brandName: string;
  isPhoneFrame: boolean;
  onAction: () => void;
}

const QuttexHeroWorkstation: React.FC<QuttexHeroWorkstationProps> = ({
  brandName,
  isPhoneFrame,
  onAction,
}) => {
  return (
    <div
      onClick={onAction}
      role="button"
      tabIndex={0}
      aria-label={`Open ${brandName} free trading account`}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onAction();
        }
      }}
      className={`relative mx-auto w-full cursor-pointer select-none group animate-enter-up ${
        isPhoneFrame ? 'max-w-full pt-1 pb-1' : 'max-w-[760px] lg:max-w-[820px] pt-1 pb-2'
      }`}
    >
      {/* Subtle animated warm bronze halo behind workstation */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-8 -top-6 bottom-0 animate-halo-pulse bg-[radial-gradient(ellipse_at_45%_36%,rgba(255,115,24,0.14),rgba(229,161,75,0.05)_48%,transparent_74%)]"
      />

      {/* Exact Workstation & Mobile App Image from Screenshot, blended seamlessly into #141518 */}
      <div className="relative overflow-hidden rounded-2xl">
        <ResilientMediaImage
          src="/assets/quttex-hero-workstation-v3.png"
          alt={`${brandName} desktop trading terminal and mobile app`}
          fallbackTitle={`${brandName} Trading Workstation`}
          priority
          className="w-full h-auto block object-contain select-none will-change-transform transition-transform duration-700 ease-out group-hover:scale-[1.015] [mask-image:radial-gradient(ellipse_96%_92%_at_50%_48%,black_70%,transparent_100%)]"
        />

        {/* Soft perimeter gradient fades matching #141518 canvas */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-10 sm:h-14 bg-gradient-to-t from-[#141518] via-[#141518]/45 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-6 sm:h-8 bg-gradient-to-b from-[#141518]/65 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-6 sm:w-12 bg-gradient-to-r from-[#141518] to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-6 sm:w-12 bg-gradient-to-l from-[#141518] to-transparent"
        />
      </div>
    </div>
  );
};

interface LandingViewProps {
  brandName: string;
  assets: TradingAsset[];
  isPhoneFrame: boolean;
  frameMode: 'desktop' | 'phone';
  onChangeFrameMode: (mode: 'desktop' | 'phone') => void;
  onNavigateAuth: (mode: 'login' | 'register') => void;
}

const LANDING_LOCALE_COPY = {
  EN: {
    code: 'EN',
    label: 'English',
    headline: 'Precision access to global markets, anytime and anywhere',
    subheadline:
      'Start trading top global currencies and real-market pairs in seconds, right from your phone or laptop. Enjoy a unified trading desk with built-in charting indicators and smart risk protection.',
    cta: 'Get started for free',
    deviceTitle: 'Available on any device',
    deviceSubtitle: 'Control your trades seamlessly from web, desktop, and mobile',
  },
  BN: {
    code: 'BN',
    label: 'বাংলা',
    headline: 'গ্লোবাল মার্কেটে স্মার্ট ট্রেডিং, যেকোনো সময় ও যেকোনো জায়গায়',
    subheadline:
      'মোবাইল বা ডেস্কটপ থেকে কয়েক সেকেন্ডেই রিয়েল কারেন্সি মার্কেটে ট্রেড শুরু করুন। বিল্ট-ইন চার্ট ইন্ডিকেটর ও রিস্ক শিল্ড সুরক্ষাসহ সম্পূর্ণ ট্রেডিং প্ল্যাটফর্ম উপভোগ করুন।',
    cta: 'Get started for free',
    deviceTitle: 'যেকোনো ডিভাইসে ব্যবহারযোগ্য',
    deviceSubtitle: 'ওয়েব, ডেস্কটপ ও মোবাইল থেকে সহজেই আপনার ট্রেড নিয়ন্ত্রণ করুন',
  },
  ES: {
    code: 'ES',
    label: 'Español',
    headline: 'Acceso directo a mercados globales, en cualquier momento y lugar',
    subheadline:
      'Opera las principales divisas reales en segundos desde tu teléfono o laptop. Disfruta una mesa de trading unificada con indicadores técnicos y herramientas de protección integradas.',
    cta: 'Get started for free',
    deviceTitle: 'Disponible en cualquier dispositivo',
    deviceSubtitle: 'Controla tus operaciones desde web, escritorio y móvil',
  },
} as const;

type LandingLang = keyof typeof LANDING_LOCALE_COPY;

const LandingViewInner: React.FC<LandingViewProps> = ({
  brandName,
  assets,
  isPhoneFrame,
  frameMode,
  onChangeFrameMode,
  onNavigateAuth,
}) => {
  const cleanBrand = (brandName || 'Quttex').trim();
  const [marketFilter, setMarketFilter] = useState<'all' | 'majors' | 'crosses'>('all');
  const [activeFooterDocId, setActiveFooterDocId] = useState<string | null>(null);
  const [landingLang, setLandingLang] = useState<LandingLang>('EN');
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const langMenuRef = useRef<HTMLDivElement | null>(null);

  const heroCopy = LANDING_LOCALE_COPY[landingLang];

  useEffect(() => {
    if (!activeFooterDocId) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveFooterDocId(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeFooterDocId]);

  useEffect(() => {
    if (!langMenuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target as Node)) {
        setLangMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLangMenuOpen(false);
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [langMenuOpen]);

  const realAssets = useMemo(
    () =>
      assets.filter(
        (a) =>
          a.enabled !== false &&
          !a.id.toLowerCase().includes('otc') &&
          !a.name.toUpperCase().includes('OTC')
      ),
    [assets]
  );

  const displayedRealAssets = useMemo(() => {
    if (marketFilter === 'majors') {
      return realAssets.filter((a) => a.symbol.includes('USD'));
    }
    if (marketFilter === 'crosses') {
      return realAssets.filter((a) => !a.symbol.includes('USD'));
    }
    return realAssets;
  }, [realAssets, marketFilter]);

  const goRegister = () => onNavigateAuth('register');

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="w-full h-full overflow-y-auto overflow-x-hidden scroll-smooth bg-[#141518] text-[#F1F3F5]">
      {/* Sticky Top Header (Matched to Screenshot 1: Brand + EN selector + Login Icon + Sign Up) */}
      <header
        className={`sticky top-0 z-40 bg-[#141518]/92 backdrop-blur-md border-b border-[#232220] ${
          isPhoneFrame ? 'px-4 py-3' : 'px-5 lg:px-10 py-3.5'
        }`}
      >
        <div
          className={`mx-auto flex items-center justify-between gap-4 sm:gap-6 ${
            isPhoneFrame ? 'max-w-full' : 'max-w-[1120px]'
          }`}
        >
          {/* Brand Logo + Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('top');
            }}
            className="inline-flex items-center gap-2.5 text-[18px] sm:text-xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7700] rounded-xl"
          >
            <QuttexBrandLogo sizeClass="w-9 h-9 sm:w-10 sm:h-10" alt={`${cleanBrand} Logo`} priority />
            <span className="lowercase first-letter:uppercase">{cleanBrand}</span>
          </a>

          {/* Navigation Links (Desktop) */}
          {!isPhoneFrame && (
            <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#9CA3AF]">
              <button
                type="button"
                onClick={() => scrollToSection('programs')}
                className="hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Programs
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('markets')}
                className="hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Markets &amp; Assets
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('features')}
                className="hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Analytics &amp; Tools
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('security')}
                className="hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Security
              </button>
            </nav>
          )}

          {/* Right Controls: Frame Switcher (desktop), Language EN v, Login Icon, Sign Up CTA */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {!isPhoneFrame && (
              <div className="hidden lg:flex items-center gap-0.5 bg-[#1D1E22] border border-[#292B33] rounded-xl p-0.5 mr-1">
                <button
                  type="button"
                  title="Desktop view"
                  aria-label="Desktop view"
                  onClick={() => onChangeFrameMode('desktop')}
                  className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                    frameMode === 'desktop'
                      ? 'bg-[#2B2E38] text-white'
                      : 'text-[#7E828E] hover:text-white'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Phone view"
                  aria-label="Phone view"
                  onClick={() => onChangeFrameMode('phone')}
                  className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                    frameMode === 'phone'
                      ? 'bg-[#FF6E14] text-white'
                      : 'text-[#7E828E] hover:text-white'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* EN Language Selector */}
            <div ref={langMenuRef} className="relative">
              <button
                type="button"
                aria-expanded={langMenuOpen}
                aria-label="Select display language"
                onClick={() => setLangMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs sm:text-[13px] font-bold text-white/90 hover:text-white hover:bg-[#232220] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>{landingLang}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#9CA3AF] transition-transform ${
                    langMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {langMenuOpen && (
                <div className="absolute right-0 top-[calc(100%+6px)] z-50 w-36 rounded-xl bg-[#1D1E22] border border-[#2F323C] shadow-2xl p-1 animate-fade-scale">
                  {(Object.keys(LANDING_LOCALE_COPY) as LandingLang[]).map((code) => {
                    const active = code === landingLang;
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() => {
                          setLandingLang(code);
                          setLangMenuOpen(false);
                        }}
                        className={`w-full px-3 py-2 rounded-lg text-left text-xs font-semibold flex items-center justify-between cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#29221A] text-[#FF841A]'
                            : 'text-[#E5E7EB] hover:bg-[#272A33]'
                        }`}
                      >
                        <span>{LANDING_LOCALE_COPY[code].label}</span>
                        <span className="text-[10px] font-mono-num opacity-75">{code}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Login Icon Button (Exact Screenshot Style) */}
            <button
              type="button"
              onClick={() => onNavigateAuth('login')}
              title="Log in"
              aria-label="Log in to your account"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#272624] hover:bg-[#33312E] border border-[#353330] text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <LogIn className="w-4 h-4" />
            </button>

            {/* Sign Up Orange CTA Button */}
            <button
              type="button"
              onClick={goRegister}
              className="px-4 sm:px-5 py-2 sm:py-2.5 text-xs sm:text-[13px] font-bold bg-gradient-to-b from-[#FF841A] to-[#FF5E00] hover:from-[#FF9333] hover:to-[#FF6E14] active:scale-[0.98] text-white rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-[0_8px_22px_rgba(255,102,0,0.28)]"
            >
              Sign Up
            </button>
          </div>
        </div>
      </header>

      <main
        id="top"
        className={isPhoneFrame ? 'px-4 pt-6 pb-10 space-y-10' : 'px-5 lg:px-10 pt-8 lg:pt-12 pb-14 space-y-14'}
      >
        <div className={isPhoneFrame ? 'space-y-9' : 'max-w-[1040px] mx-auto space-y-14'}>
          {/* ================= 1. FLAGSHIP OPENING HERO (EXACT SCREENSHOT 1 LAYOUT + FRESH QUTTEX COPY) ================= */}
          <section className="relative flex flex-col items-center text-center">
            {/* Atmospheric Warm Amber Top Aura */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-12 -inset-x-6 h-[420px] bg-[radial-gradient(ellipse_80%_65%_at_50%_18%,rgba(148,74,24,0.22),rgba(46,28,16,0.12)_50%,transparent_80%)]"
            />

            <div className="relative z-10 flex flex-col items-center max-w-[680px] mx-auto animate-enter-up">
              <h1
                className={`font-extrabold text-white tracking-tight leading-[1.12] [text-wrap:balance] ${
                  isPhoneFrame
                    ? 'text-[31px] max-w-[330px]'
                    : 'text-[34px] sm:text-[46px] lg:text-[52px]'
                }`}
              >
                {heroCopy.headline}
              </h1>

              <p
                className={`mt-4 text-[#A1A5AE] leading-[1.58] [text-wrap:balance] ${
                  isPhoneFrame ? 'text-[13.5px] max-w-[320px]' : 'text-[14.5px] sm:text-[16px] max-w-[540px]'
                }`}
              >
                {heroCopy.subheadline}
              </p>

              <button
                type="button"
                onClick={goRegister}
                className="mt-7 px-9 sm:px-11 py-3.5 sm:py-4 rounded-[14px] bg-gradient-to-b from-[#FF841A] to-[#FF5E00] hover:from-[#FF9333] hover:to-[#FF6E14] active:scale-[0.98] text-white font-bold text-[15px] sm:text-base tracking-tight shadow-[0_14px_38px_rgba(255,102,0,0.34)] transition-all cursor-pointer whitespace-nowrap"
              >
                {heroCopy.cta}
              </button>
            </div>

            {/* Studio Traders & Dual-Device Dark Visual (Extracted from Screenshot 1, Blended Edges) */}
            <div
              onClick={goRegister}
              role="button"
              tabIndex={0}
              aria-label={`Start trading with ${cleanBrand}`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  goRegister();
                }
              }}
              className={`relative z-10 mt-6 sm:mt-8 w-full mx-auto cursor-pointer select-none group animate-enter-up-delay-1 ${
                isPhoneFrame ? 'max-w-full' : 'max-w-[740px]'
              }`}
            >
              <div className="relative overflow-hidden rounded-2xl">
                <ResilientMediaImage
                  src="/assets/quttex-hero-traders-v3.png"
                  alt={`${cleanBrand} traders using desktop and mobile trading workspace`}
                  fallbackTitle={`${cleanBrand} Global Workspace`}
                  priority
                  className="w-full h-auto block object-contain will-change-transform transition-transform duration-700 ease-out group-hover:scale-[1.014] [mask-image:radial-gradient(ellipse_96%_92%_at_50%_48%,black_68%,transparent_100%)]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-12 sm:h-16 bg-gradient-to-t from-[#141518] via-[#141518]/50 to-transparent"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-6 sm:h-8 bg-gradient-to-b from-[#141518]/65 to-transparent"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 w-6 sm:w-14 bg-gradient-to-r from-[#141518] to-transparent"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-0 w-6 sm:w-14 bg-gradient-to-l from-[#141518] to-transparent"
                />
              </div>
            </div>

            {/* Available on any device + Workstation + Mobile Composite Showcase */}
            <div className="relative z-10 mt-4 sm:mt-6 w-full flex flex-col items-center">
              <div className="space-y-2 mb-5 sm:mb-7 max-w-lg mx-auto">
                <h2 className="text-[24px] sm:text-[32px] font-extrabold text-white tracking-tight">
                  {heroCopy.deviceTitle}
                </h2>
                <p className="text-[13.5px] sm:text-[15px] text-[#8E94A0]">
                  {heroCopy.deviceSubtitle}
                </p>
              </div>

              <QuttexHeroWorkstation
                brandName={cleanBrand}
                isPhoneFrame={isPhoneFrame}
                onAction={goRegister}
              />

              <div className="mt-7 sm:mt-10 mb-3 sm:mb-6 flex flex-col items-center">
                <button
                  type="button"
                  onClick={goRegister}
                  className="px-10 sm:px-12 py-3.5 sm:py-4 rounded-[14px] bg-gradient-to-b from-[#FF841A] to-[#FF5E00] hover:from-[#FF9333] hover:to-[#FF6E14] active:scale-[0.98] text-white font-bold text-[15px] sm:text-base tracking-tight shadow-[0_14px_38px_rgba(255,102,0,0.34)] transition-all cursor-pointer whitespace-nowrap"
                >
                  {heroCopy.cta}
                </button>
              </div>
            </div>
          </section>

          {/* Horizontal Hairline Divider */}
          <div className="max-w-[820px] mx-auto border-t border-[#23242A]" />

          {/* ================= 2. ASYMMETRIC BENTO GRID: AFFILIATE PROGRAM, VIP, ELITE CLUB ================= */}
          <ScrollReveal delayClass="delay-75">
            <section
              id="programs"
              aria-label={`${cleanBrand} Affiliate, VIP, and Elite Club`}
              className="max-w-[820px] mx-auto grid grid-cols-2 gap-3.5 sm:gap-5"
            >
              {/* Left Tall Card: Affiliate Program (Spans 2 rows) */}
              <button
                type="button"
                onClick={() => setActiveFooterDocId('affiliate')}
                className="row-span-2 min-h-[228px] sm:min-h-[268px] p-5 sm:p-7 rounded-2xl bg-[#1D1E22] hover:bg-[#23252C] border border-[#262830] hover:border-[#343947] flex flex-col justify-between text-left transition-all duration-300 hover:-translate-y-0.5 cursor-pointer group"
              >
                <div className="flex items-start justify-between gap-2 w-full">
                  {/* Lime-Green Double-Link Emblem Badge */}
                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#2A2C32] group-hover:scale-105 transition-transform duration-300 flex items-center justify-center shrink-0">
                    <svg
                      width="30"
                      height="30"
                      viewBox="0 0 36 36"
                      fill="none"
                      aria-hidden="true"
                    >
                      <rect
                        x="5"
                        y="11.5"
                        width="15"
                        height="11"
                        rx="5.5"
                        stroke="#7CFC00"
                        strokeWidth="3.6"
                        transform="rotate(-14 12.5 17)"
                      />
                      <rect
                        x="15.5"
                        y="13.5"
                        width="15"
                        height="11"
                        rx="5.5"
                        stroke="#5BE014"
                        strokeWidth="3.6"
                        transform="rotate(-14 23 19)"
                      />
                    </svg>
                  </div>

                  <ArrowUpRight className="w-4 h-4 sm:w-5 sm:h-5 text-[#7A808D] group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
                </div>

                <div className="pt-8">
                  <span className="text-[17px] sm:text-[22px] font-bold text-white tracking-tight leading-snug">
                    Affiliate Program
                  </span>
                </div>
              </button>

              {/* Right Top Card: VIP */}
              <button
                type="button"
                onClick={() => setActiveFooterDocId('vip_program')}
                className="min-h-[106px] sm:min-h-[124px] p-4 sm:p-6 rounded-2xl bg-[#1D1E22] hover:bg-[#23252C] border border-[#262830] hover:border-[#343947] flex flex-col justify-between text-left transition-all duration-300 hover:-translate-y-0.5 cursor-pointer group"
              >
                <div className="flex items-start justify-between gap-2 w-full">
                  {/* Warm Gold Crown Emblem Badge */}
                  <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#2A2C32] group-hover:scale-105 transition-transform duration-300 flex items-center justify-center shrink-0">
                    <svg width="24" height="24" viewBox="0 0 28 28" fill="none" aria-hidden="true">
                      <path
                        d="M4.5 20.5H23.5L25 9.5L19 14L14 6.5L9 14L3 9.5L4.5 20.5Z"
                        fill="#E5A14B"
                      />
                      <rect x="4.5" y="22" width="19" height="2.2" rx="1.1" fill="#E5A14B" />
                    </svg>
                  </div>

                  <ArrowUpRight className="w-4 h-4 sm:w-5 sm:h-5 text-[#7A808D] group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
                </div>

                <div className="pt-3">
                  <span className="text-[17px] sm:text-[20px] font-bold text-white tracking-tight">
                    VIP
                  </span>
                </div>
              </button>

              {/* Right Bottom Card: Elite Club */}
              <button
                type="button"
                onClick={() => setActiveFooterDocId('elite_club')}
                className="min-h-[106px] sm:min-h-[124px] p-4 sm:p-6 rounded-2xl bg-[#1D1E22] hover:bg-[#23252C] border border-[#262830] hover:border-[#343947] flex flex-col justify-between text-left transition-all duration-300 hover:-translate-y-0.5 cursor-pointer group"
              >
                <div className="flex items-start justify-between gap-2 w-full">
                  {/* Warm Gold Laurel Wreath Emblem Badge */}
                  <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#2A2C32] group-hover:scale-105 transition-transform duration-300 flex items-center justify-center shrink-0">
                    <svg width="26" height="26" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                      <path
                        d="M11 23C7.5 20.5 6 16.5 6.8 12.2C7.4 9.2 9.4 6.8 11.4 5.8C10.8 8.3 10.6 11 11.4 13.6M11 23C12.2 23.9 13.6 24.4 15 24.6M21 23C24.5 20.5 26 16.5 25.2 12.2C24.6 9.2 22.6 6.8 20.6 5.8C21.2 8.3 21.4 11 20.6 13.6M21 23C19.8 23.9 18.4 24.4 17 24.6"
                        stroke="#E5A14B"
                        strokeWidth="2.1"
                        strokeLinecap="round"
                      />
                      <ellipse cx="8.8" cy="11.8" rx="1.6" ry="2.4" transform="rotate(-24 8.8 11.8)" fill="#E5A14B" />
                      <ellipse cx="8.4" cy="16.2" rx="1.6" ry="2.4" transform="rotate(-10 8.4 16.2)" fill="#E5A14B" />
                      <ellipse cx="10.2" cy="20.4" rx="1.6" ry="2.3" transform="rotate(14 10.2 20.4)" fill="#E5A14B" />
                      <ellipse cx="23.2" cy="11.8" rx="1.6" ry="2.4" transform="rotate(24 23.2 11.8)" fill="#E5A14B" />
                      <ellipse cx="23.6" cy="16.2" rx="1.6" ry="2.4" transform="rotate(10 23.6 16.2)" fill="#E5A14B" />
                      <ellipse cx="21.8" cy="20.4" rx="1.6" ry="2.3" transform="rotate(-14 21.8 20.4)" fill="#E5A14B" />
                    </svg>
                  </div>

                  <ArrowUpRight className="w-4 h-4 sm:w-5 sm:h-5 text-[#7A808D] group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
                </div>

                <div className="pt-3">
                  <span className="text-[17px] sm:text-[20px] font-bold text-white tracking-tight">
                    Elite Club
                  </span>
                </div>
              </button>
            </section>
          </ScrollReveal>

          {/* ================= 3. TWO-COLUMN DIRECTORY: MARKETS & ASSETS | ANALYTICS & TOOLS ================= */}
          <ScrollReveal delayClass="delay-75">
            <section
              id="markets"
              className={`max-w-[820px] lg:max-w-[960px] mx-auto grid gap-6 sm:gap-8 ${
                isPhoneFrame ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'
              }`}
            >
              {/* Left Directory Column: MARKETS & ASSETS */}
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[12px] sm:text-[13px] font-bold tracking-[0.06em] uppercase text-[#7E828E]">
                    MARKETS &amp; ASSETS
                  </h2>

                  <div className="flex items-center gap-1 bg-[#1D1E22] border border-[#262830] rounded-xl p-0.5">
                    <button
                      type="button"
                      onClick={() => setMarketFilter('all')}
                      className={`px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                        marketFilter === 'all'
                          ? 'bg-[#2B2E38] text-white'
                          : 'text-[#8E94A0] hover:text-white'
                      }`}
                    >
                      All ({realAssets.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setMarketFilter('majors')}
                      className={`px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                        marketFilter === 'majors'
                          ? 'bg-[#2B2E38] text-white'
                          : 'text-[#8E94A0] hover:text-white'
                      }`}
                    >
                      Majors
                    </button>
                    <button
                      type="button"
                      onClick={() => setMarketFilter('crosses')}
                      className={`px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                        marketFilter === 'crosses'
                          ? 'bg-[#2B2E38] text-white'
                          : 'text-[#8E94A0] hover:text-white'
                      }`}
                    >
                      Crosses
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {displayedRealAssets.map((asset) => (
                    <button
                      key={asset.id}
                      type="button"
                      onClick={goRegister}
                      className="w-full p-3.5 sm:p-4 rounded-2xl bg-[#1D1E22] hover:bg-[#23252C] border border-[#262830] hover:border-[#343947] text-left transition-all duration-200 hover:-translate-y-0.5 cursor-pointer group flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <AssetIcon iconType={asset.iconType} className="w-8 h-8 shrink-0 transition-transform duration-200 group-hover:scale-105" />
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-white truncate">{asset.name}</div>
                          <div className="text-[11px] text-[#8E94A0] font-mono-num tabular-nums">
                            {asset.basePrice.toFixed(asset.decimals)} · Real Market
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right">
                          <div className="text-sm font-extrabold font-mono-num tabular-nums text-[#38D86A]">
                            {asset.payout}%
                          </div>
                          <div
                            className={`text-[11px] font-mono-num tabular-nums ${
                              asset.change24h >= 0 ? 'text-[#38D86A]' : 'text-[#FF5A65]'
                            }`}
                          >
                            {asset.change24h >= 0 ? '+' : ''}
                            {asset.change24h.toFixed(2)}%
                          </div>
                        </div>
                        <ArrowUpRight className="w-4 h-4 text-[#7A808D] group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Right Directory Column: ANALYTICS & TOOLS */}
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2 min-h-[28px]">
                  <h2 className="text-[12px] sm:text-[13px] font-bold tracking-[0.06em] uppercase text-[#7E828E]">
                    ANALYTICS &amp; TOOLS
                  </h2>
                  <button
                    type="button"
                    onClick={goRegister}
                    className="text-xs font-semibold text-[#FF841A] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
                  >
                    Open Terminal
                  </button>
                </div>

                <div className="space-y-2.5">
                  {[
                    {
                      docId: 'tool_indicators',
                      title: 'Pro Chart Indicators & Themes',
                      subtitle: 'SMA, EMA, Bollinger Bands & 15 studio chart backgrounds',
                      badge: '5s – 15m',
                    },
                    {
                      docId: 'tool_shields',
                      title: 'Risk-Free Trade Shields',
                      subtitle: 'Activate shield protection to return stakes automatically',
                      badge: 'Smart Shield',
                    },
                    {
                      docId: 'tool_wallets',
                      title: 'Multi-Currency Trading Wallets',
                      subtitle: 'Start from ৳40 in BDT or 1 USDT / $1 / €1 globally',
                      badge: 'BDT · USDT',
                    },
                    {
                      docId: 'tool_gateways',
                      title: 'Fast Local & Crypto Gateways',
                      subtitle: 'bKash, Nagad, Binance Pay, Bybit Pay & segregated Vault',
                      badge: '0% Fee',
                    },
                    {
                      docId: 'tool_demo',
                      title: 'Instant 10,000 Demo Account',
                      subtitle: 'Practice live candlestick execution before Live entries',
                      badge: 'Free Demo',
                    },
                  ].map((tool) => (
                    <button
                      key={tool.docId}
                      type="button"
                      onClick={() => setActiveFooterDocId(tool.docId)}
                      className="w-full p-3.5 sm:p-4 rounded-2xl bg-[#1D1E22] hover:bg-[#23252C] border border-[#262830] hover:border-[#343947] text-left transition-all duration-200 hover:-translate-y-0.5 cursor-pointer group flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-sm font-bold text-white group-hover:text-[#FF841A] transition-colors truncate">
                          {tool.title}
                        </div>
                        <div className="text-xs text-[#8E94A0] truncate">{tool.subtitle}</div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="px-2 py-0.5 rounded-md bg-[#262830] text-[10.5px] font-semibold font-mono-num text-[#D1D5DB]">
                          {tool.badge}
                        </span>
                        <ArrowUpRight className="w-4 h-4 text-[#7A808D] group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </section>
          </ScrollReveal>

          {/* ================= 4. UNIFIED HIGH-GRAPHICS VISUAL BENTO SHOWCASE (SEAMLESS BLENDED ANIMATION) ================= */}
          <section
            id="features"
            className="max-w-[820px] lg:max-w-[960px] mx-auto space-y-5"
          >
            <ScrollReveal>
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-[12px] sm:text-[13px] font-bold tracking-[0.06em] uppercase text-[#7E828E]">
                  PLATFORM &amp; VISUAL WORKFLOWS
                </h2>
                <button
                  type="button"
                  onClick={goRegister}
                  className="text-xs font-semibold text-[#FF841A] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
                >
                  Explore all features
                </button>
              </div>
            </ScrollReveal>

            {/* Wide Asymmetric Pair: Pro Technical Charts & Execution Desk */}
            <ScrollReveal delayClass="delay-75">
              <div
                className={`grid gap-4 ${
                  isPhoneFrame ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-12'
                }`}
              >
                <div
                  onClick={() => setActiveFooterDocId('tool_indicators')}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setActiveFooterDocId('tool_indicators');
                    }
                  }}
                  className={`${
                    isPhoneFrame ? '' : 'md:col-span-7'
                  } relative rounded-2xl overflow-hidden border border-[#262830] bg-[#1D1E22] hover:border-[#3A3E4A] transition-all duration-300 hover:-translate-y-0.5 cursor-pointer group min-h-[250px] flex flex-col justify-end`}
                >
                  <ResilientMediaImage
                    src={ANALYTICS_IMG}
                    alt={`${cleanBrand} pro indicators SMA EMA Bollinger terminal`}
                    fallbackTitle="Pro Technical Indicators"
                    className="absolute inset-0 w-full h-full object-cover opacity-85 group-hover:opacity-100 transition-all duration-500 ease-out will-change-transform group-hover:scale-[1.05]"
                  />
                  {/* Seamless multi-edge dark layout blend */}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1D1E22] via-[#1D1E22]/55 to-[#1D1E22]/15 pointer-events-none" />
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,transparent_28%,rgba(20,21,24,0.72)_100%)] pointer-events-none" />
                  <div className="absolute top-3.5 left-3.5 z-10 pointer-events-none">
                    <QuttexBrandLogo sizeClass="w-6 h-6" alt={`${cleanBrand} Emblem`} />
                  </div>
                  <div className="relative z-10 p-5 sm:p-6 flex items-end justify-between gap-3">
                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-[#FF841A]">
                        SMA, EMA &amp; Bollinger Overlay
                      </div>
                      <h3 className="text-base sm:text-lg font-bold text-white">
                        15 Studio Chart Themes &amp; Millisecond Candles
                      </h3>
                      <p className="text-xs text-[#C1C7D0] max-w-md">
                        Layer indicators smoothly across 5s to 15m timeframes without frame drops.
                      </p>
                    </div>
                    <ArrowUpRight className="w-5 h-5 text-[#9CA3AF] group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
                  </div>
                </div>

                <div
                  onClick={() => setActiveFooterDocId('tool_execution')}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setActiveFooterDocId('tool_execution');
                    }
                  }}
                  className={`${
                    isPhoneFrame ? '' : 'md:col-span-5'
                  } relative rounded-2xl overflow-hidden border border-[#262830] bg-[#1D1E22] hover:border-[#3A3E4A] transition-all duration-300 hover:-translate-y-0.5 cursor-pointer group min-h-[250px] flex flex-col justify-end`}
                >
                  <ResilientMediaImage
                    src={DESK_IMG}
                    alt={`${cleanBrand} institutional multi-chart trading desk`}
                    fallbackTitle="Multi-Screen Desk"
                    className="absolute inset-0 w-full h-full object-cover opacity-85 group-hover:opacity-100 transition-all duration-500 ease-out will-change-transform group-hover:scale-[1.05]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1D1E22] via-[#1D1E22]/55 to-[#1D1E22]/15 pointer-events-none" />
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,transparent_28%,rgba(20,21,24,0.72)_100%)] pointer-events-none" />
                  <div className="absolute top-3.5 left-3.5 z-10 pointer-events-none">
                    <QuttexBrandLogo sizeClass="w-6 h-6" alt={`${cleanBrand} Emblem`} />
                  </div>
                  <div className="relative z-10 p-5 sm:p-6 flex items-end justify-between gap-3">
                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-[#38D86A]">
                        Instant Order Execution
                      </div>
                      <h3 className="text-base sm:text-lg font-bold text-white">
                        Zero-Delay Price Entry Points
                      </h3>
                    </div>
                    <ArrowUpRight className="w-5 h-5 text-[#9CA3AF] group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
                  </div>
                </div>
              </div>
            </ScrollReveal>

            {/* 4-Card Visual Bento Grid */}
            <ScrollReveal delayClass="delay-150">
              <div
                className={`grid gap-4 ${
                  isPhoneFrame ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
                }`}
              >
                {[
                  {
                    docId: 'tool_shields',
                    title: 'Risk-Free Shields',
                    sub: 'Stake return protection',
                    img: SHIELD_IMG,
                    alt: `${cleanBrand} risk-free protective shield`,
                  },
                  {
                    docId: 'tool_gateways',
                    title: 'Instant Payouts',
                    sub: 'bKash, Nagad & USDT',
                    img: PAYOUTS_IMG,
                    alt: `${cleanBrand} instant payment and payout gateway`,
                  },
                  {
                    docId: 'tool_liquidity',
                    title: 'Global Liquidity',
                    sub: 'Synchronized UTC feeds',
                    img: LIQUIDITY_IMG,
                    alt: `${cleanBrand} global currency price feeds`,
                  },
                  {
                    docId: 'vip_program',
                    title: 'VIP & Vault Tiers',
                    sub: 'Segregated reserves',
                    img: VIP_IMG,
                    alt: `${cleanBrand} VIP and Vault tiers`,
                  },
                ].map((card) => (
                  <div
                    key={card.title}
                    onClick={() => setActiveFooterDocId(card.docId)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setActiveFooterDocId(card.docId);
                      }
                    }}
                    className="relative rounded-2xl overflow-hidden border border-[#262830] bg-[#1D1E22] hover:border-[#3A3E4A] transition-all duration-300 hover:-translate-y-0.5 cursor-pointer group aspect-[4/3] flex flex-col justify-end"
                  >
                    <ResilientMediaImage
                      src={card.img}
                      alt={card.alt}
                      fallbackTitle={card.title}
                      className="absolute inset-0 w-full h-full object-cover opacity-85 group-hover:opacity-100 transition-all duration-500 ease-out will-change-transform group-hover:scale-[1.06]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#1D1E22] via-[#1D1E22]/50 to-[#1D1E22]/15 pointer-events-none" />
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,transparent_28%,rgba(20,21,24,0.7)_100%)] pointer-events-none" />
                    <div className="absolute top-3 left-3 z-10 pointer-events-none">
                      <QuttexBrandLogo sizeClass="w-6 h-6" alt={`${cleanBrand} Emblem`} />
                    </div>
                    <div className="relative z-10 p-4 flex items-end justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-white">{card.title}</div>
                        <div className="text-[11px] text-[#C1C7D0]">{card.sub}</div>
                      </div>
                      <ArrowUpRight className="w-4 h-4 text-[#9CA3AF] group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
                    </div>
                  </div>
                ))}
              </div>
            </ScrollReveal>

            {/* Segregated Vault + Mobile Sync Showcase Row */}
            <ScrollReveal delayClass="delay-200">
              <div
                className={`grid gap-4 ${
                  isPhoneFrame ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'
                }`}
              >
                <div
                  onClick={() => setActiveFooterDocId('tool_wallets')}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setActiveFooterDocId('tool_wallets');
                    }
                  }}
                  className="relative rounded-2xl overflow-hidden border border-[#262830] bg-[#1D1E22] hover:border-[#3A3E4A] transition-all duration-300 hover:-translate-y-0.5 cursor-pointer group min-h-[210px] flex flex-col justify-end"
                >
                  <ResilientMediaImage
                    src={VAULT_IMG}
                    alt={`${cleanBrand} encrypted multi-currency settlement vault`}
                    fallbackTitle="Multi-Currency Vault"
                    className="absolute inset-0 w-full h-full object-cover opacity-85 group-hover:opacity-100 transition-all duration-500 ease-out will-change-transform group-hover:scale-[1.05]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1D1E22] via-[#1D1E22]/55 to-[#1D1E22]/15 pointer-events-none" />
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,transparent_28%,rgba(20,21,24,0.72)_100%)] pointer-events-none" />
                  <div className="absolute top-3.5 left-3.5 z-10 pointer-events-none">
                    <QuttexBrandLogo sizeClass="w-6 h-6" alt={`${cleanBrand} Emblem`} />
                  </div>
                  <div className="relative z-10 p-5 flex items-end justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-[#E5A14B]">
                        Multi-Currency Vault Reserves
                      </div>
                      <div className="text-base font-bold text-white">
                        Instant transfers in BDT, USD, USDT &amp; EUR
                      </div>
                    </div>
                    <ArrowUpRight className="w-5 h-5 text-[#9CA3AF] group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
                  </div>
                </div>

                <div
                  onClick={() => setActiveFooterDocId('channel_global')}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setActiveFooterDocId('channel_global');
                    }
                  }}
                  className="relative rounded-2xl overflow-hidden border border-[#262830] bg-[#1D1E22] hover:border-[#3A3E4A] transition-all duration-300 hover:-translate-y-0.5 cursor-pointer group min-h-[210px] flex flex-col justify-end"
                >
                  <ResilientMediaImage
                    src={MOBILE_IMG}
                    alt={`${cleanBrand} mobile phone trading frame preview`}
                    fallbackTitle="Mobile Terminal"
                    className="absolute inset-0 w-full h-full object-cover opacity-85 group-hover:opacity-100 transition-all duration-500 ease-out will-change-transform group-hover:scale-[1.05]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1D1E22] via-[#1D1E22]/55 to-[#1D1E22]/15 pointer-events-none" />
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,transparent_28%,rgba(20,21,24,0.72)_100%)] pointer-events-none" />
                  <div className="absolute top-3.5 left-3.5 z-10 pointer-events-none">
                    <QuttexBrandLogo sizeClass="w-6 h-6" alt={`${cleanBrand} Emblem`} />
                  </div>
                  <div className="relative z-10 p-5 flex items-end justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-[#38D86A]">
                        Desktop &amp; Phone Frame Ready
                      </div>
                      <div className="text-base font-bold text-white">
                        One-tap trading layout on every screen
                      </div>
                    </div>
                    <ArrowUpRight className="w-5 h-5 text-[#9CA3AF] group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
                  </div>
                </div>
              </div>
            </ScrollReveal>
          </section>

          {/* ================= 5. ACCOUNT INTEGRITY & SECURITY ================= */}
          <ScrollReveal delayClass="delay-75">
            <section
              id="security"
              className="max-w-[820px] lg:max-w-[960px] mx-auto rounded-2xl border border-[#262830] bg-[#1D1E22] p-6 sm:p-7 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                    {cleanBrand} Account Integrity &amp; Security
                  </h2>
                  <p className="text-xs text-[#8E94A0] mt-0.5">
                    Strict identity isolation, verified authentication, and segregated reserve protection.
                  </p>
                </div>
                <ShieldCheck className="w-5 h-5 text-[#38D86A] shrink-0" />
              </div>

              <div
                className={`grid gap-5 pt-4 border-t border-[#262830] ${
                  isPhoneFrame ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-3'
                }`}
              >
                <div className="space-y-1">
                  <div className="text-sm font-bold text-white">Verified Authentication</div>
                  <p className="text-xs text-[#9CA3AF] leading-relaxed">
                    Register with Country, Name, and Password or sign in securely with Google.
                  </p>
                </div>
                <div className="space-y-1">
                  <div className="text-sm font-bold text-white">Isolated Profile Records</div>
                  <p className="text-xs text-[#9CA3AF] leading-relaxed">
                    Personal details and KYC verification status remain permanently linked to your ID.
                  </p>
                </div>
                <div className="space-y-1">
                  <div className="text-sm font-bold text-white">Live-Only Leaderboard</div>
                  <p className="text-xs text-[#9CA3AF] leading-relaxed">
                    Verified rankings calculate exclusively from live real-market trading volume.
                  </p>
                </div>
              </div>
            </section>
          </ScrollReveal>

          {/* ================= 6. FINAL CTA BLOCK ================= */}
          <ScrollReveal delayClass="delay-75">
            <section className="max-w-[820px] lg:max-w-[960px] mx-auto rounded-2xl border border-[#262830] bg-[#1D1E22] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
              <div className="space-y-1.5">
                <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                  Start trading real markets on {cleanBrand}
                </h2>
                <p className="text-xs sm:text-sm text-[#9CA3AF]">
                  Unlock 10,000 Demo balance immediately or start Live from ৳40 BDT / 1 USDT.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={goRegister}
                  className="px-6 py-3 rounded-[14px] bg-gradient-to-b from-[#FF841A] to-[#FF5E00] hover:from-[#FF9333] hover:to-[#FF6E14] active:scale-[0.98] text-white font-bold text-sm shadow-[0_10px_28px_rgba(255,102,0,0.28)] transition-all cursor-pointer whitespace-nowrap"
                >
                  Get started for free
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateAuth('login')}
                  className="px-5 py-3 rounded-[14px] bg-[#262830] hover:bg-[#30333E] text-white font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  Sign In
                </button>
              </div>
            </section>
          </ScrollReveal>

          {/* ================= FOOTER (MATCHED TO SCREENSHOT LAYOUT & BRANDED FOR QUTTEX) ================= */}
          <footer className="border-t border-[#22252D] pt-10 pb-10 space-y-7">
            {/* Official Circular Brand Medallion */}
            <div className="flex flex-col items-center justify-center">
              <QuttexBrandLogo sizeClass="w-16 h-16" alt={`${cleanBrand} Emblem`} />
            </div>

            {/* Top 6 Navigation / Platform Links (3 balanced centered rows) */}
            <div className="max-w-lg mx-auto space-y-3 text-center text-[13.5px] sm:text-[14px] font-medium text-[#E5E7EB]">
              <div className="flex flex-wrap items-center justify-center gap-x-6 sm:gap-x-10 gap-y-2.5">
                <button
                  type="button"
                  onClick={() => setActiveFooterDocId('affiliate')}
                  className="hover:text-[#2AD365] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F028] rounded px-1 py-0.5"
                >
                  {cleanBrand} Affiliate Program
                </button>
                <button
                  type="button"
                  onClick={() => setActiveFooterDocId('about')}
                  className="hover:text-[#2AD365] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F028] rounded px-1 py-0.5"
                >
                  About {cleanBrand}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-x-6 sm:gap-x-10 gap-y-2.5">
                <button
                  type="button"
                  onClick={() => setActiveFooterDocId('regulations')}
                  className="hover:text-[#2AD365] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F028] rounded px-1 py-0.5"
                >
                  Regulations &amp; Audits
                </button>
                <button
                  type="button"
                  onClick={() => setActiveFooterDocId('agreement')}
                  className="hover:text-[#2AD365] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F028] rounded px-1 py-0.5"
                >
                  Client Agreement &amp; Rules
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-x-6 sm:gap-x-10 gap-y-2.5">
                <button
                  type="button"
                  onClick={() => setActiveFooterDocId('faq')}
                  className="hover:text-[#2AD365] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F028] rounded px-1 py-0.5"
                >
                  Help Center &amp; FAQ
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateAuth('login')}
                  className="hover:text-[#2AD365] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F028] rounded px-1 py-0.5"
                >
                  Sign In / $10,000 Demo
                </button>
              </div>
            </div>

            {/* Subtle Hairline Divider */}
            <div className="border-t border-[#22252D]" />

            {/* Centered 5 Circular Social & Official Channel Buttons */}
            <div className="flex items-center justify-center gap-3.5 sm:gap-4">
              <button
                type="button"
                aria-label={`${cleanBrand} Official YouTube`}
                onClick={() => setActiveFooterDocId('channel_youtube')}
                className="w-11 h-11 rounded-full bg-[#2E3139] hover:bg-[#3A3E48] text-[#F1F3F5] hover:text-white flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F028]"
              >
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="2.5" y="5.5" width="19" height="13" rx="4" />
                  <path d="M10.2 9.4l5 2.6-5 2.6V9.4z" fill="currentColor" stroke="none" />
                </svg>
              </button>

              <button
                type="button"
                aria-label={`${cleanBrand} Official Instagram`}
                onClick={() => setActiveFooterDocId('channel_instagram')}
                className="w-11 h-11 rounded-full bg-[#2E3139] hover:bg-[#3A3E48] text-[#F1F3F5] hover:text-white flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F028]"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="3" width="18" height="18" rx="5" />
                  <circle cx="12" cy="12" r="4" />
                  <circle cx="17.3" cy="6.7" r="1" fill="currentColor" stroke="none" />
                </svg>
              </button>

              <button
                type="button"
                aria-label={`${cleanBrand} Official Telegram`}
                onClick={() => setActiveFooterDocId('channel_telegram')}
                className="w-11 h-11 rounded-full bg-[#2E3139] hover:bg-[#3A3E48] text-[#F1F3F5] hover:text-white flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F028]"
              >
                <Send className="w-4.5 h-4.5 -ml-0.5" />
              </button>

              <button
                type="button"
                aria-label={`${cleanBrand} Official Facebook`}
                onClick={() => setActiveFooterDocId('channel_facebook')}
                className="w-11 h-11 rounded-full bg-[#2E3139] hover:bg-[#3A3E48] text-[#F1F3F5] hover:text-white flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F028]"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M15 3h-3a4 4 0 0 0-4 4v3H5v4h3v7h4v-7h3l1-4h-4V7a1 1 0 0 1 1-1h3V3z" />
                </svg>
              </button>

              <button
                type="button"
                aria-label={`${cleanBrand} Global Portal`}
                onClick={() => setActiveFooterDocId('channel_global')}
                className="w-11 h-11 rounded-full bg-[#2E3139] hover:bg-[#3A3E48] text-[#F1F3F5] hover:text-white flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F028]"
              >
                <Globe className="w-4.5 h-4.5" />
              </button>
            </div>

            {/* Underlined Legal & Policy Links (2 balanced centered rows) */}
            <div className="max-w-2xl mx-auto space-y-3 text-center text-[13px] font-medium text-[#D1D5DB]">
              <div className="flex flex-wrap items-center justify-center gap-x-5 sm:gap-x-7 gap-y-2.5">
                <button
                  type="button"
                  onClick={() => setActiveFooterDocId('privacy')}
                  className="underline underline-offset-4 decoration-[#6B7280] hover:text-white hover:decoration-white transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F028] rounded px-0.5"
                >
                  Privacy Policy
                </button>
                <button
                  type="button"
                  onClick={() => setActiveFooterDocId('agreement')}
                  className="underline underline-offset-4 decoration-[#6B7280] hover:text-white hover:decoration-white transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F028] rounded px-0.5"
                >
                  Client Agreement
                </button>
                <button
                  type="button"
                  onClick={() => setActiveFooterDocId('aml')}
                  className="underline underline-offset-4 decoration-[#6B7280] hover:text-white hover:decoration-white transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F028] rounded px-0.5"
                >
                  AML &amp; KYC Policy
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-x-5 sm:gap-x-7 gap-y-2.5">
                <button
                  type="button"
                  onClick={() => setActiveFooterDocId('risk')}
                  className="underline underline-offset-4 decoration-[#6B7280] hover:text-white hover:decoration-white transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F028] rounded px-0.5"
                >
                  Risk Disclosure
                </button>
                <button
                  type="button"
                  onClick={() => setActiveFooterDocId('payment')}
                  className="underline underline-offset-4 decoration-[#6B7280] hover:text-white hover:decoration-white transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F028] rounded px-0.5"
                >
                  Payment Policy
                </button>
                <button
                  type="button"
                  onClick={() => setActiveFooterDocId('dispute')}
                  className="underline underline-offset-4 decoration-[#6B7280] hover:text-white hover:decoration-white transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F028] rounded px-0.5"
                >
                  Dispute Resolution
                </button>
              </div>
            </div>

            {/* Copyright Line */}
            <div className="text-center text-[13px] text-[#8E94A0] leading-relaxed max-w-md mx-auto">
              &copy; 2018&ndash;2026 {cleanBrand} Global Trading Operations Ltd. All rights reserved
            </div>

            {/* Financial Risk Disclaimer */}
            <div className="max-w-3xl mx-auto text-[12px] sm:text-[12.5px] text-[#767D8A] leading-[1.65] text-left">
              The financial operations offered on this site may involve increased risk. By using the financial services and tools this site offers, you may suffer serious financial loss, or completely lose the funds in your trading account. Please evaluate all financial risks and seek advice from an independent financial advisor before trading. The Company is not responsible for any direct, indirect or consequential losses resulting from the user&rsquo;s actions on this site.
            </div>
          </footer>
        </div>
      </main>

      {/* Executive Info / Tier / Tools Modal (Upgraded Flagship Dark Glass Design) */}
      {activeFooterDocId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="footer-doc-title"
          onClick={() => setActiveFooterDocId(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[510px] rounded-[24px] bg-gradient-to-b from-[#1F212A] via-[#17181F] to-[#121318] border border-[#2E323F] shadow-[0_32px_90px_rgba(0,0,0,0.9)] overflow-hidden animate-modal-pop"
          >
            {(() => {
              type ModalTone = 'emerald' | 'gold' | 'amber';
              interface DocItem {
                eyebrow: string;
                title: string;
                subtitle: string;
                tone: ModalTone;
                badgeKind: 'affiliate' | 'vip' | 'elite' | 'brand' | 'shield';
                stats: Array<{ label: string; value: string }>;
                points: string[];
              }
              const docs: Record<string, DocItem> = {
                affiliate: {
                  eyebrow: 'Partner Ecosystem',
                  title: `${cleanBrand} Affiliate & Partner Program`,
                  subtitle: 'Institutional-grade partner payouts and transparent referral tracking.',
                  tone: 'emerald',
                  badgeKind: 'affiliate',
                  stats: [
                    { label: 'Max Rev Share', value: 'Up to 80%' },
                    { label: 'Tracking', value: 'Real-Time' },
                    { label: 'Wallets', value: 'BDT · USDT' },
                  ],
                  points: [
                    `Earn competitive revenue share across real-market forex and global currency volume referred to ${cleanBrand}.`,
                    'Real-time referral settlement metrics with multi-currency wallet payout support (BDT, USD, USDT, EUR).',
                    'Dedicated partner manager tools, promotional banners, and instant Vault withdrawals.',
                  ],
                },
                vip_program: {
                  eyebrow: 'Executive Membership',
                  title: `${cleanBrand} VIP Status`,
                  subtitle: 'Priority execution, Risk-Free Trade Shields, and elevated asset payouts.',
                  tone: 'gold',
                  badgeKind: 'vip',
                  stats: [
                    { label: 'Payout Boost', value: '92%+' },
                    { label: 'Withdrawals', value: 'Priority' },
                    { label: 'Protection', value: 'Shields' },
                  ],
                  points: [
                    'Unlock Smart Status progression with boosted payout percentages across top real currency pairs.',
                    'Access recurring Risk-Free Shields and Boost Cubes directly from your Profile & Market panel.',
                    'Priority deposit and withdrawal queue handling across bKash, Nagad, Binance Pay, and USDT.',
                  ],
                },
                elite_club: {
                  eyebrow: 'Elite Trader Tier',
                  title: `${cleanBrand} Elite Club`,
                  subtitle: 'Executive tier privileges for high-consistency real-market traders.',
                  tone: 'gold',
                  badgeKind: 'elite',
                  stats: [
                    { label: 'Top Pairs', value: '92%+ Return' },
                    { label: 'Vault Access', value: 'Instant' },
                    { label: 'Desk Support', value: '24/7 VIP' },
                  ],
                  points: [
                    'Maximum return rates up to 92%+ on EUR/USD, GBP/USD, AUD/USD, and EUR/JPY.',
                    'Dedicated segregated Vault protection and higher instant transfer capacity.',
                    'Exclusive Risk-Free Shield bundles and Live-only Leaderboard rank recognition.',
                  ],
                },
                tool_indicators: {
                  eyebrow: 'Charting Engine',
                  title: 'Pro Chart Indicators & Themes',
                  subtitle: 'Technical overlays and 15 studio dark backgrounds engineered for zero lag.',
                  tone: 'amber',
                  badgeKind: 'brand',
                  stats: [
                    { label: 'Timeframes', value: '5s – 15m' },
                    { label: 'Overlays', value: 'SMA · EMA · BB' },
                    { label: 'Canvas Themes', value: '15 Presets' },
                  ],
                  points: [
                    'Overlay SMA, EMA, and Bollinger Bands cleanly onto live real-market candlestick charts.',
                    'Switch between 15 studio chart backgrounds and timeframe intervals without frame drops.',
                    'Hover or tap active positions to inspect exact point entry pricing and real-time profit targets.',
                  ],
                },
                tool_execution: {
                  eyebrow: 'Order Engine',
                  title: 'Zero-Delay Price Entry Execution',
                  subtitle: 'Precision fixed-time order placement synced across desktop and mobile.',
                  tone: 'emerald',
                  badgeKind: 'brand',
                  stats: [
                    { label: 'Commission', value: '0% Fee' },
                    { label: 'Min BDT', value: '৳40' },
                    { label: 'Min Global', value: '1 USDT' },
                  ],
                  points: [
                    'Open Up or Down fixed-time positions with exact live entry price point markers on your chart.',
                    'Real-time floating profit & loss badges track live outcome separately without cluttering candles.',
                    'Switch seamlessly between Desktop multi-panel workstation and Phone Frame execution.',
                  ],
                },
                tool_shields: {
                  eyebrow: 'Risk Protection',
                  title: 'Risk-Free Trade Shields',
                  subtitle: 'Automatic stake recovery and Smart Status boost mechanics.',
                  tone: 'gold',
                  badgeKind: 'shield',
                  stats: [
                    { label: 'Shield Type', value: 'Auto Return' },
                    { label: 'Boost Cubes', value: 'Included' },
                    { label: 'Eligibility', value: 'Live Trades' },
                  ],
                  points: [
                    'Activate Risk-Free Shields inside the terminal so protected entries return your stake automatically.',
                    'Pair Boost Cubes with real forex majors to enhance winning contract returns.',
                    'Track shield inventory and remaining validity right inside your Trader Profile.',
                  ],
                },
                tool_wallets: {
                  eyebrow: 'Global Wallets',
                  title: 'Multi-Currency Wallets & Vault',
                  subtitle: 'Switch seamlessly between BDT, USD, USDT, and EUR with segregated reserves.',
                  tone: 'amber',
                  badgeKind: 'brand',
                  stats: [
                    { label: 'Currencies', value: 'BDT · USD · EUR' },
                    { label: 'Crypto Unit', value: 'USDT' },
                    { label: 'Vault Fee', value: 'Free' },
                  ],
                  points: [
                    'Trade with accessible minimums starting from ৳40 in BDT accounts or 1 USDT / $1 / €1.',
                    'Separate active Live trading capital from your dedicated Vault reserves instantaneously.',
                    'Every account unlocks an instant 10,000 Demo practice balance with one-tap refill.',
                  ],
                },
                tool_gateways: {
                  eyebrow: 'Payments & Settlement',
                  title: 'Fast Local & Crypto Gateways',
                  subtitle: 'Seamless deposits and withdrawals through verified local and Web3 rails.',
                  tone: 'emerald',
                  badgeKind: 'shield',
                  stats: [
                    { label: 'bKash / Nagad', value: '৳500 Min' },
                    { label: 'Crypto Rails', value: 'USDT · ETH' },
                    { label: 'Pay Apps', value: 'Binance · Bybit' },
                  ],
                  points: [
                    'Local bKash and Nagad mobile wallet funding starting from ৳500 BDT with quick reference confirmation.',
                    'Global deposits via Binance Pay, Bybit Pay, Ethereum, XRP, and USDT (TRC20 / BEP20 / TON).',
                    'Strict account-holder payout verification ensures funds return safely to verified owners.',
                  ],
                },
                tool_liquidity: {
                  eyebrow: 'Market Infrastructure',
                  title: 'Direct Global Price Feeds',
                  subtitle: 'Synchronized real currency quotes across all terminals with zero OTC distortion.',
                  tone: 'amber',
                  badgeKind: 'brand',
                  stats: [
                    { label: 'Market Type', value: 'Real Pairs' },
                    { label: 'Sync Standard', value: 'UTC Exact' },
                    { label: 'Top Payout', value: 'Up to 92%' },
                  ],
                  points: [
                    'Trade major and cross currency pairs including EUR/USD, GBP/USD, AUD/USD, USD/JPY, and EUR/JPY.',
                    'Deterministic UTC candle timing guarantees identical spot quotes on Desktop and Phone Frame.',
                    'Zero hidden spreads: fixed contract payout percentages appear upfront before every order.',
                  ],
                },
                tool_demo: {
                  eyebrow: 'Practice Mode',
                  title: 'Instant 10,000 Demo Account',
                  subtitle: 'Test strategies risk-free on real market price movements before trading Live.',
                  tone: 'emerald',
                  badgeKind: 'brand',
                  stats: [
                    { label: 'Demo Capital', value: '10,000' },
                    { label: 'Refill', value: 'One-Tap' },
                    { label: 'Leaderboard', value: 'Live Only' },
                  ],
                  points: [
                    'Receive 10,000 Demo funds immediately upon creating your free Quttex account.',
                    'Test timeframes, EMA/Bollinger strategies, and Risk-Free execution with zero financial risk.',
                    'Switch to Live anytime—Leaderboard rankings stay strictly reserved for verified Live trades.',
                  ],
                },
                about: {
                  eyebrow: 'Platform Overview',
                  title: `About ${cleanBrand}`,
                  subtitle: 'High-speed fixed-time execution built for precision and reliability.',
                  tone: 'amber',
                  badgeKind: 'brand',
                  stats: [
                    { label: 'Min BDT', value: '৳40' },
                    { label: 'Min Global', value: '1 USDT' },
                    { label: 'Practice', value: '10,000 Demo' },
                  ],
                  points: [
                    `${cleanBrand} delivers real-market currency pair liquidity (EUR/USD, GBP/USD, AUD/USD, USD/JPY, GBP/JPY, and more) with deterministic UTC candle synchronization.`,
                    'Accessible minimum trade entries starting from ৳40 BDT or 1 USDT / $1 / €1 across desktop and Phone Frame layouts.',
                    'Includes a 10,000 Demo practice balance, Risk-Free Shields, technical indicators, and multi-currency Vault segregation.',
                  ],
                },
                regulations: {
                  eyebrow: 'Governance & Audits',
                  title: 'Regulations & Audits',
                  subtitle: 'Operational transparency, balance verification, and security audits.',
                  tone: 'emerald',
                  badgeKind: 'shield',
                  stats: [
                    { label: 'Ledger Logs', value: 'Immutable' },
                    { label: 'Reserves', value: 'Segregated' },
                    { label: 'Price Parity', value: '100% Sync' },
                  ],
                  points: [
                    'All live account balances, Vault reserves, and transaction records are tracked with immutable timestamped audit logs.',
                    'Client funds in Live and Vault accounts remain logically segregated with multi-step administrative verification on payouts.',
                    'Automated price-curve parity ensures identical real-market quotes across desktop and mobile trading terminals.',
                  ],
                },
                agreement: {
                  eyebrow: 'Legal Documentation',
                  title: 'Client Agreement & Trading Rules',
                  subtitle: `Governing terms for using the ${cleanBrand} trading platform.`,
                  tone: 'amber',
                  badgeKind: 'shield',
                  stats: [
                    { label: 'BDT Entry', value: '৳40 Min' },
                    { label: 'Global Entry', value: '1 Unit Min' },
                    { label: 'Settlement', value: 'UTC Close' },
                  ],
                  points: [
                    'Traders must provide accurate account registration information (Country, Full Name, and verified email credentials).',
                    'Minimum trade entry is ৳40 for BDT accounts and 1 unit for USD, USDT, and EUR accounts, subject to available balance.',
                    'Fixed-time contracts settle automatically at expiration based on exact UTC closing price against entry quote.',
                  ],
                },
                faq: {
                  eyebrow: 'Support & Onboarding',
                  title: 'Help Center & FAQ',
                  subtitle: 'Quick answers for deposits, entries, Demo mode, and accounts.',
                  tone: 'amber',
                  badgeKind: 'brand',
                  stats: [
                    { label: 'Min Deposit', value: '৳500 BDT' },
                    { label: 'Min Entry', value: '৳40 / 1 USDT' },
                    { label: 'Support', value: '24/7 Desk' },
                  ],
                  points: [
                    'Minimum Deposit: bKash and Nagad local deposits start from ৳500 BDT (or configured currency equivalent).',
                    'Minimum Trade Entry: ৳40 BDT on BDT accounts, and 1 USDT / $1 / €1 on international currency accounts.',
                    'Practice Safely: Every new account includes a 10,000 Demo balance with instant one-tap refill.',
                  ],
                },
                privacy: {
                  eyebrow: 'Data Protection',
                  title: 'Privacy Policy',
                  subtitle: 'How your account identity and contact data are protected.',
                  tone: 'emerald',
                  badgeKind: 'shield',
                  stats: [
                    { label: 'Scope', value: 'User-Only' },
                    { label: 'Security', value: '2FA Guarded' },
                    { label: 'Data Policy', value: 'Zero Sharing' },
                  ],
                  points: [
                    'Personal registration details (email, phone number, full name, and country) are stored strictly within user-scoped private records.',
                    'Two-Factor Authentication (2FA) and encrypted authentication guard every login and session refresh.',
                    `${cleanBrand} never sells personal client contact details or trading activity to third-party brokers.`,
                  ],
                },
                aml: {
                  eyebrow: 'Compliance Standards',
                  title: 'AML & KYC Policy',
                  subtitle: 'Anti-Money Laundering and Know-Your-Customer compliance standards.',
                  tone: 'gold',
                  badgeKind: 'shield',
                  stats: [
                    { label: 'Verification', value: 'Permanent' },
                    { label: 'Ownership', value: 'Matched' },
                    { label: 'Monitoring', value: 'Continuous' },
                  ],
                  points: [
                    'Verified KYC records remain permanently saved on your trader profile ID once approved.',
                    'Deposit and withdrawal methods must belong strictly to the registered account holder.',
                    'Suspicious automated abuse or third-party payment attempts are flagged and reviewed by compliance operations.',
                  ],
                },
                risk: {
                  eyebrow: 'Risk Notice',
                  title: 'Risk Disclosure',
                  subtitle: 'Important notice regarding fixed-time financial trading.',
                  tone: 'amber',
                  badgeKind: 'shield',
                  stats: [
                    { label: 'Demo Mode', value: 'Included' },
                    { label: 'Shields', value: 'Available' },
                    { label: 'Capital', value: 'Manage Risk' },
                  ],
                  points: [
                    'Trading leveraged or fixed-time financial instruments involves substantial risk and may result in loss of invested capital.',
                    'Only trade Live funds that you can afford to lose after practicing strategies thoroughly on the free 10,000 Demo account.',
                    'Past market movements or indicator signals do not guarantee future contract settlements.',
                  ],
                },
                payment: {
                  eyebrow: 'Treasury & Payouts',
                  title: 'Payment Policy',
                  subtitle: 'Supported local wallets, crypto networks, and settlement timelines.',
                  tone: 'emerald',
                  badgeKind: 'shield',
                  stats: [
                    { label: 'Local Pay', value: 'bKash · Nagad' },
                    { label: 'Crypto Pay', value: 'Binance · USDT' },
                    { label: 'Vault Transfer', value: '0% Fee' },
                  ],
                  points: [
                    'Local Gateways: bKash and Nagad deposits start from ৳500 BDT with fast reference verification.',
                    'Crypto & Global: Binance Pay, Bybit Pay, Bank Cards, Ethereum, XRP, and USDT (TRC20 / BEP20 / TON).',
                    'Transfers between your Live balance and segregated Vault are instant with zero internal conversion fees.',
                  ],
                },
                dispute: {
                  eyebrow: 'Client Resolution',
                  title: 'Dispute Resolution',
                  subtitle: 'Fair escalation process for trade execution and payment inquiries.',
                  tone: 'amber',
                  badgeKind: 'shield',
                  stats: [
                    { label: 'Order IDs', value: 'Unique' },
                    { label: 'Timestamps', value: 'UTC Exact' },
                    { label: 'Review', value: 'Chronological' },
                  ],
                  points: [
                    'Every trade execution and payment request carries a unique transaction ID and UTC timestamp for verification.',
                    'Payment or settlement questions can be submitted directly through your Help Center inside the terminal.',
                    'Compliance reviewers resolve documented inquiries in chronological order using server-recorded quote logs.',
                  ],
                },
                channel_youtube: {
                  eyebrow: 'Official Media',
                  title: `${cleanBrand} Official YouTube`,
                  subtitle: 'Weekly real-market chart walkthroughs and indicator tutorials.',
                  tone: 'amber',
                  badgeKind: 'brand',
                  stats: [
                    { label: 'Guides', value: 'EMA · RSI · BB' },
                    { label: 'Format', value: 'Video' },
                    { label: 'Access', value: 'Free' },
                  ],
                  points: [
                    'Watch step-by-step guides on EMA, RSI, Bollinger Bands, and Risk-Free Shield execution.',
                    'Subscribe inside the platform Help Center for curated trading education modules.',
                  ],
                },
                channel_instagram: {
                  eyebrow: 'Official Social',
                  title: `${cleanBrand} Official Instagram`,
                  subtitle: 'Platform updates, trader milestones, and visual market highlights.',
                  tone: 'amber',
                  badgeKind: 'brand',
                  stats: [
                    { label: 'Updates', value: 'Daily' },
                    { label: 'Sessions', value: 'Global' },
                    { label: 'Perks', value: 'VIP Drops' },
                  ],
                  points: [
                    'Follow daily real-market currency session schedules and platform release notes.',
                    'Stay informed on seasonal bonus promo codes and VIP tier perks.',
                  ],
                },
                channel_telegram: {
                  eyebrow: 'Official Channel',
                  title: `${cleanBrand} Official Telegram`,
                  subtitle: 'Real-time service announcements and priority trader updates.',
                  tone: 'emerald',
                  badgeKind: 'brand',
                  stats: [
                    { label: 'Alerts', value: 'Instant' },
                    { label: 'Promos', value: 'Verified' },
                    { label: 'Status', value: '24/7 Live' },
                  ],
                  points: [
                    'Receive instant notifications on gateway maintenance windows, promo codes, and market hours.',
                    'Always verify official announcements inside your in-app notifications banner.',
                  ],
                },
                channel_facebook: {
                  eyebrow: 'Official Community',
                  title: `${cleanBrand} Official Facebook`,
                  subtitle: 'Global trader community announcements and regional support updates.',
                  tone: 'amber',
                  badgeKind: 'brand',
                  stats: [
                    { label: 'Regions', value: 'BD · MENA · EU' },
                    { label: 'Support', value: '24/7 Help' },
                    { label: 'Updates', value: 'Verified' },
                  ],
                  points: [
                    'Connect with regional trader updates across Bangladesh, MENA, Europe, and Southeast Asia.',
                    'Direct customer onboarding help is available 24/7 inside the platform Help Center.',
                  ],
                },
                channel_global: {
                  eyebrow: 'Global Infrastructure',
                  title: `${cleanBrand} Global Access`,
                  subtitle: 'Multi-region real-market availability in BDT, USD, USDT, and EUR.',
                  tone: 'emerald',
                  badgeKind: 'brand',
                  stats: [
                    { label: 'Countries', value: '195+' },
                    { label: 'Frames', value: 'Desktop · Phone' },
                    { label: 'Currencies', value: '4 Wallets' },
                  ],
                  points: [
                    'Switch seamlessly between Desktop multi-panel view and Phone Frame mobile mode anywhere.',
                    'Supports 195+ countries with localized gateway minimums and real-time portfolio valuation.',
                  ],
                },
              };

              const currentDoc = docs[activeFooterDocId] ?? docs.about;
              const toneStyles =
                currentDoc.tone === 'emerald'
                  ? {
                      topLine: 'from-[#7CFC00] via-[#2AD365] to-transparent',
                      headerGlow: 'bg-[radial-gradient(ellipse_at_20%_0%,rgba(42,211,101,0.16),transparent_65%)]',
                      eyebrow: 'text-[#38D86A]',
                      iconWrap: 'bg-[#19281E] border-[#2AD365]/35 text-[#38D86A]',
                      check: 'text-[#38D86A]',
                    }
                  : currentDoc.tone === 'gold'
                  ? {
                      topLine: 'from-[#F5B041] via-[#E5A14B] to-transparent',
                      headerGlow: 'bg-[radial-gradient(ellipse_at_20%_0%,rgba(229,161,75,0.18),transparent_65%)]',
                      eyebrow: 'text-[#E5A14B]',
                      iconWrap: 'bg-[#282218] border-[#E5A14B]/40 text-[#E5A14B]',
                      check: 'text-[#E5A14B]',
                    }
                  : {
                      topLine: 'from-[#FF841A] via-[#FF5E00] to-transparent',
                      headerGlow: 'bg-[radial-gradient(ellipse_at_20%_0%,rgba(255,132,26,0.16),transparent_65%)]',
                      eyebrow: 'text-[#FF841A]',
                      iconWrap: 'bg-[#291E16] border-[#FF841A]/35 text-[#FF841A]',
                      check: 'text-[#FF841A]',
                    };

              return (
                <>
                  {/* Specular Top Accent Rim */}
                  <div className={`h-1 w-full bg-gradient-to-r ${toneStyles.topLine}`} />

                  {/* Executive Modal Header */}
                  <div className={`relative px-5 sm:px-6 py-5 border-b border-[#272A35] flex items-start justify-between gap-3 ${toneStyles.headerGlow}`}>
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 shadow-inner ${toneStyles.iconWrap}`}>
                        {currentDoc.badgeKind === 'affiliate' ? (
                          <svg width="26" height="26" viewBox="0 0 36 36" fill="none" aria-hidden="true">
                            <rect x="5" y="11.5" width="15" height="11" rx="5.5" stroke="#7CFC00" strokeWidth="3.6" transform="rotate(-14 12.5 17)" />
                            <rect x="15.5" y="13.5" width="15" height="11" rx="5.5" stroke="#5BE014" strokeWidth="3.6" transform="rotate(-14 23 19)" />
                          </svg>
                        ) : currentDoc.badgeKind === 'vip' ? (
                          <svg width="24" height="24" viewBox="0 0 28 28" fill="none" aria-hidden="true">
                            <path d="M4.5 20.5H23.5L25 9.5L19 14L14 6.5L9 14L3 9.5L4.5 20.5Z" fill="#E5A14B" />
                            <rect x="4.5" y="22" width="19" height="2.2" rx="1.1" fill="#E5A14B" />
                          </svg>
                        ) : currentDoc.badgeKind === 'elite' ? (
                          <svg width="26" height="26" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                            <path d="M11 23C7.5 20.5 6 16.5 6.8 12.2C7.4 9.2 9.4 6.8 11.4 5.8C10.8 8.3 10.6 11 11.4 13.6M11 23C12.2 23.9 13.6 24.4 15 24.6M21 23C24.5 20.5 26 16.5 25.2 12.2C24.6 9.2 22.6 6.8 20.6 5.8C21.2 8.3 21.4 11 20.6 13.6M21 23C19.8 23.9 18.4 24.4 17 24.6" stroke="#E5A14B" strokeWidth="2.1" strokeLinecap="round" />
                            <ellipse cx="8.8" cy="11.8" rx="1.6" ry="2.4" transform="rotate(-24 8.8 11.8)" fill="#E5A14B" />
                            <ellipse cx="8.4" cy="16.2" rx="1.6" ry="2.4" transform="rotate(-10 8.4 16.2)" fill="#E5A14B" />
                            <ellipse cx="10.2" cy="20.4" rx="1.6" ry="2.3" transform="rotate(14 10.2 20.4)" fill="#E5A14B" />
                            <ellipse cx="23.2" cy="11.8" rx="1.6" ry="2.4" transform="rotate(24 23.2 11.8)" fill="#E5A14B" />
                            <ellipse cx="23.6" cy="16.2" rx="1.6" ry="2.4" transform="rotate(10 23.6 16.2)" fill="#E5A14B" />
                            <ellipse cx="21.8" cy="20.4" rx="1.6" ry="2.3" transform="rotate(-14 21.8 20.4)" fill="#E5A14B" />
                          </svg>
                        ) : currentDoc.badgeKind === 'brand' ? (
                          <QuttexBrandLogo sizeClass="w-8 h-8" alt={`${cleanBrand} badge`} />
                        ) : (
                          <ShieldCheck className="w-5 h-5" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className={`text-[10px] font-bold tracking-[0.14em] uppercase mb-1 ${toneStyles.eyebrow}`}>
                          {currentDoc.eyebrow}
                        </div>
                        <h3 id="footer-doc-title" className="text-[17px] sm:text-[19px] font-extrabold text-white leading-snug tracking-tight">
                          {currentDoc.title}
                        </h3>
                        <p className="text-xs text-[#9CA3AF] mt-1 leading-relaxed">{currentDoc.subtitle}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveFooterDocId(null)}
                      aria-label="Close modal"
                      className="w-8 h-8 rounded-full bg-[#262934] hover:bg-[#323644] text-[#9CA3AF] hover:text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Modal Body: 3-Column Metric Highlights + Card-Framed Points */}
                  <div className="p-5 sm:p-6 space-y-4">
                    <div className="grid grid-cols-3 gap-2.5">
                      {currentDoc.stats.map((stat) => (
                        <div
                          key={stat.label}
                          className="rounded-xl bg-[#15171D] border border-[#262934] px-3 py-2.5 text-center"
                        >
                          <div className="text-xs sm:text-[13px] font-extrabold text-white font-mono-num truncate">
                            {stat.value}
                          </div>
                          <div className="text-[10px] text-[#8E94A0] mt-0.5 truncate">
                            {stat.label}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-2.5">
                      {currentDoc.points.map((pt, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-xl bg-[#181A22]/90 border border-[#262934] flex items-start gap-2.5 text-xs sm:text-[13px] text-[#D1D5DB] leading-relaxed"
                        >
                          <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${toneStyles.check}`} />
                          <span>{pt}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Modal Footer Action Bar */}
                  <div className="px-5 sm:px-6 py-4 bg-[#121318] border-t border-[#242731] flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setActiveFooterDocId(null)}
                      className="px-4 py-2.5 rounded-xl bg-[#252833] hover:bg-[#303442] text-xs font-semibold text-[#D1D5DB] hover:text-white transition-colors cursor-pointer"
                    >
                      Close
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveFooterDocId(null);
                        goRegister();
                      }}
                      className="px-5 py-2.5 rounded-xl bg-gradient-to-b from-[#FF841A] to-[#FF5E00] hover:from-[#FF9333] hover:to-[#FF6E14] active:scale-[0.98] text-white text-xs font-bold shadow-[0_10px_26px_rgba(255,102,0,0.3)] inline-flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <span>Get started for free</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};

export const LandingView = React.memo(LandingViewInner);

/* ============================================================================
 * 2. AUTHENTICATION PAGE (SCREENSHOT 2 WARM OBSIDIAN EMAIL SIGNUP & LOGIN)
 * ============================================================================ */

const CountryFlagBadge: React.FC<{ code: string }> = ({ code }) => {
  const upper = code.toUpperCase();

  if (upper === 'BD') {
    return (
      <svg viewBox="0 0 24 24" className="w-6 h-6 rounded-full shrink-0 ring-1 ring-white/15" aria-hidden="true">
        <circle cx="12" cy="12" r="12" fill="#006A4E" />
        <circle cx="10.8" cy="12" r="5.1" fill="#F42A41" />
      </svg>
    );
  }

  if (upper === 'US') {
    return (
      <svg viewBox="0 0 24 24" className="w-6 h-6 rounded-full shrink-0 ring-1 ring-white/15" aria-hidden="true">
        <defs>
          <clipPath id="usCircleFlag">
            <circle cx="12" cy="12" r="12" />
          </clipPath>
        </defs>
        <g clipPath="url(#usCircleFlag)">
          <rect width="24" height="24" fill="#FFFFFF" />
          <rect y="0" width="24" height="2.4" fill="#B22234" />
          <rect y="4.8" width="24" height="2.4" fill="#B22234" />
          <rect y="9.6" width="24" height="2.4" fill="#B22234" />
          <rect y="14.4" width="24" height="2.4" fill="#B22234" />
          <rect y="19.2" width="24" height="2.4" fill="#B22234" />
          <rect width="12.5" height="12.5" fill="#3C3B6E" />
          <circle cx="3.2" cy="3.2" r="0.8" fill="#FFFFFF" />
          <circle cx="6.4" cy="3.2" r="0.8" fill="#FFFFFF" />
          <circle cx="9.6" cy="3.2" r="0.8" fill="#FFFFFF" />
          <circle cx="4.8" cy="6.2" r="0.8" fill="#FFFFFF" />
          <circle cx="8" cy="6.2" r="0.8" fill="#FFFFFF" />
          <circle cx="3.2" cy="9.2" r="0.8" fill="#FFFFFF" />
          <circle cx="6.4" cy="9.2" r="0.8" fill="#FFFFFF" />
          <circle cx="9.6" cy="9.2" r="0.8" fill="#FFFFFF" />
        </g>
      </svg>
    );
  }

  if (upper === 'GB') {
    return (
      <svg viewBox="0 0 24 24" className="w-6 h-6 rounded-full shrink-0 ring-1 ring-white/15" aria-hidden="true">
        <defs>
          <clipPath id="gbCircleFlag">
            <circle cx="12" cy="12" r="12" />
          </clipPath>
        </defs>
        <g clipPath="url(#gbCircleFlag)">
          <rect width="24" height="24" fill="#012169" />
          <path d="M0 0L24 24M24 0L0 24" stroke="#FFFFFF" strokeWidth="4.2" />
          <path d="M0 0L24 24M24 0L0 24" stroke="#C8102E" strokeWidth="2.1" />
          <path d="M12 0V24M0 12H24" stroke="#FFFFFF" strokeWidth="6.2" />
          <path d="M12 0V24M0 12H24" stroke="#C8102E" strokeWidth="3.6" />
        </g>
      </svg>
    );
  }

  if (upper === 'IN') {
    return (
      <svg viewBox="0 0 24 24" className="w-6 h-6 rounded-full shrink-0 ring-1 ring-white/15" aria-hidden="true">
        <defs>
          <clipPath id="inCircleFlag">
            <circle cx="12" cy="12" r="12" />
          </clipPath>
        </defs>
        <g clipPath="url(#inCircleFlag)">
          <rect y="0" width="24" height="8" fill="#FF9933" />
          <rect y="8" width="24" height="8" fill="#FFFFFF" />
          <rect y="16" width="24" height="8" fill="#138808" />
          <circle cx="12" cy="12" r="2.7" fill="none" stroke="#000080" strokeWidth="1.2" />
        </g>
      </svg>
    );
  }

  if (upper === 'PK') {
    return (
      <svg viewBox="0 0 24 24" className="w-6 h-6 rounded-full shrink-0 ring-1 ring-white/15" aria-hidden="true">
        <defs>
          <clipPath id="pkCircleFlag">
            <circle cx="12" cy="12" r="12" />
          </clipPath>
        </defs>
        <g clipPath="url(#pkCircleFlag)">
          <rect width="24" height="24" fill="#01411C" />
          <rect width="6.5" height="24" fill="#FFFFFF" />
          <circle cx="14.8" cy="12" r="4.6" fill="#FFFFFF" />
          <circle cx="16.2" cy="11.1" r="4.1" fill="#01411C" />
        </g>
      </svg>
    );
  }

  if (upper === 'AE') {
    return (
      <svg viewBox="0 0 24 24" className="w-6 h-6 rounded-full shrink-0 ring-1 ring-white/15" aria-hidden="true">
        <defs>
          <clipPath id="aeCircleFlag">
            <circle cx="12" cy="12" r="12" />
          </clipPath>
        </defs>
        <g clipPath="url(#aeCircleFlag)">
          <rect y="0" width="24" height="8" fill="#00732F" />
          <rect y="8" width="24" height="8" fill="#FFFFFF" />
          <rect y="16" width="24" height="8" fill="#111111" />
          <rect width="7" height="24" fill="#FF0000" />
        </g>
      </svg>
    );
  }

  if (upper === 'SA') {
    return (
      <svg viewBox="0 0 24 24" className="w-6 h-6 rounded-full shrink-0 ring-1 ring-white/15" aria-hidden="true">
        <circle cx="12" cy="12" r="12" fill="#006C35" />
        <rect x="6.5" y="14.5" width="11" height="1.8" rx="0.9" fill="#FFFFFF" />
        <rect x="7" y="9" width="10" height="3.2" rx="1.2" fill="#FFFFFF" opacity="0.88" />
      </svg>
    );
  }

  if (upper === 'MY') {
    return (
      <svg viewBox="0 0 24 24" className="w-6 h-6 rounded-full shrink-0 ring-1 ring-white/15" aria-hidden="true">
        <defs>
          <clipPath id="myCircleFlag">
            <circle cx="12" cy="12" r="12" />
          </clipPath>
        </defs>
        <g clipPath="url(#myCircleFlag)">
          <rect width="24" height="24" fill="#FFFFFF" />
          <rect y="0" width="24" height="3" fill="#CC0001" />
          <rect y="6" width="24" height="3" fill="#CC0001" />
          <rect y="12" width="24" height="3" fill="#CC0001" />
          <rect y="18" width="24" height="3" fill="#CC0001" />
          <rect width="12.5" height="12" fill="#010066" />
          <circle cx="6.2" cy="6" r="3" fill="#FFCC00" />
          <circle cx="7.4" cy="6" r="2.5" fill="#010066" />
        </g>
      </svg>
    );
  }

  return (
    <span className="w-6 h-6 rounded-full bg-[#3A3733] border border-white/15 text-[9.5px] font-bold font-mono-num text-[#E5E7EB] flex items-center justify-center shrink-0">
      {upper.slice(0, 2)}
    </span>
  );
};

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
  const cleanBrand = (brandName || 'Quttex').trim();

  // Country defaults to United States initially (Bangladesh stays prominently selectable inside dropdown)
  const [country, setCountry] = useState('United States');
  const [countryDropdownOpen, setCountryDropdownOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');
  const countryDropdownRef = useRef<HTMLDivElement | null>(null);
  const countrySearchInputRef = useRef<HTMLInputElement | null>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [legalSheet, setLegalSheet] = useState<'terms' | 'privacy' | null>(null);

  // UI & Async Feedback States
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [forgotMode, setForgotMode] = useState(false);

  const pwStrength = evaluatePasswordStrength(password);

  const selectedCountryCode = useMemo(() => {
    const match = ALL_COUNTRIES.find((c) => c.name === country);
    return match?.code ?? 'US';
  }, [country]);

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

  // Show popular list initially; search across all 195+ countries when typing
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
      if (!country) {
        setErrorMsg('Please select your country of residence.');
        return;
      }
      if (password.length < 6) {
        setErrorMsg('Password must be at least 6 characters.');
        return;
      }

      const derivedName =
        cleanEmail
          .split('@')[0]
          ?.replace(/[._-]+/g, ' ')
          .trim() || 'Trader';

      setIsSubmitting(true);
      try {
        const { user } = await registerWithEmailPassword(cleanEmail, password, derivedName);
        onEmailAuthComplete({
          fullName: derivedName,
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
        country: mode === 'register' ? country : undefined,
      });
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err));
    } finally {
      setIsGoogleLoading(false);
    }
  };

  return (
    <div className="w-full h-full overflow-y-auto overflow-x-hidden bg-[#141518] text-[#F1F3F5] flex flex-col">
      {/* Subtle Desktop Top Frame Control Bar (Hidden on Phone Frame so top row stays 100% clean) */}
      {!isPhoneFrame && (
        <div className="hidden lg:flex items-center justify-between px-8 pt-4 pb-1 max-w-[1120px] w-full mx-auto">
          <div className="inline-flex items-center gap-2.5 text-sm font-extrabold text-white/90">
            <QuttexBrandLogo sizeClass="w-8 h-8" alt={`${cleanBrand} Logo`} priority />
            <span>{cleanBrand}</span>
          </div>

          <div className="flex items-center gap-0.5 bg-[#1D1E22] border border-[#292B33] rounded-xl p-0.5">
            <button
              type="button"
              title="Desktop view"
              aria-label="Desktop view"
              onClick={() => onChangeFrameMode('desktop')}
              className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                frameMode === 'desktop'
                  ? 'bg-[#2B2E38] text-white'
                  : 'text-[#7E828E] hover:text-white'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Phone view"
              aria-label="Phone view"
              onClick={() => onChangeFrameMode('phone')}
              className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                frameMode === 'phone'
                  ? 'bg-[#FF6E14] text-white'
                  : 'text-[#7E828E] hover:text-white'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Warm-Obsidian Auth Sheet Container (Exact Screenshot 2 Aesthetics) */}
      <div
        className={`flex-1 flex ${
          isPhoneFrame ? 'items-stretch p-0' : 'items-center justify-center p-0 sm:p-6'
        }`}
      >
        <div
          className={`w-full bg-[#1C1B19] text-white flex flex-col animate-fade-scale ${
            isPhoneFrame
              ? 'min-h-full px-5 pt-5 pb-8'
              : 'max-w-[440px] min-h-full sm:min-h-0 sm:rounded-[28px] sm:border sm:border-[#2C2A27] sm:shadow-[0_32px_90px_rgba(0,0,0,0.85)] px-5 sm:px-7 pt-5 sm:pt-7 pb-8'
          }`}
        >
          {/* Top Navigation Row: Orange "<- Go back" + Official Brand Emblem + Rounded-Square [X] */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onBackToLanding}
              className="inline-flex items-center gap-2 text-[15px] font-semibold text-[#FF7700] hover:text-[#FF9333] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4 stroke-[2.25]" />
              <span>Go back</span>
            </button>

            <div className="inline-flex items-center gap-2">
              <QuttexBrandLogo sizeClass="w-7 h-7" alt={`${cleanBrand} Emblem`} priority />
              <span className="text-sm font-extrabold tracking-tight text-white/95">{cleanBrand}</span>
            </div>

            <button
              type="button"
              onClick={onBackToLanding}
              aria-label="Close screen"
              className="w-10 h-10 rounded-xl bg-[#2E2C29] hover:bg-[#3A3733] text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4.5 h-4.5 stroke-[2.1]" />
            </button>
          </div>

          {/* Primary Heading */}
          <div className="mt-6 mb-5">
            <h1 className="text-[25px] sm:text-[27px] font-extrabold text-white tracking-tight leading-tight">
              {forgotMode
                ? 'Reset your password'
                : mode === 'register'
                ? 'Create an account with email'
                : `Log in to ${cleanBrand}`}
            </h1>
          </div>

          {/* Alerts */}
          {errorMsg && (
            <div
              role="alert"
              className="mb-4 p-3 rounded-2xl bg-[#2C1819] border border-[#FF5A65]/40 text-xs text-[#FF858D] flex items-start gap-2.5 leading-relaxed"
            >
              <AlertCircle className="w-4 h-4 text-[#FF5A65] shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {infoMsg && (
            <div
              role="status"
              className="mb-4 p-3 rounded-2xl bg-[#15281B] border border-[#2AD365]/40 text-xs text-[#69E892] flex items-start gap-2.5 leading-relaxed"
            >
              <CheckCircle2 className="w-4 h-4 text-[#2AD365] shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          {/* Credentials Form */}
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
            {mode === 'register' && !forgotMode && (
              /* Country of residence (Circular Flag + Name + Orange Chevron) */
              <div ref={countryDropdownRef} className="relative">
                <label
                  htmlFor="auth-country-btn"
                  className="block text-[13px] font-semibold text-[#CBC6BE] mb-2"
                >
                  Country of residence
                </label>
                <button
                  id="auth-country-btn"
                  type="button"
                  aria-expanded={countryDropdownOpen}
                  aria-haspopup="listbox"
                  onClick={() => setCountryDropdownOpen((v) => !v)}
                  className="w-full h-[52px] px-4 rounded-[16px] bg-[#2F2D2A] hover:bg-[#363330] border border-[#3B3834] focus:border-[#FF7700] focus:outline-none text-[15px] font-medium text-white flex items-center justify-between gap-2.5 cursor-pointer transition-colors"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <CountryFlagBadge code={selectedCountryCode} />
                    <span className="truncate">{country}</span>
                  </span>
                  <ChevronDown
                    className={`w-4.5 h-4.5 text-[#FF7700] shrink-0 transition-transform ${
                      countryDropdownOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {countryDropdownOpen && (
                  <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 rounded-2xl bg-[#242220] border border-[#3B3834] shadow-2xl overflow-hidden animate-fade-scale">
                    <div className="p-2.5 border-b border-[#322F2B]">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-[#8A857E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          ref={countrySearchInputRef}
                          id="auth-country-search"
                          type="text"
                          value={countrySearch}
                          onChange={(e) => setCountrySearch(e.target.value)}
                          placeholder="Search country..."
                          className="w-full h-9 pl-8 pr-3 rounded-xl bg-[#1A1917] border border-[#35322E] focus:border-[#FF7700] focus:outline-none text-xs text-white placeholder:text-[#78746D]"
                        />
                      </div>
                      {!countrySearch.trim() && (
                        <div className="mt-1.5 px-1 text-[10.5px] text-[#8E8982]">
                          Popular countries · Type above to search all countries
                        </div>
                      )}
                    </div>

                    <div role="listbox" className="max-h-56 overflow-y-auto p-1.5 space-y-0.5">
                      {displayedCountries.length === 0 ? (
                        <div className="px-3 py-4 text-center text-xs text-[#9C978F]">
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
                              className={`w-full px-3 py-2.5 rounded-xl text-left text-[13px] font-medium flex items-center justify-between gap-2.5 cursor-pointer transition-colors ${
                                active
                                  ? 'bg-[#352617] text-[#FF8C24] font-semibold'
                                  : 'text-[#ECE9E4] hover:bg-[#2F2D2A]'
                              }`}
                            >
                              <span className="flex items-center gap-2.5 min-w-0">
                                <CountryFlagBadge code={c.code} />
                                <span className="truncate">{c.name}</span>
                              </span>
                              {active && <Check className="w-4 h-4 text-[#FF8C24] shrink-0" />}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Email Input */}
            <div>
              <label
                htmlFor="auth-email"
                className="block text-[13px] font-semibold text-[#CBC6BE] mb-2"
              >
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email"
                maxLength={120}
                className="w-full h-[52px] px-4 rounded-[16px] bg-[#2F2D2A] border border-transparent focus:border-[#FF7700] focus:outline-none text-[15px] text-white placeholder:text-[#86817A] transition-colors"
              />
            </div>

            {/* Password Input */}
            {!forgotMode && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label
                    htmlFor="auth-password"
                    className="text-[13px] font-semibold text-[#CBC6BE]"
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
                      className="text-xs font-semibold text-[#FF7700] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>

                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                    maxLength={100}
                    className="w-full h-[52px] pl-4 pr-12 rounded-[16px] bg-[#2F2D2A] border border-transparent focus:border-[#FF7700] focus:outline-none text-[15px] text-white placeholder:text-[#86817A] transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-[#FF7700] hover:text-[#FF9333] absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer transition-colors"
                  >
                    {showPassword ? <Eye className="w-5 h-5" /> : <EyeOff className="w-5 h-5" />}
                  </button>
                </div>

                {/* Subtle Password Strength Meter when typing */}
                {mode === 'register' && password.length > 0 && (
                  <div className="mt-2 space-y-1 px-0.5">
                    <div className="grid grid-cols-4 gap-1.5">
                      {[1, 2, 3, 4].map((step) => (
                        <div
                          key={step}
                          className={`h-1 rounded-full transition-colors ${
                            pwStrength.score >= step ? pwStrength.barColor : 'bg-[#35322E]'
                          }`}
                        />
                      ))}
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#8E8982]">Password strength</span>
                      <span className={`font-semibold ${pwStrength.textColor}`}>
                        {pwStrength.label}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Primary Vibrant Orange Action Button */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={isSubmitting || isGoogleLoading}
                className="w-full h-[52px] rounded-[16px] bg-gradient-to-b from-[#FF841A] to-[#FF5E00] hover:from-[#FF9333] hover:to-[#FF6E14] active:scale-[0.99] disabled:opacity-60 text-white font-bold text-[16px] shadow-[0_12px_30px_rgba(255,102,0,0.3)] transition-all cursor-pointer"
              >
                {isSubmitting
                  ? 'Please wait...'
                  : forgotMode
                  ? 'Send reset link'
                  : mode === 'register'
                  ? 'Create an account'
                  : 'Log in'}
              </button>
            </div>

            {forgotMode && (
              <button
                type="button"
                onClick={() => {
                  resetMessages();
                  setForgotMode(false);
                }}
                className="w-full h-11 rounded-[14px] bg-[#2A2825] hover:bg-[#34312D] text-xs font-semibold text-[#D6D2CB] cursor-pointer transition-colors"
              >
                Back to log in
              </button>
            )}
          </form>

          {/* Centered Switch Account Prompt ("Already have an account? Log in") */}
          {!forgotMode && (
            <div className="mt-4 text-center text-[13.5px] text-[#ABA69E]">
              {mode === 'register' ? (
                <>
                  <span>Already have an account? </span>
                  <button
                    type="button"
                    onClick={() => handleSwitch('login')}
                    className="font-bold text-[#FF7700] hover:underline underline-offset-4 cursor-pointer ml-1"
                  >
                    Log in
                  </button>
                </>
              ) : (
                <>
                  <span>Don&rsquo;t have an account? </span>
                  <button
                    type="button"
                    onClick={() => handleSwitch('register')}
                    className="font-bold text-[#FF7700] hover:underline underline-offset-4 cursor-pointer ml-1"
                  >
                    Sign up
                  </button>
                </>
              )}
            </div>
          )}

          {/* Terms & Conditions + Privacy Policy Notice */}
          {mode === 'register' && !forgotMode && (
            <p className="mt-6 text-center text-[12px] leading-[1.6] text-[#8B867E] px-2">
              By creating an account, you agree to and accept our{' '}
              <button
                type="button"
                onClick={() => setLegalSheet('terms')}
                className="underline underline-offset-2 text-[#A7A198] hover:text-white cursor-pointer"
              >
                Terms &amp; Conditions
              </button>{' '}
              and{' '}
              <button
                type="button"
                onClick={() => setLegalSheet('privacy')}
                className="underline underline-offset-2 text-[#A7A198] hover:text-white cursor-pointer"
              >
                Privacy Policy
              </button>
            </p>
          )}

          {/* Discreet Optional Google Auth Action */}
          {!forgotMode && (
            <div className="mt-6 pt-5 border-t border-[#2A2825] space-y-3">
              <button
                type="button"
                disabled={isSubmitting || isGoogleLoading}
                onClick={() => void handleGoogleClick()}
                className="w-full h-11 rounded-[14px] bg-[#262422] hover:bg-[#302D2A] active:scale-[0.99] disabled:opacity-60 border border-[#35322E] text-[#F1F3F5] font-semibold text-xs sm:text-[13px] flex items-center justify-center gap-2.5 transition-all cursor-pointer"
              >
                <GoogleGIcon />
                <span>
                  {isGoogleLoading
                    ? 'Connecting to Google...'
                    : mode === 'register'
                    ? 'Continue with Google'
                    : 'Sign in with Google'}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Terms / Privacy Quick Modal */}
      {legalSheet && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLegalSheet(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] rounded-2xl bg-[#1E1D1B] border border-[#33302B] p-5 sm:p-6 space-y-4 shadow-2xl animate-modal-pop"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-extrabold text-white">
                {legalSheet === 'terms' ? `${cleanBrand} Terms & Conditions` : `${cleanBrand} Privacy Policy`}
              </h2>
              <button
                type="button"
                onClick={() => setLegalSheet(null)}
                aria-label="Close dialog"
                className="w-8 h-8 rounded-lg bg-[#2E2C29] hover:bg-[#3A3733] text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs text-[#B8B3AC] leading-relaxed">
              {legalSheet === 'terms' ? (
                <>
                  <p>
                    By registering with {cleanBrand}, you confirm you are at least 18 years old and agree to follow real-market fixed-time trading and KYC verification rules.
                  </p>
                  <p>
                    BDT trading wallets start from a ৳40 minimum entry, and USD, USDT, or EUR wallets start from a 1-unit minimum entry, alongside a free 10,000 Demo account.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    {cleanBrand} protects your account country, email, verification identity, and wallet activity inside private user-scoped storage.
                  </p>
                  <p>
                    Personal account data is never shared with third-party brokers and is guarded by encrypted authentication and 2FA options.
                  </p>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => setLegalSheet(null)}
              className="w-full py-2.5 rounded-xl bg-gradient-to-b from-[#FF841A] to-[#FF5E00] text-white text-xs font-bold cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export const AuthScreenView = React.memo(AuthScreenViewInner);
