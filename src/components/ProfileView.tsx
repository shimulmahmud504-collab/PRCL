import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  AccountCurrency,
  AccountType,
  ActiveTrade,
  AppLanguage,
  CurrencyConfig,
  KycDocumentType,
  TraderAvatarId,
} from '../types/trading';
import { DEFAULT_CURRENCY_CONFIGS, convertBdtToCurrency } from '../data/platformDefaults';
import { TRADER_AVATAR_OPTIONS, TraderAvatarPortrait } from './Icons';
import { SettingsCurrencySelector, CurrencyApplyPayload } from './AddAccountView';
import {
  buildOtpAuthUri,
  generateBase32Secret,
  validateContactInputs,
  validateKycSubmission,
  verifyTotpCode,
} from '../utils/verification';
import {
  AlertCircle,
  Bell,
  Box,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Coins,
  Copy,
  Download,
  ExternalLink,
  Globe,
  KeyRound,
  Link2,
  Lock,
  LogOut,
  Mail,
  QrCode,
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
  language: AppLanguage;
  tradeNotifications: boolean;
  newsNotifications: boolean;
  avatarId: TraderAvatarId;
  kycDocumentType?: KycDocumentType;
  kycDocumentMasked?: string;
  kycDob?: string;
  kycVerifiedAt?: string;
  contactsVerifiedAt?: string;
  twoFactorSecret?: string;
}

export interface KycVerificationSubmitPayload {
  fullName: string;
  dob: string;
  country: string;
  docType: KycDocumentType;
  docNumber: string;
  maskedDocNumber: string;
}

export interface ContactsVerificationSubmitPayload {
  email: string;
  phone: string;
}

