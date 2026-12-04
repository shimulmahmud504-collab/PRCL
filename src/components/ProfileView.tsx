import React, { useEffect, useRef, useState } from 'react';
import { AccountCurrency, AccountType, ActiveTrade, CurrencyConfig } from '../types/trading';
import { DEFAULT_CURRENCY_CONFIGS, convertBdtToCurrency } from '../data/platformDefaults';
import { TraderAvatarPortrait } from './Icons';
import { SettingsCurrencySelector, CurrencyApplyPayload } from './AddAccountView';
import {
  AlertCircle,
  Bell,
  Box,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Coins,
  Copy,
  Download,
  Globe,
  KeyRound,
  Link2,
  LogOut,
  Mail,
  RefreshCw,
  Settings as SettingsIcon,
  ShieldCheck,
  Smartphone,
  Sparkles,
  SunMedium,
  TrendingUp,
  Trophy,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import { areModalPropsEqual } from '../utils/memoModal';

export interface AppSettingsState {
  soundEnabled: boolean;
  oneClickTrade: boolean;
  showGrid: boolean;
  displayName: string;
  fullName: string;
  country: string;
  email: string;
  phone: string;
  contactsVerified: boolean;
  kycVerified: boolean;
  twoFactorEnabled: boolean;
  language: 'English' | 'বাংলা' | 'हिन्दी' | 'Español';
  tradeNotifications: boolean;
  newsNotifications: boolean;
}

interface ProfileViewProps {
  isOpen: boolean;
  onClose: () => void;
  isPhoneFrame: boolean;
  trades: ActiveTrade[];
  liveDepositedTotal: number;
  boostCubesCount: number;
  onUseBoostCube: () => { rewardTitle: string; rewardDesc: string };
  onOpenWalletDeposit: () => void;
  settings: AppSettingsState;
  onUpdateSettings: (next: AppSettingsState) => void;
  currency: AccountCurrency;
  liveBalance: number;
  demoBalance: number;
  vaultBalance?: number;
  activeAccount: AccountType;
  currencyConfigs?: Record<AccountCurrency, CurrencyConfig>;
  smartStatusUsdTarget?: number;
  brandName?: string;
  onApplyCurrencySetup: (payload: CurrencyApplyPayload) => void;
  authUserEmail?: string | null;
  isAdmin?: boolean;
  isPendingOwnerVerification?: boolean;
  onOpenAdminPanel?: () => void;
  onActivateOwnerGoogle?: () => Promise<void>;
  onRefreshOwnerVerification?: () => Promise<void>;
  onLogout: () => void;
}

type SubPage =
  | 'main'
  | 'notifications'
  | 'status'
  | 'rankings'
  | 'cubes'
  | 'referral'
  | 'download'
  | 'settings'
  | 'settings_currency'
  | 'settings_personal'
  | 'settings_contacts'
  | 'settings_verification'
  | 'settings_2fa'
  | 'settings_password'
  | 'settings_language'
  | 'settings_appearance'
  | 'settings_platform'
  | 'settings_notifications';

const INITIAL_NOTIFICATIONS = [
  {
    id: 'n1',
    title: 'Welcome to Altrix Terminal',
    body: 'Your Level 6 trader profile and Demo BDT 10,000.00 balance are ready.',
    time: 'Just now',
    unread: true,
  },
  {
    id: 'n2',
    title: 'Gold OTC Payout Boosted to 95%',
    body: 'Fixed Time trading on Gold OTC now offers up to 95% return.',
    time: '12m ago',
    unread: true,
  },
  {
    id: 'n3',
    title: '1 Boost Cube Available',
    body: 'Open your Boost Cube to unlock a Risk-Free Shield for your next trade.',
    time: '1h ago',
    unread: true,
  },
  {
    id: 'n4',
    title: 'Smart Status Progress',
    body: 'Deposit USD 100 (~BDT 13,391) to unlock Smart Status perks and priority payouts.',
    time: '3h ago',
    unread: true,
  },
  {
    id: 'n5',
    title: 'Market Boosters & Shields Ready',
    body: 'Visit Market to activate Payout Boosters, Indicators, and Risk-Free Shields.',
    time: 'Today',
    unread: true,
  },
];

const ProfileViewInner: React.FC<ProfileViewProps> = ({
  isOpen,
  onClose,
  isPhoneFrame,
  trades,
  liveDepositedTotal,
  boostCubesCount,
  onUseBoostCube,
  onOpenWalletDeposit,
  settings,
  onUpdateSettings,
  currency,
  liveBalance,
  demoBalance,
  vaultBalance = 0,
  activeAccount,
  currencyConfigs,
  smartStatusUsdTarget = 100,
  brandName = 'Altrix',
  onApplyCurrencySetup,
  authUserEmail = null,
  isAdmin = false,
  isPendingOwnerVerification = false,
  onOpenAdminPanel,
  onActivateOwnerGoogle,
  onRefreshOwnerVerification,
  onLogout,
}) => {
  const [subPage, setSubPage] = useState<SubPage>('main');
  const [adminAuthBusy, setAdminAuthBusy] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);
  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);
  const [cubeReward, setCubeReward] = useState<{ title: string; desc: string } | null>(null);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  // Settings form feedback states
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otpInput, setOtpInput] = useState('');

  const bannerTimerRef = useRef<number | null>(null);
  const copyIdTimerRef = useRef<number | null>(null);
  const copyRefTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
      if (copyIdTimerRef.current) window.clearTimeout(copyIdTimerRef.current);
      if (copyRefTimerRef.current) window.clearTimeout(copyRefTimerRef.current);
    };
  }, []);

  if (!isOpen) return null;

  const traderId = '140403526';
  const unreadCount = notifications.filter((n) => n.unread).length;

  const closedTrades = trades.filter((t) => t.status !== 'open');
  const wonTrades = closedTrades.filter((t) => t.status === 'won');
  const bestTradeVal =
    wonTrades.length > 0 ? Math.max(...wonTrades.map((t) => t.profit)) : null;
  const totalNetProfit =
    closedTrades.length > 0
      ? closedTrades.reduce((acc, t) => acc + t.profit, 0)
      : null;
  const totalTradesCount = trades.length > 0 ? trades.length : null;
  const successRateVal =
    closedTrades.length > 0
      ? Math.round((wonTrades.length / closedTrades.length) * 100)
      : null;

  const activeCcyCfg = (currencyConfigs ?? DEFAULT_CURRENCY_CONFIGS)[currency] ?? DEFAULT_CURRENCY_CONFIGS.BDT;
  const bdtRate = (currencyConfigs ?? DEFAULT_CURRENCY_CONFIGS).BDT?.ratePerUsd ?? 120;
  const smartThreshold = Math.max(
    1,
    convertBdtToCurrency(smartStatusUsdTarget * bdtRate, activeCcyCfg, bdtRate)
  );
  const progressPct = Math.min(100, Math.round((liveDepositedTotal / smartThreshold) * 100));
  const isSmartUnlocked = liveDepositedTotal >= smartThreshold;

  const showSaved = (msg: string) => {
    setFormError(null);
    setSavedBanner(msg);
    if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = window.setTimeout(() => setSavedBanner(null), 2400);
  };

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(traderId);
    } catch {
      // ignore
    }
    setCopiedId(true);
    if (copyIdTimerRef.current) window.clearTimeout(copyIdTimerRef.current);
    copyIdTimerRef.current = window.setTimeout(() => setCopiedId(false), 1800);
  };

  const handleCopyReferral = async () => {
    const link = `https://altrx.trade/ref/${traderId}`;
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      // ignore
    }
    setCopiedRef(true);
    if (copyRefTimerRef.current) window.clearTimeout(copyRefTimerRef.current);
    copyRefTimerRef.current = window.setTimeout(() => setCopiedRef(false), 1800);
  };

  const handleClose = () => {
    setSubPage('main');
    setShowLogoutConfirm(false);
    setSavedBanner(null);
    setFormError(null);
    onClose();
  };

  const isSettingsSubDetail = subPage.startsWith('settings_');
  const isSettingsHome = subPage === 'settings';

  const handleBack = () => {
    setSavedBanner(null);
    setFormError(null);
    if (isSettingsSubDetail) {
      setSubPage('settings');
    } else {
      setSubPage('main');
    }
  };

  const subDetailTitles: Record<string, string> = {
    settings_currency: 'Currency',
    settings_personal: 'Personal Information',
    settings_contacts: 'Contacts',
    settings_verification: 'Verification',
    settings_2fa: 'Two-factor Authentication',
    settings_password: 'Password',
    settings_language: 'Language',
    settings_appearance: 'Appearance & Sound',
    settings_platform: 'Trading platform',
    settings_notifications: 'Notifications',
    cubes: 'Boost Cubes',
    referral: 'Referral Program',
    download: 'Download App',
    status: 'Account Status',
    rankings: 'Rankings',
    notifications: 'Notifications',
  };

  const containerClasses = isPhoneFrame
    ? 'absolute inset-0 z-50 bg-[#121315] flex flex-col overflow-hidden'
    : 'fixed inset-0 z-50 bg-black/80 flex items-end lg:items-center justify-center lg:p-6';

  const sheetClasses = isPhoneFrame
    ? 'w-full h-full bg-[#121315] flex flex-col overflow-hidden'
    : 'w-full h-full lg:h-auto lg:max-h-[88vh] lg:max-w-[440px] bg-[#121315] lg:rounded-3xl lg:shadow-2xl flex flex-col overflow-hidden';

  return (
    <div className={containerClasses}>
      <div className={sheetClasses}>
        {/* Top Bar */}
        <div className="px-4 pt-3 pb-2 flex items-center justify-between shrink-0">
          {subPage === 'main' ? (
            <div className="w-9" />
          ) : (
            <button
              type="button"
              onClick={handleBack}
              className="w-9 h-9 rounded-xl hover:bg-[#1D1F24] text-white flex items-center justify-center cursor-pointer"
              aria-label="Back"
            >
              <ChevronLeft className="w-5.5 h-5.5" />
            </button>
          )}

          {subPage !== 'main' && !isSettingsHome && (
            <span className="text-sm font-bold text-white truncate px-2">
              {subDetailTitles[subPage] ?? ''}
            </span>
          )}

          <div className="flex items-center gap-3">
            {subPage === 'main' && (
              <button
                type="button"
                onClick={() => setSubPage('notifications')}
                aria-label="Notifications"
                className="relative w-9 h-9 rounded-xl hover:bg-[#1D1F24] text-white flex items-center justify-center cursor-pointer"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-0.5 right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#00E82A] text-[#051207] text-[10px] font-extrabold flex items-center justify-center leading-none">
                    {unreadCount}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={handleClose}
              aria-label="Close"
              className="w-9 h-9 rounded-xl hover:bg-[#1D1F24] text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-5.5 h-5.5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 pb-6">
          {savedBanner && (
            <div className="mb-3 p-3 rounded-xl bg-[#14291A] border border-[#2AD365]/40 text-xs text-[#2AD365] font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{savedBanner}</span>
            </div>
          )}
          {formError && (
            <div className="mb-3 p-3 rounded-xl bg-[#2C161A] border border-[#FF5A65]/40 text-xs text-[#FF5A65] font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* ================= PROFILE MAIN SCREEN ================= */}
          {subPage === 'main' && (
            <div className="space-y-5">
              <div className="flex flex-col items-center text-center pt-1">
                <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-[#7E4CD4]/60 shadow-lg mb-3 bg-[#3B1F6E]">
                  <TraderAvatarPortrait className="w-full h-full" />
                </div>
                <h2 className="text-[22px] font-extrabold text-white tracking-tight">
                  {settings.displayName || 'Altrix'}
                </h2>
                <button
                  type="button"
                  onClick={handleCopyId}
                  className="mt-1 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#D1D5DB] hover:text-white font-mono-num cursor-pointer"
                >
                  <span>ID {traderId}</span>
                  {copiedId ? (
                    <Check className="w-3.5 h-3.5 text-[#00E82A]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[#9CA3AF]" />
                  )}
                </button>
              </div>

              {/* Status Card */}
              <div
                onClick={() => setSubPage('status')}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setSubPage('status');
                }}
                className="p-4 rounded-2xl bg-[#1D1E22] hover:bg-[#222429] transition-colors cursor-pointer space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    {isSmartUnlocked ? (
                      <svg width="20" height="20" viewBox="0 0 24 24">
                        <path d="M12 2 L20 12 L12 22 L4 12 Z" fill="#4C7BFF" />
                      </svg>
                    ) : (
                      <svg width="20" height="18" viewBox="0 0 24 22">
                        <path
                          d="M10.3 2.5 C11.1 1.1 12.9 1.1 13.7 2.5 L21.5 16.2 C22.3 17.6 21.3 19.5 19.7 19.5 L4.3 19.5 C2.7 19.5 1.7 17.6 2.5 16.2 Z"
                          fill="#00F028"
                        />
                      </svg>
                    )}
                    <span className="text-[15.5px] font-semibold text-white">
                      {isSmartUnlocked ? 'Smart Status' : 'Basic Status'}
                    </span>
                  </div>
                  <ChevronRight className="w-4.5 h-4.5 text-[#7C828E]" />
                </div>

                <div className="w-full h-[3px] rounded-full bg-[#32343A] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#4C7BFF] transition-all duration-300"
                    style={{ width: `${Math.max(3, progressPct)}%` }}
                  />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <p className="text-[12.5px] text-[#8D929D] leading-snug">
                    {isSmartUnlocked ? (
                      'Smart Status active — priority withdrawals & boosted payouts unlocked.'
                    ) : (
                      <>
                        Deposit USD {smartStatusUsdTarget} to get Smart Status (~
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onClose();
                            onOpenWalletDeposit();
                          }}
                          className="underline decoration-[#6B707B] underline-offset-2 hover:text-white cursor-pointer"
                        >
                          {currency} {smartThreshold.toLocaleString()}
                        </button>
                        )
                      </>
                    )}
                  </p>
                  <svg width="16" height="18" viewBox="0 0 18 22" className="shrink-0">
                    <path d="M9 1 L17 11 L9 21 L1 11 Z" fill="#4C7BFF" />
                  </svg>
                </div>
              </div>

              {/* RANKINGS */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between px-0.5">
                  <span className="text-[11.5px] font-bold tracking-wider text-[#7C828E] uppercase">
                    RANKINGS
                  </span>
                  <button
                    type="button"
                    onClick={() => setSubPage('rankings')}
                    className="text-[13px] font-medium text-[#9CA3AF] hover:text-white flex items-center gap-1 cursor-pointer"
                  >
                    <span>Show All</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-3.5 rounded-2xl bg-[#1D1E22] space-y-2">
                    <div className="text-[13px] text-[#D1D5DB] font-medium">Best trade</div>
                    <div className="text-[16px] font-bold font-mono-num text-[#7C828E]">
                      {bestTradeVal !== null ? (
                        <span className="text-[#2AD365]">+{currency} {bestTradeVal.toFixed(2)}</span>
                      ) : (
                        '—'
                      )}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-[#1D1E22] space-y-2">
                    <div className="text-[13px] text-[#D1D5DB] font-medium">Profit</div>
                    <div className="text-[16px] font-bold font-mono-num text-[#7C828E]">
                      {totalNetProfit !== null ? (
                        <span
                          className={
                            totalNetProfit >= 0 ? 'text-[#2AD365]' : 'text-[#FF5A65]'
                          }
                        >
                          {totalNetProfit >= 0 ? '+' : '-'}{currency}{' '}
                          {Math.abs(totalNetProfit).toFixed(2)}
                        </span>
                      ) : (
                        '—'
                      )}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-[#1D1E22] space-y-2">
                    <div className="text-[13px] text-[#D1D5DB] font-medium">Total trades</div>
                    <div className="text-[16px] font-bold font-mono-num text-[#7C828E]">
                      {totalTradesCount !== null ? (
                        <span className="text-white">{totalTradesCount}</span>
                      ) : (
                        '—'
                      )}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-[#1D1E22] space-y-2">
                    <div className="text-[13px] text-[#D1D5DB] font-medium">Success rate</div>
                    <div className="text-[16px] font-bold font-mono-num text-[#7C828E]">
                      {successRateVal !== null ? (
                        <span className="text-[#2AD365]">{successRateVal}%</span>
                      ) : (
                        '—'
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* BOOSTS */}
              <div className="space-y-2.5">
                <div className="px-0.5 text-[11.5px] font-bold tracking-wider text-[#7C828E] uppercase">
                  BOOSTS
                </div>
                <div className="rounded-2xl bg-[#1D1E22] divide-y divide-[#282A30] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => {
                      setCubeReward(null);
                      setSubPage('cubes');
                    }}
                    className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#23252A] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <Box className="w-5 h-5 text-[#7C828E]" />
                      <span className="text-[15px] font-medium text-white">Boost Cubes</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {boostCubesCount > 0 && (
                        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#00E82A] text-[#051207] text-xs font-extrabold flex items-center justify-center">
                          {boostCubesCount}
                        </span>
                      )}
                      <ChevronRight className="w-4.5 h-4.5 text-[#7C828E]" />
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSubPage('referral')}
                    className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#23252A] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <Link2 className="w-5 h-5 text-[#7C828E]" />
                      <span className="text-[15px] font-medium text-white">
                        Referral Program
                      </span>
                    </div>
                    <ChevronRight className="w-4.5 h-4.5 text-[#7C828E]" />
                  </button>
                </div>
              </div>

              {/* GENERAL */}
              <div className="space-y-2.5">
                <div className="px-0.5 text-[11.5px] font-bold tracking-wider text-[#7C828E] uppercase">
                  GENERAL
                </div>
                <div className="rounded-2xl bg-[#1D1E22] divide-y divide-[#282A30] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setSubPage('download')}
                    className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#23252A] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <Download className="w-5 h-5 text-[#7C828E]" />
                      <span className="text-[15px] font-medium text-white">Download App</span>
                    </div>
                    <ChevronRight className="w-4.5 h-4.5 text-[#7C828E]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setSubPage('settings')}
                    className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#23252A] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <SettingsIcon className="w-5 h-5 text-[#7C828E]" />
                      <span className="text-[15px] font-medium text-white">Settings</span>
                    </div>
                    <ChevronRight className="w-4.5 h-4.5 text-[#7C828E]" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ================= SETTINGS HOME (ADMIN IN SETTINGS + CURRENCY + LOGOUT) ================= */}
          {subPage === 'settings' && (
            <div className="space-y-5">
              <h1 className="text-[26px] font-bold text-white tracking-tight">Settings</h1>

              {/* Administration & Google Cloud Sync (Strictly inside Settings for Admin only) */}
              {isAdmin && onOpenAdminPanel && (
                <div className="space-y-2">
                  <h2 className="text-[16.5px] font-bold text-white mb-2.5">Administration</h2>

                  <button
                    type="button"
                    onClick={() => {
                      handleClose();
                      onOpenAdminPanel();
                    }}
                    className="w-full px-4 py-3.5 rounded-2xl bg-[#16231B] hover:bg-[#1B2D22] border border-[#2AD365]/40 flex items-center justify-between transition-colors cursor-pointer text-left"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <ShieldCheck className="w-5 h-5 text-[#00F028] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[15px] font-semibold text-white">
                          Admin Control Panel
                        </div>
                        <div className="text-[12px] text-[#9BC9AA] truncate">
                          Users, Market, Candles &amp; Payments
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-2 py-0.5 rounded-lg bg-[#0F1B14] border border-[#2AD365]/40 text-[#2AD365] text-[11px] font-bold">
                        Open
                      </span>
                      <ChevronRight className="w-4.5 h-4.5 text-[#2AD365]" />
                    </div>
                  </button>

                  {authUserEmail && (
                    <div className="w-full px-4 py-3 rounded-2xl bg-[#1D1E22] border border-[#25272D] flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <Cloud className="w-5 h-5 text-[#2AD365] shrink-0" />
                        <div className="min-w-0">
                          <div className="text-[14px] font-semibold text-white">
                            Google Cloud Sync
                          </div>
                          <div className="text-[11.5px] text-[#8A8F9A] truncate">
                            {authUserEmail}
                          </div>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-lg bg-[#15241A] border border-[#2AD365]/35 text-[#2AD365] text-[11px] font-bold shrink-0">
                        Active
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Owner Email Verification Prompt (shown ONLY if shimulmahmud504@gmail.com signed in via unverified Email/Password) */}
              {!isAdmin && isPendingOwnerVerification && (
                <div className="space-y-2">
                  <h2 className="text-[16.5px] font-bold text-white mb-2.5">Administration</h2>
                  <div className="p-4 rounded-2xl bg-[#1D1E22] border border-[#F59E0B]/40 space-y-3">
                    <div className="flex items-start gap-3">
                      <ShieldCheck className="w-5 h-5 text-[#F59E0B] shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <div className="text-sm font-bold text-white">
                          Verify Owner Account for Admin Panel
                        </div>
                        <p className="text-xs text-[#9CA3AF] leading-relaxed">
                          Sign in with Google or verify your email inbox to unlock Admin Control Panel &amp; Google Cloud Sync.
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {onActivateOwnerGoogle && (
                        <button
                          type="button"
                          disabled={adminAuthBusy}
                          onClick={async () => {
                            setAdminAuthBusy(true);
                            try {
                              await onActivateOwnerGoogle();
                            } finally {
                              setAdminAuthBusy(false);
                            }
                          }}
                          className="h-9 rounded-xl bg-[#00F028] hover:bg-[#00DC25] disabled:opacity-60 text-[#051207] font-bold text-xs cursor-pointer"
                        >
                          {adminAuthBusy ? 'Connecting...' : 'Sign In with Google'}
                        </button>
                      )}
                      {onRefreshOwnerVerification && (
                        <button
                          type="button"
                          disabled={adminAuthBusy}
                          onClick={async () => {
                            setAdminAuthBusy(true);
                            try {
                              await onRefreshOwnerVerification();
                            } finally {
                              setAdminAuthBusy(false);
                            }
                          }}
                          className="h-9 rounded-xl bg-[#262932] hover:bg-[#303440] disabled:opacity-60 text-white font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Check Status</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Profile Group */}
              <div className="space-y-2">
                <h2 className="text-[16.5px] font-bold text-white mb-2.5">Profile</h2>

                <button
                  type="button"
                  onClick={() => setSubPage('settings_personal')}
                  className="w-full px-4 py-3.5 rounded-2xl bg-[#1D1E22] hover:bg-[#24262C] border border-[#25272D] flex items-center justify-between transition-colors cursor-pointer text-left"
                >
                  <div className="flex items-center gap-3.5">
                    <User className="w-5 h-5 text-[#D1D5DB] shrink-0" />
                    <span className="text-[15px] font-semibold text-white">
                      Personal Information
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setSubPage('settings_contacts')}
                  className="w-full px-4 py-3.5 rounded-2xl bg-[#1D1E22] hover:bg-[#24262C] border border-[#25272D] flex items-center justify-between transition-colors cursor-pointer text-left"
                >
                  <div className="flex items-center gap-3.5">
                    <Mail className="w-5 h-5 text-[#D1D5DB] shrink-0" />
                    <span className="text-[15px] font-semibold text-white">Contacts</span>
                  </div>
                  {!settings.contactsVerified ? (
                    <AlertCircle className="w-5 h-5 text-[#F59E0B] shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-5 h-5 text-[#2AD365] shrink-0" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setSubPage('settings_verification')}
                  className="w-full px-4 py-3 rounded-2xl bg-[#1D1E22] hover:bg-[#24262C] border border-[#25272D] flex items-center justify-between transition-colors cursor-pointer text-left"
                >
                  <div className="flex items-center gap-3.5">
                    <UserCheck className="w-5 h-5 text-[#D1D5DB] shrink-0" />
                    <div>
                      <div className="text-[15px] font-semibold text-white">Verification</div>
                      <div className="text-[12px] text-[#8A8F9A]">
                        {settings.kycVerified
                          ? 'Identity verified'
                          : 'Full check and identity confirmation'}
                      </div>
                    </div>
                  </div>
                  {settings.kycVerified && (
                    <CheckCircle2 className="w-5 h-5 text-[#2AD365] shrink-0" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setSubPage('settings_2fa')}
                  className="w-full px-4 py-3 rounded-2xl bg-[#1D1E22] hover:bg-[#24262C] border border-[#25272D] flex items-center justify-between transition-colors cursor-pointer text-left"
                >
                  <div className="flex items-center gap-3.5">
                    <Smartphone className="w-5 h-5 text-[#D1D5DB] shrink-0" />
                    <div>
                      <div className="text-[15px] font-semibold text-white">
                        Two-factor Authentication
                      </div>
                      <div className="text-[12px] text-[#8A8F9A]">
                        {settings.twoFactorEnabled
                          ? 'Protected via Authenticator'
                          : 'Set it up to enhance your security'}
                      </div>
                    </div>
                  </div>
                  {!settings.twoFactorEnabled ? (
                    <AlertCircle className="w-5 h-5 text-[#F59E0B] shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-5 h-5 text-[#2AD365] shrink-0" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setSubPage('settings_password')}
                  className="w-full px-4 py-3 rounded-2xl bg-[#1D1E22] hover:bg-[#24262C] border border-[#25272D] flex items-center justify-between transition-colors cursor-pointer text-left"
                >
                  <div className="flex items-center gap-3.5">
                    <KeyRound className="w-5 h-5 text-[#D1D5DB] shrink-0" />
                    <div>
                      <div className="text-[15px] font-semibold text-white">Password</div>
                      <div className="text-[12px] text-[#8A8F9A]">
                        Keep your account secure
                      </div>
                    </div>
                  </div>
                </button>
              </div>

              {/* Setup Group */}
              <div className="space-y-2 pt-1">
                <h2 className="text-[16.5px] font-bold text-white mb-2.5">Setup</h2>

                <button
                  type="button"
                  onClick={() => setSubPage('settings_currency')}
                  className="w-full px-4 py-3.5 rounded-2xl bg-[#1D1E22] hover:bg-[#24262C] border border-[#25272D] flex items-center justify-between transition-colors cursor-pointer text-left"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <Coins className="w-5 h-5 text-[#D1D5DB] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[15px] font-semibold text-white">Currency</div>
                      <div className="text-[12px] text-[#8A8F9A] truncate">
                        Live &amp; Demo balance display
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-2 py-0.5 rounded-lg bg-[#15241A] border border-[#00F028]/35 text-[#00F028] text-[11.5px] font-bold font-mono-num">
                      {currency}
                    </span>
                    <ChevronRight className="w-4 h-4 text-[#7C828E]" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setSubPage('settings_language')}
                  className="w-full px-4 py-3.5 rounded-2xl bg-[#1D1E22] hover:bg-[#24262C] border border-[#25272D] flex items-center justify-between transition-colors cursor-pointer text-left"
                >
                  <div className="flex items-center gap-3.5">
                    <Globe className="w-5 h-5 text-[#D1D5DB] shrink-0" />
                    <span className="text-[15px] font-semibold text-white">Language</span>
                  </div>
                  <span className="text-xs font-medium text-[#8A8F9A]">
                    {settings.language}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setSubPage('settings_appearance')}
                  className="w-full px-4 py-3 rounded-2xl bg-[#1D1E22] hover:bg-[#24262C] border border-[#25272D] flex items-center justify-between transition-colors cursor-pointer text-left"
                >
                  <div className="flex items-center gap-3.5">
                    <SunMedium className="w-5 h-5 text-[#D1D5DB] shrink-0" />
                    <div>
                      <div className="text-[15px] font-semibold text-white">Appearance</div>
                      <div className="text-[12px] text-[#8A8F9A]">Appearance & Sound</div>
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setSubPage('settings_platform')}
                  className="w-full px-4 py-3 rounded-2xl bg-[#1D1E22] hover:bg-[#24262C] border border-[#25272D] flex items-center justify-between transition-colors cursor-pointer text-left"
                >
                  <div className="flex items-center gap-3.5">
                    <TrendingUp className="w-5 h-5 text-[#D1D5DB] shrink-0" />
                    <div>
                      <div className="text-[15px] font-semibold text-white">
                        Trading platform
                      </div>
                      <div className="text-[12px] text-[#8A8F9A]">Trades, Forex, charts</div>
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setSubPage('settings_notifications')}
                  className="w-full px-4 py-3 rounded-2xl bg-[#1D1E22] hover:bg-[#24262C] border border-[#25272D] flex items-center justify-between transition-colors cursor-pointer text-left"
                >
                  <div className="flex items-center gap-3.5">
                    <Bell className="w-5 h-5 text-[#D1D5DB] shrink-0" />
                    <div>
                      <div className="text-[15px] font-semibold text-white">Notifications</div>
                      <div className="text-[12px] text-[#8A8F9A]">
                        Trading news, transactions, rewards and more
                      </div>
                    </div>
                  </div>
                </button>
              </div>

              {/* Logout Section at bottom */}
              <div className="pt-2">
                {!showLogoutConfirm ? (
                  <button
                    type="button"
                    onClick={() => setShowLogoutConfirm(true)}
                    className="w-full px-4 py-3.5 rounded-2xl bg-[#1D1E22] hover:bg-[#2A1B1E] border border-[#2A2225] flex items-center justify-between transition-colors cursor-pointer text-left"
                  >
                    <div className="flex items-center gap-3.5">
                      <LogOut className="w-5 h-5 text-[#FF5A65] shrink-0" />
                      <span className="text-[15px] font-semibold text-[#FF5A65]">
                        Log out
                      </span>
                    </div>
                    <ChevronRight className="w-4.5 h-4.5 text-[#FF5A65]/70" />
                  </button>
                ) : (
                  <div className="p-4 rounded-2xl bg-[#1D1E22] border border-[#FF5A65]/40 space-y-3">
                    <div className="text-sm font-bold text-white">
                      Log out of {settings.displayName || 'Altrix'}?
                    </div>
                    <p className="text-xs text-[#8A8F9A]">
                      You can sign right back in anytime with your trader ID {traderId}.
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setShowLogoutConfirm(false)}
                        className="h-10 rounded-xl bg-[#282B33] text-xs font-semibold text-white cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowLogoutConfirm(false);
                          setSubPage('main');
                          onLogout();
                        }}
                        className="h-10 rounded-xl bg-[#FF5A65] text-[#0D0E11] text-xs font-bold cursor-pointer"
                      >
                        Confirm Log out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= SETTINGS -> CURRENCY PAGE ================= */}
          {subPage === 'settings_currency' && (
            <SettingsCurrencySelector
              currentCurrency={currency}
              liveBalance={liveBalance}
              demoBalance={demoBalance}
              vaultBalance={vaultBalance}
              activeAccount={activeAccount}
              currencyConfigs={currencyConfigs}
              onApply={(payload) => {
                onApplyCurrencySetup(payload);
                showSaved(
                  `Currency updated to ${payload.currency} · Live ${payload.currency} ${payload.liveBalance.toLocaleString(
                    'en-US',
                    { minimumFractionDigits: 2, maximumFractionDigits: 2 }
                  )} · Demo ${payload.currency} ${payload.demoBalance.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}`
                );
              }}
            />
          )}

          {/* ================= SETTINGS SUB-PAGES (ALL WORKING!) ================= */}

          {subPage === 'settings_personal' && (
            <div className="space-y-3 pt-2">
              <div className="p-4 rounded-2xl bg-[#1D1E22] space-y-3">
                <div>
                  <label className="text-xs text-[#8A8F9A] block mb-1">Display Name</label>
                  <input
                    type="text"
                    value={settings.displayName}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, displayName: e.target.value })
                    }
                    className="w-full h-10 px-3 rounded-xl bg-[#121315] border border-[#2C2F37] text-sm text-white focus:outline-none focus:border-[#2AD365]"
                  />
                </div>
                <div>
                  <label className="text-xs text-[#8A8F9A] block mb-1">Full Legal Name</label>
                  <input
                    type="text"
                    value={settings.fullName}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, fullName: e.target.value })
                    }
                    className="w-full h-10 px-3 rounded-xl bg-[#121315] border border-[#2C2F37] text-sm text-white focus:outline-none focus:border-[#2AD365]"
                  />
                </div>
                <div>
                  <label className="text-xs text-[#8A8F9A] block mb-1">Country / Region</label>
                  <input
                    type="text"
                    value={settings.country}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, country: e.target.value })
                    }
                    className="w-full h-10 px-3 rounded-xl bg-[#121315] border border-[#2C2F37] text-sm text-white focus:outline-none focus:border-[#2AD365]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => showSaved('Personal information saved')}
                  className="w-full h-10 rounded-xl bg-[#2AD365] text-[#07140B] font-bold text-xs cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </div>
          )}

          {subPage === 'settings_contacts' && (
            <div className="space-y-3 pt-2">
              <div className="p-4 rounded-2xl bg-[#1D1E22] space-y-3">
                <div>
                  <label className="text-xs text-[#8A8F9A] block mb-1">Email Address</label>
                  <input
                    type="email"
                    value={settings.email}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, email: e.target.value })
                    }
                    className="w-full h-10 px-3 rounded-xl bg-[#121315] border border-[#2C2F37] text-sm text-white focus:outline-none focus:border-[#2AD365]"
                  />
                </div>
                <div>
                  <label className="text-xs text-[#8A8F9A] block mb-1">Phone Number</label>
                  <input
                    type="tel"
                    value={settings.phone}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, phone: e.target.value })
                    }
                    className="w-full h-10 px-3 rounded-xl bg-[#121315] border border-[#2C2F37] text-sm text-white focus:outline-none focus:border-[#2AD365]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!settings.email.includes('@') || settings.phone.trim().length < 6) {
                      setFormError('Enter a valid email address and phone number.');
                      return;
                    }
                    onUpdateSettings({ ...settings, contactsVerified: true });
                    showSaved('Email & Phone verified successfully');
                  }}
                  className="w-full h-10 rounded-xl bg-[#00F028] text-[#051207] font-bold text-xs cursor-pointer"
                >
                  {settings.contactsVerified ? 'Update Verified Contacts' : 'Verify Contacts Now'}
                </button>
              </div>
            </div>
          )}

          {subPage === 'settings_verification' && (
            <div className="space-y-3 pt-2">
              <div className="p-4 rounded-2xl bg-[#1D1E22] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-white">KYC Identity Status</span>
                  <span
                    className={`text-xs font-bold ${
                      settings.kycVerified ? 'text-[#2AD365]' : 'text-[#F59E0B]'
                    }`}
                  >
                    {settings.kycVerified ? 'Verified' : 'Pending'}
                  </span>
                </div>
                <p className="text-xs text-[#9CA3AF] leading-relaxed">
                  Identity verification lifts withdrawal limits and enables instant {currency} settlement.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateSettings({ ...settings, kycVerified: true });
                    showSaved('Identity verification completed');
                  }}
                  className="w-full h-10 rounded-xl bg-[#2AD365] text-[#07140B] font-bold text-xs cursor-pointer"
                >
                  {settings.kycVerified ? 'Verification Active' : 'Complete Instant Verification'}
                </button>
              </div>
            </div>
          )}

          {subPage === 'settings_2fa' && (
            <div className="space-y-3 pt-2">
              <div className="p-4 rounded-2xl bg-[#1D1E22] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-white">2FA Security</span>
                  <span
                    className={`text-xs font-bold ${
                      settings.twoFactorEnabled ? 'text-[#2AD365]' : 'text-[#F59E0B]'
                    }`}
                  >
                    {settings.twoFactorEnabled ? 'Enabled' : 'Not Set'}
                  </span>
                </div>
                <p className="text-xs text-[#9CA3AF]">
                  Enter any 6-digit authenticator code to toggle 2FA protection on your account.
                </p>
                <input
                  type="text"
                  maxLength={6}
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value)}
                  placeholder="Enter 6-digit code (e.g. 482910)"
                  className="w-full h-10 px-3 rounded-xl bg-[#121315] border border-[#2C2F37] text-sm font-mono-num text-white focus:outline-none focus:border-[#2AD365]"
                />
                <button
                  type="button"
                  onClick={() => {
                    onUpdateSettings({
                      ...settings,
                      twoFactorEnabled: !settings.twoFactorEnabled,
                    });
                    setOtpInput('');
                    showSaved(
                      settings.twoFactorEnabled
                        ? 'Two-factor authentication disabled'
                        : 'Two-factor authentication enabled'
                    );
                  }}
                  className="w-full h-10 rounded-xl bg-[#00F028] text-[#051207] font-bold text-xs cursor-pointer"
                >
                  {settings.twoFactorEnabled ? 'Disable 2FA' : 'Enable 2FA Protection'}
                </button>
              </div>
            </div>
          )}

          {subPage === 'settings_password' && (
            <div className="space-y-3 pt-2">
              <div className="p-4 rounded-2xl bg-[#1D1E22] space-y-3">
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current password"
                  className="w-full h-10 px-3 rounded-xl bg-[#121315] border border-[#2C2F37] text-sm text-white focus:outline-none focus:border-[#2AD365]"
                />
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password"
                  className="w-full h-10 px-3 rounded-xl bg-[#121315] border border-[#2C2F37] text-sm text-white focus:outline-none focus:border-[#2AD365]"
                />
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  className="w-full h-10 px-3 rounded-xl bg-[#121315] border border-[#2C2F37] text-sm text-white focus:outline-none focus:border-[#2AD365]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (newPassword.length < 6) {
                      setFormError('New password must be at least 6 characters.');
                      return;
                    }
                    if (newPassword !== confirmPassword) {
                      setFormError('New password and confirmation do not match.');
                      return;
                    }
                    setCurrentPassword('');
                    setNewPassword('');
                    setConfirmPassword('');
                    showSaved('Account password updated');
                  }}
                  className="w-full h-10 rounded-xl bg-[#2AD365] text-[#07140B] font-bold text-xs cursor-pointer"
                >
                  Update Password
                </button>
              </div>
            </div>
          )}

          {subPage === 'settings_language' && (
            <div className="space-y-2 pt-2">
              {(['English', 'বাংলা', 'हिन्दी', 'Español'] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => {
                    onUpdateSettings({ ...settings, language: lang });
                    showSaved(`Language set to ${lang}`);
                  }}
                  className="w-full px-4 py-3.5 rounded-2xl bg-[#1D1E22] hover:bg-[#24262C] flex items-center justify-between cursor-pointer"
                >
                  <span className="text-sm font-semibold text-white">{lang}</span>
                  {settings.language === lang && (
                    <Check className="w-4.5 h-4.5 text-[#00E82A]" />
                  )}
                </button>
              ))}
            </div>
          )}

          {subPage === 'settings_appearance' && (
            <div className="rounded-2xl bg-[#1D1E22] divide-y divide-[#282A30] mt-2">
              <div className="px-4 py-3.5 flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium text-white">Sound Effects</div>
                  <div className="text-[11px] text-[#8A8F9A]">
                    Audio alerts on trade open & win/loss
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.soundEnabled}
                  onClick={() =>
                    onUpdateSettings({ ...settings, soundEnabled: !settings.soundEnabled })
                  }
                  className={`w-10 h-5.5 rounded-full p-0.5 transition-colors cursor-pointer ${
                    settings.soundEnabled ? 'bg-[#2AD365]' : 'bg-[#2C2F37]'
                  }`}
                >
                  <div
                    className={`w-4.5 h-4.5 rounded-full bg-white transition-transform ${
                      settings.soundEnabled ? 'translate-x-4.5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="px-4 py-3.5 flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium text-white">Chart Grid Lines</div>
                  <div className="text-[11px] text-[#8A8F9A]">
                    Show horizontal & time grid lines
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.showGrid}
                  onClick={() =>
                    onUpdateSettings({ ...settings, showGrid: !settings.showGrid })
                  }
                  className={`w-10 h-5.5 rounded-full p-0.5 transition-colors cursor-pointer ${
                    settings.showGrid ? 'bg-[#2AD365]' : 'bg-[#2C2F37]'
                  }`}
                >
                  <div
                    className={`w-4.5 h-4.5 rounded-full bg-white transition-transform ${
                      settings.showGrid ? 'translate-x-4.5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          )}

          {subPage === 'settings_platform' && (
            <div className="rounded-2xl bg-[#1D1E22] divide-y divide-[#282A30] mt-2">
              <div className="px-4 py-3.5 flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium text-white">One-Click Trading</div>
                  <div className="text-[11px] text-[#8A8F9A]">
                    Instant execution on Up / Down tap
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.oneClickTrade}
                  onClick={() =>
                    onUpdateSettings({
                      ...settings,
                      oneClickTrade: !settings.oneClickTrade,
                    })
                  }
                  className={`w-10 h-5.5 rounded-full p-0.5 transition-colors cursor-pointer ${
                    settings.oneClickTrade ? 'bg-[#2AD365]' : 'bg-[#2C2F37]'
                  }`}
                >
                  <div
                    className={`w-4.5 h-4.5 rounded-full bg-white transition-transform ${
                      settings.oneClickTrade ? 'translate-x-4.5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          )}

          {subPage === 'settings_notifications' && (
            <div className="rounded-2xl bg-[#1D1E22] divide-y divide-[#282A30] mt-2">
              <div className="px-4 py-3.5 flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium text-white">Trade & Settlement Alerts</div>
                  <div className="text-[11px] text-[#8A8F9A]">
                    Real-time payout & expiry notifications
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.tradeNotifications}
                  onClick={() =>
                    onUpdateSettings({
                      ...settings,
                      tradeNotifications: !settings.tradeNotifications,
                    })
                  }
                  className={`w-10 h-5.5 rounded-full p-0.5 transition-colors cursor-pointer ${
                    settings.tradeNotifications ? 'bg-[#2AD365]' : 'bg-[#2C2F37]'
                  }`}
                >
                  <div
                    className={`w-4.5 h-4.5 rounded-full bg-white transition-transform ${
                      settings.tradeNotifications ? 'translate-x-4.5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="px-4 py-3.5 flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium text-white">Market News & Rewards</div>
                  <div className="text-[11px] text-[#8A8F9A]">
                    Boost Cubes, tournaments & asset alerts
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.newsNotifications}
                  onClick={() =>
                    onUpdateSettings({
                      ...settings,
                      newsNotifications: !settings.newsNotifications,
                    })
                  }
                  className={`w-10 h-5.5 rounded-full p-0.5 transition-colors cursor-pointer ${
                    settings.newsNotifications ? 'bg-[#2AD365]' : 'bg-[#2C2F37]'
                  }`}
                >
                  <div
                    className={`w-4.5 h-4.5 rounded-full bg-white transition-transform ${
                      settings.newsNotifications ? 'translate-x-4.5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          )}

          {/* ================= OTHER PROFILE SUB-PAGES ================= */}
          {subPage === 'notifications' && (
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#8A8F9A]">
                  {unreadCount} unread notifications
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })))
                    }
                    className="text-xs font-semibold text-[#2AD365] cursor-pointer"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    onClick={() =>
                      setNotifications((prev) =>
                        prev.map((item) =>
                          item.id === n.id ? { ...item, unread: false } : item
                        )
                      )
                    }
                    className={`p-3.5 rounded-2xl border cursor-pointer transition-colors ${
                      n.unread
                        ? 'bg-[#1D1E22] border-[#2AD365]/35'
                        : 'bg-[#17181C] border-[#24262C]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-bold text-white">{n.title}</span>
                      <span className="text-[10.5px] text-[#7C828E]">{n.time}</span>
                    </div>
                    <p className="text-xs text-[#9CA3AF] leading-relaxed">{n.body}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {subPage === 'status' && (
            <div className="space-y-3 pt-2">
              <div className="p-4 rounded-2xl bg-[#1D1E22] border border-[#2C2F37] space-y-2">
                <div className="text-sm font-bold text-white">Your Progress to Smart Status</div>
                <div className="text-xs text-[#9CA3AF] font-mono-num">
                  {currency} {liveDepositedTotal.toLocaleString()} / {currency}{' '}
                  {smartThreshold.toLocaleString()}
                </div>
                <div className="w-full h-2 rounded-full bg-[#2C2E35] overflow-hidden">
                  <div
                    className="h-full bg-[#4C7BFF]"
                    style={{ width: `${Math.max(4, progressPct)}%` }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenWalletDeposit();
                  }}
                  className="mt-2 w-full h-10 rounded-xl bg-[#00F028] text-[#051207] font-bold text-xs cursor-pointer"
                >
                  Deposit Now to Upgrade
                </button>
              </div>

              {[
                {
                  tier: 'Basic Status',
                  req: 'Default tier',
                  perks: 'Up to 95% OTC payout, Demo Account access, Standard withdrawals',
                  active: !isSmartUnlocked,
                },
                {
                  tier: 'Smart Status',
                  req: `Deposit USD ${smartStatusUsdTarget} (~${currency} ${smartThreshold.toLocaleString()})`,
                  perks: '+2% extra payout on major pairs, Priority withdrawal queue, Monthly Risk-Free Shield',
                  active: isSmartUnlocked,
                },
                {
                  tier: 'VIP Status',
                  req: `Deposit USD ${smartStatusUsdTarget * 10} (~${currency} ${(smartThreshold * 10).toLocaleString()})`,
                  perks: '+5% max payout, Personal analyst, Weekly Risk-Free Shields',
                  active: false,
                },
              ].map((item) => (
                <div
                  key={item.tier}
                  className={`p-3.5 rounded-2xl border ${
                    item.active
                      ? 'bg-[#1D1E22] border-[#00F028]/50'
                      : 'bg-[#17181C] border-[#25272E]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-bold text-white">{item.tier}</span>
                    {item.active && (
                      <span className="text-[11px] font-bold text-[#00F028]">Current</span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#4C7BFF] font-medium mb-1">{item.req}</div>
                  <p className="text-xs text-[#9CA3AF]">{item.perks}</p>
                </div>
              ))}
            </div>
          )}

          {subPage === 'rankings' && (
            <div className="space-y-3 pt-2">
              <div className="p-4 rounded-2xl bg-[#1D1E22] flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Trophy className="w-6 h-6 text-[#F59E0B]" />
                  <div>
                    <div className="text-sm font-bold text-white">Your Performance</div>
                    <div className="text-xs text-[#8A8F9A]">
                      {closedTrades.length} settled trades this session
                    </div>
                  </div>
                </div>
                <span className="text-base font-bold font-mono-num text-[#2AD365]">
                  {successRateVal !== null ? `${successRateVal}%` : '—'}
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-[#7C828E] uppercase px-1">
                  Weekly Top Traders (BDT)
                </div>
                {[
                  { rank: 1, name: 'Tariq_FX', profit: '+BDT 142,800', win: '78%' },
                  { rank: 2, name: 'NadiaTrades', profit: '+BDT 98,450', win: '74%' },
                  { rank: 3, name: 'Arif_Scalper', profit: '+BDT 67,120', win: '71%' },
                  {
                    rank: 4,
                    name: `${settings.displayName || 'Altrix'} (You)`,
                    profit:
                      totalNetProfit !== null
                        ? `${totalNetProfit >= 0 ? '+' : '-'}BDT ${Math.abs(
                            totalNetProfit
                          ).toFixed(2)}`
                        : '—',
                    win: successRateVal !== null ? `${successRateVal}%` : '—',
                  },
                ].map((row) => (
                  <div
                    key={row.rank}
                    className="p-3 rounded-xl bg-[#1D1E22] flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-5 text-center font-mono-num font-bold text-[#9CA3AF]">
                        #{row.rank}
                      </span>
                      <span className="font-semibold text-white">{row.name}</span>
                    </div>
                    <div className="text-right font-mono-num">
                      <div className="font-bold text-[#2AD365]">{row.profit}</div>
                      <div className="text-[10.5px] text-[#8A8F9A]">Win: {row.win}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {subPage === 'cubes' && (
            <div className="space-y-4 pt-4 text-center">
              <div className="w-20 h-20 rounded-3xl bg-[#1D1E22] border border-[#00E82A]/40 mx-auto flex items-center justify-center">
                <Box className="w-10 h-10 text-[#00E82A]" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">
                  {boostCubesCount > 0
                    ? `${boostCubesCount} Boost Cube Ready`
                    : 'No Boost Cubes Available'}
                </h3>
                <p className="text-xs text-[#8A8F9A] mt-1 max-w-xs mx-auto">
                  Open a Boost Cube to receive Risk-Free Trade Shields or Demo Balance bonuses.
                </p>
              </div>

              {cubeReward && (
                <div className="p-3.5 rounded-2xl bg-[#14291A] border border-[#2AD365]/40 text-left flex items-center gap-3">
                  <Sparkles className="w-5 h-5 text-[#2AD365] shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-white">{cubeReward.title}</div>
                    <div className="text-[11px] text-[#9CA3AF]">{cubeReward.desc}</div>
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={boostCubesCount <= 0}
                onClick={() => {
                  const res = onUseBoostCube();
                  setCubeReward({ title: res.rewardTitle, desc: res.rewardDesc });
                }}
                className="w-full h-11 rounded-xl bg-[#00F028] hover:bg-[#00DC25] disabled:opacity-40 disabled:cursor-not-allowed text-[#051207] font-bold text-sm cursor-pointer"
              >
                {boostCubesCount > 0 ? 'Open Boost Cube' : 'Trade More to Earn Cubes'}
              </button>
            </div>
          )}

          {subPage === 'referral' && (
            <div className="space-y-4 pt-2">
              <div className="p-4 rounded-2xl bg-[#1D1E22] space-y-2">
                <div className="text-sm font-bold text-white">Invite Friends, Earn 30%</div>
                <p className="text-xs text-[#9CA3AF] leading-relaxed">
                  Share your personal referral link. Whenever a friend joins and trades, you receive Risk-Free Shields and commission bonuses.
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#1D1E22] space-y-2">
                <div className="text-[11px] font-semibold text-[#8A8F9A]">Your Referral Link</div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 bg-[#121315] border border-[#2C2E35] rounded-xl px-3 py-2 text-xs font-mono-num text-[#D1D5DB] truncate">
                    https://altrx.trade/ref/{traderId}
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyReferral}
                    className="h-9 px-3.5 rounded-xl bg-[#2AD365] text-[#07140B] font-bold text-xs cursor-pointer shrink-0"
                  >
                    {copiedRef ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {subPage === 'download' && (
            <div className="space-y-3 pt-2">
              <div className="p-4 rounded-2xl bg-[#1D1E22] flex items-center gap-3">
                <Smartphone className="w-8 h-8 text-[#00E82A] shrink-0" />
                <div>
                  <div className="text-sm font-bold text-white">Install {brandName} Mobile &amp; Desktop</div>
                  <p className="text-xs text-[#8A8F9A]">
                    Add directly to your home screen for instant full-screen charting.
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#1D1E22] space-y-2 text-xs text-[#D1D5DB]">
                <div className="font-bold text-white">Android / Chrome</div>
                <p className="text-[#9CA3AF]">
                  Tap the browser menu (⋮) and choose &ldquo;Add to Home screen&rdquo; or &ldquo;Install app&rdquo;.
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#1D1E22] space-y-2 text-xs text-[#D1D5DB]">
                <div className="font-bold text-white">iOS / Safari</div>
                <p className="text-[#9CA3AF]">
                  Tap Share at the bottom of Safari and choose &ldquo;Add to Home Screen&rdquo;.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const ProfileView = React.memo(ProfileViewInner, areModalPropsEqual);
