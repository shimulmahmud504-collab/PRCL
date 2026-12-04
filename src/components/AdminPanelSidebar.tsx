import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AccountCurrency,
  ActiveTrade,
  CurrencyConfig,
  FirestoreUserAccount,
  MarketAssetOverride,
  PaymentMethodConfig,
  PlatformConfig,
  PromoCodeConfig,
  TradeControlMode,
  TradingAsset,
  TrendBias,
} from '../types/trading';
import { convertBdtToCurrency } from '../data/platformDefaults';
import { PaymentTransaction } from './PaymentsView';
import { PaymentMethodBadge } from './PaymentLogos';
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Ban,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Coins,
  CreditCard,
  LayoutDashboard,
  Lock,
  LogIn,
  Megaphone,
  Palette,
  Plus,
  QrCode,
  RotateCcw,
  Save,
  Search,
  Settings2,
  ShieldCheck,
  Sliders,
  Ticket,
  Trash2,
  TrendingDown,
  TrendingUp,
  Upload,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { areModalPropsEqual } from '../utils/memoModal';

function isCryptoQrEligible(method: PaymentMethodConfig): boolean {
  if (method.id === 'bkash' || method.id === 'nagad') return false;
  return Boolean(method.isCrypto || method.category.includes('Crypto'));
}

async function compressQrImageFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (PNG, JPG, WebP).');
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Invalid QR code image file.'));
    el.src = dataUrl;
  });

  const maxSide = 320;
  const scale = Math.min(1, maxSide / Math.max(img.width || maxSide, img.height || maxSide));
  const targetW = Math.max(64, Math.round((img.width || maxSide) * scale));
  const targetH = Math.max(64, Math.round((img.height || maxSide) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image processor unavailable in this browser.');
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  let encoded = canvas.toDataURL('image/webp', 0.85);
  if (!encoded.startsWith('data:image/webp') || encoded.length > 160000) {
    encoded = canvas.toDataURL('image/jpeg', 0.85);
  }
  if (encoded.length > 180000) {
    encoded = canvas.toDataURL('image/jpeg', 0.68);
  }
  if (encoded.length > 180000) {
    throw new Error('QR image is too large. Try a smaller screenshot or image.');
  }
  return encoded;
}

export type AdminSectionId =
  | 'overview'
  | 'users'
  | 'market'
  | 'currencies'
  | 'payments'
  | 'trades'
  | 'limits'
  | 'branding';

export interface AdminTransactionItem extends PaymentTransaction {
  userId?: string;
  userLabel?: string;
  currency?: AccountCurrency;
}

interface AdminPanelSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  isPhoneFrame: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isBootstrappedOwner: boolean;
  currentUserEmail: string | null;
  currentUserUid: string | null;
  onSignInGoogle: () => Promise<void>;
  platformConfig: PlatformConfig;
  onSavePlatformConfig: (next: PlatformConfig) => Promise<void>;
  currencyConfigs: Record<AccountCurrency, CurrencyConfig>;
  onSaveCurrencyConfig: (next: CurrencyConfig) => Promise<void>;
  paymentMethods: PaymentMethodConfig[];
  onSavePaymentMethod: (next: PaymentMethodConfig) => Promise<void>;
  promoCodes: PromoCodeConfig[];
  onSavePromoCode: (next: PromoCodeConfig) => Promise<void>;
  onDeletePromoCode: (code: string) => Promise<void>;
  usersList: FirestoreUserAccount[];
  adminUids: Set<string>;
  onUpdateUserAccount: (
    uid: string,
    updates: Partial<FirestoreUserAccount>
  ) => Promise<void>;
  onToggleAdminRole: (uid: string, makeAdmin: boolean, label: string) => Promise<void>;
  assets: TradingAsset[];
  selectedAssetId: string;
  onSelectAssetId: (assetId: string) => void;
  assetOverrides: Record<string, MarketAssetOverride>;
  onSaveAssetOverride: (override: MarketAssetOverride) => Promise<void>;
  onNudgeAssetPrice: (assetId: string, direction: 'up' | 'down') => void;
  allTrades: ActiveTrade[];
  onForceSettleTrade: (trade: ActiveTrade, outcome: 'won' | 'lost' | 'refunded') => Promise<void>;
  allTransactions: AdminTransactionItem[];
  onUpdateTransactionStatus: (
    tx: AdminTransactionItem,
    nextStatus: 'Completed' | 'Rejected'
  ) => Promise<void>;
  onResetAndReconfigureDatabase: () => Promise<void>;
  activeCurrency: AccountCurrency;
}

