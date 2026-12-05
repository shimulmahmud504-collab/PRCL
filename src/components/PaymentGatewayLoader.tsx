import React, { useEffect, useState } from 'react';
import { AccountCurrency } from '../types/trading';
import { PaymentMethodBadge } from './PaymentLogos';
import { QuttexBrandLogo } from './QuttexBrandLogo';

interface PaymentGatewayLoaderProps {
  flowMode: 'deposit' | 'withdraw';
  methodId?: string;
  methodName: string;
  amount: number;
  convertedBdtAmount?: number;
  currency: AccountCurrency;
  brandName?: string;
  onComplete: () => void;
  onCancel: () => void;
}

const TOTAL_DURATION_MS = 3800;

export const PaymentGatewayLoader: React.FC<PaymentGatewayLoaderProps> = ({
  flowMode,
  methodId,
  methodName,
  amount,
  convertedBdtAmount,
  currency,
  brandName = 'Quttex',
  onComplete,
  onCancel,
}) => {
  const [progress, setProgress] = useState<number>(2);

  useEffect(() => {
    let rafId = 0;
    let finished = false;
    const startMs = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startMs;
      const ratio = Math.min(1, elapsed / TOTAL_DURATION_MS);
      // Smooth non-linear curve that pauses subtly near stage transitions
      const eased =
        ratio < 0.25
          ? ratio * 1.02
          : ratio < 0.5
          ? 0.255 + (ratio - 0.25) * 0.98
          : ratio < 0.75
          ? 0.5 + (ratio - 0.5) * 1.02
          : 0.755 + (ratio - 0.75) * 0.98;
      const pct = Math.min(100, Math.max(2, Math.round(eased * 100)));
      setProgress(pct);

      if (ratio >= 1 && !finished) {
        finished = true;
        onComplete();
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [onComplete]);

  const stageIndex: 0 | 1 | 2 | 3 =
    progress < 26 ? 0 : progress < 52 ? 1 : progress < 78 ? 2 : 3;

  const cleanBrand = (brandName || 'Quttex').replace(/[^A-Za-z0-9]/g, '').toUpperCase() || 'QUTTEX';

  const stageMeta = [
    {
      title: 'Securing Settlement Node',
      subtitle: `Transmitting encrypted protocol packets to ${methodName} terminal...`,
      accent: '#00F028',
      barGradient: 'from-[#00C853] to-[#00F028]',
      cipherLabel: 'HANDSHAKE 1/4',
    },
    {
      title: 'Initializing Gateway',
      subtitle: `Verifying ${flowMode === 'deposit' ? 'deposit' : 'payout'} parameters and session integrity...`,
      accent: '#3B82F6',
      barGradient: 'from-[#2563EB] to-[#3B82F6]',
      cipherLabel: 'HANDSHAKE 2/4',
    },
    {
      title: 'Routing Liquidity Channel',
      subtitle: convertedBdtAmount
        ? `Allocating dedicated ${methodName} bridge for ৳${convertedBdtAmount.toLocaleString()} BDT (${currency} ${amount.toLocaleString()})...`
        : `Allocating dedicated ${methodName} bridge for ${currency} ${amount.toLocaleString()}...`,
      accent: '#06B6D4',
      barGradient: 'from-[#0891B2] to-[#22D3EE]',
      cipherLabel: 'HANDSHAKE 3/4',
    },
    {
      title: 'Session Authenticated',
      subtitle:
        flowMode === 'deposit'
          ? `Opening verified ${methodName} checkout terminal...`
          : `Locking ${methodName} payout channel for confirmation...`,
      accent: '#00F028',
      barGradient: 'from-[#16A34A] to-[#00F028]',
      cipherLabel: 'HANDSHAKE 4/4',
    },
  ][stageIndex];

  return (
    <div
      role="status"
      aria-live="polite"
      className="absolute inset-0 z-30 bg-[#0C0E13] flex flex-col justify-between px-6 py-6 select-none animate-fade-scale"
    >
      {/* Subtle Header Context with Official Brand Emblem */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <QuttexBrandLogo sizeClass="w-7 h-7" alt={`${cleanBrand} Logo`} priority />
          {methodId && <PaymentMethodBadge id={methodId} size="sm" />}
          <div className="text-[11px] font-semibold tracking-wider text-[#9CA3AF] uppercase font-mono-num truncate">
            {flowMode === 'deposit' ? 'Deposit' : 'Withdrawal'} ·{' '}
            {convertedBdtAmount
              ? `৳${convertedBdtAmount.toLocaleString()} (${currency} ${amount.toLocaleString()})`
              : `${currency} ${amount.toLocaleString()}`}
          </div>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="text-xs font-medium text-[#8B93A3] hover:text-white transition-colors cursor-pointer px-2 py-1 shrink-0"
        >
          Cancel
        </button>
      </div>

      {/* Center Stage Artwork + Copy + Progress Track */}
      <div className="flex flex-col items-center text-center my-auto py-4">
        {/* Stage-specific Custom Vector Graphics */}
        <div className="relative w-28 h-28 flex items-center justify-center mb-7">
          {/* Ambient radial glow */}
          <div
            className="absolute inset-2 rounded-3xl blur-2xl opacity-30 transition-colors duration-300"
            style={{ backgroundColor: stageMeta.accent }}
          />
          <div
            className="absolute inset-3 rounded-[28px] border animate-gateway-pulse pointer-events-none"
            style={{ borderColor: `${stageMeta.accent}55` }}
          />

          {/* Stage 1: Illuminated Card-into-Vault Terminal (inspired by Screenshot 1, refined proportions) */}
          {stageIndex === 0 && (
            <div className="relative w-24 h-24 rounded-[26px] bg-[#102217] border border-[#00F028]/35 flex items-center justify-center shadow-[0_14px_40px_rgba(0,240,40,0.18)]">
              <svg viewBox="0 0 80 80" className="w-16 h-16" aria-hidden="true">
                <defs>
                  <linearGradient id="gwCardGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#4B5563" />
                    <stop offset="100%" stopColor="#1F242D" />
                  </linearGradient>
                  <linearGradient id="gwSlotGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#00FF3C" />
                    <stop offset="100%" stopColor="#00C853" />
                  </linearGradient>
                </defs>
                {/* Sliding metallic smart-card */}
                <g className="animate-gateway-card">
                  <rect x="20" y="13" width="40" height="26" rx="5" fill="url(#gwCardGrad)" stroke="#9CA3AF" strokeOpacity="0.35" strokeWidth="1" />
                  <rect x="25" y="19" width="8.5" height="6.2" rx="1.6" fill="#F5B82E" />
                  <line x1="38" y1="22" x2="54" y2="22" stroke="#9CA3AF" strokeOpacity="0.45" strokeWidth="1.6" strokeLinecap="round" />
                </g>
                {/* Luminous green terminal wallet casing */}
                <rect x="12" y="29" width="56" height="36" rx="11" fill="url(#gwSlotGrad)" />
                <rect x="12" y="29" width="56" height="12" rx="6" fill="#00D948" fillOpacity="0.5" />
                <rect x="28" y="36" width="24" height="3.6" rx="1.8" fill="#052E14" fillOpacity="0.55" />
                <rect x="33" y="49" width="14" height="5" rx="2.5" fill="#052E14" fillOpacity="0.45" />
              </svg>
            </div>
          )}

          {/* Stage 2: Cobalt Shield & Orbital Verification Ring (inspired by Screenshot 2, upgraded with orbital scan) */}
          {stageIndex === 1 && (
            <div className="relative w-24 h-24 rounded-[26px] bg-[#102042] border border-[#3B82F6]/35 flex items-center justify-center shadow-[0_14px_40px_rgba(59,130,246,0.22)]">
              <svg viewBox="0 0 80 80" className="w-16 h-16" aria-hidden="true">
                <circle
                  cx="40"
                  cy="40"
                  r="31"
                  fill="none"
                  stroke="#3B82F6"
                  strokeOpacity="0.22"
                  strokeWidth="2.2"
                />
                <path
                  d="M40 9 A31 31 0 0 1 71 40"
                  fill="none"
                  stroke="#60A5FA"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  className="animate-gateway-orbit"
                />
                <path
                  d="M40 20 L55 26.5 V39 C55 49 48.5 56.5 40 60 C31.5 56.5 25 49 25 39 V26.5 L40 20 Z"
                  fill="#172F60"
                  stroke="#3B82F6"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
                <path
                  d="M33.5 39.5 L38 44 L47 34.5"
                  fill="none"
                  stroke="#93C5FD"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          )}

          {/* Stage 3: Liquidity Channel Routing Bridge */}
          {stageIndex === 2 && (
            <div className="relative w-24 h-24 rounded-[26px] bg-[#0D232B] border border-[#06B6D4]/35 flex items-center justify-center shadow-[0_14px_40px_rgba(6,182,212,0.2)]">
              <svg viewBox="0 0 80 80" className="w-16 h-16" aria-hidden="true">
                {/* Bridge lines */}
                <path
                  d="M22 29 H58"
                  stroke="#22D3EE"
                  strokeOpacity="0.35"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <path
                  d="M22 51 H58"
                  stroke="#22D3EE"
                  strokeOpacity="0.35"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <path
                  d="M28 29 H47"
                  stroke="#22D3EE"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  className="animate-gateway-card"
                />
                <path
                  d="M33 51 H52"
                  stroke="#00F028"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  className="animate-gateway-card"
                />
                {/* Left & Right Ledger Nodes */}
                <rect x="13" y="21" width="16" height="16" rx="5" fill="#133844" stroke="#22D3EE" strokeWidth="2" />
                <circle cx="21" cy="29" r="3" fill="#22D3EE" />
                <rect x="51" y="21" width="16" height="16" rx="5" fill="#133844" stroke="#22D3EE" strokeWidth="2" />
                <circle cx="59" cy="29" r="3" fill="#22D3EE" />
                <rect x="13" y="43" width="16" height="16" rx="5" fill="#133844" stroke="#00F028" strokeWidth="2" />
                <circle cx="21" cy="51" r="3" fill="#00F028" />
                <rect x="51" y="43" width="16" height="16" rx="5" fill="#133844" stroke="#00F028" strokeWidth="2" />
                <circle cx="59" cy="51" r="3" fill="#00F028" />
              </svg>
            </div>
          )}

          {/* Stage 4: Authenticated Terminal Lock & Check Seal */}
          {stageIndex === 3 && (
            <div className="relative w-24 h-24 rounded-[26px] bg-[#102919] border border-[#00F028]/45 flex items-center justify-center shadow-[0_14px_42px_rgba(0,240,40,0.24)]">
              <svg viewBox="0 0 80 80" className="w-16 h-16" aria-hidden="true">
                <circle
                  cx="40"
                  cy="40"
                  r="26"
                  fill="#0B3B1E"
                  stroke="#00F028"
                  strokeWidth="2.6"
                />
                <path
                  d="M29.5 40.5 L36.8 47.8 L51.5 32.5"
                  fill="none"
                  stroke="#00F028"
                  strokeWidth="3.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          )}

          {/* Anchored Official Quttex Emblem Corner Seal */}
          <div className="absolute -bottom-1.5 -right-1.5 rounded-full bg-[#0C0E13] p-0.5 shadow-lg">
            <QuttexBrandLogo sizeClass="w-8 h-8" alt={`${cleanBrand} Secure`} />
          </div>
        </div>

        {/* Stage Title & Subtitle */}
        <h2 className="text-[22px] font-bold text-white tracking-tight text-balance">
          {stageMeta.title}
        </h2>
        <p className="text-[13.5px] text-[#8E96A4] leading-relaxed mt-2 max-w-[300px]">
          {stageMeta.subtitle}
        </p>

        {/* 4-Step Segmented Marker + Smooth Progress Track */}
        <div className="w-full max-w-[330px] mt-7 space-y-2.5">
          <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
            {[0, 1, 2, 3].map((idx) => {
              const stepCompleted = stageIndex > idx;
              const stepActive = stageIndex === idx;
              return (
                <div
                  key={idx}
                  className="h-1 rounded-full overflow-hidden bg-[#1B202A]"
                >
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${
                      stepCompleted
                        ? 'w-full bg-[#00F028]'
                        : stepActive
                        ? `w-full bg-gradient-to-r ${stageMeta.barGradient}`
                        : 'w-0'
                    }`}
                  />
                </div>
              );
            })}
          </div>

          <div className="w-full h-1.5 rounded-full bg-[#191E28] overflow-hidden">
            <div
              className={`h-full rounded-full bg-gradient-to-r ${stageMeta.barGradient} transition-[width] duration-75`}
              style={{ width: `${progress}%` }}
            />
          </div>

          {/* 3-Column Unboxed Tabular Telemetry Strip */}
          <div className="flex items-center justify-between gap-2 pt-1 text-[10.5px] font-mono-num tracking-wider text-[#6D7685] uppercase">
            <span>TLS 1.3 SECURE</span>
            <span className="text-[#A3ACB9] font-semibold">{progress}% COMPLETE</span>
            <span>AES-256</span>
          </div>
        </div>

        {/* Gateway Route Node Strip */}
        <div className="mt-7 inline-flex items-center gap-2.5 px-4 py-2 rounded-xl bg-[#131720] border border-[#222938]">
          <svg
            viewBox="0 0 20 20"
            className="w-3.5 h-3.5 animate-gateway-orbit shrink-0"
            aria-hidden="true"
          >
            <circle cx="10" cy="10" r="7.5" fill="none" stroke="#253147" strokeWidth="2.2" />
            <path
              d="M10 2.5 A7.5 7.5 0 0 1 17.5 10"
              fill="none"
              stroke={stageMeta.accent}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </svg>
          <span className="text-[11px] font-mono-num font-semibold tracking-wider text-[#B6C0CF] uppercase">
            GATEWAY: GLOBAL-{cleanBrand}-{stageMeta.cipherLabel}
          </span>
        </div>
      </div>

      {/* Footer Safety Notice */}
      <p className="text-center text-[11.5px] text-[#5F6775] leading-relaxed max-w-[270px] mx-auto">
        Please do not refresh or close this screen while we establish a secure session.
      </p>
    </div>
  );
};