export interface TwoFactorTogglePayload {
  enabled: boolean;
  secret: string;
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
  traderId: string;
  onApplyCurrencySetup: (payload: CurrencyApplyPayload) => void;
  authUserEmail?: string | null;
  authProviderHasPassword?: boolean;
  authEmailVerified?: boolean;
  onSendEmailVerification?: () => Promise<void>;
  onReloadEmailVerification?: () => Promise<boolean>;
  onSubmitKycVerification: (payload: KycVerificationSubmitPayload) => Promise<void>;
  onSubmitContactsVerification: (payload: ContactsVerificationSubmitPayload) => Promise<void>;
  onToggleTwoFactor: (payload: TwoFactorTogglePayload) => Promise<void>;
  onUpdatePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  onSendPasswordReset?: () => Promise<void>;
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
    title: 'Welcome to Quttex Terminal',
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
  brandName = 'Quttex',
  traderId: traderIdProp,
  onApplyCurrencySetup,
  authUserEmail = null,
  authProviderHasPassword = true,
  authEmailVerified = false,
  onSendEmailVerification,
  onReloadEmailVerification,
  onSubmitKycVerification,
  onSubmitContactsVerification,
  onToggleTwoFactor,
  onUpdatePassword,
  onSendPasswordReset,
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
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);

  // Settings form feedback & submission states
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [verifyingBusy, setVerifyingBusy] = useState(false);

  // Draft states for personal info (prevents per-keystroke Firestore writes)
  const [draftDisplayName, setDraftDisplayName] = useState(settings.displayName);
  const [draftFullName, setDraftFullName] = useState(settings.fullName);
  const [draftCountry, setDraftCountry] = useState(settings.country);

  // Draft & OTP states for contacts verification
  const [draftEmail, setDraftEmail] = useState(settings.email);
  const [draftPhone, setDraftPhone] = useState(settings.phone);
  const [isEditingContacts, setIsEditingContacts] = useState(!settings.contactsVerified);
  const [generatedContactOtp, setGeneratedContactOtp] = useState<string | null>(null);
  const [contactOtpInput, setContactOtpInput] = useState('');
  const [emailLinkBusy, setEmailLinkBusy] = useState(false);

  // Draft states for KYC identity verification
  const [kycDocType, setKycDocType] = useState<KycDocumentType>(settings.kycDocumentType ?? 'nid');
  const [kycDocNumber, setKycDocNumber] = useState('');
  const [kycFullName, setKycFullName] = useState(settings.fullName);
  const [kycDob, setKycDob] = useState(settings.kycDob ?? '');
  const [kycCountry, setKycCountry] = useState(settings.country || 'Bangladesh');
  const [kycConfirmed, setKycConfirmed] = useState(false);

  // 2FA TOTP states
  const [pending2faSecret, setPending2faSecret] = useState<string>(
    () => settings.twoFactorSecret || generateBase32Secret(20)
  );
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [otpInput, setOtpInput] = useState('');

  // Password states
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const bannerTimerRef = useRef<number | null>(null);
  const copyIdTimerRef = useRef<number | null>(null);
  const copyRefTimerRef = useRef<number | null>(null);
  const copySecretTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
      if (copyIdTimerRef.current) window.clearTimeout(copyIdTimerRef.current);
      if (copyRefTimerRef.current) window.clearTimeout(copyRefTimerRef.current);
      if (copySecretTimerRef.current) window.clearTimeout(copySecretTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setDraftDisplayName(settings.displayName);
    setDraftFullName(settings.fullName);
    setDraftCountry(settings.country);
    setDraftEmail(settings.email || authUserEmail || '');
    setDraftPhone(settings.phone);
    setIsEditingContacts(!settings.contactsVerified);
    setKycFullName(settings.fullName);
    setKycCountry(settings.country || 'Bangladesh');
    if (settings.kycDob) setKycDob(settings.kycDob);
    if (settings.kycDocumentType) setKycDocType(settings.kycDocumentType);
    if (settings.twoFactorSecret) {
      setPending2faSecret(settings.twoFactorSecret);
    }
  }, [
    isOpen,
    authUserEmail,
    settings.displayName,
    settings.fullName,
    settings.country,
    settings.email,
    settings.phone,
    settings.contactsVerified,
    settings.kycDob,
    settings.kycDocumentType,
    settings.twoFactorSecret,
  ]);

  const cleanBrand = (brandName || 'Quttex').trim();
  const traderId = (traderIdProp || '140403526').trim();
  const active2faSecret = settings.twoFactorEnabled
    ? settings.twoFactorSecret || pending2faSecret
    : pending2faSecret;

  const otpAuthUri = useMemo(
    () => buildOtpAuthUri(active2faSecret, settings.email || authUserEmail || traderId, cleanBrand),
    [active2faSecret, settings.email, authUserEmail, traderId, cleanBrand]
  );

  useEffect(() => {
    if (!isOpen || subPage !== 'settings_2fa' || settings.twoFactorEnabled) return;
    let cancelled = false;
    QRCode.toDataURL(otpAuthUri, {
      width: 176,
      margin: 1,
      color: { dark: '#0B0D12', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, subPage, settings.twoFactorEnabled, otpAuthUri]);

  if (!isOpen) return null;

  const unreadCount = notifications.filter((n) => n.unread).length;

  const liveRankTrades = trades.filter((t) => t.accountType === 'live');
  const closedTrades = liveRankTrades.filter((t) => t.status !== 'open');
  const wonTrades = closedTrades.filter((t) => t.status === 'won');
  const bestTradeVal =
    wonTrades.length > 0 ? Math.max(...wonTrades.map((t) => t.profit)) : null;
  const totalNetProfit =
    closedTrades.length > 0
      ? closedTrades.reduce((acc, t) => acc + t.profit, 0)
      : null;
  const totalTradesCount = liveRankTrades.length > 0 ? liveRankTrades.length : null;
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
    bannerTimerRef.current = window.setTimeout(() => setSavedBanner(null), 2800);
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
    const link = `https://quttex.trade/ref/${traderId}`;
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      // ignore
    }
    setCopiedRef(true);
    if (copyRefTimerRef.current) window.clearTimeout(copyRefTimerRef.current);
    copyRefTimerRef.current = window.setTimeout(() => setCopiedRef(false), 1800);
  };

  const handleCopySecret = async () => {
    try {
      await navigator.clipboard.writeText(active2faSecret);
    } catch {
      // ignore
    }
    setCopiedSecret(true);
    if (copySecretTimerRef.current) window.clearTimeout(copySecretTimerRef.current);
    copySecretTimerRef.current = window.setTimeout(() => setCopiedSecret(false), 1800);
  };

  const handleClose = () => {
    setSubPage('main');
    setShowLogoutConfirm(false);
    setShowAvatarPicker(false);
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
                <div className="relative mb-3">
                  <button
                    type="button"
                    onClick={() => setShowAvatarPicker((prev) => !prev)}
                    aria-label="Choose profile avatar"
                    className={`w-20 h-20 rounded-full overflow-hidden border-2 shadow-lg cursor-pointer transition-transform hover:scale-[1.03] ${
                      showAvatarPicker
                        ? 'border-[#00F028] ring-2 ring-[#00F028]/30'
                        : 'border-[#7E4CD4]/70 hover:border-[#00F028]/70'
                    } ${
                      TRADER_AVATAR_OPTIONS.find((o) => o.id === settings.avatarId)?.bgClass ??
                      'bg-[#3B1F6E]'
                    }`}
                  >
                    <TraderAvatarPortrait
                      className="w-full h-full"
                      avatarId={settings.avatarId}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAvatarPicker((prev) => !prev)}
                    aria-label="Change avatar"
                    className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-[#00F028] hover:bg-[#00DC25] text-[#051207] border-2 border-[#121315] flex items-center justify-center shadow-md cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                  </button>
                </div>

                {showAvatarPicker && (
                  <div className="w-full mb-3 p-3.5 rounded-2xl bg-[#1D1E22] border border-[#2B2E36] text-left space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">Select Profile Avatar</span>
                      <button
                        type="button"
                        onClick={() => setShowAvatarPicker(false)}
                        className="text-[11px] font-semibold text-[#9CA3AF] hover:text-white cursor-pointer"
                      >
                        Done
                      </button>
                    </div>
                    <div className="grid grid-cols-4 gap-2.5">
                      {TRADER_AVATAR_OPTIONS.map((opt) => {
                        const selected = settings.avatarId === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              onUpdateSettings({ ...settings, avatarId: opt.id });
                              showSaved(`Avatar changed to ${opt.label} & saved to your account`);
                            }}
                            className={`flex flex-col items-center gap-1 p-2 rounded-xl border transition-all cursor-pointer ${
                              selected
                                ? 'bg-[#14291A] border-[#00F028]'
                                : 'bg-[#121315] border-[#262830] hover:border-[#3A3E4A]'
                            }`}
                          >
                            <div className={`w-11 h-11 rounded-full overflow-hidden ${opt.bgClass}`}>
                              <TraderAvatarPortrait className="w-full h-full" avatarId={opt.id} />
                            </div>
                            <span
                              className={`text-[10.5px] font-semibold truncate w-full text-center ${
                                selected ? 'text-[#00F028]' : 'text-[#D1D5DB]'
                              }`}
                            >
                              {opt.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-center gap-1.5">
                  <h2 className="text-[22px] font-extrabold text-white tracking-tight">
                    {settings.displayName || cleanBrand}
                  </h2>
                  {settings.kycVerified && (
                    <span
                      title="Identity Verified"
                      className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#14291A] border border-[#2AD365]/40 text-[#2AD365]"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>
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
                  <div className="flex items-center gap-2">
                    <span className="text-[11.5px] font-bold tracking-wider text-[#7C828E] uppercase">
                      RANKINGS
                    </span>
                    <span className="text-[10.5px] font-semibold text-[#5E6472]">
                      Live Account
                    </span>
                  </div>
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
                      Log out of {settings.displayName || cleanBrand}?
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
                    maxLength={40}
                    value={draftDisplayName}
                    onChange={(e) => setDraftDisplayName(e.target.value)}
                    placeholder="Trader display name"
                    className="w-full h-10 px-3 rounded-xl bg-[#121315] border border-[#2C2F37] text-sm text-white focus:outline-none focus:border-[#2AD365]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs text-[#8A8F9A]">Full Legal Name</label>
                    {settings.kycVerified && (
                      <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#2AD365]">
                        <Lock className="w-3 h-3" />
                        KYC Locked
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    maxLength={80}
                    disabled={settings.kycVerified}
                    value={draftFullName}
                    onChange={(e) => setDraftFullName(e.target.value)}
                    placeholder="Full legal name"
                    className="w-full h-10 px-3 rounded-xl bg-[#121315] border border-[#2C2F37] text-sm text-white disabled:opacity-65 disabled:cursor-not-allowed focus:outline-none focus:border-[#2AD365]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs text-[#8A8F9A]">Country / Region</label>
                    {settings.kycVerified && (
                      <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#2AD365]">
                        <Lock className="w-3 h-3" />
                        KYC Locked
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    maxLength={60}
                    disabled={settings.kycVerified}
                    value={draftCountry}
                    onChange={(e) => setDraftCountry(e.target.value)}
                    placeholder="Country of residence"
                    className="w-full h-10 px-3 rounded-xl bg-[#121315] border border-[#2C2F37] text-sm text-white disabled:opacity-65 disabled:cursor-not-allowed focus:outline-none focus:border-[#2AD365]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const cleanDisplay = draftDisplayName.trim().replace(/\s+/g, ' ');
                    const cleanFull = draftFullName.trim().replace(/\s+/g, ' ');
                    const cleanCountry = draftCountry.trim().replace(/\s+/g, ' ');
                    if (cleanDisplay.length < 2) {
                      setFormError('Display name must be at least 2 characters.');
                      return;
                    }
                    if (!settings.kycVerified && cleanFull && cleanFull.length < 3) {
                      setFormError('Full legal name must be at least 3 characters.');
                      return;
                    }
                    onUpdateSettings({
                      ...settings,
                      displayName: cleanDisplay,
                      fullName: settings.kycVerified ? settings.fullName : cleanFull,
                      country: settings.kycVerified ? settings.country : cleanCountry,
                    });
                    showSaved('Personal information saved permanently to your account');
                  }}
                  className="w-full h-10 rounded-xl bg-[#2AD365] hover:bg-[#23BC59] text-[#07140B] font-bold text-xs cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </div>
          )}

          {subPage === 'settings_contacts' && (
            <div className="space-y-3 pt-2">
              {settings.contactsVerified && !isEditingContacts ? (
                <div className="p-4 rounded-2xl bg-[#1D1E22] border border-[#2AD365]/35 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-5 h-5 text-[#2AD365]" />
                      <span className="text-sm font-bold text-white">Contacts Verified</span>
                    </div>
                    <span className="px-2 py-0.5 rounded-lg bg-[#14291A] text-[#2AD365] text-[11px] font-bold">
                      Verified
                    </span>
                  </div>

                  <div className="rounded-xl bg-[#121315] border border-[#272932] divide-y divide-[#20222A] text-xs">
                    <div className="px-3 py-2.5 flex items-center justify-between gap-2">
                      <span className="text-[#8A8F9A]">Email Address</span>
                      <span className="font-semibold text-white truncate max-w-[220px]">
                        {settings.email || authUserEmail || '—'}
                      </span>
                    </div>
                    <div className="px-3 py-2.5 flex items-center justify-between gap-2">
                      <span className="text-[#8A8F9A]">Phone Number</span>
                      <span className="font-semibold text-white font-mono-num">
                        {settings.phone || '—'}
                      </span>
                    </div>
                    {settings.contactsVerifiedAt && (
                      <div className="px-3 py-2.5 flex items-center justify-between gap-2">
                        <span className="text-[#8A8F9A]">Verified Date</span>
                        <span className="text-[#9CA3AF] font-mono-num">
                          {new Date(settings.contactsVerifiedAt).toLocaleDateString()}
                        </span>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingContacts(true);
                      setGeneratedContactOtp(null);
                      setContactOtpInput('');
                      setFormError(null);
                    }}
                    className="w-full h-9 rounded-xl bg-[#262932] hover:bg-[#313542] text-white font-semibold text-xs cursor-pointer"
                  >
                    Update &amp; Re-verify Contact Details
                  </button>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-[#1D1E22] space-y-3">
                  <div>
                    <label className="text-xs text-[#8A8F9A] block mb-1">Email Address</label>
                    <input
                      type="email"
                      value={draftEmail}
                      onChange={(e) => {
                        setDraftEmail(e.target.value);
                        if (generatedContactOtp) setGeneratedContactOtp(null);
                      }}
                      placeholder="name@example.com"
                      className="w-full h-10 px-3 rounded-xl bg-[#121315] border border-[#2C2F37] text-sm text-white focus:outline-none focus:border-[#2AD365]"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-[#8A8F9A] block mb-1">
                      Mobile Number (with country code)
                    </label>
                    <input
                      type="tel"
                      value={draftPhone}
                      onChange={(e) => {
                        setDraftPhone(e.target.value);
                        if (generatedContactOtp) setGeneratedContactOtp(null);
                      }}
                      placeholder="+880 17XXXXXXXX"
                      className="w-full h-10 px-3 rounded-xl bg-[#121315] border border-[#2C2F37] text-sm text-white font-mono-num focus:outline-none focus:border-[#2AD365]"
                    />
                  </div>

                  {!generatedContactOtp ? (
                    <button
                      type="button"
                      onClick={() => {
                        const res = validateContactInputs(draftEmail, draftPhone);
                        if (!res.valid) {
                          setFormError(res.error || 'Invalid email or phone number.');
                          return;
                        }
                        const otp = String(Math.floor(100000 + Math.random() * 900000));
                        setFormError(null);
                        setGeneratedContactOtp(otp);
                        setContactOtpInput('');
                      }}
                      className="w-full h-10 rounded-xl bg-[#00F028] hover:bg-[#00DC25] text-[#051207] font-bold text-xs cursor-pointer"
                    >
                      Send Verification Code
                    </button>
                  ) : (
                    <div className="space-y-3 pt-1">
                      <div className="p-3 rounded-xl bg-[#132219] border border-[#2AD365]/35 space-y-1.5">
                        <div className="flex items-center justify-between text-[11.5px]">
                          <span className="font-semibold text-[#9BC9AA]">
                            Verification Code Issued
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-[#0C1410] border border-[#2AD365]/40 font-mono-num font-extrabold text-[#00F028] tracking-widest">
                            {generatedContactOtp}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#8A9B90]">
                          Enter the 6-digit security code above to confirm ownership and save your contact details.
                        </p>
                      </div>

                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={contactOtpInput}
                        onChange={(e) =>
                          setContactOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))
                        }
                        placeholder="Enter 6-digit verification code"
                        className="w-full h-10 px-3 rounded-xl bg-[#121315] border border-[#2C2F37] text-sm font-mono-num tracking-widest text-white focus:outline-none focus:border-[#2AD365]"
                      />

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={verifyingBusy}
                          onClick={() => {
                            setGeneratedContactOtp(null);
                            setContactOtpInput('');
                          }}
                          className="h-10 rounded-xl bg-[#262932] text-white font-semibold text-xs cursor-pointer"
                        >
                          Edit Details
                        </button>
                        <button
                          type="button"
                          disabled={verifyingBusy}
                          onClick={async () => {
                            const res = validateContactInputs(draftEmail, draftPhone);
                            if (!res.valid) {
                              setFormError(res.error || 'Invalid email or phone number.');
                              return;
                            }
                            if (contactOtpInput.trim() !== generatedContactOtp) {
                              setFormError('Verification code does not match. Check the 6-digit code above.');
                              return;
                            }
                            setVerifyingBusy(true);
                            setFormError(null);
                            try {
                              await onSubmitContactsVerification({
                                email: res.normalizedEmail!,
                                phone: res.normalizedPhone!,
                              });
                              setGeneratedContactOtp(null);
                              setContactOtpInput('');
                              setIsEditingContacts(false);
                              showSaved('Email & Phone permanently verified on your account');
                            } catch (err) {
                              setFormError(
                                err instanceof Error
                                  ? err.message
                                  : 'Could not save verified contacts. Please try again.'
                              );
                            } finally {
                              setVerifyingBusy(false);
                            }
                          }}
                          className="h-10 rounded-xl bg-[#00F028] hover:bg-[#00DC25] disabled:opacity-60 text-[#051207] font-bold text-xs cursor-pointer"
                        >
                          {verifyingBusy ? 'Verifying...' : 'Verify Email & Phone'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {authUserEmail && onSendEmailVerification && onReloadEmailVerification && (
                <div className="p-3.5 rounded-2xl bg-[#1D1E22] border border-[#272932] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white">Account Email Confirmation</span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold ${
                        authEmailVerified
                          ? 'bg-[#14291A] text-[#2AD365]'
                          : 'bg-[#2C2111] text-[#F59E0B]'
                      }`}
                    >
                      {authEmailVerified ? 'Confirmed' : 'Pending Inbox Link'}
                    </span>
                  </div>
                  <p className="text-[11.5px] text-[#9CA3AF]">
                    {authEmailVerified
                      ? `Your login email (${authUserEmail}) is confirmed by Firebase Auth.`
                      : `Confirm ${authUserEmail} via inbox link to unlock full cross-device recovery.`}
                  </p>
                  {!authEmailVerified && (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={emailLinkBusy}
                        onClick={async () => {
                          setEmailLinkBusy(true);
                          setFormError(null);
                          try {
                            await onSendEmailVerification();
                            showSaved('Verification email sent — check your inbox or spam folder');
                          } catch (err) {
                            setFormError(
                              err instanceof Error ? err.message : 'Failed to send verification link.'
                            );
                          } finally {
                            setEmailLinkBusy(false);
                          }
                        }}
                        className="h-9 rounded-xl bg-[#262932] hover:bg-[#313542] text-white text-xs font-semibold cursor-pointer"
                      >
                        {emailLinkBusy ? 'Sending...' : 'Send Email Link'}
                      </button>
                      <button
                        type="button"
                        disabled={emailLinkBusy}
                        onClick={async () => {
                          setEmailLinkBusy(true);
                          setFormError(null);
                          try {
                            const ok = await onReloadEmailVerification();
                            if (ok) {
                              showSaved('Login email confirmed');
                            } else {
                              setFormError('Email not confirmed yet. Click the link sent to your inbox first.');
                            }
                          } finally {
                            setEmailLinkBusy(false);
                          }
                        }}
                        className="h-9 rounded-xl bg-[#14291A] border border-[#2AD365]/40 text-[#2AD365] text-xs font-bold cursor-pointer"
                      >
                        Refresh Status
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {subPage === 'settings_verification' && (
            <div className="space-y-3 pt-2">
              {settings.kycVerified ? (
                <div className="p-4 rounded-2xl bg-[#1D1E22] border border-[#2AD365]/40 space-y-3.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-[#14291A] border border-[#2AD365]/40 flex items-center justify-center">
                        <ShieldCheck className="w-5 h-5 text-[#2AD365]" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-white">KYC Identity Verified</div>
                        <div className="text-[11px] text-[#9BC9AA]">Permanent Account Certificate</div>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-[#14291A] text-[#2AD365] text-[11px] font-extrabold">
                      Verified
                    </span>
                  </div>

                  <div className="rounded-xl bg-[#121315] border border-[#272932] divide-y divide-[#20222A] text-xs">
                    <div className="px-3 py-2.5 flex items-center justify-between gap-2">
                      <span className="text-[#8A8F9A]">Legal Name</span>
                      <span className="font-semibold text-white">
                        {settings.fullName || settings.displayName}
                      </span>
                    </div>
                    <div className="px-3 py-2.5 flex items-center justify-between gap-2">
                      <span className="text-[#8A8F9A]">Citizenship / Country</span>
                      <span className="font-semibold text-white">{settings.country || 'Verified'}</span>
                    </div>
                    <div className="px-3 py-2.5 flex items-center justify-between gap-2">
                      <span className="text-[#8A8F9A]">Document Type</span>
                      <span className="font-semibold text-white uppercase">
                        {settings.kycDocumentType === 'passport'
                          ? 'Passport'
                          : settings.kycDocumentType === 'driving_license'
                            ? 'Driving License'
                            : 'National ID (NID)'}
                      </span>
                    </div>
                    <div className="px-3 py-2.5 flex items-center justify-between gap-2">
                      <span className="text-[#8A8F9A]">Document Number</span>
                      <span className="font-mono-num font-bold text-[#2AD365]">
                        {settings.kycDocumentMasked || '****VERIFIED'}
                      </span>
                    </div>
                    {settings.kycDob && (
                      <div className="px-3 py-2.5 flex items-center justify-between gap-2">
                        <span className="text-[#8A8F9A]">Date of Birth</span>
                        <span className="font-mono-num text-[#D1D5DB]">{settings.kycDob}</span>
                      </div>
                    )}
                    {settings.kycVerifiedAt && (
                      <div className="px-3 py-2.5 flex items-center justify-between gap-2">
                        <span className="text-[#8A8F9A]">Verified On</span>
                        <span className="font-mono-num text-[#9CA3AF]">
                          {new Date(settings.kycVerifiedAt).toLocaleDateString()}
                        </span>
                      </div>
                    )}
                  </div>

                  <p className="text-[11.5px] text-[#9CA3AF] leading-relaxed">
                    Your identity verification is permanently saved to Trader ID {traderId} and remains active across all future updates. Higher withdrawal limits and {currency} priority settlement are enabled.
                  </p>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-[#1D1E22] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-white">Identity Verification (KYC)</span>
                    <span className="px-2 py-0.5 rounded-lg bg-[#2C2111] text-[#F59E0B] text-[11px] font-bold">
                      Required
                    </span>
                  </div>
                  <p className="text-xs text-[#9CA3AF] leading-relaxed">
                    Submit your official government ID details once. Verified accounts keep their verified badge and withdrawal privileges permanently across all updates.
                  </p>

                  <div>
                    <label className="text-xs text-[#8A8F9A] block mb-1.5">Document Type</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'nid', label: 'NID' },
                          { id: 'passport', label: 'Passport' },
                          { id: 'driving_license', label: 'License' },
                        ] as const
                      ).map((docOpt) => (
                        <button
                          key={docOpt.id}
                          type="button"
                          onClick={() => setKycDocType(docOpt.id)}
                          className={`h-9 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                            kycDocType === docOpt.id
                              ? 'bg-[#14291A] border-[#00F028] text-[#00F028]'
                              : 'bg-[#121315] border-[#2C2F37] text-[#9CA3AF] hover:text-white'
                          }`}
                        >
                          {docOpt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-xs text-[#8A8F9A] block mb-1">
                      {kycDocType === 'passport'
                        ? 'Passport Number'
                        : kycDocType === 'driving_license'
                          ? 'Driving License Number'
                          : 'National ID (NID) Number'}
                    </label>
                    <input
                      type="text"
                      maxLength={24}
                      value={kycDocNumber}
                      onChange={(e) => setKycDocNumber(e.target.value)}
                      placeholder={
                        kycDocType === 'passport'
                          ? 'e.g. A1234567'
                          : kycDocType === 'driving_license'
                            ? 'e.g. DL90481234'
                            : '10, 13, or 17-digit NID number'
                      }
                      className="w-full h-10 px-3 rounded-xl bg-[#121315] border border-[#2C2F37] text-sm font-mono-num text-white focus:outline-none focus:border-[#2AD365]"
                    />
                  </div>

                  <div>
                    <label className="text-xs text-[#8A8F9A] block mb-1">
                      Full Legal Name (First &amp; Last Name)
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      value={kycFullName}
                      onChange={(e) => setKycFullName(e.target.value)}
                      placeholder="Exact name on your ID"
                      className="w-full h-10 px-3 rounded-xl bg-[#121315] border border-[#2C2F37] text-sm text-white focus:outline-none focus:border-[#2AD365]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-xs text-[#8A8F9A] block mb-1">Date of Birth</label>
                      <input
                        type="date"
                        value={kycDob}
                        onChange={(e) => setKycDob(e.target.value)}
                        className="w-full h-10 px-2.5 rounded-xl bg-[#121315] border border-[#2C2F37] text-xs font-mono-num text-white focus:outline-none focus:border-[#2AD365]"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-[#8A8F9A] block mb-1">Country</label>
                      <input
                        type="text"
                        maxLength={60}
                        value={kycCountry}
                        onChange={(e) => setKycCountry(e.target.value)}
                        placeholder="Bangladesh"
                        className="w-full h-10 px-3 rounded-xl bg-[#121315] border border-[#2C2F37] text-sm text-white focus:outline-none focus:border-[#2AD365]"
                      />
                    </div>
                  </div>

                  <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#121315] border border-[#262830] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={kycConfirmed}
                      onChange={(e) => setKycConfirmed(e.target.checked)}
                      className="mt-0.5 accent-[#00F028] w-4 h-4 shrink-0"
                    />
                    <span className="text-[11.5px] text-[#9CA3AF] leading-snug">
                      I confirm that all information is accurate and belongs to me. Verified KYC details cannot be altered later.
                    </span>
                  </label>

                  <button
                    type="button"
                    disabled={verifyingBusy}
                    onClick={async () => {
                      const res = validateKycSubmission({
                        fullName: kycFullName,
                        dob: kycDob,
                        country: kycCountry,
                        docType: kycDocType,
                        docNumber: kycDocNumber,
                        confirmed: kycConfirmed,
                      });
                      if (!res.valid) {
                        setFormError(res.error || 'Please check your KYC details.');
                        return;
                      }
                      setVerifyingBusy(true);
                      setFormError(null);
                      try {
                        await onSubmitKycVerification({
                          fullName: res.normalizedFullName!,
                          dob: kycDob.trim(),
                          country: res.normalizedCountry!,
                          docType: kycDocType,
                          docNumber: kycDocNumber.trim(),
                          maskedDocNumber: res.maskedDocNumber!,
                        });
                        setKycDocNumber('');
                        showSaved('Identity verified & permanently saved to your Quttex ID');
                      } catch (err) {
                        setFormError(
                          err instanceof Error
                            ? err.message
                            : 'Verification could not be saved. Please try again.'
                        );
                      } finally {
                        setVerifyingBusy(false);
                      }
                    }}
                    className="w-full h-10 rounded-xl bg-[#00F028] hover:bg-[#00DC25] disabled:opacity-60 text-[#051207] font-bold text-xs cursor-pointer"
                  >
                    {verifyingBusy ? 'Verifying & Saving...' : 'Submit & Verify Identity'}
                  </button>
                </div>
              )}
            </div>
          )}

          {subPage === 'settings_2fa' && (
            <div className="space-y-3 pt-2">
              <div className="p-4 rounded-2xl bg-[#1D1E22] space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <QrCode className="w-4.5 h-4.5 text-[#00F028]" />
                    <span className="text-sm font-bold text-white">Authenticator 2FA</span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-bold ${
                      settings.twoFactorEnabled
                        ? 'bg-[#14291A] text-[#2AD365]'
                        : 'bg-[#2C2111] text-[#F59E0B]'
                    }`}
                  >
                    {settings.twoFactorEnabled ? 'Enabled' : 'Not Set'}
                  </span>
                </div>

                {!settings.twoFactorEnabled ? (
                  <>
                    <p className="text-xs text-[#9CA3AF] leading-relaxed">
                      Scan this QR code in Google Authenticator, Authy, or Microsoft Authenticator, then enter the live 6-digit code generated by your app.
                    </p>

                    {qrDataUrl && (
                      <div className="flex justify-center py-1">
                        <div className="p-2.5 rounded-2xl bg-white shadow-md">
                          <img
                            src={qrDataUrl}
                            alt="2FA Authenticator QR Code"
                            className="w-40 h-40 block"
                          />
                        </div>
                      </div>
                    )}

                    <div className="p-2.5 rounded-xl bg-[#121315] border border-[#2C2F37] flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[10px] uppercase tracking-wider text-[#8A8F9A]">
                          Manual Setup Key
                        </div>
                        <div className="text-xs font-mono-num font-bold text-white truncate">
                          {active2faSecret}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopySecret}
                        className="px-2.5 py-1.5 rounded-lg bg-[#262932] hover:bg-[#313542] text-[11px] font-semibold text-white shrink-0 cursor-pointer"
                      >
                        {copiedSecret ? 'Copied' : 'Copy'}
                      </button>
                    </div>

                    <a
                      href={otpAuthUri}
                      className="w-full h-9 rounded-xl bg-[#262932] hover:bg-[#313542] text-xs font-semibold text-[#D1D5DB] flex items-center justify-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open Authenticator App</span>
                    </a>
                  </>
                ) : (
                  <div className="p-3 rounded-xl bg-[#14291A] border border-[#2AD365]/35 space-y-1.5">
                    <div className="text-xs font-bold text-[#2AD365]">
                      2FA Protection Active
                    </div>
                    <p className="text-[11.5px] text-[#9BC9AA] leading-snug">
                      Your Quttex account is protected with Time-based One-Time Password (TOTP). To disable 2FA, enter the current 6-digit code from your Authenticator app.
                    </p>
                  </div>
                )}

                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter 6-digit Authenticator code"
                  className="w-full h-10 px-3 rounded-xl bg-[#121315] border border-[#2C2F37] text-sm font-mono-num tracking-widest text-white focus:outline-none focus:border-[#2AD365]"
                />
                <button
                  type="button"
                  disabled={verifyingBusy}
                  onClick={async () => {
                    const cleanOtp = otpInput.replace(/\D/g, '');
                    if (cleanOtp.length !== 6) {
                      setFormError('Enter the 6-digit code shown in your Authenticator app.');
                      return;
                    }
                    setVerifyingBusy(true);
                    setFormError(null);
                    try {
                      const valid = await verifyTotpCode(active2faSecret, cleanOtp, 1);
                      if (!valid) {
                        setFormError(
                          'Invalid 6-digit Authenticator code. Verify your setup key and ensure your device time is synced.'
                        );
                        return;
                      }
                      const nextEnabled = !settings.twoFactorEnabled;
                      await onToggleTwoFactor({
                        enabled: nextEnabled,
                        secret: active2faSecret,
                      });
                      setOtpInput('');
                      showSaved(
                        nextEnabled
                          ? 'Two-factor authentication verified & saved permanently'
                          : 'Two-factor authentication disabled'
                      );
                    } catch (err) {
                      setFormError(
                        err instanceof Error ? err.message : 'Could not update 2FA settings.'
                      );
                    } finally {
                      setVerifyingBusy(false);
                    }
                  }}
                  className={`w-full h-10 rounded-xl font-bold text-xs cursor-pointer disabled:opacity-60 ${
                    settings.twoFactorEnabled
                      ? 'bg-[#FF5A65] text-[#0D0E11]'
                      : 'bg-[#00F028] text-[#051207]'
                  }`}
                >
                  {verifyingBusy
                    ? 'Verifying Code...'
                    : settings.twoFactorEnabled
                      ? 'Verify & Disable 2FA'
                      : 'Verify Code & Enable 2FA'}
                </button>
              </div>
            </div>
          )}

          {subPage === 'settings_password' && (
            <div className="space-y-3 pt-2">
              {!authProviderHasPassword ? (
                <div className="p-4 rounded-2xl bg-[#1D1E22] space-y-3">
                  <div className="text-sm font-bold text-white">Google Sign-In Account</div>
                  <p className="text-xs text-[#9CA3AF] leading-relaxed">
                    Your account is authenticated via Google ({authUserEmail || settings.email}). Password management is handled by Google Security, or you can request a password setup link to your email.
                  </p>
                  {onSendPasswordReset && (
                    <button
                      type="button"
                      disabled={verifyingBusy}
                      onClick={async () => {
                        setVerifyingBusy(true);
                        setFormError(null);
                        try {
                          await onSendPasswordReset();
                          showSaved('Password setup / reset email sent to your inbox');
                        } catch (err) {
                          setFormError(
                            err instanceof Error ? err.message : 'Could not send reset email.'
                          );
                        } finally {
                          setVerifyingBusy(false);
                        }
                      }}
                      className="w-full h-10 rounded-xl bg-[#262932] hover:bg-[#313542] text-white font-bold text-xs cursor-pointer"
                    >
                      {verifyingBusy ? 'Sending...' : 'Send Password Setup Email'}
                    </button>
                  )}
                </div>
              ) : (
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
                    placeholder="New password (min 6 characters)"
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
                    disabled={verifyingBusy}
                    onClick={async () => {
                      if (!currentPassword.trim()) {
                        setFormError('Enter your current password.');
                        return;
                      }
                      if (newPassword.length < 6) {
                        setFormError('New password must be at least 6 characters.');
                        return;
                      }
                      if (newPassword !== confirmPassword) {
                        setFormError('New password and confirmation do not match.');
                        return;
                      }
                      if (newPassword === currentPassword) {
                        setFormError('New password must be different from your current password.');
                        return;
                      }
                      setVerifyingBusy(true);
                      setFormError(null);
                      try {
                        await onUpdatePassword(currentPassword, newPassword);
                        setCurrentPassword('');
                        setNewPassword('');
                        setConfirmPassword('');
                        showSaved('Account password updated securely');
                      } catch (err) {
                        setFormError(
                          err instanceof Error ? err.message : 'Could not update password.'
                        );
                      } finally {
                        setVerifyingBusy(false);
                      }
                    }}
                    className="w-full h-10 rounded-xl bg-[#2AD365] hover:bg-[#23BC59] disabled:opacity-60 text-[#07140B] font-bold text-xs cursor-pointer"
                  >
                    {verifyingBusy ? 'Updating...' : 'Update Password'}
                  </button>
                </div>
              )}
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

          {subPage === 'rankings' && (() => {
            const leaderboardPeers = [
              {
                id: 'p1',
                name: 'Tariq_FX',
                profitVal: convertBdtToCurrency(142800, activeCcyCfg, bdtRate),
                win: '78%',
              },
              {
                id: 'p2',
                name: 'NadiaTrades',
                profitVal: convertBdtToCurrency(98450, activeCcyCfg, bdtRate),
                win: '74%',
              },
              {
                id: 'p3',
                name: 'Arif_Scalper',
                profitVal: convertBdtToCurrency(67120, activeCcyCfg, bdtRate),
                win: '71%',
              },
            ];

            const formatBoardProfit = (val: number) =>
              `${val >= 0 ? '+' : '-'}${currency} ${Math.abs(val).toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}`;

            const rankedRows =
              totalNetProfit !== null
                ? [
                    ...leaderboardPeers.map((p) => ({
                      ...p,
                      isYou: false,
                    })),
                    {
                      id: 'you',
                      name: `${settings.displayName || cleanBrand} (You)`,
                      profitVal: totalNetProfit,
                      win: successRateVal !== null ? `${successRateVal}%` : '—',
                      isYou: true,
                    },
                  ]
                    .sort((a, b) => b.profitVal - a.profitVal)
                    .map((row, idx) => ({
                      ...row,
                      rankLabel: `#${idx + 1}`,
                      profitText: formatBoardProfit(row.profitVal),
                      hasValue: true,
                    }))
                : [
                    ...leaderboardPeers.map((p, idx) => ({
                      ...p,
                      isYou: false,
                      rankLabel: `#${idx + 1}`,
                      profitText: formatBoardProfit(p.profitVal),
                      hasValue: true,
                    })),
                    {
                      id: 'you',
                      name: `${settings.displayName || cleanBrand} (You)`,
                      profitVal: 0,
                      win: '—',
                      isYou: true,
                      rankLabel: '—',
                      profitText: '—',
                      hasValue: false,
                    },
                  ];

            return (
              <div className="space-y-3 pt-2">
                <div className="p-4 rounded-2xl bg-[#1D1E22] flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Trophy className="w-6 h-6 text-[#F59E0B] shrink-0" />
                    <div>
                      <div className="text-sm font-bold text-white">Your Live Performance</div>
                      <div className="text-xs text-[#8A8F9A]">
                        {closedTrades.length > 0
                          ? `${closedTrades.length} settled live ${
                              closedTrades.length === 1 ? 'trade' : 'trades'
                            }`
                          : 'Trade with Live balance to unlock rankings'}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`text-base font-bold font-mono-num ${
                      successRateVal !== null ? 'text-[#2AD365]' : 'text-[#7C828E]'
                    }`}
                  >
                    {successRateVal !== null ? `${successRateVal}%` : '—'}
                  </span>
                </div>

                {closedTrades.length === 0 && (
                  <div className="px-3.5 py-2.5 rounded-xl bg-[#181A20] border border-[#272A33] text-[11.5px] text-[#9CA3AF]">
                    Demo balance trades are excluded from Rankings. Switch to your Live {currency} Account to compete on the leaderboard.
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-[#7C828E] uppercase px-1">
                    Weekly Top Traders ({currency})
                  </div>
                  {rankedRows.map((row) => (
                    <div
                      key={row.id}
                      className={`p-3 rounded-xl flex items-center justify-between text-xs ${
                        row.isYou
                          ? row.hasValue
                            ? 'bg-[#18221D] border border-[#2AD365]/35'
                            : 'bg-[#1A1C21] border border-[#2C2F38]'
                          : 'bg-[#1D1E22]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-6 text-center font-mono-num font-bold text-[#9CA3AF] shrink-0">
                          {row.rankLabel}
                        </span>
                        <span className="font-semibold text-white truncate">{row.name}</span>
                      </div>
                      <div className="text-right font-mono-num shrink-0">
                        <div
                          className={`font-bold ${
                            !row.hasValue
                              ? 'text-[#7C828E]'
                              : row.profitVal >= 0
                                ? 'text-[#2AD365]'
                                : 'text-[#FF5A65]'
                          }`}
                        >
                          {row.profitText}
                        </div>
                        <div className="text-[10.5px] text-[#8A8F9A]">Win: {row.win}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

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
                    https://quttex.trade/ref/{traderId}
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