interface SerialMenuEntry {
  id: AdminSectionId;
  serial: string;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ADMIN_SERIAL_MENU: SerialMenuEntry[] = [
  {
    id: 'overview',
    serial: '01',
    label: 'Overview',
    subtitle: 'KPIs & master switches',
    icon: LayoutDashboard,
  },
  {
    id: 'users',
    serial: '02',
    label: 'Users & Balances',
    subtitle: 'Wallets, KYC & trade rules',
    icon: Users,
  },
  {
    id: 'market',
    serial: '03',
    label: 'Market & Assets',
    subtitle: 'Payouts, bias & live price',
    icon: BarChart3,
  },
  {
    id: 'currencies',
    serial: '04',
    label: 'Currencies & Rates',
    subtitle: 'Rates, limits & presets',
    icon: Coins,
  },
  {
    id: 'payments',
    serial: '05',
    label: 'Deposit & Withdraw',
    subtitle: 'Gateways, promos & queue',
    icon: CreditCard,
  },
  {
    id: 'trades',
    serial: '06',
    label: 'Live Trades',
    subtitle: 'Open positions & settle',
    icon: Activity,
  },
  {
    id: 'limits',
    serial: '07',
    label: 'Platform & Limits',
    subtitle: 'Order bounds & perks',
    icon: Settings2,
  },
  {
    id: 'branding',
    serial: '08',
    label: 'Terminal & Branding',
    subtitle: 'Brand name & broadcast',
    icon: Palette,
  },
];

const AdminPanelSidebarInner: React.FC<AdminPanelSidebarProps> = ({
  isOpen,
  onClose,
  isPhoneFrame,
  isAuthenticated,
  isAdmin,
  isBootstrappedOwner,
  currentUserEmail,
  currentUserUid,
  onSignInGoogle,
  platformConfig,
  onSavePlatformConfig,
  currencyConfigs,
  onSaveCurrencyConfig,
  paymentMethods,
  onSavePaymentMethod,
  promoCodes,
  onSavePromoCode,
  onDeletePromoCode,
  usersList,
  adminUids,
  onUpdateUserAccount,
  onToggleAdminRole,
  assets,
  selectedAssetId,
  onSelectAssetId,
  assetOverrides,
  onSaveAssetOverride,
  onNudgeAssetPrice,
  allTrades,
  onForceSettleTrade,
  allTransactions,
  onUpdateTransactionStatus,
  onResetAndReconfigureDatabase,
  activeCurrency,
}) => {
  const [activeSection, setActiveSection] = useState<AdminSectionId>('overview');
  const [mobileShowMenu, setMobileShowMenu] = useState<boolean>(true);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [confirmDbReset, setConfirmDbReset] = useState(false);

  // Users state
  const [userSearch, setUserSearch] = useState('');
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [editLiveBal, setEditLiveBal] = useState('');
  const [editDemoBal, setEditDemoBal] = useState('');
  const [editShields, setEditShields] = useState('');
  const [editCurrency, setEditCurrency] = useState<AccountCurrency>('BDT');
  const [editStatus, setEditStatus] = useState<'active' | 'suspended'>('active');
  const [editKyc, setEditKyc] = useState(false);
  const [editTradeControl, setEditTradeControl] = useState<TradeControlMode>('normal');

  // Market state
  const [focusedAssetId, setFocusedAssetId] = useState<string>(selectedAssetId);

  // Currencies editor state
  const [focusedCcy, setFocusedCcy] = useState<AccountCurrency>('BDT');
  const [ccyDraft, setCcyDraft] = useState<CurrencyConfig>(() => currencyConfigs.BDT);
  const [ccyRateDraft, setCcyRateDraft] = useState<string>(() =>
    String(currencyConfigs.BDT.ratePerUsd)
  );
  const [rateDrafts, setRateDrafts] = useState<Record<AccountCurrency, string>>(() => ({
    BDT: String(currencyConfigs.BDT.ratePerUsd),
    USD: String(currencyConfigs.USD.ratePerUsd),
    USDT: String(currencyConfigs.USDT.ratePerUsd),
    EUR: String(currencyConfigs.EUR.ratePerUsd),
  }));
  const [bonusDrafts, setBonusDrafts] = useState<Record<AccountCurrency, string>>(() => ({
    BDT: String(currencyConfigs.BDT.depositBonusPercent),
    USD: String(currencyConfigs.USD.depositBonusPercent),
    USDT: String(currencyConfigs.USDT.depositBonusPercent),
    EUR: String(currencyConfigs.EUR.depositBonusPercent),
  }));
  const prevCcySnapshotRef = useRef<Record<AccountCurrency, CurrencyConfig>>(currencyConfigs);
  const [wdMinDrafts, setWdMinDrafts] = useState<Record<AccountCurrency, string>>(() => ({
    BDT: String(currencyConfigs.BDT.minWithdraw),
    USD: String(currencyConfigs.USD.minWithdraw),
    USDT: String(currencyConfigs.USDT.minWithdraw),
    EUR: String(currencyConfigs.EUR.minWithdraw),
  }));
  const [wdMaxDrafts, setWdMaxDrafts] = useState<Record<AccountCurrency, string>>(() => ({
    BDT: String(currencyConfigs.BDT.maxWithdraw),
    USD: String(currencyConfigs.USD.maxWithdraw),
    USDT: String(currencyConfigs.USDT.maxWithdraw),
    EUR: String(currencyConfigs.EUR.maxWithdraw),
  }));
  const [wdPresetsDrafts, setWdPresetsDrafts] = useState<Record<AccountCurrency, string>>(() => ({
    BDT: currencyConfigs.BDT.quickWithdrawPresets.join(', '),
    USD: currencyConfigs.USD.quickWithdrawPresets.join(', '),
    USDT: currencyConfigs.USDT.quickWithdrawPresets.join(', '),
    EUR: currencyConfigs.EUR.quickWithdrawPresets.join(', '),
  }));
  const [depositPresetsDraft, setDepositPresetsDraft] = useState<string>(() =>
    currencyConfigs.BDT.quickDepositPresets.join(', ')
  );
  const [withdrawPresetsDraft, setWithdrawPresetsDraft] = useState<string>(() =>
    currencyConfigs.BDT.quickWithdrawPresets.join(', ')
  );

  // Deposit & Withdraw sub-tabs state
  const [paySubTab, setPaySubTab] = useState<
    'gateways' | 'withdraw' | 'rates' | 'promos' | 'requests'
  >('gateways');
  const [focusedMethodId, setFocusedMethodId] = useState<string>(
    paymentMethods[0]?.id ?? 'nagad'
  );
  const [methodDraft, setMethodDraft] = useState<PaymentMethodConfig>(
    () => paymentMethods[0]
  );
  const prevMethodIdRef = useRef<string>(paymentMethods[0]?.id ?? 'nagad');
  const prevMethodSnapshotRef = useRef<PaymentMethodConfig | undefined>(paymentMethods[0]);
  const [gwWdMinDraft, setGwWdMinDraft] = useState<string>(() =>
    String(paymentMethods[0]?.withdrawMinBdt ?? 0)
  );
  const [gwWdMaxDraft, setGwWdMaxDraft] = useState<string>(() =>
    String(paymentMethods[0]?.withdrawMaxBdt ?? 0)
  );
  const [gwWdFeeDraft, setGwWdFeeDraft] = useState<string>(() =>
    paymentMethods[0]?.withdrawFeePercent !== undefined
      ? String(paymentMethods[0].withdrawFeePercent)
      : ''
  );
  const [newAgentNumberDraft, setNewAgentNumberDraft] = useState<string>('');
  const [gwMinCurrencyDrafts, setGwMinCurrencyDrafts] = useState<Record<AccountCurrency, string>>(
    () => ({
      BDT: paymentMethods[0]?.minByCurrency?.BDT ? String(paymentMethods[0].minByCurrency.BDT) : '',
      USD: paymentMethods[0]?.minByCurrency?.USD ? String(paymentMethods[0].minByCurrency.USD) : '',
      USDT: paymentMethods[0]?.minByCurrency?.USDT
        ? String(paymentMethods[0].minByCurrency.USDT)
        : '',
      EUR: paymentMethods[0]?.minByCurrency?.EUR ? String(paymentMethods[0].minByCurrency.EUR) : '',
    })
  );
  const qrFileInputRef = useRef<HTMLInputElement | null>(null);
  const [newPromoCode, setNewPromoCode] = useState('');
  const [newPromoSubtitle, setNewPromoSubtitle] = useState('Up to 50% Bonus');
  const [newPromoBonus, setNewPromoBonus] = useState('50');
  const [txFilter, setTxFilter] = useState<'all' | 'pending' | 'completed'>('all');

  // Trades filter
  const [tradeFilter, setTradeFilter] = useState<'all' | 'open' | 'closed'>('all');

  // Limits & Branding drafts
  const [minTradeDraft, setMinTradeDraft] = useState(String(platformConfig.minTradeAmount));
  const [maxTradeDraft, setMaxTradeDraft] = useState(String(platformConfig.maxTradeAmount));
  const [smartTargetDraft, setSmartTargetDraft] = useState(
    String(platformConfig.smartStatusUsdTarget)
  );
  const [supportNoteDraft, setSupportNoteDraft] = useState(platformConfig.supportNote);
  const [brandNameDraft, setBrandNameDraft] = useState(platformConfig.brandName);
  const [announcementDraft, setAnnouncementDraft] = useState(
    platformConfig.announcementText || ''
  );

  // Keep currency editor synced when switching currency tab or remote updates arrive
  useEffect(() => {
    const cfg = currencyConfigs[focusedCcy];
    if (cfg) {
      setCcyDraft(cfg);
      setCcyRateDraft(String(cfg.ratePerUsd));
      setDepositPresetsDraft(cfg.quickDepositPresets.join(', '));
      setWithdrawPresetsDraft(cfg.quickWithdrawPresets.join(', '));
    }
  }, [focusedCcy, currencyConfigs]);

  // Keep all-currency quick rate/bonus/withdraw drafts synced only when underlying config values change
  useEffect(() => {
    const prev = prevCcySnapshotRef.current;
    prevCcySnapshotRef.current = currencyConfigs;
    const codes: AccountCurrency[] = ['BDT', 'USD', 'USDT', 'EUR'];

    setRateDrafts((curr) => {
      let changed = false;
      const next = { ...curr };
      for (const code of codes) {
        if (prev[code]?.ratePerUsd !== currencyConfigs[code]?.ratePerUsd) {
          next[code] = String(currencyConfigs[code].ratePerUsd);
          changed = true;
        }
      }
      return changed ? next : curr;
    });

    setBonusDrafts((curr) => {
      let changed = false;
      const next = { ...curr };
      for (const code of codes) {
        if (prev[code]?.depositBonusPercent !== currencyConfigs[code]?.depositBonusPercent) {
          next[code] = String(currencyConfigs[code].depositBonusPercent);
          changed = true;
        }
      }
      return changed ? next : curr;
    });

    setWdMinDrafts((curr) => {
      let changed = false;
      const next = { ...curr };
      for (const code of codes) {
        if (prev[code]?.minWithdraw !== currencyConfigs[code]?.minWithdraw) {
          next[code] = String(currencyConfigs[code].minWithdraw);
          changed = true;
        }
      }
      return changed ? next : curr;
    });

    setWdMaxDrafts((curr) => {
      let changed = false;
      const next = { ...curr };
      for (const code of codes) {
        if (prev[code]?.maxWithdraw !== currencyConfigs[code]?.maxWithdraw) {
          next[code] = String(currencyConfigs[code].maxWithdraw);
          changed = true;
        }
      }
      return changed ? next : curr;
    });

    setWdPresetsDrafts((curr) => {
      let changed = false;
      const next = { ...curr };
      for (const code of codes) {
        const prevStr = prev[code]?.quickWithdrawPresets?.join(', ') ?? '';
        const nextStr = currencyConfigs[code]?.quickWithdrawPresets?.join(', ') ?? '';
        if (prevStr !== nextStr) {
          next[code] = nextStr;
          changed = true;
        }
      }
      return changed ? next : curr;
    });
  }, [currencyConfigs]);

  // Keep payment method editor & withdraw override drafts synced cleanly
  useEffect(() => {
    const found = paymentMethods.find((m) => m.id === focusedMethodId) ?? paymentMethods[0];
    if (!found) return;
    const methodChanged = prevMethodIdRef.current !== found.id;
    const prevSnap = prevMethodSnapshotRef.current;
    prevMethodIdRef.current = found.id;
    prevMethodSnapshotRef.current = found;

    const normalizedAccounts =
      Array.isArray(found.agentAccounts) && found.agentAccounts.length > 0
        ? found.agentAccounts
        : [found.agentAccount];
    setMethodDraft({
      ...found,
      agentAccount: normalizedAccounts[0],
      agentAccounts: normalizedAccounts,
    });
    if (methodChanged) {
      setNewAgentNumberDraft('');
    }
    const prevMinMapJson = JSON.stringify(prevSnap?.minByCurrency ?? {});
    const nextMinMapJson = JSON.stringify(found.minByCurrency ?? {});
    if (methodChanged || prevMinMapJson !== nextMinMapJson) {
      setGwMinCurrencyDrafts({
        BDT: found.minByCurrency?.BDT ? String(found.minByCurrency.BDT) : '',
        USD: found.minByCurrency?.USD ? String(found.minByCurrency.USD) : '',
        USDT: found.minByCurrency?.USDT ? String(found.minByCurrency.USDT) : '',
        EUR: found.minByCurrency?.EUR ? String(found.minByCurrency.EUR) : '',
      });
    }
    if (methodChanged || prevSnap?.withdrawMinBdt !== found.withdrawMinBdt) {
      setGwWdMinDraft(String(found.withdrawMinBdt ?? 0));
    }
    if (methodChanged || prevSnap?.withdrawMaxBdt !== found.withdrawMaxBdt) {
      setGwWdMaxDraft(String(found.withdrawMaxBdt ?? 0));
    }
    if (methodChanged || prevSnap?.withdrawFeePercent !== found.withdrawFeePercent) {
      setGwWdFeeDraft(
        found.withdrawFeePercent !== undefined ? String(found.withdrawFeePercent) : ''
      );
    }
  }, [focusedMethodId, paymentMethods]);

  // Keep platform limits/branding synced when config updates
  useEffect(() => {
    setMinTradeDraft(String(platformConfig.minTradeAmount));
    setMaxTradeDraft(String(platformConfig.maxTradeAmount));
    setSmartTargetDraft(String(platformConfig.smartStatusUsdTarget));
    setSupportNoteDraft(platformConfig.supportNote);
    setBrandNameDraft(platformConfig.brandName);
    setAnnouncementDraft(platformConfig.announcementText || '');
  }, [platformConfig]);

  useEffect(() => {
    if (isOpen && isPhoneFrame) {
      setMobileShowMenu(true);
    }
  }, [isOpen, isPhoneFrame]);

  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const showStatus = (tone: 'ok' | 'err', text: string) => {
    setNotice({ tone, text });
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice((curr) => (curr?.text === text ? null : curr));
    }, 3200);
  };

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return usersList;
    return usersList.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q) ||
        (u.email ?? '').toLowerCase().includes(q)
    );
  }, [usersList, userSearch]);

  const activeUserObj = useMemo(
    () => usersList.find((u) => u.uid === selectedUid) ?? usersList[0] ?? null,
    [usersList, selectedUid]
  );

  const selectUserForEdit = (u: FirestoreUserAccount) => {
    setSelectedUid(u.uid);
    setEditLiveBal(String(u.liveBalance));
    setEditDemoBal(String(u.demoBalance));
    setEditShields(String(u.riskFreeShields));
    setEditCurrency(u.currency);
    setEditStatus(u.status);
    setEditKyc(u.kycVerified);
    setEditTradeControl(u.tradeControlMode);
  };

  const activeAsset = useMemo(
    () => assets.find((a) => a.id === focusedAssetId) ?? assets[0],
    [assets, focusedAssetId]
  );

  const activeAssetOverride: MarketAssetOverride = useMemo(() => {
    const existing = assetOverrides[activeAsset.id];
    if (existing) return existing;
    return {
      id: activeAsset.id,
      name: activeAsset.name,
      enabled: activeAsset.enabled ?? true,
      payout: activeAsset.payout,
      volatilityMultiplier: activeAsset.volatilityMultiplier ?? 1,
      trendBias: activeAsset.trendBias ?? 'neutral',
      priceOverride: 0,
    };
  }, [activeAsset, assetOverrides]);

  const openTradesCount = useMemo(
    () => allTrades.filter((t) => t.status === 'open').length,
    [allTrades]
  );
  const pendingTxCount = useMemo(
    () =>
      allTransactions.filter((t) => t.status === 'Pending' || t.status === 'Processing').length,
    [allTransactions]
  );
  const totalLiquidity = useMemo(
    () => usersList.reduce((acc, u) => acc + (u.liveBalance || 0), 0),
    [usersList]
  );

  const visibleTrades = useMemo(() => {
    if (tradeFilter === 'open') return allTrades.filter((t) => t.status === 'open');
    if (tradeFilter === 'closed') return allTrades.filter((t) => t.status !== 'open');
    return allTrades;
  }, [allTrades, tradeFilter]);

  const visibleTx = useMemo(() => {
    if (txFilter === 'pending') {
      return allTransactions.filter(
        (t) => t.status === 'Pending' || t.status === 'Processing'
      );
    }
    if (txFilter === 'completed') {
      return allTransactions.filter((t) => t.status === 'Completed');
    }
    return allTransactions;
  }, [allTransactions, txFilter]);

  if (!isOpen) return null;

  const containerClasses = isPhoneFrame
    ? 'absolute inset-0 z-50 bg-[#121315] flex flex-col overflow-hidden'
    : 'fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-end lg:items-stretch lg:justify-end lg:p-0';

  const sheetClasses = isPhoneFrame
    ? 'w-full h-full bg-[#121315] flex flex-col overflow-hidden'
    : 'w-full h-full lg:w-[660px] xl:w-[720px] lg:h-full bg-[#121315] lg:shadow-[-20px_0_60px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden';

  const runAction = async (key: string, fn: () => Promise<void>, okMsg: string) => {
    setBusyKey(key);
    try {
      await fn();
      showStatus('ok', okMsg);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Action failed';
      showStatus('err', msg.length > 110 ? 'Permission or validation error' : msg);
    } finally {
      setBusyKey(null);
    }
  };

  const parsePresets4 = (raw: string, fallback: number[]): number[] => {
    const nums = raw
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n > 0);
    if (nums.length >= 4) return nums.slice(0, 4);
    const out = [...nums];
    for (let i = out.length; i < 4; i++) {
      out.push(fallback[i] ?? (i + 1) * 100);
    }
    return out;
  };

  const activeMeta =
    ADMIN_SERIAL_MENU.find((m) => m.id === activeSection) ?? ADMIN_SERIAL_MENU[0];

  const handleSelectSection = (id: AdminSectionId) => {
    setActiveSection(id);
    setMobileShowMenu(false);
  };

  const renderSectionBadge = (id: AdminSectionId): string | null => {
    if (id === 'users') return String(usersList.length);
    if (id === 'trades' && openTradesCount > 0) return String(openTradesCount);
    if (id === 'payments' && pendingTxCount > 0) return String(pendingTxCount);
    return null;
  };

  const renderWorkspaceContent = () => (
    <div className="space-y-4">
      {/* ================= 01. OVERVIEW ================= */}
      {activeSection === 'overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-3 rounded-xl bg-[#18191E] border border-[#252730]">
              <div className="text-[11px] text-[#8A8F9A] flex items-center justify-between">
                <span>Registered Users</span>
                <Users className="w-3.5 h-3.5 text-[#38BDF8]" />
              </div>
              <div className="text-lg font-bold text-white font-mono-num mt-1">
                {usersList.length}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#18191E] border border-[#252730]">
              <div className="text-[11px] text-[#8A8F9A] flex items-center justify-between">
                <span>Live Liquidity</span>
                <Wallet className="w-3.5 h-3.5 text-[#2AD365]" />
              </div>
              <div className="text-lg font-bold text-[#2AD365] font-mono-num mt-1 truncate">
                {activeCurrency} {totalLiquidity.toLocaleString('en-US', { maximumFractionDigits: 0 })}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#18191E] border border-[#252730]">
              <div className="text-[11px] text-[#8A8F9A] flex items-center justify-between">
                <span>Open Positions</span>
                <Activity className="w-3.5 h-3.5 text-[#F59E0B]" />
              </div>
              <div className="text-lg font-bold text-white font-mono-num mt-1">
                {openTradesCount}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setActiveSection('payments');
                setPaySubTab('requests');
                setTxFilter('pending');
                setMobileShowMenu(false);
              }}
              className={`p-3 rounded-xl text-left border transition-colors cursor-pointer ${
                pendingTxCount > 0
                  ? 'bg-[#1F1A11] border-[#F59E0B]/40 hover:border-[#F59E0B]/70'
                  : 'bg-[#18191E] border-[#252730] hover:border-[#343846]'
              }`}
            >
              <div className="text-[11px] text-[#8A8F9A] flex items-center justify-between">
                <span>Pending Requests</span>
                <Coins
                  className={`w-3.5 h-3.5 ${
                    pendingTxCount > 0 ? 'text-[#F59E0B]' : 'text-[#00F028]'
                  }`}
                />
              </div>
              <div className="flex items-center justify-between mt-1">
                <div
                  className={`text-lg font-bold font-mono-num ${
                    pendingTxCount > 0 ? 'text-[#F59E0B]' : 'text-white'
                  }`}
                >
                  {pendingTxCount}
                </div>
                {pendingTxCount > 0 && (
                  <span className="text-[10px] font-bold text-[#F59E0B]">Review →</span>
                )}
              </div>
            </button>
          </div>

          {/* Platform Switches */}
          <div className="rounded-2xl bg-[#18191E] border border-[#252730] divide-y divide-[#23252D] overflow-hidden">
            <div className="px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-wider text-[#8A8F9A]">
              Platform Switches
            </div>

            {(
              [
                {
                  key: 'tradingEnabled',
                  label: 'Trading Execution',
                  desc: 'Allow users to place Up/Down orders',
                  activeColor: 'bg-[#2AD365]',
                },
                {
                  key: 'depositsEnabled',
                  label: 'Deposits Enabled',
                  desc: 'Allow wallet deposits & top-ups',
                  activeColor: 'bg-[#2AD365]',
                },
                {
                  key: 'withdrawalsEnabled',
                  label: 'Withdrawals Enabled',
                  desc: 'Allow user withdrawal requests',
                  activeColor: 'bg-[#2AD365]',
                },
                {
                  key: 'maintenanceMode',
                  label: 'Maintenance Lock',
                  desc: 'Pause non-admin terminal actions',
                  activeColor: 'bg-[#FF5A65]',
                },
              ] as const
            ).map((item) => {
              const isOn = platformConfig[item.key];
              return (
                <div
                  key={item.key}
                  className="px-3.5 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white">{item.label}</div>
                    <div className="text-[11px] text-[#8A8F9A] truncate">{item.desc}</div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isOn}
                    onClick={() =>
                      runAction(
                        `switch-${item.key}`,
                        () =>
                          onSavePlatformConfig({
                            ...platformConfig,
                            [item.key]: !isOn,
                          }),
                        `${item.label} updated`
                      )
                    }
                    className={`w-10 h-5.5 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                      isOn ? item.activeColor : 'bg-[#2B2E38]'
                    }`}
                  >
                    <div
                      className={`w-4.5 h-4.5 rounded-full transition-transform ${
                        isOn ? 'translate-x-4.5 bg-white' : 'translate-x-0 bg-[#6B707B]'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Global Payout & Volatility */}
          <div className="p-3.5 rounded-2xl bg-[#18191E] border border-[#252730] space-y-3.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#8A8F9A]">
              Global Market Calibration
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-[#D1D5DB] font-medium">Global Payout Boost</span>
                <span className="font-mono-num font-bold text-[#2AD365]">
                  {platformConfig.globalPayoutBoost >= 0 ? '+' : ''}
                  {platformConfig.globalPayoutBoost}%
                </span>
              </div>
              <input
                type="range"
                min={-20}
                max={20}
                step={1}
                value={platformConfig.globalPayoutBoost}
                onChange={(e) =>
                  onSavePlatformConfig({
                    ...platformConfig,
                    globalPayoutBoost: Number(e.target.value),
                  })
                }
                className="w-full accent-[#2AD365] cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-[#D1D5DB] font-medium">Global Volatility Scale</span>
                <span className="font-mono-num font-bold text-[#38BDF8]">
                  {platformConfig.globalVolatilityMultiplier.toFixed(1)}x
                </span>
              </div>
              <input
                type="range"
                min={0.2}
                max={3.0}
                step={0.1}
                value={platformConfig.globalVolatilityMultiplier}
                onChange={(e) =>
                  onSavePlatformConfig({
                    ...platformConfig,
                    globalVolatilityMultiplier: Number(e.target.value),
                  })
                }
                className="w-full accent-[#38BDF8] cursor-pointer"
              />
            </div>
          </div>
        </div>
      )}

      {/* ================= 02. USERS & BALANCES ================= */}
      {activeSection === 'users' && (
        <div className="space-y-3.5">
          <div className="relative">
            <Search className="w-4 h-4 text-[#6B707B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search user name, email, or UID..."
              className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#18191E] border border-[#262932] text-xs text-white placeholder-[#6B707B] focus:outline-none focus:border-[#2AD365]"
            />
          </div>

          <div className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
            {filteredUsers.map((u) => {
              const isSel = activeUserObj?.uid === u.uid;
              const userIsAdmin = adminUids.has(u.uid);
              return (
                <button
                  key={u.uid}
                  type="button"
                  onClick={() => selectUserForEdit(u)}
                  className={`w-full px-3 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    isSel
                      ? 'bg-[#17281C] border-[#2AD365]/60'
                      : 'bg-[#18191E] border-[#252730] hover:border-[#343846]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-white truncate">
                        {u.displayName}
                      </span>
                      {userIsAdmin && (
                        <span className="text-[10px] font-bold text-[#38BDF8]">ADMIN</span>
                      )}
                      {u.status === 'suspended' && (
                        <span className="text-[10px] font-bold text-[#FF5A65]">FROZEN</span>
                      )}
                    </div>
                    <div className="text-[10.5px] text-[#8A8F9A] truncate">
                      {u.email || u.uid}
                    </div>
                  </div>
                  <div className="text-right shrink-0 font-mono-num">
                    <div className="text-xs font-bold text-[#2AD365]">
                      {u.currency} {u.liveBalance.toLocaleString()}
                    </div>
                    <div className="text-[10px] text-[#8A8F9A]">
                      Demo {u.demoBalance.toLocaleString()}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {activeUserObj && (
            <div className="p-3.5 rounded-2xl bg-[#18191E] border border-[#262932] space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#24262E]">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">
                    Controlling: {activeUserObj.displayName}
                  </div>
                  <div className="text-[10.5px] text-[#8A8F9A] font-mono-num truncate">
                    {activeUserObj.uid}
                  </div>
                </div>
                {selectedUid !== activeUserObj.uid && (
                  <button
                    type="button"
                    onClick={() => selectUserForEdit(activeUserObj)}
                    className="px-2.5 py-1 rounded-lg bg-[#252832] text-xs font-semibold text-white cursor-pointer"
                  >
                    Load
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10.5px] text-[#8A8F9A] mb-1">
                    Live Balance
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={
                      selectedUid === activeUserObj.uid
                        ? editLiveBal
                        : String(activeUserObj.liveBalance)
                    }
                    onChange={(e) => {
                      if (selectedUid !== activeUserObj.uid) selectUserForEdit(activeUserObj);
                      setEditLiveBal(e.target.value);
                    }}
                    className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs font-bold font-mono-num text-white focus:outline-none focus:border-[#2AD365]"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] text-[#8A8F9A] mb-1">
                    Demo Balance
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={
                      selectedUid === activeUserObj.uid
                        ? editDemoBal
                        : String(activeUserObj.demoBalance)
                    }
                    onChange={(e) => {
                      if (selectedUid !== activeUserObj.uid) selectUserForEdit(activeUserObj);
                      setEditDemoBal(e.target.value);
                    }}
                    className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs font-bold font-mono-num text-white focus:outline-none focus:border-[#2AD365]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10.5px] text-[#8A8F9A] mb-1">
                    Currency
                  </label>
                  <select
                    value={
                      selectedUid === activeUserObj.uid
                        ? editCurrency
                        : activeUserObj.currency
                    }
                    onChange={(e) => {
                      if (selectedUid !== activeUserObj.uid) selectUserForEdit(activeUserObj);
                      setEditCurrency(e.target.value as AccountCurrency);
                    }}
                    className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs font-bold text-white focus:outline-none focus:border-[#2AD365]"
                  >
                    <option value="BDT">BDT</option>
                    <option value="USD">USD</option>
                    <option value="USDT">USDT</option>
                    <option value="EUR">EUR</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10.5px] text-[#8A8F9A] mb-1">
                    Risk-Free Shields
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={10000}
                    value={
                      selectedUid === activeUserObj.uid
                        ? editShields
                        : String(activeUserObj.riskFreeShields)
                    }
                    onChange={(e) => {
                      if (selectedUid !== activeUserObj.uid) selectUserForEdit(activeUserObj);
                      setEditShields(e.target.value);
                    }}
                    className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs font-bold font-mono-num text-[#38BDF8] focus:outline-none focus:border-[#2AD365]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10.5px] text-[#8A8F9A] mb-1">
                  Trade Settlement Rule
                </label>
                <div className="grid grid-cols-3 gap-1.5 bg-[#111215] border border-[#262932] rounded-xl p-1">
                  {(
                    [
                      { id: 'normal', label: 'Market Fair' },
                      { id: 'force_win', label: 'Force Win' },
                      { id: 'force_loss', label: 'Force Loss' },
                    ] as const
                  ).map((modeOpt) => {
                    const currVal =
                      selectedUid === activeUserObj.uid
                        ? editTradeControl
                        : activeUserObj.tradeControlMode;
                    return (
                      <button
                        key={modeOpt.id}
                        type="button"
                        onClick={() => {
                          if (selectedUid !== activeUserObj.uid) {
                            selectUserForEdit(activeUserObj);
                          }
                          setEditTradeControl(modeOpt.id);
                        }}
                        className={`py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                          currVal === modeOpt.id
                            ? modeOpt.id === 'force_win'
                              ? 'bg-[#173621] text-[#2AD365]'
                              : modeOpt.id === 'force_loss'
                              ? 'bg-[#3A191E] text-[#FF5A65]'
                              : 'bg-[#262830] text-white'
                            : 'text-[#8A8F9A] hover:text-white'
                        }`}
                      >
                        {modeOpt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next =
                      (selectedUid === activeUserObj.uid
                        ? editStatus
                        : activeUserObj.status) === 'active'
                        ? 'suspended'
                        : 'active';
                    if (selectedUid !== activeUserObj.uid) selectUserForEdit(activeUserObj);
                    setEditStatus(next);
                  }}
                  className={`h-9 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                    (selectedUid === activeUserObj.uid
                      ? editStatus
                      : activeUserObj.status) === 'active'
                      ? 'bg-[#14291A] border-[#2AD365]/40 text-[#2AD365]'
                      : 'bg-[#2F161B] border-[#FF5A65]/40 text-[#FF5A65]'
                  }`}
                >
                  {(selectedUid === activeUserObj.uid
                    ? editStatus
                    : activeUserObj.status) === 'active' ? (
                    <>
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>Status: Active</span>
                    </>
                  ) : (
                    <>
                      <Ban className="w-3.5 h-3.5" />
                      <span>Status: Frozen</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const next = !(selectedUid === activeUserObj.uid
                      ? editKyc
                      : activeUserObj.kycVerified);
                    if (selectedUid !== activeUserObj.uid) selectUserForEdit(activeUserObj);
                    setEditKyc(next);
                  }}
                  className={`h-9 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                    (selectedUid === activeUserObj.uid
                      ? editKyc
                      : activeUserObj.kycVerified)
                      ? 'bg-[#132535] border-[#38BDF8]/40 text-[#38BDF8]'
                      : 'bg-[#1F2128] border-[#2C2F38] text-[#9CA3AF]'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    {(selectedUid === activeUserObj.uid
                      ? editKyc
                      : activeUserObj.kycVerified)
                      ? 'KYC Verified'
                      : 'KYC Unverified'}
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const liveVal = Math.max(
                      0,
                      Number(
                        selectedUid === activeUserObj.uid
                          ? editLiveBal
                          : activeUserObj.liveBalance
                      ) || 0
                    );
                    const demoVal = Math.max(
                      0,
                      Number(
                        selectedUid === activeUserObj.uid
                          ? editDemoBal
                          : activeUserObj.demoBalance
                      ) || 0
                    );
                    const shieldVal = Math.max(
                      0,
                      Math.min(
                        10000,
                        Math.round(
                          Number(
                            selectedUid === activeUserObj.uid
                              ? editShields
                              : activeUserObj.riskFreeShields
                          ) || 0
                        )
                      )
                    );
                    const payload: Partial<FirestoreUserAccount> = {
                      liveBalance: liveVal,
                      demoBalance: demoVal,
                      riskFreeShields: shieldVal,
                      currency:
                        selectedUid === activeUserObj.uid
                          ? editCurrency
                          : activeUserObj.currency,
                      status:
                        selectedUid === activeUserObj.uid
                          ? editStatus
                          : activeUserObj.status,
                      kycVerified:
                        selectedUid === activeUserObj.uid
                          ? editKyc
                          : activeUserObj.kycVerified,
                      tradeControlMode:
                        selectedUid === activeUserObj.uid
                          ? editTradeControl
                          : activeUserObj.tradeControlMode,
                    };
                    runAction(
                      'save-user',
                      () => onUpdateUserAccount(activeUserObj.uid, payload),
                      `Updated ${activeUserObj.displayName}`
                    );
                  }}
                  className="flex-1 h-10 rounded-xl bg-[#00F028] hover:bg-[#00DC25] text-[#051207] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Apply User Settings</span>
                </button>

                {isBootstrappedOwner &&
                  activeUserObj.uid !== currentUserUid &&
                  activeUserObj.uid !== 'local-trader' && (
                    <button
                      type="button"
                      onClick={() => {
                        const makeAdmin = !adminUids.has(activeUserObj.uid);
                        runAction(
                          'role',
                          () =>
                            onToggleAdminRole(
                              activeUserObj.uid,
                              makeAdmin,
                              activeUserObj.displayName
                            ),
                          makeAdmin ? 'Admin role granted' : 'Admin role revoked'
                        );
                      }}
                      className="px-3 h-10 rounded-xl bg-[#22242C] hover:bg-[#2B2E38] text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                    >
                      {adminUids.has(activeUserObj.uid) ? 'Revoke Admin' : 'Make Admin'}
                    </button>
                  )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= 03. MARKET & ASSETS ================= */}
      {activeSection === 'market' && (
        <div className="space-y-3.5">
          <div className="grid grid-cols-2 gap-1.5">
            {assets.map((a) => {
              const ov = assetOverrides[a.id];
              const isSel = activeAsset.id === a.id;
              const isEnabled = ov?.enabled ?? a.enabled ?? true;
              const payout = ov?.payout ?? a.payout;
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => {
                    setFocusedAssetId(a.id);
                    onSelectAssetId(a.id);
                  }}
                  className={`px-2.5 py-2 rounded-xl border text-left flex items-center justify-between gap-1 cursor-pointer transition-colors ${
                    isSel
                      ? 'bg-[#17281C] border-[#2AD365]/60'
                      : 'bg-[#18191E] border-[#252730] hover:border-[#343846]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">{a.name}</div>
                    <div className="text-[10px] text-[#8A8F9A] font-mono-num">
                      {isEnabled ? `${payout}%` : 'Locked'}
                    </div>
                  </div>
                  {!isEnabled && <Lock className="w-3.5 h-3.5 text-[#FF5A65] shrink-0" />}
                </button>
              );
            })}
          </div>

          <div className="p-3.5 rounded-2xl bg-[#18191E] border border-[#262932] space-y-3.5">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#24262E]">
              <div>
                <div className="text-sm font-bold text-white">{activeAsset.name}</div>
                <div className="text-[11px] text-[#8A8F9A] font-mono-num">
                  {activeAsset.symbol} · {activeAsset.category}
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  runAction(
                    'asset-enable',
                    () =>
                      onSaveAssetOverride({
                        ...activeAssetOverride,
                        enabled: !activeAssetOverride.enabled,
                      }),
                    `${activeAsset.name} ${
                      !activeAssetOverride.enabled ? 'enabled' : 'locked'
                    }`
                  )
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  activeAssetOverride.enabled
                    ? 'bg-[#14291A] text-[#2AD365]'
                    : 'bg-[#36171C] text-[#FF5A65]'
                }`}
              >
                {activeAssetOverride.enabled ? 'Enabled' : 'Disabled'}
              </button>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-[#D1D5DB] font-medium">Payout Return</span>
                <span className="font-mono-num font-bold text-[#2AD365]">
                  {activeAssetOverride.payout}%
                </span>
              </div>
              <input
                type="range"
                min={50}
                max={99}
                step={1}
                value={activeAssetOverride.payout}
                onChange={(e) =>
                  onSaveAssetOverride({
                    ...activeAssetOverride,
                    payout: Number(e.target.value),
                  })
                }
                className="w-full accent-[#2AD365] cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-[#D1D5DB] font-medium">Candle Volatility</span>
                <span className="font-mono-num font-bold text-[#38BDF8]">
                  {activeAssetOverride.volatilityMultiplier.toFixed(1)}x
                </span>
              </div>
              <input
                type="range"
                min={0.2}
                max={3.0}
                step={0.1}
                value={activeAssetOverride.volatilityMultiplier}
                onChange={(e) =>
                  onSaveAssetOverride({
                    ...activeAssetOverride,
                    volatilityMultiplier: Number(e.target.value),
                  })
                }
                className="w-full accent-[#38BDF8] cursor-pointer"
              />
            </div>

            <div>
              <div className="text-[11px] text-[#8A8F9A] mb-1.5">
                Live Candle Trend Direction
              </div>
              <div className="grid grid-cols-3 gap-1.5 bg-[#111215] border border-[#252730] rounded-xl p-1">
                {(
                  [
                    { id: 'bullish', label: 'Bullish', icon: TrendingUp },
                    { id: 'neutral', label: 'Neutral', icon: Sliders },
                    { id: 'bearish', label: 'Bearish', icon: TrendingDown },
                  ] as const
                ).map((b) => {
                  const Icon = b.icon;
                  const active = activeAssetOverride.trendBias === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() =>
                        runAction(
                          `bias-${b.id}`,
                          () =>
                            onSaveAssetOverride({
                              ...activeAssetOverride,
                              trendBias: b.id as TrendBias,
                            }),
                          `${activeAsset.name} trend set to ${b.label}`
                        )
                      }
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                        active
                          ? b.id === 'bullish'
                            ? 'bg-[#173621] text-[#2AD365]'
                            : b.id === 'bearish'
                            ? 'bg-[#3A191E] text-[#FF5A65]'
                            : 'bg-[#262830] text-white'
                          : 'text-[#8A8F9A] hover:text-white'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{b.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  onNudgeAssetPrice(activeAsset.id, 'up');
                  showStatus('ok', `${activeAsset.name} surged up`);
                }}
                className="h-10 rounded-xl bg-[#2AD365] hover:bg-[#22BF59] text-[#07140B] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ArrowUp className="w-4 h-4 stroke-[2.5]" />
                <span>Pump Candle</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onNudgeAssetPrice(activeAsset.id, 'down');
                  showStatus('ok', `${activeAsset.name} pushed down`);
                }}
                className="h-10 rounded-xl bg-[#FF5A65] hover:bg-[#FF4653] text-[#0D0E11] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ArrowDown className="w-4 h-4 stroke-[2.5]" />
                <span>Dump Candle</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= 04. CURRENCIES & RATES ================= */}
      {activeSection === 'currencies' && (
        <div className="space-y-3.5">
          {/* Quick All-Currency Exchange Rate Matrix */}
          <div className="p-3.5 rounded-2xl bg-[#18191E] border border-[#262932] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-white">
                  Deposit &amp; Wallet Exchange Rates (per 1 USD)
                </div>
                <div className="text-[10.5px] text-[#8A8F9A]">
                  Applies live to Deposit checkout, bKash/Nagad BDT conversion &amp; account switching
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(['BDT', 'USD', 'USDT', 'EUR'] as AccountCurrency[]).map((code) => {
                const cfg = currencyConfigs[code];
                return (
                  <div
                    key={`matrix-${code}`}
                    className="p-2.5 rounded-xl bg-[#111215] border border-[#252832] space-y-1"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-white">
                        {cfg?.symbol ?? code} {code}
                      </span>
                      <span
                        className={`text-[9.5px] font-bold ${
                          cfg?.enabled ? 'text-[#2AD365]' : 'text-[#FF5A65]'
                        }`}
                      >
                        {cfg?.enabled ? 'Active' : 'Off'}
                      </span>
                    </div>
                    <input
                      type="number"
                      min={0.0001}
                      max={100000}
                      step="any"
                      value={rateDrafts[code]}
                      onChange={(e) => {
                        const val = e.target.value;
                        setRateDrafts((prev) => ({ ...prev, [code]: val }));
                        if (focusedCcy === code) setCcyRateDraft(val);
                      }}
                      className="w-full h-8 px-2 rounded-lg bg-[#181A20] border border-[#2C303A] text-xs font-bold font-mono-num text-[#00F028] focus:outline-none focus:border-[#2AD365]"
                    />
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              disabled={busyKey === 'save-all-ccy-rates'}
              onClick={() => {
                const codes: AccountCurrency[] = ['BDT', 'USD', 'USDT', 'EUR'];
                const snapshotRates = { ...rateDrafts };
                const validated: Array<{ cfg: CurrencyConfig; rate: number }> = [];
                for (const code of codes) {
                  const raw = Number(String(snapshotRates[code] ?? '').trim());
                  if (!Number.isFinite(raw) || raw <= 0 || raw > 100000) {
                    showStatus('err', `Enter a valid ${code} rate between 0.0001 and 100000`);
                    return;
                  }
                  validated.push({
                    cfg: currencyConfigs[code],
                    rate: Math.max(0.0001, Math.min(100000, Number(raw.toFixed(6)))),
                  });
                }
                runAction(
                  'save-all-ccy-rates',
                  async () => {
                    for (const item of validated) {
                      await onSaveCurrencyConfig({
                        ...item.cfg,
                        ratePerUsd: item.rate,
                      });
                    }
                  },
                  'All currency exchange rates updated'
                );
              }}
              className="w-full h-9 rounded-xl bg-[#1F2C22] hover:bg-[#26382A] border border-[#2AD365]/40 text-[#2AD365] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>
                {busyKey === 'save-all-ccy-rates'
                  ? 'Saving All Rates...'
                  : 'Save All Currency Rates'}
              </span>
            </button>
          </div>

          {/* Currency Tabs */}
          <div className="grid grid-cols-4 gap-1.5 bg-[#101114] border border-[#24262E] rounded-xl p-1">
            {(['BDT', 'USD', 'USDT', 'EUR'] as AccountCurrency[]).map((code) => {
              const cfg = currencyConfigs[code];
              const active = focusedCcy === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => setFocusedCcy(code)}
                  className={`py-2 px-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#262830] text-white'
                      : 'text-[#8A8F9A] hover:text-white'
                  }`}
                >
                  <span>{cfg?.symbol ?? code}</span>
                  <span>{code}</span>
                  {!cfg?.enabled && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#FF5A65]" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="p-3.5 rounded-2xl bg-[#18191E] border border-[#262932] space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[#24262E]">
              <div>
                <div className="text-sm font-bold text-white">
                  {ccyDraft.code} · {ccyDraft.name}
                </div>
                <div className="text-[11px] text-[#8A8F9A] font-mono-num">
                  1 USD = {ccyRateDraft || ccyDraft.ratePerUsd} {ccyDraft.code}
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setCcyDraft((prev) => ({ ...prev, enabled: !prev.enabled }))
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  ccyDraft.enabled
                    ? 'bg-[#14291A] text-[#2AD365]'
                    : 'bg-[#36171C] text-[#FF5A65]'
                }`}
              >
                {ccyDraft.enabled ? 'Active' : 'Disabled'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10.5px] text-[#8A8F9A] mb-1">
                  Display Name
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={ccyDraft.name}
                  onChange={(e) => setCcyDraft((p) => ({ ...p, name: e.target.value }))}
                  className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs font-semibold text-white focus:outline-none focus:border-[#2AD365]"
                />
              </div>
              <div>
                <label className="block text-[10.5px] text-[#8A8F9A] mb-1">
                  Rate per 1 USD
                </label>
                <input
                  type="number"
                  min={0.0001}
                  max={100000}
                  step="any"
                  value={ccyRateDraft}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCcyRateDraft(val);
                    setRateDrafts((prev) => ({ ...prev, [ccyDraft.code]: val }));
                    const num = Number(val);
                    if (Number.isFinite(num) && num > 0) {
                      setCcyDraft((p) => ({ ...p, ratePerUsd: num }));
                    }
                  }}
                  className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs font-bold font-mono-num text-[#00F028] focus:outline-none focus:border-[#2AD365]"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10.5px] text-[#8A8F9A] mb-1">Symbol</label>
                <input
                  type="text"
                  maxLength={8}
                  value={ccyDraft.symbol}
                  onChange={(e) => setCcyDraft((p) => ({ ...p, symbol: e.target.value }))}
                  className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs font-bold text-white focus:outline-none focus:border-[#2AD365]"
                />
              </div>
              <div>
                <label className="block text-[10.5px] text-[#8A8F9A] mb-1">
                  Right Badge
                </label>
                <input
                  type="text"
                  maxLength={8}
                  value={ccyDraft.rightText}
                  onChange={(e) => setCcyDraft((p) => ({ ...p, rightText: e.target.value }))}
                  className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs font-bold text-white focus:outline-none focus:border-[#2AD365]"
                />
              </div>
              <div>
                <label className="block text-[10.5px] text-[#8A8F9A] mb-1">
                  Auto Bonus %
                </label>
                <input
                  type="number"
                  min={0}
                  max={300}
                  value={ccyDraft.depositBonusPercent}
                  onChange={(e) =>
                    setCcyDraft((p) => ({
                      ...p,
                      depositBonusPercent: Math.max(
                        0,
                        Math.min(300, Number(e.target.value) || 0)
                      ),
                    }))
                  }
                  className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs font-bold font-mono-num text-[#38BDF8] focus:outline-none focus:border-[#2AD365]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10.5px] text-[#8A8F9A] mb-1">
                  Min Deposit ({ccyDraft.code})
                </label>
                <input
                  type="number"
                  min={0}
                  value={ccyDraft.minDeposit}
                  onChange={(e) =>
                    setCcyDraft((p) => ({
                      ...p,
                      minDeposit: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs font-bold font-mono-num text-white focus:outline-none focus:border-[#2AD365]"
                />
              </div>
              <div>
                <label className="block text-[10.5px] text-[#8A8F9A] mb-1">
                  Max Deposit ({ccyDraft.code})
                </label>
                <input
                  type="number"
                  min={0}
                  value={ccyDraft.maxDeposit}
                  onChange={(e) =>
                    setCcyDraft((p) => ({
                      ...p,
                      maxDeposit: Math.max(p.minDeposit, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs font-bold font-mono-num text-white focus:outline-none focus:border-[#2AD365]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10.5px] text-[#8A8F9A] mb-1">
                  Min Withdraw ({ccyDraft.code})
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={wdMinDrafts[ccyDraft.code]}
                  onChange={(e) => {
                    const val = e.target.value;
                    setWdMinDrafts((p) => ({ ...p, [ccyDraft.code]: val }));
                    const num = Number(val);
                    if (Number.isFinite(num) && num >= 0) {
                      setCcyDraft((p) => ({ ...p, minWithdraw: num }));
                    }
                  }}
                  className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs font-bold font-mono-num text-white focus:outline-none focus:border-[#2AD365]"
                />
              </div>
              <div>
                <label className="block text-[10.5px] text-[#8A8F9A] mb-1">
                  Max Withdraw ({ccyDraft.code})
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={wdMaxDrafts[ccyDraft.code]}
                  onChange={(e) => {
                    const val = e.target.value;
                    setWdMaxDrafts((p) => ({ ...p, [ccyDraft.code]: val }));
                    const num = Number(val);
                    if (Number.isFinite(num) && num >= 0) {
                      setCcyDraft((p) => ({ ...p, maxWithdraw: num }));
                    }
                  }}
                  className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs font-bold font-mono-num text-white focus:outline-none focus:border-[#2AD365]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10.5px] text-[#8A8F9A] mb-1">
                Default Demo Refill ({ccyDraft.code})
              </label>
              <input
                type="number"
                min={0}
                value={ccyDraft.defaultDemoBalance}
                onChange={(e) =>
                  setCcyDraft((p) => ({
                    ...p,
                    defaultDemoBalance: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs font-bold font-mono-num text-white focus:outline-none focus:border-[#2AD365]"
              />
            </div>

            <div>
              <label className="block text-[10.5px] text-[#8A8F9A] mb-1">
                4 Quick Deposit Presets (comma-separated)
              </label>
              <input
                type="text"
                value={depositPresetsDraft}
                onChange={(e) => setDepositPresetsDraft(e.target.value)}
                placeholder="2400, 3600, 12000, 20000"
                className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs font-mono-num text-white focus:outline-none focus:border-[#2AD365]"
              />
            </div>

            <div>
              <label className="block text-[10.5px] text-[#8A8F9A] mb-1">
                4 Quick Withdraw Presets (comma-separated)
              </label>
              <input
                type="text"
                value={withdrawPresetsDraft}
                onChange={(e) => {
                  const val = e.target.value;
                  setWithdrawPresetsDraft(val);
                  setWdPresetsDrafts((p) => ({ ...p, [ccyDraft.code]: val }));
                }}
                placeholder="1500, 3600, 10000, 20000"
                className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs font-mono-num text-white focus:outline-none focus:border-[#2AD365]"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                const parsedRate = Number(ccyRateDraft.trim());
                if (!Number.isFinite(parsedRate) || parsedRate <= 0 || parsedRate > 100000) {
                  showStatus('err', 'Rate per 1 USD must be between 0.0001 and 100000');
                  return;
                }
                const parsedMinWd = Number(String(wdMinDrafts[ccyDraft.code] ?? '').trim());
                const parsedMaxWd = Number(String(wdMaxDrafts[ccyDraft.code] ?? '').trim());
                if (
                  !Number.isFinite(parsedMinWd) ||
                  parsedMinWd < 0 ||
                  parsedMinWd > 100000000
                ) {
                  showStatus('err', 'Min Withdraw must be between 0 and 100,000,000');
                  return;
                }
                if (
                  !Number.isFinite(parsedMaxWd) ||
                  parsedMaxWd < parsedMinWd ||
                  parsedMaxWd > 100000000
                ) {
                  showStatus('err', 'Max Withdraw must be >= Min Withdraw');
                  return;
                }
                const nextCfg: CurrencyConfig = {
                  ...ccyDraft,
                  ratePerUsd: Math.max(0.0001, Math.min(100000, Number(parsedRate.toFixed(6)))),
                  name: ccyDraft.name.trim() || ccyDraft.code,
                  symbol: ccyDraft.symbol.trim() || ccyDraft.code,
                  rightText: ccyDraft.rightText.trim() || ccyDraft.code,
                  maxDeposit: Math.max(ccyDraft.minDeposit, ccyDraft.maxDeposit),
                  minWithdraw: parsedMinWd,
                  maxWithdraw: parsedMaxWd,
                  quickDepositPresets: parsePresets4(
                    depositPresetsDraft,
                    ccyDraft.quickDepositPresets
                  ),
                  quickWithdrawPresets: parsePresets4(
                    withdrawPresetsDraft,
                    ccyDraft.quickWithdrawPresets
                  ),
                };
                runAction(
                  `save-ccy-${nextCfg.code}`,
                  () => onSaveCurrencyConfig(nextCfg),
                  `${nextCfg.code} currency configuration saved`
                );
              }}
              className="w-full h-10 rounded-xl bg-[#00F028] hover:bg-[#00DC25] text-[#051207] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save {ccyDraft.code} Settings</span>
            </button>
          </div>
        </div>
      )}

      {/* ================= 05. DEPOSIT & WITHDRAW CONTROL ================= */}
      {activeSection === 'payments' && (
        <div className="space-y-3.5">
          {/* Sub-navigation */}
          <div className="grid grid-cols-5 gap-1 bg-[#101114] border border-[#24262E] rounded-xl p-1 text-[10.5px] font-semibold">
            {(
              [
                { id: 'gateways', label: 'Gateways' },
                { id: 'withdraw', label: 'Withdraw' },
                { id: 'rates', label: 'Rates' },
                { id: 'promos', label: 'Promos' },
                {
                  id: 'requests',
                  label: pendingTxCount > 0 ? `Req (${pendingTxCount})` : 'Requests',
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPaySubTab(tab.id)}
                className={`py-1.5 rounded-lg cursor-pointer whitespace-nowrap px-1 truncate ${
                  paySubTab === tab.id
                    ? 'bg-[#262830] text-white'
                    : tab.id === 'requests' && pendingTxCount > 0
                    ? 'text-[#F59E0B] hover:text-white'
                    : 'text-[#8A8F9A] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* 5A: PAYMENT GATEWAYS EDITOR */}
          {paySubTab === 'gateways' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pr-0.5">
                {paymentMethods.map((m) => {
                  const isSel = methodDraft?.id === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setFocusedMethodId(m.id)}
                      className={`px-2.5 py-2 rounded-xl border text-left flex items-center gap-2 cursor-pointer transition-colors ${
                        isSel
                          ? 'bg-[#17281C] border-[#2AD365]/60'
                          : 'bg-[#18191E] border-[#252730] hover:border-[#343846]'
                      }`}
                    >
                      <PaymentMethodBadge id={m.id} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="text-[11.5px] font-bold text-white truncate">
                          {m.name}
                        </div>
                        <div
                          className={`text-[10px] font-mono-num flex items-center gap-1.5 truncate ${
                            m.enabled ? 'text-[#2AD365]' : 'text-[#FF5A65]'
                          }`}
                        >
                          <span>{m.enabled ? `${m.feePercent}% fee` : 'Disabled'}</span>
                          {(m.agentAccounts?.length ?? 1) > 1 && (
                            <span className="text-[9px] font-bold text-[#00F028]">
                              · {m.agentAccounts!.length} nos
                            </span>
                          )}
                          {isCryptoQrEligible(m) && m.qrCodeUrl && (
                            <span className="text-[9px] font-bold text-[#38BDF8]">· QR</span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {methodDraft && (
                <div className="p-3.5 rounded-2xl bg-[#18191E] border border-[#262932] space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#24262E]">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <PaymentMethodBadge id={methodDraft.id} size="sm" />
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate">
                          {methodDraft.name}
                        </div>
                        <div className="text-[10.5px] text-[#8A8F9A] font-mono-num">
                          ID: {methodDraft.id}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setMethodDraft((prev) => ({ ...prev, enabled: !prev.enabled }))
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer shrink-0 ${
                        methodDraft.enabled
                          ? 'bg-[#14291A] text-[#2AD365]'
                          : 'bg-[#36171C] text-[#FF5A65]'
                      }`}
                    >
                      {methodDraft.enabled ? 'Enabled' : 'Disabled'}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10.5px] text-[#8A8F9A] mb-1">
                        Method Name
                      </label>
                      <input
                        type="text"
                        maxLength={48}
                        value={methodDraft.name}
                        onChange={(e) =>
                          setMethodDraft((p) => ({ ...p, name: e.target.value }))
                        }
                        className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs font-semibold text-white focus:outline-none focus:border-[#2AD365]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10.5px] text-[#8A8F9A] mb-1">
                        Arrival Timing
                      </label>
                      <input
                        type="text"
                        maxLength={48}
                        value={methodDraft.timing}
                        onChange={(e) =>
                          setMethodDraft((p) => ({ ...p, timing: e.target.value }))
                        }
                        className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs text-white focus:outline-none focus:border-[#2AD365]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10.5px] text-[#8A8F9A] mb-1">
                        Min (BDT base)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={methodDraft.minBdt}
                        onChange={(e) =>
                          setMethodDraft((p) => ({
                            ...p,
                            minBdt: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs font-bold font-mono-num text-white focus:outline-none focus:border-[#2AD365]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10.5px] text-[#8A8F9A] mb-1">
                        Max (BDT base)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={methodDraft.maxBdt}
                        onChange={(e) =>
                          setMethodDraft((p) => ({
                            ...p,
                            maxBdt: Math.max(p.minBdt, Number(e.target.value) || 0),
                          }))
                        }
                        className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs font-bold font-mono-num text-white focus:outline-none focus:border-[#2AD365]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10.5px] text-[#8A8F9A] mb-1">
                        Fee %
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={50}
                        step={0.5}
                        value={methodDraft.feePercent}
                        onChange={(e) =>
                          setMethodDraft((p) => ({
                            ...p,
                            feePercent: Math.max(0, Math.min(50, Number(e.target.value) || 0)),
                          }))
                        }
                        className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs font-bold font-mono-num text-[#38BDF8] focus:outline-none focus:border-[#2AD365]"
                      />
                    </div>
                  </div>

                  {(() => {
                    const liveBdtRate = Math.max(0.0001, currencyConfigs.BDT?.ratePerUsd ?? 120);
                    const safeBaseMinBdt = Math.max(0, methodDraft.minBdt || 0);
                    const autoFor = (code: AccountCurrency) => {
                      const cfg = currencyConfigs[code];
                      return cfg ? convertBdtToCurrency(safeBaseMinBdt, cfg, liveBdtRate) : safeBaseMinBdt;
                    };
                    const effFor = (code: AccountCurrency) => {
                      const customVal = Number(gwMinCurrencyDrafts[code]);
                      return Number.isFinite(customVal) && customVal > 0 ? customVal : autoFor(code);
                    };
                    const hasAnyOverride = (['BDT', 'USD', 'USDT', 'EUR'] as AccountCurrency[]).some(
                      (c) => {
                        const n = Number(gwMinCurrencyDrafts[c]);
                        return Number.isFinite(n) && n > 0;
                      }
                    );

                    return (
                      <div className="p-2.5 rounded-xl bg-[#121317] border border-[#232630] space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10.5px] font-semibold text-[#D1D5DB]">
                            Per-Currency Min Deposit (Optional Override)
                          </span>
                          {hasAnyOverride && (
                            <button
                              type="button"
                              onClick={() => {
                                setGwMinCurrencyDrafts({ BDT: '', USD: '', USDT: '', EUR: '' });
                                setMethodDraft((p) => ({ ...p, minByCurrency: undefined }));
                              }}
                              className="text-[10px] font-bold text-[#38BDF8] hover:underline cursor-pointer"
                            >
                              Reset Auto
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-4 gap-1.5">
                          {(['BDT', 'USD', 'USDT', 'EUR'] as AccountCurrency[]).map((code) => {
                            const cfg = currencyConfigs[code];
                            const autoVal = autoFor(code);
                            return (
                              <div key={`gw-min-${code}`}>
                                <label className="block text-[9.5px] text-[#8A8F9A] mb-0.5 font-semibold">
                                  {code} ({cfg?.symbol ?? code})
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  step="any"
                                  value={gwMinCurrencyDrafts[code]}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setGwMinCurrencyDrafts((prev) => ({ ...prev, [code]: val }));
                                    const num = Number(val);
                                    setMethodDraft((prev) => {
                                      const nextMap = { ...(prev.minByCurrency ?? {}) };
                                      if (Number.isFinite(num) && num > 0) {
                                        nextMap[code] = num;
                                      } else {
                                        delete nextMap[code];
                                      }
                                      return {
                                        ...prev,
                                        minByCurrency:
                                          Object.keys(nextMap).length > 0 ? nextMap : undefined,
                                      };
                                    });
                                  }}
                                  placeholder={String(autoVal)}
                                  className="w-full h-8 px-2 rounded-lg bg-[#181A20] border border-[#2A2D36] text-[11px] font-bold font-mono-num text-[#00F028] placeholder-[#5C6270] focus:outline-none focus:border-[#2AD365]"
                                />
                              </div>
                            );
                          })}
                        </div>

                        <div className="text-[10px] text-[#8E95A4] font-mono-num leading-snug">
                          Live Min: ৳{effFor('BDT').toLocaleString()} · ${effFor('USD')} · ₮{effFor('USDT')} · €{effFor('EUR')} (blank = auto from BDT base)
                        </div>
                      </div>
                    );
                  })()}

                  <div>
                    <label className="block text-[10.5px] text-[#8A8F9A] mb-1">
                      Merchant Label
                    </label>
                    <input
                      type="text"
                      maxLength={60}
                      value={methodDraft.agentLabel}
                      onChange={(e) =>
                        setMethodDraft((p) => ({ ...p, agentLabel: e.target.value }))
                      }
                      className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs text-white focus:outline-none focus:border-[#2AD365]"
                    />
                  </div>

                  {(() => {
                    const accountsList =
                      Array.isArray(methodDraft.agentAccounts) && methodDraft.agentAccounts.length > 0
                        ? methodDraft.agentAccounts
                        : [methodDraft.agentAccount];
                    const isMfs = methodDraft.id === 'bkash' || methodDraft.id === 'nagad';

                    const buildCurrencyOverrideMap = ():
                      | Partial<Record<AccountCurrency, number>>
                      | undefined => {
                      const out: Partial<Record<AccountCurrency, number>> = {};
                      (['BDT', 'USD', 'USDT', 'EUR'] as AccountCurrency[]).forEach((c) => {
                        const val = Number(gwMinCurrencyDrafts[c]);
                        if (Number.isFinite(val) && val > 0) out[c] = val;
                      });
                      return Object.keys(out).length > 0 ? out : undefined;
                    };

                    const handleAddAccount = () => {
                      const trimmed = newAgentNumberDraft.trim().slice(0, 120);
                      if (!trimmed) {
                        showStatus('err', 'Enter a number or wallet address to add.');
                        return;
                      }
                      if (accountsList.length >= 50) {
                        showStatus('err', 'Maximum 50 numbers allowed per gateway.');
                        return;
                      }
                      if (accountsList.some((a) => a.trim() === trimmed)) {
                        showStatus('err', 'This number is already added.');
                        return;
                      }
                      const baseList = accountsList.filter(
                        (a) => a.trim().length > 0 && a.trim() !== 'Not set' && a.trim() !== 'N/A'
                      );
                      const nextAccounts = [...baseList, trimmed];
                      const nextMethod: PaymentMethodConfig = {
                        ...methodDraft,
                        name: methodDraft.name.trim() || methodDraft.id,
                        timing: methodDraft.timing.trim() || '1 — 5 minutes',
                        maxBdt: Math.max(methodDraft.minBdt, methodDraft.maxBdt),
                        minByCurrency: buildCurrencyOverrideMap(),
                        agentLabel: methodDraft.agentLabel.trim() || 'Merchant Account',
                        agentAccount: nextAccounts[0],
                        agentAccounts: nextAccounts,
                      };
                      setMethodDraft(nextMethod);
                      setNewAgentNumberDraft('');
                      runAction(
                        `add-gw-num-${nextMethod.id}`,
                        () => onSavePaymentMethod(nextMethod),
                        `Added ${trimmed} to ${nextMethod.name}`
                      );
                    };

                    return (
                      <div className="p-3 rounded-xl bg-[#121317] border border-[#262A34] space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-white">
                            {isMfs
                              ? `${methodDraft.name} Numbers`
                              : 'Merchant Numbers / Wallet Addresses'}
                          </span>
                          <span className="text-[10px] font-mono-num px-2 py-0.5 rounded-md bg-[#1D2028] text-[#00F028] font-bold">
                            {accountsList.length} active
                          </span>
                        </div>

                        <div className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
                          {accountsList.map((acct, idx) => (
                            <div key={`acct-row-${idx}`} className="flex items-center gap-1.5">
                              <span className="px-1.5 h-8 rounded-lg bg-[#1A1C22] border border-[#2A2D36] text-[10px] font-mono-num font-bold text-[#8A8F9A] flex items-center justify-center shrink-0">
                                #{idx + 1}
                              </span>
                              <input
                                type="text"
                                maxLength={120}
                                value={acct}
                                onChange={(e) => {
                                  const nextVal = e.target.value;
                                  setMethodDraft((prev) => {
                                    const curr =
                                      Array.isArray(prev.agentAccounts) &&
                                      prev.agentAccounts.length > 0
                                        ? [...prev.agentAccounts]
                                        : [prev.agentAccount];
                                    curr[idx] = nextVal;
                                    return {
                                      ...prev,
                                      agentAccount: curr[0] || '',
                                      agentAccounts: curr,
                                    };
                                  });
                                }}
                                className="flex-1 min-w-0 h-8 px-2.5 rounded-lg bg-[#111215] border border-[#2A2D36] text-xs font-mono-num font-bold text-[#00F028] focus:outline-none focus:border-[#2AD365]"
                              />
                              {accountsList.length > 1 && (
                                <button
                                  type="button"
                                  aria-label={`Remove number ${idx + 1}`}
                                  onClick={() => {
                                    const remaining = accountsList
                                      .filter((_, i) => i !== idx)
                                      .map((s) => s.trim())
                                      .filter(Boolean);
                                    const safeAccounts =
                                      remaining.length > 0 ? remaining : ['Not set'];
                                    const nextMethod: PaymentMethodConfig = {
                                      ...methodDraft,
                                      name: methodDraft.name.trim() || methodDraft.id,
                                      timing: methodDraft.timing.trim() || '1 — 5 minutes',
                                      maxBdt: Math.max(methodDraft.minBdt, methodDraft.maxBdt),
                                      minByCurrency: buildCurrencyOverrideMap(),
                                      agentLabel:
                                        methodDraft.agentLabel.trim() || 'Merchant Account',
                                      agentAccount: safeAccounts[0],
                                      agentAccounts: safeAccounts,
                                    };
                                    setMethodDraft(nextMethod);
                                    runAction(
                                      `del-gw-num-${nextMethod.id}`,
                                      () => onSavePaymentMethod(nextMethod),
                                      `Number removed from ${nextMethod.name}`
                                    );
                                  }}
                                  className="w-8 h-8 rounded-lg bg-[#2D171B] hover:bg-[#3A1E24] text-[#FF7A85] flex items-center justify-center cursor-pointer shrink-0"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>

                        <div className="flex items-center gap-1.5 pt-1 border-t border-[#22252F]">
                          <input
                            type="text"
                            maxLength={120}
                            value={newAgentNumberDraft}
                            onChange={(e) => setNewAgentNumberDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddAccount();
                              }
                            }}
                            placeholder={
                              isMfs
                                ? `Add new ${methodDraft.name} number (e.g. 017XX-XXXXXX)`
                                : 'Add another wallet / address'
                            }
                            className="flex-1 min-w-0 h-9 px-2.5 rounded-xl bg-[#181A20] border border-[#2E323D] text-xs font-mono-num text-white placeholder-[#5C6270] focus:outline-none focus:border-[#00F028]"
                          />
                          <button
                            type="button"
                            disabled={busyKey === `add-gw-num-${methodDraft.id}`}
                            onClick={handleAddAccount}
                            className="h-9 px-3 rounded-xl bg-[#14291A] hover:bg-[#1A3722] border border-[#2AD365]/40 text-[#00F028] text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-50"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add</span>
                          </button>
                        </div>
                      </div>
                    );
                  })()}

                  {isCryptoQrEligible(methodDraft) && (
                    <div className="p-3 rounded-xl bg-[#121317] border border-[#262A34] space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-white">
                          <QrCode className="w-3.5 h-3.5 text-[#38BDF8]" />
                          <span>Payment QR Code (User Checkout)</span>
                        </div>
                        {methodDraft.qrCodeUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              const cleared: PaymentMethodConfig = {
                                ...methodDraft,
                                qrCodeUrl: undefined,
                              };
                              setMethodDraft(cleared);
                              runAction(
                                `qr-clear-${cleared.id}`,
                                () => onSavePaymentMethod(cleared),
                                `${cleared.name} QR code removed`
                              );
                            }}
                            className="px-2 py-1 rounded-lg bg-[#2D171B] hover:bg-[#3A1E24] text-[10.5px] font-semibold text-[#FF8A93] flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Remove</span>
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="w-20 h-20 rounded-xl border border-[#2D313D] bg-[#181A20] flex items-center justify-center overflow-hidden shrink-0">
                          {methodDraft.qrCodeUrl ? (
                            <div className="w-full h-full bg-white p-1 flex items-center justify-center">
                              <img
                                src={methodDraft.qrCodeUrl}
                                alt={`${methodDraft.name} QR preview`}
                                className="w-full h-full object-contain block"
                              />
                            </div>
                          ) : (
                            <QrCode className="w-7 h-7 text-[#4B5160]" />
                          )}
                        </div>

                        <div className="flex-1 min-w-0 space-y-2">
                          <input
                            ref={qrFileInputRef}
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (!file) return;
                              const targetMethod = methodDraft;
                              runAction(
                                `qr-upload-${targetMethod.id}`,
                                async () => {
                                  const encodedQr = await compressQrImageFile(file);
                                  const nextWithQr: PaymentMethodConfig = {
                                    ...targetMethod,
                                    name: targetMethod.name.trim() || targetMethod.id,
                                    timing: targetMethod.timing.trim() || '1 — 5 minutes',
                                    maxBdt: Math.max(targetMethod.minBdt, targetMethod.maxBdt),
                                    agentLabel: targetMethod.agentLabel.trim() || 'Merchant Account',
                                    agentAccount: targetMethod.agentAccount.trim() || 'Not set',
                                    qrCodeUrl: encodedQr,
                                  };
                                  setMethodDraft(nextWithQr);
                                  await onSavePaymentMethod(nextWithQr);
                                },
                                `${targetMethod.name} QR code uploaded & published`
                              );
                            }}
                          />
                          <button
                            type="button"
                            disabled={busyKey === `qr-upload-${methodDraft.id}`}
                            onClick={() => qrFileInputRef.current?.click()}
                            className="w-full h-9 px-3 rounded-xl bg-[#1F2430] hover:bg-[#272D3C] border border-[#323846] text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <Upload className="w-3.5 h-3.5 text-[#38BDF8]" />
                            <span>
                              {methodDraft.qrCodeUrl ? 'Change QR Image' : 'Upload QR Image'}
                            </span>
                          </button>
                          <p className="text-[10px] text-[#8A8F9A] leading-snug">
                            Auto-published to deposit checkout for all users.
                          </p>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] text-[#8A8F9A] mb-1">
                          Or paste HTTPS QR Image URL
                        </label>
                        <input
                          type="url"
                          value={
                            methodDraft.qrCodeUrl?.startsWith('data:image/')
                              ? ''
                              : methodDraft.qrCodeUrl ?? ''
                          }
                          onChange={(e) =>
                            setMethodDraft((p) => ({
                              ...p,
                              qrCodeUrl: e.target.value.trim() || undefined,
                            }))
                          }
                          placeholder="https://example.com/usdt-qr.png"
                          className="w-full h-8 px-2.5 rounded-lg bg-[#18191E] border border-[#2A2D36] text-[11px] font-mono-num text-white placeholder-[#5C616E] focus:outline-none focus:border-[#38BDF8]"
                        />
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      const draftList = (
                        Array.isArray(methodDraft.agentAccounts) &&
                        methodDraft.agentAccounts.length > 0
                          ? methodDraft.agentAccounts
                          : [methodDraft.agentAccount]
                      )
                        .map((s) => s.trim().slice(0, 120))
                        .filter(Boolean);
                      const pendingAdd = newAgentNumberDraft.trim().slice(0, 120);
                      if (pendingAdd && !draftList.includes(pendingAdd) && draftList.length < 50) {
                        draftList.push(pendingAdd);
                        setNewAgentNumberDraft('');
                      }
                      const finalAccounts = draftList.length > 0 ? draftList : ['Not set'];
                      const nextMinMap: Partial<Record<AccountCurrency, number>> = {};
                      (['BDT', 'USD', 'USDT', 'EUR'] as AccountCurrency[]).forEach((c) => {
                        const val = Number(gwMinCurrencyDrafts[c]);
                        if (Number.isFinite(val) && val > 0) nextMinMap[c] = val;
                      });

                      const nextMethod: PaymentMethodConfig = {
                        ...methodDraft,
                        name: methodDraft.name.trim() || methodDraft.id,
                        timing: methodDraft.timing.trim() || '1 — 5 minutes',
                        maxBdt: Math.max(methodDraft.minBdt, methodDraft.maxBdt),
                        minByCurrency:
                          Object.keys(nextMinMap).length > 0 ? nextMinMap : undefined,
                        agentLabel: methodDraft.agentLabel.trim() || 'Merchant Account',
                        agentAccount: finalAccounts[0],
                        agentAccounts: finalAccounts,
                      };
                      runAction(
                        `save-gw-${nextMethod.id}`,
                        () => onSavePaymentMethod(nextMethod),
                        `${nextMethod.name} updated`
                      );
                    }}
                    className="w-full h-10 rounded-xl bg-[#00F028] hover:bg-[#00DC25] text-[#051207] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save {methodDraft.name} Gateway</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 5B: FULL WITHDRAWAL LIMITS & GATEWAY CONTROL CENTER */}
          {paySubTab === 'withdraw' && (
            <div className="space-y-3.5">
              {/* Global Withdrawals Switch */}
              <div className="p-3.5 rounded-2xl bg-[#18191E] border border-[#262932] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Wallet className="w-3.5 h-3.5 text-[#00F028]" />
                    <span>Global Withdrawals</span>
                  </div>
                  <p className="text-[11px] text-[#8A8F9A] mt-0.5 leading-snug">
                    Wallet ID starts with <span className="font-mono-num text-white">00</span>. Set currency &amp; gateway min/max limits below.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    runAction(
                      'wd-global-toggle',
                      () =>
                        onSavePlatformConfig({
                          ...platformConfig,
                          withdrawalsEnabled: !platformConfig.withdrawalsEnabled,
                        }),
                      `Withdrawals ${!platformConfig.withdrawalsEnabled ? 'enabled' : 'paused'}`
                    )
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer shrink-0 ${
                    platformConfig.withdrawalsEnabled
                      ? 'bg-[#14291A] text-[#2AD365]'
                      : 'bg-[#36171C] text-[#FF5A65]'
                  }`}
                >
                  {platformConfig.withdrawalsEnabled ? 'Enabled' : 'Paused'}
                </button>
              </div>

              {/* Currency-wise Min / Max Withdraw Limits & Quick Presets */}
              <div className="space-y-2.5">
                <div className="px-1 flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#8A8F9A]">
                    Currency Min &amp; Max Withdraw Limits
                  </span>
                  <span className="text-[10px] text-[#6B707B]">Default per account</span>
                </div>

                {(['BDT', 'USD', 'USDT', 'EUR'] as AccountCurrency[]).map((code) => {
                  const cfg = currencyConfigs[code];
                  const minNum = Number(wdMinDrafts[code]);
                  const maxNum = Number(wdMaxDrafts[code]);
                  const safePreviewMin = Number.isFinite(minNum) && minNum >= 0 ? minNum : cfg.minWithdraw;
                  const safePreviewMax =
                    Number.isFinite(maxNum) && maxNum >= safePreviewMin ? maxNum : Math.max(safePreviewMin, cfg.maxWithdraw);

                  return (
                    <div
                      key={`wd-ccy-${code}`}
                      className="p-3.5 rounded-2xl bg-[#18191E] border border-[#262932] space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-7 h-7 rounded-lg bg-[#121317] border border-[#2A2D36] flex items-center justify-center text-xs font-bold text-[#00F028] shrink-0">
                            {cfg.symbol}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">
                              {code} · {cfg.name}
                            </div>
                            <div className="text-[10.5px] text-[#8A8F9A] font-mono-num">
                              Range: {cfg.symbol}
                              {safePreviewMin.toLocaleString()} — {cfg.symbol}
                              {safePreviewMax.toLocaleString()}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={busyKey === `save-wd-ccy-${code}`}
                          onClick={() => {
                            const parsedMin = Number(String(wdMinDrafts[code] ?? '').trim());
                            const parsedMax = Number(String(wdMaxDrafts[code] ?? '').trim());
                            if (!Number.isFinite(parsedMin) || parsedMin < 0 || parsedMin > 100000000) {
                              showStatus('err', `${code} Min Withdraw must be between 0 and 100,000,000`);
                              return;
                            }
                            if (
                              !Number.isFinite(parsedMax) ||
                              parsedMax < parsedMin ||
                              parsedMax > 100000000
                            ) {
                              showStatus('err', `${code} Max Withdraw must be >= Min Withdraw`);
                              return;
                            }
                            const nextPresets = parsePresets4(
                              wdPresetsDrafts[code],
                              cfg.quickWithdrawPresets
                            );
                            const nextCfg: CurrencyConfig = {
                              ...cfg,
                              minWithdraw: parsedMin,
                              maxWithdraw: parsedMax,
                              quickWithdrawPresets: nextPresets,
                            };
                            runAction(
                              `save-wd-ccy-${code}`,
                              () => onSaveCurrencyConfig(nextCfg),
                              `${code} withdraw limits updated`
                            );
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#22252E] hover:bg-[#2C303C] text-[11px] font-bold text-white cursor-pointer shrink-0 disabled:opacity-50"
                        >
                          {busyKey === `save-wd-ccy-${code}` ? 'Saving...' : 'Save'}
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] text-[#8A8F9A] mb-1">
                            Min Withdraw ({code})
                          </label>
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={wdMinDrafts[code]}
                            onChange={(e) => {
                              const val = e.target.value;
                              setWdMinDrafts((p) => ({ ...p, [code]: val }));
                              if (focusedCcy === code) {
                                const n = Number(val);
                                if (Number.isFinite(n) && n >= 0) {
                                  setCcyDraft((p) => ({ ...p, minWithdraw: n }));
                                }
                              }
                            }}
                            className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs font-bold font-mono-num text-[#00F028] focus:outline-none focus:border-[#2AD365]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-[#8A8F9A] mb-1">
                            Max Withdraw ({code})
                          </label>
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={wdMaxDrafts[code]}
                            onChange={(e) => {
                              const val = e.target.value;
                              setWdMaxDrafts((p) => ({ ...p, [code]: val }));
                              if (focusedCcy === code) {
                                const n = Number(val);
                                if (Number.isFinite(n) && n >= 0) {
                                  setCcyDraft((p) => ({ ...p, maxWithdraw: n }));
                                }
                              }
                            }}
                            className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs font-bold font-mono-num text-white focus:outline-none focus:border-[#2AD365]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] text-[#8A8F9A] mb-1">
                          4 Quick Withdraw Presets ({code}, comma-separated)
                        </label>
                        <input
                          type="text"
                          value={wdPresetsDrafts[code]}
                          onChange={(e) => {
                            const val = e.target.value;
                            setWdPresetsDrafts((p) => ({ ...p, [code]: val }));
                            if (focusedCcy === code) setWithdrawPresetsDraft(val);
                          }}
                          placeholder="1500, 3600, 10000, 20000"
                          className="w-full h-8.5 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-[11.5px] font-mono-num text-[#D1D5DB] focus:outline-none focus:border-[#2AD365]"
                        />
                      </div>
                    </div>
                  );
                })}

                <button
                  type="button"
                  disabled={busyKey === 'save-all-wd-ccy'}
                  onClick={() => {
                    const codes: AccountCurrency[] = ['BDT', 'USD', 'USDT', 'EUR'];
                    const items: CurrencyConfig[] = [];
                    for (const code of codes) {
                      const cfg = currencyConfigs[code];
                      const parsedMin = Number(String(wdMinDrafts[code] ?? '').trim());
                      const parsedMax = Number(String(wdMaxDrafts[code] ?? '').trim());
                      if (!Number.isFinite(parsedMin) || parsedMin < 0 || parsedMin > 100000000) {
                        showStatus('err', `${code} Min Withdraw must be between 0 and 100,000,000`);
                        return;
                      }
                      if (
                        !Number.isFinite(parsedMax) ||
                        parsedMax < parsedMin ||
                        parsedMax > 100000000
                      ) {
                        showStatus('err', `${code} Max Withdraw must be >= Min Withdraw`);
                        return;
                      }
                      items.push({
                        ...cfg,
                        minWithdraw: parsedMin,
                        maxWithdraw: parsedMax,
                        quickWithdrawPresets: parsePresets4(
                          wdPresetsDrafts[code],
                          cfg.quickWithdrawPresets
                        ),
                      });
                    }
                    runAction(
                      'save-all-wd-ccy',
                      async () => {
                        for (const nextCfg of items) {
                          await onSaveCurrencyConfig(nextCfg);
                        }
                      },
                      'All currency withdraw limits & presets saved'
                    );
                  }}
                  className="w-full h-10 rounded-xl bg-[#00F028] hover:bg-[#00DC25] text-[#051207] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>
                    {busyKey === 'save-all-wd-ccy'
                      ? 'Saving All Withdraw Limits...'
                      : 'Save All Currency Withdraw Limits'}
                  </span>
                </button>
              </div>

              {/* Per-Gateway Withdraw Control */}
              <div className="space-y-2.5 pt-1">
                <div className="px-1 flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#8A8F9A]">
                    Per-Gateway Withdraw Overrides
                  </span>
                  <span className="text-[10px] text-[#6B707B]">0 = Currency default</span>
                </div>

                <div className="grid grid-cols-2 gap-1.5 max-h-44 overflow-y-auto pr-0.5">
                  {paymentMethods.map((m) => {
                    const isSel = methodDraft?.id === m.id;
                    const wdOn = m.enabled !== false && m.withdrawEnabled !== false;
                    const hasCustomBounds =
                      (typeof m.withdrawMinBdt === 'number' && m.withdrawMinBdt > 0) ||
                      (typeof m.withdrawMaxBdt === 'number' && m.withdrawMaxBdt > 0);
                    return (
                      <button
                        key={`wd-gw-${m.id}`}
                        type="button"
                        onClick={() => setFocusedMethodId(m.id)}
                        className={`px-2.5 py-2 rounded-xl border text-left flex items-center gap-2 cursor-pointer transition-colors ${
                          isSel
                            ? 'bg-[#17281C] border-[#2AD365]/60'
                            : 'bg-[#18191E] border-[#252730] hover:border-[#343846]'
                        }`}
                      >
                        <PaymentMethodBadge id={m.id} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="text-[11.5px] font-bold text-white truncate">
                            {m.name}
                          </div>
                          <div className="text-[10px] font-mono-num flex items-center gap-1 truncate">
                            <span className={wdOn ? 'text-[#2AD365]' : 'text-[#FF5A65]'}>
                              {wdOn ? 'Withdraw On' : 'Withdraw Off'}
                            </span>
                            {hasCustomBounds && (
                              <span className="text-[#38BDF8]">· Custom</span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {methodDraft && (() => {
                  const isWdEnabled = methodDraft.withdrawEnabled !== false;
                  const liveBdtRate = Math.max(0.0001, currencyConfigs.BDT?.ratePerUsd ?? 120);
                  const minNum = Number(gwWdMinDraft);
                  const maxNum = Number(gwWdMaxDraft);
                  const hasMin = Number.isFinite(minNum) && minNum > 0;
                  const hasMax = Number.isFinite(maxNum) && maxNum > 0;

                  return (
                    <div className="p-3.5 rounded-2xl bg-[#18191E] border border-[#262932] space-y-3">
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#24262E]">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <PaymentMethodBadge id={methodDraft.id} size="sm" />
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-white truncate">
                              {methodDraft.name} Withdraw
                            </div>
                            <div className="text-[10.5px] text-[#8A8F9A] font-mono-num">
                              ID: {methodDraft.id}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setMethodDraft((prev) => ({
                              ...prev,
                              withdrawEnabled: prev.withdrawEnabled === false,
                            }))
                          }
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer shrink-0 ${
                            isWdEnabled
                              ? 'bg-[#14291A] text-[#2AD365]'
                              : 'bg-[#36171C] text-[#FF5A65]'
                          }`}
                        >
                          {isWdEnabled ? 'Withdraw On' : 'Withdraw Off'}
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] text-[#8A8F9A] mb-1">
                            Gateway Min (BDT base)
                          </label>
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={gwWdMinDraft}
                            onChange={(e) => setGwWdMinDraft(e.target.value)}
                            placeholder="0 = Currency Min"
                            className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs font-bold font-mono-num text-[#00F028] focus:outline-none focus:border-[#2AD365]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-[#8A8F9A] mb-1">
                            Gateway Max (BDT base)
                          </label>
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={gwWdMaxDraft}
                            onChange={(e) => setGwWdMaxDraft(e.target.value)}
                            placeholder="0 = Currency Max"
                            className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs font-bold font-mono-num text-white focus:outline-none focus:border-[#2AD365]"
                          />
                        </div>
                      </div>

                      <div className="px-2.5 py-1.5 rounded-xl bg-[#121317] border border-[#232630] flex items-center justify-between gap-2 text-[10.5px] text-[#8E95A4] font-mono-num">
                        <span className="truncate">
                          {hasMin || hasMax
                            ? `Custom: ${hasMin ? `৳${minNum} ($${(minNum / liveBdtRate).toFixed(2)})` : 'Currency Min'} — ${hasMax ? `৳${maxNum} ($${(maxNum / liveBdtRate).toFixed(2)})` : 'Currency Max'}`
                            : 'Using Currency Min & Max limits above'}
                        </span>
                        {(hasMin || hasMax) && (
                          <button
                            type="button"
                            onClick={() => {
                              setGwWdMinDraft('0');
                              setGwWdMaxDraft('0');
                            }}
                            className="text-[10px] font-bold text-[#38BDF8] hover:underline shrink-0 cursor-pointer"
                          >
                            Reset 0
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] text-[#8A8F9A] mb-1">
                            Withdraw Fee % (blank = {methodDraft.feePercent}%)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={50}
                            step={0.5}
                            value={gwWdFeeDraft}
                            onChange={(e) => setGwWdFeeDraft(e.target.value)}
                            placeholder={`${methodDraft.feePercent}`}
                            className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs font-bold font-mono-num text-[#38BDF8] focus:outline-none focus:border-[#2AD365]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-[#8A8F9A] mb-1">
                            Withdraw Arrival Timing
                          </label>
                          <input
                            type="text"
                            maxLength={48}
                            value={methodDraft.withdrawTiming ?? ''}
                            onChange={(e) =>
                              setMethodDraft((p) => ({ ...p, withdrawTiming: e.target.value }))
                            }
                            placeholder={methodDraft.timing}
                            className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs text-white focus:outline-none focus:border-[#2AD365]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] text-[#8A8F9A] mb-1">
                          Wallet ID Field Label (shown above 00 box)
                        </label>
                        <input
                          type="text"
                          maxLength={60}
                          value={methodDraft.withdrawFieldLabel ?? ''}
                          onChange={(e) =>
                            setMethodDraft((p) => ({ ...p, withdrawFieldLabel: e.target.value }))
                          }
                          placeholder={
                            methodDraft.isCrypto
                              ? 'Wallet ID / Address'
                              : `${methodDraft.name} Wallet / Number`
                          }
                          className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs text-white focus:outline-none focus:border-[#2AD365]"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] text-[#8A8F9A] mb-1">
                          Withdraw Note / Instruction (optional)
                        </label>
                        <input
                          type="text"
                          maxLength={160}
                          value={methodDraft.withdrawInstruction ?? ''}
                          onChange={(e) =>
                            setMethodDraft((p) => ({
                              ...p,
                              withdrawInstruction: e.target.value,
                            }))
                          }
                          placeholder="e.g. Enter your personal wallet ID accurately."
                          className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs text-white focus:outline-none focus:border-[#2AD365]"
                        />
                      </div>

                      <button
                        type="button"
                        disabled={busyKey === `save-wd-gw-${methodDraft.id}`}
                        onClick={() => {
                          const rawMin = String(gwWdMinDraft ?? '').trim();
                          const rawMax = String(gwWdMaxDraft ?? '').trim();
                          const parsedWdMin = rawMin === '' ? 0 : Number(rawMin);
                          const parsedWdMax = rawMax === '' ? 0 : Number(rawMax);
                          if (
                            !Number.isFinite(parsedWdMin) ||
                            parsedWdMin < 0 ||
                            parsedWdMin > 100000000
                          ) {
                            showStatus('err', 'Gateway Min Withdraw must be between 0 and 100,000,000');
                            return;
                          }
                          if (
                            !Number.isFinite(parsedWdMax) ||
                            parsedWdMax < 0 ||
                            parsedWdMax > 100000000 ||
                            (parsedWdMax > 0 && parsedWdMax < parsedWdMin)
                          ) {
                            showStatus('err', 'Gateway Max Withdraw must be 0 or >= Min Withdraw');
                            return;
                          }
                          const rawFee = String(gwWdFeeDraft ?? '').trim();
                          let parsedWdFee: number | undefined = undefined;
                          if (rawFee !== '') {
                            const feeNum = Number(rawFee);
                            if (!Number.isFinite(feeNum) || feeNum < 0 || feeNum > 50) {
                              showStatus('err', 'Withdraw Fee % must be between 0 and 50');
                              return;
                            }
                            parsedWdFee = feeNum;
                          }

                          const nextMethod: PaymentMethodConfig = {
                            ...methodDraft,
                            withdrawEnabled: methodDraft.withdrawEnabled !== false,
                            withdrawMinBdt: parsedWdMin,
                            withdrawMaxBdt: parsedWdMax,
                            withdrawFeePercent: parsedWdFee,
                            withdrawTiming: methodDraft.withdrawTiming?.trim() || undefined,
                            withdrawFieldLabel: methodDraft.withdrawFieldLabel?.trim() || undefined,
                            withdrawInstruction:
                              methodDraft.withdrawInstruction?.trim() || undefined,
                          };
                          runAction(
                            `save-wd-gw-${nextMethod.id}`,
                            () => onSavePaymentMethod(nextMethod),
                            `${nextMethod.name} withdraw settings saved`
                          );
                        }}
                        className="w-full h-10 rounded-xl bg-[#00F028] hover:bg-[#00DC25] text-[#051207] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>
                          {busyKey === `save-wd-gw-${methodDraft.id}`
                            ? 'Saving...'
                            : `Save ${methodDraft.name} Withdraw Settings`}
                        </span>
                      </button>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {/* 5B: ALL DEPOSIT CURRENCY EXCHANGE RATES */}
          {paySubTab === 'rates' && (
            <div className="space-y-3">
              <div className="p-3 rounded-2xl bg-[#17191F] border border-[#262932] space-y-1">
                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Coins className="w-3.5 h-3.5 text-[#00F028]" />
                  <span>Deposit Currency Exchange Rates</span>
                </div>
                <p className="text-[11px] text-[#8A8F9A] leading-relaxed">
                  Edit the exchange rate per 1 USD &amp; deposit bonus for every currency. Changes update deposit conversions &amp; gateway minimums live across all currencies.
                </p>
              </div>

              {(() => {
                const draftBdtNum = Number(rateDrafts.BDT);
                const previewBdtRate =
                  Number.isFinite(draftBdtNum) && draftBdtNum > 0
                    ? draftBdtNum
                    : Math.max(0.0001, currencyConfigs.BDT.ratePerUsd);
                const draftUsdNum = Number(rateDrafts.USD);
                const previewUsdRate =
                  Number.isFinite(draftUsdNum) && draftUsdNum > 0
                    ? draftUsdNum
                    : Math.max(0.0001, currencyConfigs.USD.ratePerUsd);
                const mfsBaseBdt = Math.max(
                  1,
                  paymentMethods.find((m) => m.id === 'bkash')?.minBdt ?? 500
                );

                return (
                  <div className="space-y-2.5">
                    {(['BDT', 'USD', 'USDT', 'EUR'] as AccountCurrency[]).map((code) => {
                      const cfg = currencyConfigs[code];
                      const rateNum = Number(rateDrafts[code]);
                      const validRate =
                        Number.isFinite(rateNum) && rateNum > 0
                          ? rateNum
                          : Math.max(0.0001, cfg.ratePerUsd);
                      const minMfsEqv = ((mfsBaseBdt / previewBdtRate) * validRate).toFixed(2);
                      const rateToBdt = (previewBdtRate / validRate).toFixed(2);
                      const eightDollarCredit = (
                        8 *
                        (validRate / (code === 'USDT' ? validRate : previewUsdRate))
                      ).toFixed(2);

                      return (
                        <div
                          key={`deposit-rate-${code}`}
                          className="p-3.5 rounded-2xl bg-[#18191E] border border-[#262932] space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="w-8 h-8 rounded-xl bg-[#121317] border border-[#2A2D36] flex items-center justify-center text-sm font-bold text-[#00F028] shrink-0">
                                {cfg.symbol}
                              </span>
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-white truncate">
                                  {cfg.code} · {cfg.name}
                                </div>
                                <div className="text-[10.5px] text-[#8A8F9A] font-mono-num">
                                  1 USD = {validRate} {cfg.code}
                                  {code !== 'BDT' ? ` · 1 ${cfg.code} = ৳${rateToBdt}` : ''}
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                runAction(
                                  `toggle-rate-ccy-${code}`,
                                  () =>
                                    onSaveCurrencyConfig({
                                      ...cfg,
                                      enabled: !cfg.enabled,
                                    }),
                                  `${code} ${!cfg.enabled ? 'enabled' : 'disabled'}`
                                )
                              }
                              className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer shrink-0 ${
                                cfg.enabled
                                  ? 'bg-[#14291A] text-[#2AD365]'
                                  : 'bg-[#36171C] text-[#FF5A65]'
                              }`}
                            >
                              {cfg.enabled ? 'Active' : 'Off'}
                            </button>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[10px] text-[#8A8F9A] mb-1">
                                Rate per 1 USD ({code})
                              </label>
                              <input
                                type="number"
                                min={0.0001}
                                max={100000}
                                step="any"
                                value={rateDrafts[code]}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setRateDrafts((prev) => ({ ...prev, [code]: val }));
                                  if (focusedCcy === code) setCcyRateDraft(val);
                                }}
                                className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs font-bold font-mono-num text-[#00F028] focus:outline-none focus:border-[#2AD365]"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-[#8A8F9A] mb-1">
                                Deposit Bonus %
                              </label>
                              <input
                                type="number"
                                min={0}
                                max={300}
                                value={bonusDrafts[code]}
                                onChange={(e) =>
                                  setBonusDrafts((prev) => ({
                                    ...prev,
                                    [code]: e.target.value,
                                  }))
                                }
                                className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs font-bold font-mono-num text-[#38BDF8] focus:outline-none focus:border-[#2AD365]"
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#232630]">
                            <div className="text-[10.5px] text-[#9CA3AF] font-mono-num truncate">
                              {code === 'BDT'
                                ? `$8 Eqv = ৳${Number(eightDollarCredit).toLocaleString()} · MFS Min ৳${mfsBaseBdt}`
                                : `MFS Min: ${cfg.symbol}${minMfsEqv} · $8 Eqv: ${cfg.symbol}${eightDollarCredit}`}
                            </div>
                            <button
                              type="button"
                              disabled={busyKey === `save-rate-one-${code}`}
                              onClick={() => {
                                const parsedRate = Number(String(rateDrafts[code] ?? '').trim());
                                if (
                                  !Number.isFinite(parsedRate) ||
                                  parsedRate <= 0 ||
                                  parsedRate > 100000
                                ) {
                                  showStatus(
                                    'err',
                                    `${code} rate must be between 0.0001 and 100000`
                                  );
                                  return;
                                }
                                const parsedBonus = Math.max(
                                  0,
                                  Math.min(300, Number(bonusDrafts[code]) || 0)
                                );
                                runAction(
                                  `save-rate-one-${code}`,
                                  () =>
                                    onSaveCurrencyConfig({
                                      ...cfg,
                                      ratePerUsd: Math.max(
                                        0.0001,
                                        Math.min(100000, Number(parsedRate.toFixed(6)))
                                      ),
                                      depositBonusPercent: parsedBonus,
                                    }),
                                  `${code} deposit rate saved`
                                );
                              }}
                              className="px-2.5 py-1 rounded-lg bg-[#22252E] hover:bg-[#2C303C] text-[11px] font-bold text-white cursor-pointer shrink-0 disabled:opacity-50"
                            >
                              {busyKey === `save-rate-one-${code}` ? 'Saving...' : 'Save'}
                            </button>
                          </div>
                        </div>
                      );
                    })}

                    <button
                      type="button"
                      disabled={busyKey === 'save-all-deposit-rates'}
                      onClick={() => {
                        const codes: AccountCurrency[] = ['BDT', 'USD', 'USDT', 'EUR'];
                        const snapshotRates = { ...rateDrafts };
                        const snapshotBonuses = { ...bonusDrafts };
                        const items: CurrencyConfig[] = [];

                        for (const code of codes) {
                          const parsedRate = Number(String(snapshotRates[code] ?? '').trim());
                          if (
                            !Number.isFinite(parsedRate) ||
                            parsedRate <= 0 ||
                            parsedRate > 100000
                          ) {
                            showStatus(
                              'err',
                              `Enter a valid ${code} rate between 0.0001 and 100000`
                            );
                            return;
                          }
                          const parsedBonus = Math.max(
                            0,
                            Math.min(300, Number(snapshotBonuses[code]) || 0)
                          );
                          items.push({
                            ...currencyConfigs[code],
                            ratePerUsd: Math.max(
                              0.0001,
                              Math.min(100000, Number(parsedRate.toFixed(6)))
                            ),
                            depositBonusPercent: parsedBonus,
                          });
                        }

                        runAction(
                          'save-all-deposit-rates',
                          async () => {
                            for (const nextCfg of items) {
                              await onSaveCurrencyConfig(nextCfg);
                            }
                          },
                          'All deposit currency rates saved'
                        );
                      }}
                      className="w-full h-10 rounded-xl bg-[#00F028] hover:bg-[#00DC25] text-[#051207] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>
                        {busyKey === 'save-all-deposit-rates'
                          ? 'Saving All Deposit Rates...'
                          : 'Save All Deposit Rates'}
                      </span>
                    </button>
                  </div>
                );
              })()}
            </div>
          )}

          {/* 5C: PROMO CODES EDITOR */}
          {paySubTab === 'promos' && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-2xl bg-[#18191E] border border-[#262932] space-y-2.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#8A8F9A] flex items-center gap-1.5">
                  <Ticket className="w-3.5 h-3.5 text-[#00F028]" />
                  <span>Add Promo Code</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    maxLength={24}
                    value={newPromoCode}
                    onChange={(e) =>
                      setNewPromoCode(
                        e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '')
                      )
                    }
                    placeholder="CODE50"
                    className="h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs font-bold uppercase text-white focus:outline-none focus:border-[#2AD365]"
                  />
                  <input
                    type="text"
                    maxLength={60}
                    value={newPromoSubtitle}
                    onChange={(e) => setNewPromoSubtitle(e.target.value)}
                    placeholder="Subtitle"
                    className="h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs text-white focus:outline-none focus:border-[#2AD365]"
                  />
                  <input
                    type="number"
                    min={0}
                    max={300}
                    value={newPromoBonus}
                    onChange={(e) => setNewPromoBonus(e.target.value)}
                    placeholder="%"
                    className="h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs font-bold font-mono-num text-[#00F028] focus:outline-none focus:border-[#2AD365]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const code = newPromoCode.trim().toUpperCase();
                    if (code.length < 2) {
                      showStatus('err', 'Promo code must be at least 2 characters');
                      return;
                    }
                    const bonusPercent = Math.max(
                      0,
                      Math.min(300, Number(newPromoBonus) || 0)
                    );
                    runAction(
                      `promo-add-${code}`,
                      () =>
                        onSavePromoCode({
                          code,
                          subtitle:
                            newPromoSubtitle.trim() || `Up to ${bonusPercent}% Bonus`,
                          bonusPercent,
                          enabled: true,
                        }),
                      `Promo ${code} saved`
                    );
                    setNewPromoCode('');
                  }}
                  className="w-full h-9 rounded-xl bg-[#00F028] hover:bg-[#00DC25] text-[#051207] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create / Update Promo</span>
                </button>
              </div>

              <div className="space-y-2">
                {promoCodes.map((p) => (
                  <div
                    key={p.code}
                    className="p-3 rounded-xl bg-[#18191E] border border-[#252730] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-white uppercase">
                        {p.code} · <span className="text-[#00F028]">+{p.bonusPercent}%</span>
                      </div>
                      <div className="text-[11px] text-[#8A8F9A] truncate">{p.subtitle}</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            `promo-tog-${p.code}`,
                            () => onSavePromoCode({ ...p, enabled: !p.enabled }),
                            `${p.code} ${!p.enabled ? 'enabled' : 'disabled'}`
                          )
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                          p.enabled
                            ? 'bg-[#14291A] text-[#2AD365]'
                            : 'bg-[#36171C] text-[#FF5A65]'
                        }`}
                      >
                        {p.enabled ? 'Active' : 'Off'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            `promo-del-${p.code}`,
                            () => onDeletePromoCode(p.code),
                            `Removed ${p.code}`
                          )
                        }
                        aria-label={`Delete ${p.code}`}
                        className="w-7 h-7 rounded-lg bg-[#252730] hover:bg-[#3A191E] text-[#9CA3AF] hover:text-[#FF5A65] flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5C: TRANSACTION APPROVAL QUEUE */}
          {paySubTab === 'requests' && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-1 bg-[#101114] border border-[#24262E] rounded-xl p-1 text-[11px] font-semibold">
                {(['all', 'pending', 'completed'] as const).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTxFilter(key)}
                    className={`py-1.5 rounded-lg capitalize cursor-pointer ${
                      txFilter === key
                        ? 'bg-[#262830] text-white'
                        : 'text-[#8A8F9A] hover:text-white'
                    }`}
                  >
                    {key}
                  </button>
                ))}
              </div>

              {visibleTx.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#8A8F9A] space-y-1.5">
                  <Coins className="w-6 h-6 text-[#4B5160] mx-auto" />
                  <p>No payment transactions recorded yet.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {visibleTx.map((tx) => {
                    const isPending =
                      tx.status === 'Pending' || tx.status === 'Processing';
                    const isBusyThis =
                      busyKey === `tx-ok-${tx.id}` || busyKey === `tx-rej-${tx.id}`;
                    return (
                      <div
                        key={tx.id}
                        className={`p-3 rounded-xl border space-y-2 ${
                          isPending
                            ? 'bg-[#191813] border-[#F59E0B]/30'
                            : 'bg-[#18191E] border-[#252730]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-white capitalize truncate">
                              {tx.type} · {tx.method}
                            </div>
                            <div className="text-[10.5px] text-[#A1A7B3] truncate mt-0.5">
                              {tx.userLabel || 'Trader'}
                              {tx.timestamp ? ` · ${tx.timestamp}` : ''}
                            </div>
                            {tx.note && (
                              <div className="mt-1 text-[10.5px] font-mono-num text-[#D1D5DB] break-all leading-snug bg-[#111216] px-2 py-1 rounded-lg border border-[#24262E]">
                                {tx.note}
                              </div>
                            )}
                          </div>
                          <div className="text-right shrink-0 font-mono-num">
                            <div className="text-xs font-bold text-white">
                              {tx.currency || activeCurrency} {tx.amount.toLocaleString()}
                            </div>
                            <div
                              className={`text-[10px] font-bold mt-0.5 ${
                                tx.status === 'Completed'
                                  ? 'text-[#2AD365]'
                                  : tx.status === 'Rejected'
                                  ? 'text-[#FF5A65]'
                                  : 'text-[#F59E0B]'
                              }`}
                            >
                              {tx.status === 'Processing' ? 'Pending' : tx.status}
                            </div>
                          </div>
                        </div>

                        {isPending && (
                          <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-[#24262E]">
                            <button
                              type="button"
                              disabled={isBusyThis}
                              onClick={() =>
                                runAction(
                                  `tx-ok-${tx.id}`,
                                  () => onUpdateTransactionStatus(tx, 'Completed'),
                                  tx.type === 'deposit'
                                    ? 'Deposit approved & balance credited'
                                    : 'Withdrawal approved'
                                )
                              }
                              className="py-1.5 rounded-lg bg-[#173621] hover:bg-[#1E472B] disabled:opacity-50 text-[#2AD365] text-xs font-bold cursor-pointer disabled:cursor-not-allowed"
                            >
                              {busyKey === `tx-ok-${tx.id}` ? 'Approving...' : 'Approve'}
                            </button>
                            <button
                              type="button"
                              disabled={isBusyThis}
                              onClick={() =>
                                runAction(
                                  `tx-rej-${tx.id}`,
                                  () => onUpdateTransactionStatus(tx, 'Rejected'),
                                  'Transaction rejected'
                                )
                              }
                              className="py-1.5 rounded-lg bg-[#3A191E] hover:bg-[#4A2027] disabled:opacity-50 text-[#FF5A65] text-xs font-bold cursor-pointer disabled:cursor-not-allowed"
                            >
                              {busyKey === `tx-rej-${tx.id}` ? 'Rejecting...' : 'Reject'}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ================= 06. LIVE TRADES ================= */}
      {activeSection === 'trades' && (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-1 bg-[#101114] border border-[#24262E] rounded-xl p-1 text-[11px] font-semibold">
            {(['all', 'open', 'closed'] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setTradeFilter(key)}
                className={`py-1.5 rounded-lg capitalize cursor-pointer ${
                  tradeFilter === key
                    ? 'bg-[#262830] text-white'
                    : 'text-[#8A8F9A] hover:text-white'
                }`}
              >
                {key}
              </button>
            ))}
          </div>

          {visibleTrades.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#8A8F9A]">
              No trades match this filter.
            </div>
          ) : (
            <div className="space-y-2">
              {visibleTrades.map((t) => (
                <div
                  key={t.id}
                  className="p-3 rounded-xl bg-[#18191E] border border-[#252730] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">
                        {t.assetName} ·{' '}
                        <span
                          className={
                            t.direction === 'up' ? 'text-[#2AD365]' : 'text-[#FF5A65]'
                          }
                        >
                          {t.direction.toUpperCase()}
                        </span>
                      </div>
                      <div className="text-[10.5px] text-[#8A8F9A] font-mono-num truncate">
                        {t.userLabel || 'Trader'} · {t.currency || activeCurrency}{' '}
                        {t.amount} · {t.durationLabel}
                      </div>
                    </div>
                    <div className="text-right shrink-0 font-mono-num">
                      <div
                        className={`text-xs font-bold uppercase ${
                          t.status === 'won'
                            ? 'text-[#2AD365]'
                            : t.status === 'lost'
                            ? 'text-[#FF5A65]'
                            : t.status === 'refunded'
                            ? 'text-[#38BDF8]'
                            : 'text-[#F59E0B]'
                        }`}
                      >
                        {t.status}
                      </div>
                      <div className="text-[10px] text-[#8A8F9A]">
                        Entry {t.entryPrice.toFixed(2)}
                      </div>
                    </div>
                  </div>

                  {t.status === 'open' && (
                    <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-[#24262E]">
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            `settle-${t.id}`,
                            () => onForceSettleTrade(t, 'won'),
                            'Trade settled as WIN'
                          )
                        }
                        className="py-1.5 rounded-lg bg-[#173621] hover:bg-[#1E472B] text-[#2AD365] text-[11px] font-bold cursor-pointer"
                      >
                        Force Win
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            `settle-${t.id}`,
                            () => onForceSettleTrade(t, 'lost'),
                            'Trade settled as LOSS'
                          )
                        }
                        className="py-1.5 rounded-lg bg-[#3A191E] hover:bg-[#4A2027] text-[#FF5A65] text-[11px] font-bold cursor-pointer"
                      >
                        Force Loss
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            `settle-${t.id}`,
                            () => onForceSettleTrade(t, 'refunded'),
                            'Trade refunded'
                          )
                        }
                        className="py-1.5 rounded-lg bg-[#152838] hover:bg-[#1C354A] text-[#38BDF8] text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Refund</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================= 07. PLATFORM & LIMITS ================= */}
      {activeSection === 'limits' && (
        <div className="space-y-3.5">
          <div className="p-3.5 rounded-2xl bg-[#18191E] border border-[#262932] space-y-3">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#8A8F9A]">
              Order &amp; Status Thresholds
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10.5px] text-[#8A8F9A] mb-1">
                  Min Trade Amount
                </label>
                <input
                  type="number"
                  min={1}
                  max={100000}
                  value={minTradeDraft}
                  onChange={(e) => setMinTradeDraft(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs font-bold font-mono-num text-white focus:outline-none focus:border-[#2AD365]"
                />
              </div>
              <div>
                <label className="block text-[10.5px] text-[#8A8F9A] mb-1">
                  Max Trade Amount
                </label>
                <input
                  type="number"
                  min={1}
                  max={10000000}
                  value={maxTradeDraft}
                  onChange={(e) => setMaxTradeDraft(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs font-bold font-mono-num text-white focus:outline-none focus:border-[#2AD365]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10.5px] text-[#8A8F9A] mb-1">
                Smart Status Target (USD equivalent)
              </label>
              <input
                type="number"
                min={1}
                max={100000}
                value={smartTargetDraft}
                onChange={(e) => setSmartTargetDraft(e.target.value)}
                className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs font-bold font-mono-num text-[#38BDF8] focus:outline-none focus:border-[#2AD365]"
              />
            </div>

            <div>
              <label className="block text-[10.5px] text-[#8A8F9A] mb-1">
                Support Desk Label
              </label>
              <input
                type="text"
                maxLength={160}
                value={supportNoteDraft}
                onChange={(e) => setSupportNoteDraft(e.target.value)}
                className="w-full h-9 px-2.5 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs text-white focus:outline-none focus:border-[#2AD365]"
              />
            </div>

            <div className="pt-1 flex items-center justify-between border-t border-[#24262E]">
              <div>
                <div className="text-xs font-bold text-white">Free Shield Claim</div>
                <div className="text-[11px] text-[#8A8F9A]">
                  Allow claiming Level 6 free shields in Store
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={platformConfig.allowFreeShieldClaim}
                onClick={() =>
                  runAction(
                    'toggle-free-shield',
                    () =>
                      onSavePlatformConfig({
                        ...platformConfig,
                        allowFreeShieldClaim: !platformConfig.allowFreeShieldClaim,
                      }),
                    'Shield claim setting updated'
                  )
                }
                className={`w-10 h-5.5 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                  platformConfig.allowFreeShieldClaim ? 'bg-[#2AD365]' : 'bg-[#2B2E38]'
                }`}
              >
                <div
                  className={`w-4.5 h-4.5 rounded-full transition-transform ${
                    platformConfig.allowFreeShieldClaim
                      ? 'translate-x-4.5 bg-white'
                      : 'translate-x-0 bg-[#6B707B]'
                  }`}
                />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                const minT = Math.max(1, Math.min(100000, Number(minTradeDraft) || 10));
                const maxT = Math.max(
                  minT,
                  Math.min(10000000, Number(maxTradeDraft) || 100000)
                );
                const smartUsd = Math.max(
                  1,
                  Math.min(100000, Number(smartTargetDraft) || 100)
                );
                runAction(
                  'save-limits',
                  () =>
                    onSavePlatformConfig({
                      ...platformConfig,
                      minTradeAmount: minT,
                      maxTradeAmount: maxT,
                      smartStatusUsdTarget: smartUsd,
                      supportNote: supportNoteDraft.trim() || '24/7 Priority Trader Desk',
                    }),
                  'Platform limits updated'
                );
              }}
              className="w-full h-10 rounded-xl bg-[#00F028] hover:bg-[#00DC25] text-[#051207] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Platform Limits</span>
            </button>
          </div>
        </div>
      )}

      {/* ================= 08. TERMINAL & BRANDING ================= */}
      {activeSection === 'branding' && (
        <div className="space-y-3.5">
          <div className="p-3.5 rounded-2xl bg-[#18191E] border border-[#262932] space-y-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#8A8F9A]">
              Platform Brand Identity
            </div>
            <input
              type="text"
              maxLength={40}
              value={brandNameDraft}
              onChange={(e) => setBrandNameDraft(e.target.value)}
              placeholder="Altrix"
              className="w-full h-10 px-3 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs font-bold text-white focus:outline-none focus:border-[#2AD365]"
            />
            <button
              type="button"
              onClick={() =>
                runAction(
                  'save-brand',
                  () =>
                    onSavePlatformConfig({
                      ...platformConfig,
                      brandName: brandNameDraft.trim() || 'Altrix',
                    }),
                  'Brand name updated'
                )
              }
              className="w-full h-9 rounded-xl bg-[#00F028] hover:bg-[#00DC25] text-[#051207] font-bold text-xs cursor-pointer"
            >
              Save Brand Name
            </button>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#18191E] border border-[#262932] space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-white">
              <Megaphone className="w-4 h-4 text-[#00F028]" />
              <span>Broadcast Banner</span>
            </div>
            <input
              type="text"
              maxLength={200}
              value={announcementDraft}
              onChange={(e) => setAnnouncementDraft(e.target.value)}
              placeholder="Optional banner message shown to all traders..."
              className="w-full h-10 px-3 rounded-xl bg-[#111215] border border-[#2A2D36] text-xs text-white placeholder-[#6B707B] focus:outline-none focus:border-[#2AD365]"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  runAction(
                    'announce',
                    () =>
                      onSavePlatformConfig({
                        ...platformConfig,
                        announcementText: announcementDraft.trim(),
                      }),
                    'Broadcast banner updated'
                  )
                }
                className="flex-1 h-9 rounded-xl bg-[#2AD365] hover:bg-[#22BF59] text-[#07140B] font-bold text-xs cursor-pointer transition-colors"
              >
                Publish Notice
              </button>
              <button
                type="button"
                onClick={() => {
                  setAnnouncementDraft('');
                  runAction(
                    'announce-clear',
                    () =>
                      onSavePlatformConfig({
                        ...platformConfig,
                        announcementText: '',
                      }),
                    'Broadcast cleared'
                  );
                }}
                className="px-3.5 h-9 rounded-xl bg-[#22242C] hover:bg-[#2B2E38] text-[#D1D5DB] font-semibold text-xs cursor-pointer transition-colors"
              >
                Clear
              </button>
            </div>
          </div>

          {isBootstrappedOwner && (
            <div className="p-3.5 rounded-2xl bg-[#1D1517] border border-[#FF5A65]/35 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-white flex items-center gap-2">
                  <RotateCcw className="w-4 h-4 text-[#FF5A65]" />
                  <span>Fresh Database Reconfiguration</span>
                </div>
              </div>
              <p className="text-[11px] text-[#B8BEC9] leading-relaxed">
                Wipes old trades, transactions, market history, and previous configs from Firestore, then writes fresh default settings, currencies, payment gateways, promos, and assets.
              </p>

              {!confirmDbReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmDbReset(true)}
                  className="w-full h-10 rounded-xl bg-[#2D171B] hover:bg-[#3B1E24] border border-[#FF5A65]/40 text-[#FF8A93] font-bold text-xs cursor-pointer transition-colors"
                >
                  Reset &amp; Reconfigure Full Database
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busyKey === 'db-reset'}
                    onClick={async () => {
                      setConfirmDbReset(false);
                      await runAction(
                        'db-reset',
                        onResetAndReconfigureDatabase,
                        'Database wiped & reconfigured cleanly'
                      );
                    }}
                    className="flex-1 h-10 rounded-xl bg-[#FF5A65] hover:bg-[#FF4452] text-[#0E0F12] font-bold text-xs cursor-pointer disabled:opacity-60"
                  >
                    {busyKey === 'db-reset' ? 'Reconfiguring...' : 'Confirm Wipe & Re-Seed'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDbReset(false)}
                    className="px-3.5 h-10 rounded-xl bg-[#24262E] hover:bg-[#2E313B] text-[#D1D5DB] font-semibold text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div onClick={!isPhoneFrame ? onClose : undefined} className={containerClasses}>
      <aside
        onClick={!isPhoneFrame ? (e) => e.stopPropagation() : undefined}
        className={sheetClasses}
        aria-label="Admin Control Sidebar"
      >
        {/* Top Admin Header */}
        <div className="px-4 py-3 border-b border-[#23252C] bg-[#15161A] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#142A1C] border border-[#2AD365]/35 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-[#2AD365]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-white truncate">Admin Control</h2>
              <p className="text-[11px] text-[#8A8F9A] truncate">
                {isAdmin
                  ? `Cloud Sync · ${currentUserEmail ?? 'Authorized'}`
                  : isAuthenticated
                  ? `Viewer (${currentUserEmail ?? 'Local Mode'})`
                  : 'Local Control · Sign in for Firebase Sync'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Admin Panel"
            className="w-9 h-9 rounded-xl bg-[#1F2128] hover:bg-[#2A2D36] text-[#D1D5DB] hover:text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Google Admin Auth Bar (when not verified admin yet) */}
        {!isAdmin && (
          <div className="px-4 py-2.5 bg-[#171920] border-b border-[#252832] flex items-center justify-between gap-2 shrink-0">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">
                Firebase Admin Sync
              </div>
              <div className="text-[10.5px] text-[#8A8F9A] truncate">
                Sign in with admin Google account for global DB control
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                runAction('auth', onSignInGoogle, 'Signed in with Google Admin')
              }
              disabled={busyKey === 'auth'}
              className="px-3 py-1.5 rounded-lg bg-[#00F028] hover:bg-[#00DC25] text-[#051207] font-bold text-xs flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{busyKey === 'auth' ? 'Signing...' : 'Sign In'}</span>
            </button>
          </div>
        )}

        {/* Toast Notice */}
        {notice && (
          <div
            className={`mx-4 mt-2.5 px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 shrink-0 ${
              notice.tone === 'ok'
                ? 'bg-[#13291A] border-[#2AD365]/40 text-[#2AD365]'
                : 'bg-[#2C161A] border-[#FF5A65]/40 text-[#FF5A65]'
            }`}
          >
            {notice.tone === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span className="truncate">{notice.text}</span>
          </div>
        )}

        {/* ================= MAIN BODY: DESKTOP SPLIT VS PHONE SERIAL MENU ================= */}
        {isPhoneFrame ? (
          /* PHONE FRAME: Tall vertical serial menu -> section workspace */
          mobileShowMenu ? (
            <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-1.5">
              <div className="px-1 pb-1 text-[10.5px] font-bold uppercase tracking-wider text-[#6E7480]">
                Control Directory
              </div>
              {ADMIN_SERIAL_MENU.map((item) => {
                const Icon = item.icon;
                const badge = renderSectionBadge(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectSection(item.id)}
                    className="w-full px-3.5 py-3 rounded-2xl bg-[#18191E] hover:bg-[#1E2027] border border-[#252730] flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-[11px] font-mono-num font-bold text-[#6E7480] w-5 shrink-0">
                        {item.serial}
                      </span>
                      <div className="w-8 h-8 rounded-xl bg-[#121315] border border-[#282B34] flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4 text-[#2AD365]" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[13px] font-bold text-white truncate">
                          {item.label}
                        </div>
                        <div className="text-[11px] text-[#8A8F9A] truncate">
                          {item.subtitle}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {badge && (
                        <span className="px-1.5 py-0.5 rounded-md bg-[#22242C] text-[10.5px] font-mono-num font-bold text-[#D1D5DB]">
                          {badge}
                        </span>
                      )}
                      <ChevronRight className="w-4 h-4 text-[#6E7480]" />
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="px-3.5 py-2 border-b border-[#23252C] bg-[#141519] flex items-center justify-between gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setMobileShowMenu(true)}
                  className="px-2 py-1 -ml-1 rounded-lg hover:bg-[#22242A] text-xs font-bold text-[#2AD365] flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Menu</span>
                </button>
                <span className="text-xs font-bold text-white truncate">
                  {activeMeta.serial} · {activeMeta.label}
                </span>
                <div className="w-12" />
              </div>
              <div className="flex-1 overflow-y-auto px-4 py-3.5">
                {renderWorkspaceContent()}
              </div>
            </div>
          )
        ) : (
          /* DESKTOP FRAME: Permanent Left Vertical Serial Sidebar + Right Workspace */
          <div className="flex-1 flex min-h-0 overflow-hidden">
            {/* Mobile-viewport fallback inside desktop mode (< lg) */}
            <nav
              aria-label="Admin Sections"
              className="hidden lg:flex flex-col w-[204px] bg-[#131418] border-r border-[#23252C] p-2.5 space-y-1 overflow-y-auto shrink-0"
            >
              <div className="px-2 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#6E7480]">
                Control Menu
              </div>
              {ADMIN_SERIAL_MENU.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                const badge = renderSectionBadge(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveSection(item.id)}
                    className={`w-full px-2.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#17281C] border-[#2AD365]/45 text-white'
                        : 'bg-transparent border-transparent hover:bg-[#1B1D23] text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`text-[10.5px] font-mono-num font-bold w-4 shrink-0 ${
                          active ? 'text-[#2AD365]' : 'text-[#5E6470]'
                        }`}
                      >
                        {item.serial}
                      </span>
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          active ? 'text-[#2AD365]' : 'text-[#7C828E]'
                        }`}
                      />
                      <span className="text-xs font-semibold truncate">{item.label}</span>
                    </div>
                    {badge && (
                      <span className="text-[10px] font-mono-num font-bold text-[#8A8F9A] shrink-0">
                        {badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Narrow screen (< lg) switcher inside non-phoneFrame */}
            <div className="flex-1 flex flex-col min-w-0 min-h-0">
              <div className="lg:hidden px-3 py-2 border-b border-[#23252C] bg-[#141519] overflow-x-auto shrink-0">
                <div className="flex items-center gap-1.5">
                  {ADMIN_SERIAL_MENU.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveSection(item.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                        activeSection === item.id
                          ? 'bg-[#262830] text-white'
                          : 'text-[#8A8F9A] hover:text-white'
                      }`}
                    >
                      {item.serial}. {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Right Scrollable Workspace */}
              <div className="flex-1 overflow-y-auto px-4 py-3.5">
                <div className="hidden lg:flex items-center justify-between pb-3 mb-3.5 border-b border-[#23252C]">
                  <div>
                    <div className="text-xs font-bold text-white">
                      {activeMeta.serial} · {activeMeta.label}
                    </div>
                    <div className="text-[11px] text-[#8A8F9A]">{activeMeta.subtitle}</div>
                  </div>
                </div>
                {renderWorkspaceContent()}
              </div>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};

export const AdminPanelSidebar = React.memo(AdminPanelSidebarInner, areModalPropsEqual);
