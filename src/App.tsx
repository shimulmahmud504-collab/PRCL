import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  DocumentReference,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  formatFirebaseAuthError,
  getUserNormalizedEmail,
  handleFirestoreError,
  isCloudSignedInUser,
  isCloudVerifiedUser,
  isOwnerEmailCandidate,
  isVerifiedOwnerEmail,
  logFirestoreWarning,
  OperationType,
  reloadCurrentUser,
  resendVerificationEmail,
  resetPasswordWithEmail,
  signInWithGooglePopup,
  signOutFirebase,
  testConnection,
  updateFirebaseUserPassword,
} from './firebase';
import {
  AccountCurrency,
  AccountType,
  ActiveTrade,
  AppLanguage,
  Candle,
  ChartBgThemeId,
  CurrencyConfig,
  FirestoreUserAccount,
  IndicatorType,
  KycDocumentType,
  MarketAssetOverride,
  NavTab,
  PaymentMethodConfig,
  PlatformConfig,
  PromoCodeConfig,
  TimeframeOption,
  TradeControlMode,
  TraderAvatarId,
  TradingAsset,
  TradingMode,
} from './types/trading';
import {
  extractMissingDefaultFields,
  isValidAppLanguage,
  isValidChartBgThemeId,
  isValidCurrency,
  isValidTraderAvatarId,
  parseCurrencyConfigSnapshot,
  parsePaymentMethodSnapshot,
  parsePlatformConfigSnapshot,
  parseTradeSnapshot,
  parseTransactionSnapshot,
  parseUserAccountSnapshot,
  roundMoney,
  safeNum,
  safeStr,
  sanitizeCurrencyConfig,
  sanitizeMarketAssetConfig,
  sanitizePaymentMethodConfig,
  sanitizePlatformConfig,
  sanitizePromoCodeConfig,
} from './utils/firestoreSanitizers';
import { deriveTraderId } from './utils/verification';
import {
  DURATION_OPTIONS,
  HISTORY_CANDLE_COUNT,
  MAX_CANDLE_BUFFER,
  MarketSyncOptions,
  TIMEFRAME_SECONDS,
  TRADING_ASSETS,
  generateInitialCandles,
  getSyncedTickPrice,
  stepSyncedCandles,
} from './data/assets';
import {
  DEFAULT_CURRENCY_CONFIGS,
  DEFAULT_PAYMENT_METHODS,
  DEFAULT_PLATFORM_CONFIG,
  DEFAULT_PROMO_CODES,
} from './data/platformDefaults';
import { AssetIcon, TraderAvatarBadge } from './components/Icons';
import { CandlestickChart } from './components/CandlestickChart';
import {
  AssetPickerModal,
  HowItWorksModal,
  StorePanel,
  TradesPanel,
} from './components/ModalsAndDrawers';
import {
  AppSettingsState,
  ContactsVerificationSubmitPayload,
  KycVerificationSubmitPayload,
  ProfileView,
  TwoFactorTogglePayload,
} from './components/ProfileView';
import { HelpView } from './components/HelpView';
import { MarketPurchaseItem, MarketView } from './components/MarketView';
import { PaymentTransaction, PaymentsView } from './components/PaymentsView';
import { getCurrencySymbol } from './components/AddAccountView';
import { AdminPanelSidebar, AdminTransactionItem } from './components/AdminPanelSidebar';
import {
  AuthScreenView,
  LandingView,
  PortalViewMode,
  RegistrationPayload,
} from './components/LandingAndAuthView';
import { AppBootSplash } from './components/AppBootSplash';
import { QuttexBrandLogo } from './components/QuttexBrandLogo';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  HelpCircle,
  Info,
  LineChart,
  Megaphone,
  Minus,
  Monitor,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  RotateCcw,
  ShoppingBag,
  Smartphone,
  Wallet,
  X,
  CheckCircle2,
  XCircle,
  Shield,
  ShieldCheck,
} from 'lucide-react';

interface ToastItem {
  id: string;
  title: string;
  subtitle: string;
  tone: 'win' | 'loss' | 'shield' | 'info';
}

interface EntryPricePopup {
  id: string;
  priceText: string;
}

interface PnlResultPopup {
  id: string;
  amountText: string;
  tone: 'win' | 'loss' | 'shield';
}

function formatToastMoney(
  val: number,
  ccy: AccountCurrency,
  configs: Record<AccountCurrency, CurrencyConfig>,
  forceSign = false
): string {
  const absFormatted = Math.abs(val).toFixed(2);
  const sign = val > 0 ? '+' : val < 0 ? '-' : forceSign ? '+' : '';
  if (ccy === 'USDT') return `${sign}${absFormatted} USDT`;
  const sym = getCurrencySymbol(ccy, configs);
  return `${sign}${sym}${absFormatted}`;
}

const MAX_SAVED_LIVE_TRADES = 10;
const MAX_SAVED_DEMO_TRADES = 10;

function normalizeVisibleTrades(list: ActiveTrade[]): {
  kept: ActiveTrade[];
  prunedIds: string[];
} {
  const sorted = [...list].sort((a, b) => b.openedAt - a.openedAt);
  const openTrades: ActiveTrade[] = [];
  const settledLive: ActiveTrade[] = [];
  const settledDemo: ActiveTrade[] = [];

  for (const t of sorted) {
    if (t.status === 'open') {
      openTrades.push(t);
    } else if (t.accountType === 'live') {
      settledLive.push(t);
    } else {
      settledDemo.push(t);
    }
  }

  const keptSettledLive = settledLive.slice(0, MAX_SAVED_LIVE_TRADES);
  const keptSettledDemo = settledDemo.slice(0, MAX_SAVED_DEMO_TRADES);
  const prunedIds = [
    ...settledLive.slice(MAX_SAVED_LIVE_TRADES).map((t) => t.id),
    ...settledDemo.slice(MAX_SAVED_DEMO_TRADES).map((t) => t.id),
  ];

  const kept = [...openTrades, ...keptSettledLive, ...keptSettledDemo].sort(
    (a, b) => b.openedAt - a.openedAt
  );
  return { kept, prunedIds };
}

function extractTimestampIso(val: unknown): string | undefined {
  if (typeof val === 'string' && val) return val;
  if (val && typeof val === 'object') {
    const ts = val as { toDate?: () => Date; seconds?: number };
    if (typeof ts.toDate === 'function') {
      try {
        return ts.toDate().toISOString();
      } catch {
        return undefined;
      }
    }
    if (typeof ts.seconds === 'number' && Number.isFinite(ts.seconds)) {
      return new Date(ts.seconds * 1000).toISOString();
    }
  }
  return undefined;
}

function sanitizeFirestoreCandles(candles: Candle[]) {
  return candles.slice(-200).map((c) => ({
    time: Math.round(c.time),
    open: Number(c.open.toFixed(6)),
    high: Number(c.high.toFixed(6)),
    low: Number(c.low.toFixed(6)),
    close: Number(c.close.toFixed(6)),
    volume: Math.round(c.volume ?? 45),
  }));
}

function updateCappedCandlesMap(
  prev: Record<string, Candle[]>,
  key: string,
  nextCandles: Candle[],
  maxSeries = 3
): Record<string, Candle[]> {
  const keys = Object.keys(prev);
  if (keys.length < maxSeries || key in prev) {
    return { ...prev, [key]: nextCandles };
  }
  const trimmed: Record<string, Candle[]> = {};
  const keepCount = Math.max(0, maxSeries - 1);
  for (let i = Math.max(0, keys.length - keepCount); i < keys.length; i++) {
    const k = keys[i];
    trimmed[k] = prev[k];
  }
  trimmed[key] = nextCandles;
  return trimmed;
}

export default function App() {
  // Viewport preview frame on desktop: 'desktop' (full-screen default) or 'phone'
  const [frameMode, setFrameMode] = useState<'desktop' | 'phone'>('desktop');
  const [isRightPanelOpen, setIsRightPanelOpen] = useState<boolean>(true);
  const [isMobileDockCollapsed, setIsMobileDockCollapsed] = useState<boolean>(false);

  // Trading Mode & Active Asset
  const [mode, setMode] = useState<TradingMode>('Fixed Time');
  const [selectedAsset, setSelectedAsset] = useState<TradingAsset>(TRADING_ASSETS[0]);
  const [timeframe, setTimeframe] = useState<TimeframeOption>('1m');

  // Global UTC-synchronized chart series store per asset+timeframe key
  const [candlesByKey, setCandlesByKey] = useState<Record<string, Candle[]>>(() => {
    const initial: Record<string, Candle[]> = {};
    const firstAsset = TRADING_ASSETS[0];
    if (firstAsset) {
      initial[`${firstAsset.id}_1m`] = generateInitialCandles(
        firstAsset,
        '1m',
        HISTORY_CANDLE_COUNT,
        undefined,
        Date.now()
      );
    }
    return initial;
  });

  const seriesKey = `${selectedAsset.id}_${timeframe}`;
  const isPhoneFrame = frameMode === 'phone';
  const [isTabHidden, setIsTabHidden] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.hidden : false
  );

  useEffect(() => {
    const onVisibility = () => setIsTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  // Account & Balances
  const [accountType, setAccountType] = useState<AccountType>('demo');
  const [currency, setCurrency] = useState<AccountCurrency>('BDT');
  const [demoBalance, setDemoBalance] = useState<number>(10000);
  const [liveBalance, setLiveBalance] = useState<number>(0);
  const accountDropdownRef = useRef<HTMLDivElement | null>(null);
  const [accountDropdownOpen, setAccountDropdownOpen] = useState(false);

  useEffect(() => {
    if (!accountDropdownOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (
        accountDropdownRef.current &&
        !accountDropdownRef.current.contains(e.target as Node)
      ) {
        setAccountDropdownOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAccountDropdownOpen(false);
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [accountDropdownOpen]);

  const activeBalance = accountType === 'demo' ? demoBalance : liveBalance;
  const activeCurrency: AccountCurrency = currency;
  const currencyMinTradeAmount = activeCurrency === 'BDT' ? 40 : 1;
  const currencyTradeStep = activeCurrency === 'BDT' ? 20 : 1;

  // Order Parameters (defaults to currency minimum: ৳40 BDT or 1 USDT/USD/EUR)
  const [amount, setAmount] = useState<number>(40);
  const amountTouchedRef = useRef<boolean>(false);
  const [durationIdx, setDurationIdx] = useState<number>(0); // 5s
  const [riskFreeEnabled, setRiskFreeEnabled] = useState<boolean>(false);
  const [riskFreeShields, setRiskFreeShields] = useState<number>(2);

  // Indicators, Signals & Chart Theme
  const [activeIndicators, setActiveIndicators] = useState<IndicatorType[]>([]);
  const [showSignals, setShowSignals] = useState<boolean>(false);
  const [chartBgTheme, setChartBgTheme] = useState<ChartBgThemeId>(() => {
    try {
      const saved = window.localStorage.getItem('altrix_chart_bg_theme_v1');
      return isValidChartBgThemeId(saved) ? saved : 'slate_dark';
    } catch {
      return 'slate_dark';
    }
  });

  // Active & Settled Trades
  const [trades, setTrades] = useState<ActiveTrade[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [entryPopup, setEntryPopup] = useState<EntryPricePopup | null>(null);
  const [pnlPopup, setPnlPopup] = useState<PnlResultPopup | null>(null);

  // Navigation & Drawers
  const [activeNav, setActiveNav] = useState<NavTab>('terminal');
  const [desktopSideTab, setDesktopSideTab] = useState<'trades' | 'store'>('trades');
  const [isAssetPickerOpen, setIsAssetPickerOpen] = useState(false);
  const [isWalletOpen, setIsWalletOpen] = useState(false);
  const [isHowItWorksOpen, setIsHowItWorksOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isMarketOpen, setIsMarketOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [portalView, setPortalView] = useState<PortalViewMode>('landing');
  const [isAuthResolved, setIsAuthResolved] = useState<boolean>(() => !auth);
  const [isMinBootDone, setIsMinBootDone] = useState<boolean>(false);
  const [bootSplashMounted, setBootSplashMounted] = useState<boolean>(true);

  // Firebase Auth & Cloud Scalability / Admin Control State
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isBootstrappedOwner, setIsBootstrappedOwner] = useState(false);
  const [userStatus, setUserStatus] = useState<'active' | 'suspended'>('active');
  const [userTradeControlMode, setUserTradeControlMode] = useState<TradeControlMode>('normal');
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig>(DEFAULT_PLATFORM_CONFIG);
  const [currencyConfigs, setCurrencyConfigs] =
    useState<Record<AccountCurrency, CurrencyConfig>>(DEFAULT_CURRENCY_CONFIGS);
  const [paymentMethods, setPaymentMethods] =
    useState<PaymentMethodConfig[]>(DEFAULT_PAYMENT_METHODS);
  const [promoCodes, setPromoCodes] = useState<PromoCodeConfig[]>(DEFAULT_PROMO_CODES);
  const [assetOverrides, setAssetOverrides] = useState<Record<string, MarketAssetOverride>>({});
  const [adminUsersList, setAdminUsersList] = useState<FirestoreUserAccount[]>([]);
  const [adminUids, setAdminUids] = useState<Set<string>>(() => new Set());
  const [adminTrades, setAdminTrades] = useState<ActiveTrade[]>([]);
  const [adminTransactions, setAdminTransactions] = useState<AdminTransactionItem[]>([]);

  const activeSymbol = getCurrencySymbol(currency, currencyConfigs);
  const minTradeLabel =
    activeCurrency === 'USDT' ? '1 USDT' : `${activeSymbol}${currencyMinTradeAmount}`;

  const [liveDepositedTotal, setLiveDepositedTotal] = useState<number>(0);
  const [vaultBalance, setVaultBalance] = useState<number>(0);
  const [paymentTransactions, setPaymentTransactions] = useState<PaymentTransaction[]>([]);
  const [boostCubesCount, setBoostCubesCount] = useState<number>(1);
  const [payoutBoostPercent, setPayoutBoostPercent] = useState<number>(0);
  const [marketPurchases, setMarketPurchases] = useState<MarketPurchaseItem[]>([
    {
      id: 'init-shields',
      title: 'Welcome Risk-Free Shields (2x)',
      category: 'Risk-Free & Shields',
      priceLabel: 'Free Gift',
      acquiredAt: 'Starter Pack',
      active: true,
    },
  ]);
  const [savedTraderId, setSavedTraderId] = useState<string>('');
  const [appSettings, setAppSettings] = useState<AppSettingsState>({
    soundEnabled: true,
    oneClickTrade: true,
    showGrid: true,
    displayName: 'Quttex',
    fullName: 'Quttex Trader',
    country: 'United States',
    email: 'trader@quttex.com',
    phone: '+880 1700-000000',
    contactsVerified: false,
    kycVerified: false,
    twoFactorEnabled: false,
    language: 'English',
    tradeNotifications: true,
    newsNotifications: true,
    avatarId: 'neon_hoodie',
  });
  const activeTraderId = useMemo(
    () => savedTraderId || deriveTraderId(authUser?.uid),
    [savedTraderId, authUser?.uid]
  );
  const activeAccountTrades = useMemo(
    () => trades.filter((t) => t.accountType === accountType),
    [trades, accountType]
  );
  const liveTradesOnly = useMemo(
    () => trades.filter((t) => t.accountType === 'live'),
    [trades]
  );

  const effectiveAssets = useMemo<TradingAsset[]>(
    () =>
      TRADING_ASSETS.map((a) => {
        const ov = assetOverrides[a.id];
        if (!ov) return a;
        return {
          ...a,
          enabled: ov.enabled,
          payout: Math.max(50, Math.min(99, ov.payout + platformConfig.globalPayoutBoost)),
          volatilityMultiplier: ov.volatilityMultiplier,
          trendBias: ov.trendBias,
        };
      }),
    [assetOverrides, platformConfig.globalPayoutBoost]
  );

  const activeAssetBase = useMemo(
    () => effectiveAssets.find((a) => a.id === selectedAsset.id) ?? selectedAsset,
    [effectiveAssets, selectedAsset]
  );

  const activeMarketSyncOptions = useMemo<MarketSyncOptions>(() => {
    const ov = assetOverrides[selectedAsset.id];
    return {
      globalVolatilityMultiplier: platformConfig.globalVolatilityMultiplier,
      volatilityMultiplier: ov?.volatilityMultiplier ?? activeAssetBase.volatilityMultiplier ?? 1,
      trendBias: ov?.trendBias ?? activeAssetBase.trendBias ?? 'neutral',
      priceOverride: ov?.priceOverride ?? 0,
    };
  }, [
    assetOverrides,
    selectedAsset.id,
    activeAssetBase.volatilityMultiplier,
    activeAssetBase.trendBias,
    platformConfig.globalVolatilityMultiplier,
  ]);

  const effectivePayout = Math.min(99, Math.max(50, activeAssetBase.payout + payoutBoostPercent));
  const effectiveAsset = useMemo(
    () => ({
      ...activeAssetBase,
      payout: effectivePayout,
    }),
    [activeAssetBase, effectivePayout]
  );

  const currentCandles = useMemo(
    () =>
      candlesByKey[seriesKey] ??
      generateInitialCandles(
        activeAssetBase,
        timeframe,
        HISTORY_CANDLE_COUNT,
        activeMarketSyncOptions
      ),
    [candlesByKey, seriesKey, activeAssetBase, timeframe, activeMarketSyncOptions]
  );

  const currentPrice =
    currentCandles.length > 0
      ? currentCandles[currentCandles.length - 1].close
      : activeAssetBase.basePrice;

  const isTerminalVisible = isAuthResolved && portalView === 'terminal' && Boolean(authUser);
  const isChartCovered =
    isWalletOpen ||
    isProfileOpen ||
    isAdminOpen ||
    isMarketOpen ||
    isHelpOpen ||
    isAssetPickerOpen ||
    (isPhoneFrame && activeNav === 'trades');
  const isChartPaused = !isTerminalVisible || isTabHidden || isChartCovered;

  const durationObj = DURATION_OPTIONS[durationIdx] ?? DURATION_OPTIONS[0];
  const potentialProfit = (amount * effectivePayout) / 100;

  const toastTimersRef = useRef<number[]>([]);
  const entryPopupTimerRef = useRef<number | null>(null);
  const pnlPopupTimerRef = useRef<number | null>(null);
  useEffect(() => {
    return () => {
      for (const id of toastTimersRef.current) {
        window.clearTimeout(id);
      }
      toastTimersRef.current = [];
      if (entryPopupTimerRef.current !== null) {
        window.clearTimeout(entryPopupTimerRef.current);
      }
      if (pnlPopupTimerRef.current !== null) {
        window.clearTimeout(pnlPopupTimerRef.current);
      }
    };
  }, []);

  const pushToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
    const timerId = window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
      toastTimersRef.current = toastTimersRef.current.filter((t) => t !== timerId);
    }, 3800);
    toastTimersRef.current.push(timerId);
  }, []);

  const showEntryPopup = useCallback((priceText: string) => {
    const id = `ep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    if (entryPopupTimerRef.current !== null) {
      window.clearTimeout(entryPopupTimerRef.current);
    }
    setEntryPopup({ id, priceText });
    entryPopupTimerRef.current = window.setTimeout(() => {
      setEntryPopup((cur) => (cur?.id === id ? null : cur));
      entryPopupTimerRef.current = null;
    }, 2400);
  }, []);

  const showPnlPopup = useCallback((amountText: string, tone: 'win' | 'loss' | 'shield') => {
    const id = `pnl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    if (pnlPopupTimerRef.current !== null) {
      window.clearTimeout(pnlPopupTimerRef.current);
    }
    setPnlPopup({ id, amountText, tone });
    pnlPopupTimerRef.current = window.setTimeout(() => {
      setPnlPopup((cur) => (cur?.id === id ? null : cur));
      pnlPopupTimerRef.current = null;
    }, 3200);
  }, []);

  const currencyRef = useRef(currency);
  currencyRef.current = currency;
  const currencyConfigsRef = useRef(currencyConfigs);
  currencyConfigsRef.current = currencyConfigs;
  const demoBalanceRef = useRef(demoBalance);
  demoBalanceRef.current = demoBalance;
  const liveBalanceRef = useRef(liveBalance);
  liveBalanceRef.current = liveBalance;
  const vaultBalanceRef = useRef(vaultBalance);
  vaultBalanceRef.current = vaultBalance;
  const chartBgThemeRef = useRef(chartBgTheme);
  chartBgThemeRef.current = chartBgTheme;
  const candlesByKeyRef = useRef(candlesByKey);
  candlesByKeyRef.current = candlesByKey;
  const timeframeRef = useRef(timeframe);
  timeframeRef.current = timeframe;
  const tradesRef = useRef(trades);
  tradesRef.current = trades;
  const tradeNotifyRef = useRef(appSettings.tradeNotifications);
  tradeNotifyRef.current = appSettings.tradeNotifications;
  const authUserRef = useRef(authUser);
  authUserRef.current = authUser;
  const isAdminRef = useRef(isAdmin);
  isAdminRef.current = isAdmin;
  const userTradeControlRef = useRef(userTradeControlMode);
  userTradeControlRef.current = userTradeControlMode;
  const assetOverridesRef = useRef(assetOverrides);
  assetOverridesRef.current = assetOverrides;
  const globalVolMultRef = useRef(platformConfig.globalVolatilityMultiplier);
  globalVolMultRef.current = platformConfig.globalVolatilityMultiplier;
  const userCreatedAtRef = useRef<unknown>(null);
  const hasCloudPromosRef = useRef(false);
  const pendingRegistrationRef = useRef<{ fullName?: string; country?: string } | null>(null);
  const prevTxStatusesRef = useRef<Map<string, PaymentTransaction['status']> | null>(null);
  const lastChartTickMsRef = useRef<number>(Date.now());
  const inFlightTxIdsRef = useRef<Set<string>>(new Set());
  const inFlightTradeIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const brand = (platformConfig.brandName || 'Quttex').trim();
    document.title = `${brand} — Binary & Fixed-Time Trading`;
  }, [platformConfig.brandName]);

  const syncUserAccountToCloud = useCallback(
    async (overrides?: {
      displayName?: string;
      avatarId?: TraderAvatarId;
      traderId?: string;
      currency?: AccountCurrency;
      activeAccount?: AccountType;
      demoBalance?: number;
      liveBalance?: number;
      vaultBalance?: number;
      riskFreeShields?: number;
      boostCubesCount?: number;
      chartBgTheme?: ChartBgThemeId;
      language?: AppLanguage;
      soundEnabled?: boolean;
      showGrid?: boolean;
      oneClickTrade?: boolean;
      tradeNotifications?: boolean;
      newsNotifications?: boolean;
    }) => {
      const u = authUserRef.current;
      if (!db || !isCloudSignedInUser(u)) return;
      if (userStatus === 'suspended' && !isAdminRef.current) return;

      const userRef = doc(db, 'users', u.uid);

      try {
        let docExists = userCreatedAtRef.current !== null;
        if (!docExists) {
          try {
            const existingSnap = await getDoc(userRef);
            if (existingSnap.exists()) {
              userCreatedAtRef.current = existingSnap.data().createdAt ?? serverTimestamp();
              docExists = true;
            }
          } catch {
            docExists = false;
          }
        }

        if (docExists) {
          const updatePatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
          let hasFieldUpdate = false;

          if (overrides?.displayName !== undefined) {
            updatePatch.displayName = safeStr(overrides.displayName, 'Quttex', 40);
            hasFieldUpdate = true;
          }
          if (overrides?.avatarId !== undefined && isValidTraderAvatarId(overrides.avatarId)) {
            updatePatch.avatarId = overrides.avatarId;
            hasFieldUpdate = true;
          }
          if (overrides?.traderId !== undefined && /^\d{6,12}$/.test(overrides.traderId.trim())) {
            updatePatch.traderId = overrides.traderId.trim();
            hasFieldUpdate = true;
          }
          if (overrides?.currency !== undefined && isValidCurrency(overrides.currency)) {
            updatePatch.currency = overrides.currency;
            hasFieldUpdate = true;
          }
          if (overrides?.activeAccount === 'demo' || overrides?.activeAccount === 'live') {
            updatePatch.activeAccount = overrides.activeAccount;
            hasFieldUpdate = true;
          }
          if (overrides?.demoBalance !== undefined) {
            updatePatch.demoBalance = roundMoney(overrides.demoBalance, demoBalanceRef.current);
            hasFieldUpdate = true;
          }
          if (overrides?.liveBalance !== undefined) {
            updatePatch.liveBalance = roundMoney(overrides.liveBalance, liveBalanceRef.current);
            hasFieldUpdate = true;
          }
          if (overrides?.vaultBalance !== undefined) {
            updatePatch.vaultBalance = roundMoney(overrides.vaultBalance, vaultBalanceRef.current);
            hasFieldUpdate = true;
          }
          if (overrides?.riskFreeShields !== undefined) {
            updatePatch.riskFreeShields = Math.round(
              safeNum(overrides.riskFreeShields, 0, 0, 10000)
            );
            hasFieldUpdate = true;
          }
          if (overrides?.boostCubesCount !== undefined) {
            updatePatch.boostCubesCount = Math.round(
              safeNum(overrides.boostCubesCount, 0, 0, 1000)
            );
            hasFieldUpdate = true;
          }
          if (
            overrides?.chartBgTheme !== undefined &&
            isValidChartBgThemeId(overrides.chartBgTheme)
          ) {
            updatePatch.chartBgTheme = overrides.chartBgTheme;
            hasFieldUpdate = true;
          }
          if (overrides?.language !== undefined && isValidAppLanguage(overrides.language)) {
            updatePatch.language = overrides.language;
            hasFieldUpdate = true;
          }
          if (overrides?.soundEnabled !== undefined) {
            updatePatch.soundEnabled = Boolean(overrides.soundEnabled);
            hasFieldUpdate = true;
          }
          if (overrides?.showGrid !== undefined) {
            updatePatch.showGrid = Boolean(overrides.showGrid);
            hasFieldUpdate = true;
          }
          if (overrides?.oneClickTrade !== undefined) {
            updatePatch.oneClickTrade = Boolean(overrides.oneClickTrade);
            hasFieldUpdate = true;
          }
          if (overrides?.tradeNotifications !== undefined) {
            updatePatch.tradeNotifications = Boolean(overrides.tradeNotifications);
            hasFieldUpdate = true;
          }
          if (overrides?.newsNotifications !== undefined) {
            updatePatch.newsNotifications = Boolean(overrides.newsNotifications);
            hasFieldUpdate = true;
          }

          if (!hasFieldUpdate) return;
          await updateDoc(userRef, updatePatch);
        } else {
          const isAdminUser = isAdminRef.current;
          const initialTheme = overrides?.chartBgTheme ?? chartBgThemeRef.current;
          const initialDoc = {
            uid: u.uid,
            displayName: safeStr(
              overrides?.displayName ?? appSettings.displayName ?? u.displayName,
              'Quttex',
              40
            ),
            avatarId: isValidTraderAvatarId(overrides?.avatarId ?? appSettings.avatarId)
              ? overrides?.avatarId ?? appSettings.avatarId
              : 'neon_hoodie',
            traderId: deriveTraderId(u.uid),
            currency:
              overrides?.currency && isValidCurrency(overrides.currency)
                ? overrides.currency
                : currencyRef.current,
            activeAccount: (overrides?.activeAccount ?? accountType) === 'live' ? 'live' : 'demo',
            demoBalance: isAdminUser
              ? roundMoney(overrides?.demoBalance ?? demoBalanceRef.current, 10000)
              : Math.min(10000, roundMoney(overrides?.demoBalance ?? demoBalanceRef.current, 10000)),
            liveBalance: isAdminUser
              ? roundMoney(overrides?.liveBalance ?? liveBalanceRef.current, 0)
              : 0,
            vaultBalance: isAdminUser
              ? roundMoney(overrides?.vaultBalance ?? vaultBalanceRef.current, 0)
              : 0,
            riskFreeShields: isAdminUser
              ? Math.round(safeNum(overrides?.riskFreeShields ?? riskFreeShields, 0, 0, 10000))
              : Math.min(2, Math.round(safeNum(overrides?.riskFreeShields ?? riskFreeShields, 0, 0, 2))),
            boostCubesCount: isAdminUser
              ? Math.round(safeNum(overrides?.boostCubesCount ?? boostCubesCount, 0, 0, 1000))
              : Math.min(1, Math.round(safeNum(overrides?.boostCubesCount ?? boostCubesCount, 0, 0, 1))),
            kycVerified: isAdminUser ? Boolean(appSettings.kycVerified) : false,
            contactsVerified: false,
            twoFactorEnabled: false,
            language: appSettings.language,
            soundEnabled: appSettings.soundEnabled,
            showGrid: appSettings.showGrid,
            oneClickTrade: appSettings.oneClickTrade,
            tradeNotifications: appSettings.tradeNotifications,
            newsNotifications: appSettings.newsNotifications,
            status: isAdminUser ? userStatus : ('active' as const),
            tradeControlMode: isAdminUser ? userTradeControlRef.current : ('normal' as const),
            ...(isValidChartBgThemeId(initialTheme) ? { chartBgTheme: initialTheme } : {}),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(userRef, initialDoc, { merge: false });
          const createdSnap = await getDoc(userRef);
          if (createdSnap.exists()) {
            userCreatedAtRef.current = createdSnap.data().createdAt;
          }
        }
      } catch (err) {
        logFirestoreWarning(err, OperationType.WRITE, `users/${u.uid}`);
      }
    },
    [
      accountType,
      appSettings.avatarId,
      appSettings.displayName,
      appSettings.kycVerified,
      appSettings.language,
      appSettings.newsNotifications,
      appSettings.oneClickTrade,
      appSettings.showGrid,
      appSettings.soundEnabled,
      appSettings.tradeNotifications,
      boostCubesCount,
      riskFreeShields,
      userStatus,
    ]
  );

  const writeAllDefaultConfigsToFirestore = useCallback(
    async (onlyIfMissing: boolean, allowMarketSeriesList = false) => {
      if (!db) return;
      const activeDb = db;

      const pendingOps: Array<{
        ref: DocumentReference;
        data: Record<string, unknown>;
        mode: 'set' | 'update';
      }> = [];

      const flushPendingOps = async () => {
        const CHUNK_SIZE = 200;
        for (let i = 0; i < pendingOps.length; i += CHUNK_SIZE) {
          const chunk = pendingOps.slice(i, i + CHUNK_SIZE);
          const batch = writeBatch(activeDb);
          for (const op of chunk) {
            if (op.mode === 'set') batch.set(op.ref, op.data);
            else batch.update(op.ref, op.data);
          }
          await batch.commit();
        }
      };

      const sanitizedPlatform = sanitizePlatformConfig(DEFAULT_PLATFORM_CONFIG);
      const cfgRef = doc(activeDb, 'platform_config', 'global');
      const cfgSnap = onlyIfMissing ? await getDoc(cfgRef) : null;
      if (!onlyIfMissing || !cfgSnap?.exists()) {
        pendingOps.push({
          ref: cfgRef,
          mode: 'set',
          data: {
            ...sanitizedPlatform,
            updatedAt: serverTimestamp(),
          },
        });
      } else {
        const existingData = cfgSnap.data() as Record<string, unknown>;
        const missing = extractMissingDefaultFields(
          existingData,
          sanitizedPlatform as unknown as Record<string, unknown>
        );
        const rawExistingBrand = String(existingData.brandName ?? '').trim().toLowerCase();
        const needsBrandUpgrade =
          !rawExistingBrand || rawExistingBrand === 'altrix' || rawExistingBrand === 'apextrade';
        if (missing || needsBrandUpgrade) {
          pendingOps.push({
            ref: cfgRef,
            mode: 'update',
            data: {
              ...(missing ?? {}),
              ...(needsBrandUpgrade ? { brandName: DEFAULT_PLATFORM_CONFIG.brandName } : {}),
              updatedAt: serverTimestamp(),
            },
          });
        }
      }

      const existingMethods = new Map<string, Record<string, unknown>>();
      if (onlyIfMissing) {
        const methodsSnap = await getDocs(collection(activeDb, 'payment_methods'));
        methodsSnap.forEach((d) => existingMethods.set(d.id, d.data() as Record<string, unknown>));
      }
      const isLegacyPreMultiNumberSeed =
        onlyIfMissing &&
        existingMethods.size > 0 &&
        existingMethods.get('nagad')?.agentAccounts === undefined &&
        existingMethods.get('bkash')?.agentAccounts === undefined;

      const existingCurrencies = new Map<string, Record<string, unknown>>();
      if (onlyIfMissing) {
        const currSnap = await getDocs(collection(activeDb, 'currencies'));
        currSnap.forEach((d) => existingCurrencies.set(d.id, d.data() as Record<string, unknown>));
      }
      for (const c of Object.values(DEFAULT_CURRENCY_CONFIGS)) {
        const sanitized = sanitizeCurrencyConfig(c);
        const existing = existingCurrencies.get(c.code);
        if (!onlyIfMissing || !existing) {
          pendingOps.push({
            ref: doc(activeDb, 'currencies', c.code),
            mode: 'set',
            data: { ...sanitized, updatedAt: serverTimestamp() },
          });
        } else {
          const missing = extractMissingDefaultFields(
            existing,
            sanitized as unknown as Record<string, unknown>
          );
          const legacyCcyPatch: Record<string, unknown> = missing ? { ...missing } : {};
          if (isLegacyPreMultiNumberSeed) {
            if (c.code === 'BDT' && Number(existing.minDeposit) === 1200) {
              legacyCcyPatch.minDeposit = 500;
              if (
                Array.isArray(existing.quickDepositPresets) &&
                existing.quickDepositPresets.join(',') === '2400,3600,12000,20000'
              ) {
                legacyCcyPatch.quickDepositPresets = [500, 1200, 3600, 12000];
              }
            } else if (
              (c.code === 'USD' || c.code === 'USDT' || c.code === 'EUR') &&
              Number(existing.minDeposit) === 10
            ) {
              legacyCcyPatch.minDeposit = 8;
            }
          }
          if (Object.keys(legacyCcyPatch).length > 0) {
            pendingOps.push({
              ref: doc(activeDb, 'currencies', c.code),
              mode: 'update',
              data: { ...legacyCcyPatch, updatedAt: serverTimestamp() },
            });
          }
        }
      }

      for (const m of DEFAULT_PAYMENT_METHODS) {
        const sanitized = sanitizePaymentMethodConfig(m);
        const existing = existingMethods.get(m.id);
        if (!onlyIfMissing || !existing) {
          pendingOps.push({
            ref: doc(activeDb, 'payment_methods', m.id),
            mode: 'set',
            data: { ...sanitized, updatedAt: serverTimestamp() },
          });
        } else {
          const patch: Record<string, unknown> = {};
          if (existing.agentAccounts === undefined) {
            const existingPrimary =
              typeof existing.agentAccount === 'string' && existing.agentAccount.trim().length > 0
                ? existing.agentAccount.trim().slice(0, 120)
                : sanitized.agentAccount;
            patch.agentAccounts = [existingPrimary];
            if ((m.id === 'nagad' || m.id === 'bkash') && Number(existing.minBdt) === 1500) {
              patch.minBdt = 500;
            }
          }
          const missing = extractMissingDefaultFields(
            existing,
            sanitized as unknown as Record<string, unknown>
          );
          if (missing) {
            for (const [k, v] of Object.entries(missing)) {
              if (patch[k] === undefined) patch[k] = v;
            }
          }
          if (Object.keys(patch).length > 0) {
            pendingOps.push({
              ref: doc(activeDb, 'payment_methods', m.id),
              mode: 'update',
              data: { ...patch, updatedAt: serverTimestamp() },
            });
          }
        }
      }

      const promosSnap = onlyIfMissing
        ? await getDocs(query(collection(activeDb, 'promo_codes'), limit(1)))
        : null;
      if (!onlyIfMissing || promosSnap?.empty) {
        for (const p of DEFAULT_PROMO_CODES) {
          const sanitized = sanitizePromoCodeConfig(p);
          if (!sanitized) continue;
          pendingOps.push({
            ref: doc(activeDb, 'promo_codes', sanitized.code),
            mode: 'set',
            data: { ...sanitized, updatedAt: serverTimestamp() },
          });
        }
      }

      const existingAssets = new Map<string, Record<string, unknown>>();
      if (onlyIfMissing) {
        const assetsSnap = await getDocs(collection(activeDb, 'market_assets'));
        assetsSnap.forEach((d) => existingAssets.set(d.id, d.data() as Record<string, unknown>));
      }
      for (const a of TRADING_ASSETS) {
        const defaultOv = sanitizeMarketAssetConfig({
          id: a.id,
          name: a.name,
          enabled: true,
          payout: a.payout,
          volatilityMultiplier: 1.0,
          trendBias: 'neutral',
          priceOverride: 0,
        });
        const existing = existingAssets.get(a.id);
        if (!onlyIfMissing || !existing) {
          pendingOps.push({
            ref: doc(activeDb, 'market_assets', a.id),
            mode: 'set',
            data: { ...defaultOv, updatedAt: serverTimestamp() },
          });
        } else {
          const missing = extractMissingDefaultFields(
            existing,
            defaultOv as unknown as Record<string, unknown>
          );
          if (missing) {
            pendingOps.push({
              ref: doc(activeDb, 'market_assets', a.id),
              mode: 'update',
              data: { ...missing, updatedAt: serverTimestamp() },
            });
          }
        }
      }

      if (!onlyIfMissing || allowMarketSeriesList) {
        const existingSeriesIds = new Set<string>();
        if (onlyIfMissing) {
          const seriesSnap = await getDocs(collection(activeDb, 'market_series'));
          seriesSnap.forEach((d) => existingSeriesIds.add(d.id));
        }
        for (const a of TRADING_ASSETS) {
          const key = `${a.id}_1m`;
          if (onlyIfMissing && existingSeriesIds.has(key)) continue;
          const fresh = generateInitialCandles(a, '1m', 240);
          const sanitized = sanitizeFirestoreCandles(fresh);
          if (sanitized.length > 0) {
            const lastClose = sanitized[sanitized.length - 1].close;
            pendingOps.push({
              ref: doc(activeDb, 'market_series', key),
              mode: 'set',
              data: {
                seriesId: key,
                assetId: a.id,
                timeframe: '1m',
                candles: sanitized,
                lastClose: lastClose > 0 ? lastClose : a.basePrice,
                updatedAt: serverTimestamp(),
              },
            });
          }
        }
      }

      if (pendingOps.length > 0) {
        await flushPendingOps();
      }
    },
    []
  );

  useEffect(() => {
    const minTimer = window.setTimeout(() => setIsMinBootDone(true), 1050);
    const failSafeTimer = window.setTimeout(() => setIsAuthResolved(true), 3200);
    return () => {
      window.clearTimeout(minTimer);
      window.clearTimeout(failSafeTimer);
    };
  }, []);

  const isBootComplete = isAuthResolved && isMinBootDone;

  useEffect(() => {
    if (!isBootComplete) return;
    const unmountTimer = window.setTimeout(() => setBootSplashMounted(false), 360);
    return () => window.clearTimeout(unmountTimer);
  }, [isBootComplete]);

  // Firebase Startup Check & Auth State Subscription
  useEffect(() => {
    if (!auth || !db) return;
    const activeAuth = auth;
    const activeDb = db;

    void testConnection();

    const seedDefaultConfigsIfMissing = async (isOwner: boolean) => {
      try {
        await writeAllDefaultConfigsToFirestore(true, isOwner);
      } catch (err) {
        logFirestoreWarning(err, OperationType.WRITE, 'platform_seed');
      }
    };

    const unsubAuth = onAuthStateChanged(activeAuth, async (user) => {
      setAuthUser(user);
      if (!user) {
        setIsAdmin(false);
        setIsBootstrappedOwner(false);
        setIsAdminOpen(false);
        setIsProfileOpen(false);
        setIsWalletOpen(false);
        setIsMarketOpen(false);
        setIsHelpOpen(false);
        setPortalView((prev) => (prev === 'terminal' ? 'landing' : prev));
        userCreatedAtRef.current = null;
        setSavedTraderId('');
        setAdminUsersList([]);
        setAdminUids(new Set());
        setAdminTrades([]);
        setAdminTransactions([]);
        setTrades([]);
        setPaymentTransactions([]);
        setLiveDepositedTotal(0);
        setAppSettings({
          soundEnabled: true,
          oneClickTrade: true,
          showGrid: true,
          displayName: 'Quttex',
          fullName: 'Quttex Trader',
          country: 'United States',
          email: 'trader@quttex.com',
          phone: '+880 1700-000000',
          contactsVerified: false,
          kycVerified: false,
          twoFactorEnabled: false,
          language: 'English',
          tradeNotifications: true,
          newsNotifications: true,
          avatarId: 'neon_hoodie',
        });
        amountTouchedRef.current = false;
        setAmount(40);
        setIsAuthResolved(true);
        return;
      }

      const ownerAdmin = isVerifiedOwnerEmail(user);
      setIsBootstrappedOwner(ownerAdmin);
      let resolvedAdmin = ownerAdmin;

      if (!ownerAdmin && user.emailVerified) {
        try {
          const adminDoc = await getDoc(doc(activeDb, 'admins', user.uid));
          if (adminDoc.exists()) resolvedAdmin = true;
        } catch (err) {
          logFirestoreWarning(err, OperationType.GET, `admins/${user.uid}`);
        }
      }
      setIsAdmin(resolvedAdmin);
      setPortalView('terminal');
      setIsAuthResolved(true);

      const cloudVerified = isCloudVerifiedUser(user);
      if (resolvedAdmin && cloudVerified) {
        void seedDefaultConfigsIfMissing(ownerAdmin);
      }

      const pendingReg = pendingRegistrationRef.current;
      pendingRegistrationRef.current = null;

      const chosenFullName = safeStr(
        pendingReg?.fullName || user.displayName || appSettings.fullName,
        'Quttex Trader',
        80
      );
      const chosenDisplayName = safeStr(
        pendingReg?.fullName || user.displayName || appSettings.displayName,
        'Quttex',
        40
      );
      const chosenCountry = safeStr(pendingReg?.country || appSettings.country, 'United States', 60);
      const derivedId = deriveTraderId(user.uid);
      setSavedTraderId(derivedId);

      if (!isCloudSignedInUser(user)) {
        setAppSettings((prev) => ({
          ...prev,
          displayName: chosenDisplayName,
          fullName: chosenFullName,
          country: chosenCountry,
          email: getUserNormalizedEmail(user) || prev.email,
        }));
        return;
      }

      const userRef = doc(activeDb, 'users', user.uid);
      try {
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          const safeDemo = Math.min(10000, roundMoney(demoBalanceRef.current, 10000));
          const initialTheme = chartBgThemeRef.current;
          const initialDoc = {
            uid: user.uid,
            displayName: chosenDisplayName,
            avatarId: 'neon_hoodie' as TraderAvatarId,
            traderId: derivedId,
            currency: 'BDT' as AccountCurrency,
            activeAccount: 'demo' as AccountType,
            demoBalance: resolvedAdmin ? roundMoney(demoBalanceRef.current, 10000) : safeDemo,
            liveBalance: resolvedAdmin ? roundMoney(liveBalanceRef.current, 0) : 0,
            vaultBalance: resolvedAdmin ? roundMoney(vaultBalanceRef.current, 0) : 0,
            riskFreeShields: resolvedAdmin
              ? Math.round(safeNum(riskFreeShields, 0, 0, 10000))
              : Math.min(2, Math.round(safeNum(riskFreeShields, 0, 0, 2))),
            boostCubesCount: resolvedAdmin
              ? Math.round(safeNum(boostCubesCount, 0, 0, 1000))
              : Math.min(1, Math.round(safeNum(boostCubesCount, 0, 0, 1))),
            kycVerified: false,
            contactsVerified: false,
            twoFactorEnabled: false,
            language: 'English' as AppLanguage,
            soundEnabled: true,
            showGrid: true,
            oneClickTrade: true,
            tradeNotifications: true,
            newsNotifications: true,
            status: 'active' as const,
            tradeControlMode: 'normal' as const,
            ...(isValidChartBgThemeId(initialTheme) ? { chartBgTheme: initialTheme } : {}),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(userRef, initialDoc);
          const createdSnap = await getDoc(userRef);
          if (createdSnap.exists()) {
            userCreatedAtRef.current = createdSnap.data().createdAt;
          }
        } else {
          userCreatedAtRef.current = snap.data().createdAt;
        }

        const privateRef = doc(activeDb, 'users', user.uid, 'private', 'info');
        const privateSnap = await getDoc(privateRef);
        if (privateSnap.exists()) {
          const pd = privateSnap.data();
          setAppSettings((prev) => ({
            ...prev,
            email: String(pd.email || user.email || prev.email),
            phone: String(pd.phone || prev.phone),
            fullName: String(pd.fullName || chosenFullName),
            country: String(pd.country || chosenCountry),
            kycDocumentType:
              pd.kycDocumentType === 'nid' ||
              pd.kycDocumentType === 'passport' ||
              pd.kycDocumentType === 'driving_license'
                ? (pd.kycDocumentType as KycDocumentType)
                : prev.kycDocumentType,
            kycDocumentMasked:
              typeof pd.kycDocumentMasked === 'string'
                ? pd.kycDocumentMasked
                : prev.kycDocumentMasked,
            kycDob: typeof pd.kycDob === 'string' ? pd.kycDob : prev.kycDob,
            kycVerifiedAt: extractTimestampIso(pd.kycVerifiedAt) ?? prev.kycVerifiedAt,
            contactsVerifiedAt:
              extractTimestampIso(pd.contactsVerifiedAt) ?? prev.contactsVerifiedAt,
            twoFactorSecret:
              typeof pd.twoFactorSecret === 'string' ? pd.twoFactorSecret : prev.twoFactorSecret,
          }));
        } else {
          await setDoc(privateRef, {
            uid: user.uid,
            email: (user.email || appSettings.email || '').slice(0, 120),
            phone: (appSettings.phone || '').slice(0, 32),
            fullName: chosenFullName,
            country: chosenCountry,
            updatedAt: serverTimestamp(),
          });
          setAppSettings((prev) => ({
            ...prev,
            displayName: chosenDisplayName,
            fullName: chosenFullName,
            country: chosenCountry,
            email: user.email || prev.email,
          }));
        }
      } catch (err) {
        logFirestoreWarning(err, OperationType.WRITE, `users/${user.uid}`);
      }
    });

    return () => unsubAuth();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Global Platform Config, Currencies, Gateways, Promos & Market Overrides (O(1) shared listeners)
  useEffect(() => {
    if (!db) return;
    const unsubConfig = onSnapshot(
      doc(db, 'platform_config', 'global'),
      (snap) => {
        if (!snap.exists()) return;
        setPlatformConfig(parsePlatformConfigSnapshot(snap.data() as Record<string, unknown>));
      },
      (err) => logFirestoreWarning(err, OperationType.GET, 'platform_config/global')
    );

    const unsubCurrencies = onSnapshot(
      collection(db, 'currencies'),
      (snap) => {
        if (snap.empty) return;
        setCurrencyConfigs(() => {
          const merged: Record<AccountCurrency, CurrencyConfig> = {
            ...DEFAULT_CURRENCY_CONFIGS,
          };
          snap.forEach((docSnap) => {
            if (!isValidCurrency(docSnap.id)) return;
            const code = docSnap.id;
            merged[code] = parseCurrencyConfigSnapshot(
              code,
              docSnap.data() as Record<string, unknown>,
              merged[code]
            );
          });
          return merged;
        });
      },
      (err) => logFirestoreWarning(err, OperationType.LIST, 'currencies')
    );

    const unsubMethods = onSnapshot(
      collection(db, 'payment_methods'),
      (snap) => {
        if (snap.empty) return;
        const remoteMap = new Map<string, PaymentMethodConfig>();
        snap.forEach((docSnap) => {
          const fallback = DEFAULT_PAYMENT_METHODS.find((m) => m.id === docSnap.id);
          remoteMap.set(
            docSnap.id,
            parsePaymentMethodSnapshot(docSnap.id, docSnap.data() as Record<string, unknown>, fallback)
          );
        });

        const mergedList = DEFAULT_PAYMENT_METHODS.map((m) => remoteMap.get(m.id) ?? m);
        remoteMap.forEach((val, key) => {
          if (!DEFAULT_PAYMENT_METHODS.some((m) => m.id === key)) {
            mergedList.push(val);
          }
        });
        setPaymentMethods(mergedList);
      },
      (err) => logFirestoreWarning(err, OperationType.LIST, 'payment_methods')
    );

    const unsubPromos = onSnapshot(
      collection(db, 'promo_codes'),
      (snap) => {
        if (snap.empty) {
          if (hasCloudPromosRef.current) setPromoCodes([]);
          return;
        }
        hasCloudPromosRef.current = true;
        const list: PromoCodeConfig[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data() as Record<string, unknown>;
          const parsed = sanitizePromoCodeConfig({
            code: String(d.code ?? docSnap.id),
            subtitle: String(d.subtitle ?? 'Deposit Bonus'),
            bonusPercent: Number(d.bonusPercent ?? 0),
            enabled: d.enabled !== false,
          });
          if (parsed) list.push(parsed);
        });
        setPromoCodes(list);
      },
      (err) => logFirestoreWarning(err, OperationType.LIST, 'promo_codes')
    );

    const unsubAssets = onSnapshot(
      collection(db, 'market_assets'),
      (snap) => {
        const next: Record<string, MarketAssetOverride> = {};
        snap.forEach((docSnap) => {
          const d = docSnap.data() as Record<string, unknown>;
          const parsed = sanitizeMarketAssetConfig({
            id: docSnap.id,
            name: String(d.name ?? docSnap.id),
            enabled: d.enabled !== false,
            payout: Number(d.payout ?? 90),
            volatilityMultiplier: Number(d.volatilityMultiplier ?? 1),
            trendBias:
              d.trendBias === 'bullish' || d.trendBias === 'bearish' ? d.trendBias : 'neutral',
            priceOverride: Number(d.priceOverride ?? 0),
          });
          next[docSnap.id] = parsed;
        });
        setAssetOverrides(next);
      },
      (err) => logFirestoreWarning(err, OperationType.LIST, 'market_assets')
    );

    return () => {
      unsubConfig();
      unsubCurrencies();
      unsubMethods();
      unsubPromos();
      unsubAssets();
    };
  }, []);

  // Synchronize global UTC candlestick history whenever asset, timeframe, or admin market overrides change
  useEffect(() => {
    const nowMs = Date.now();
    lastChartTickMsRef.current = nowMs;
    const syncList = generateInitialCandles(
      activeAssetBase,
      timeframe,
      HISTORY_CANDLE_COUNT,
      activeMarketSyncOptions,
      nowMs
    );
    setCandlesByKey((prev) => updateCappedCandlesMap(prev, seriesKey, syncList));
  }, [seriesKey, activeAssetBase, timeframe, activeMarketSyncOptions]);

  // Authenticated User Real-time Profile, Trades, & Transactions Sync
  useEffect(() => {
    if (!db || !isCloudSignedInUser(authUser)) return;
    const activeDb = db;
    const verifiedUser = authUser!;

    const unsubUser = onSnapshot(
      doc(activeDb, 'users', verifiedUser.uid),
      (snap) => {
        if (!snap.exists()) return;
        const raw = snap.data() as Record<string, unknown>;
        userCreatedAtRef.current = raw.createdAt;
        const parsed = parseUserAccountSnapshot(snap.id, raw);
        const prevCcy = currencyRef.current;
        setCurrency(parsed.currency);
        currencyRef.current = parsed.currency;
        const prevMinForCcy = prevCcy === 'BDT' ? 40 : 1;
        const nextMinForParsed = parsed.currency === 'BDT' ? 40 : 1;
        if (!amountTouchedRef.current || prevCcy !== parsed.currency) {
          setAmount((prev) =>
            !amountTouchedRef.current || (prevCcy !== parsed.currency && prev <= prevMinForCcy)
              ? nextMinForParsed
              : Math.max(nextMinForParsed, prev)
          );
        }
        setAccountType(parsed.activeAccount);
        setDemoBalance(parsed.demoBalance);
        demoBalanceRef.current = parsed.demoBalance;
        setLiveBalance(parsed.liveBalance);
        liveBalanceRef.current = parsed.liveBalance;
        setVaultBalance(parsed.vaultBalance);
        vaultBalanceRef.current = parsed.vaultBalance;
        setRiskFreeShields(parsed.riskFreeShields);
        setBoostCubesCount(parsed.boostCubesCount);
        setUserStatus(parsed.status);
        setUserTradeControlMode(parsed.tradeControlMode);
        if (parsed.chartBgTheme) {
          setChartBgTheme(parsed.chartBgTheme);
          chartBgThemeRef.current = parsed.chartBgTheme;
        }
        if (parsed.traderId) {
          setSavedTraderId(parsed.traderId);
        } else {
          const derived = deriveTraderId(verifiedUser.uid);
          setSavedTraderId(derived);
          void updateDoc(doc(activeDb, 'users', verifiedUser.uid), {
            traderId: derived,
            updatedAt: serverTimestamp(),
          }).catch(() => undefined);
        }
        setAppSettings((prev) => ({
          ...prev,
          displayName: parsed.displayName || prev.displayName,
          avatarId: parsed.avatarId ?? prev.avatarId,
          kycVerified: parsed.kycVerified,
          contactsVerified: parsed.contactsVerified ?? prev.contactsVerified,
          twoFactorEnabled: parsed.twoFactorEnabled ?? prev.twoFactorEnabled,
          language: parsed.language ?? prev.language,
          soundEnabled: parsed.soundEnabled ?? prev.soundEnabled,
          showGrid: parsed.showGrid ?? prev.showGrid,
          oneClickTrade: parsed.oneClickTrade ?? prev.oneClickTrade,
          tradeNotifications: parsed.tradeNotifications ?? prev.tradeNotifications,
          newsNotifications: parsed.newsNotifications ?? prev.newsNotifications,
          email: verifiedUser.email || prev.email,
        }));
      },
      (err) => logFirestoreWarning(err, OperationType.GET, `users/${verifiedUser.uid}`)
    );

    const unsubPrivate = onSnapshot(
      doc(activeDb, 'users', verifiedUser.uid, 'private', 'info'),
      (snap) => {
        if (!snap.exists()) return;
        const pd = snap.data() as Record<string, unknown>;
        setAppSettings((prev) => ({
          ...prev,
          email: typeof pd.email === 'string' && pd.email ? pd.email : prev.email,
          phone: typeof pd.phone === 'string' && pd.phone ? pd.phone : prev.phone,
          fullName: typeof pd.fullName === 'string' && pd.fullName ? pd.fullName : prev.fullName,
          country: typeof pd.country === 'string' && pd.country ? pd.country : prev.country,
          kycDocumentType:
            pd.kycDocumentType === 'nid' ||
            pd.kycDocumentType === 'passport' ||
            pd.kycDocumentType === 'driving_license'
              ? pd.kycDocumentType
              : prev.kycDocumentType,
          kycDocumentMasked:
            typeof pd.kycDocumentMasked === 'string'
              ? pd.kycDocumentMasked
              : prev.kycDocumentMasked,
          kycDob: typeof pd.kycDob === 'string' ? pd.kycDob : prev.kycDob,
          kycVerifiedAt: extractTimestampIso(pd.kycVerifiedAt) ?? prev.kycVerifiedAt,
          contactsVerifiedAt:
            extractTimestampIso(pd.contactsVerifiedAt) ?? prev.contactsVerifiedAt,
          twoFactorSecret:
            typeof pd.twoFactorSecret === 'string' ? pd.twoFactorSecret : prev.twoFactorSecret,
        }));
      },
      (err) =>
        logFirestoreWarning(err, OperationType.GET, `users/${verifiedUser.uid}/private/info`)
    );

    const tradesQ = query(
      collection(activeDb, 'trades'),
      where('userId', '==', verifiedUser.uid),
      limit(100)
    );
    const unsubTrades = onSnapshot(
      tradesQ,
      (snap) => {
        const list: ActiveTrade[] = [];
        snap.forEach((docSnap) => {
          list.push(parseTradeSnapshot(docSnap.id, docSnap.data() as Record<string, unknown>));
        });
        const { kept, prunedIds } = normalizeVisibleTrades(list);
        setTrades(kept);

        if (prunedIds.length > 0) {
          const batch = writeBatch(activeDb);
          for (const oldId of prunedIds.slice(0, 100)) {
            batch.delete(doc(activeDb, 'trades', oldId));
          }
          void batch
            .commit()
            .catch((err) => logFirestoreWarning(err, OperationType.DELETE, 'trades/prune'));
        }
      },
      (err) => logFirestoreWarning(err, OperationType.LIST, 'trades')
    );

    const txQ = query(
      collection(activeDb, 'transactions'),
      where('userId', '==', verifiedUser.uid),
      limit(100)
    );
    const unsubTx = onSnapshot(
      txQ,
      (snap) => {
        const rows: { item: PaymentTransaction; createdMs: number }[] = [];
        let completedDeposits = 0;
        const nextStatusMap = new Map<string, PaymentTransaction['status']>();
        snap.forEach((docSnap) => {
          const raw = docSnap.data() as Record<string, unknown> & {
            createdAt?: { toMillis?: () => number };
          };
          const parsed = parseTransactionSnapshot(docSnap.id, raw);
          if (parsed.type === 'deposit' && parsed.status === 'Completed') {
            completedDeposits += parsed.amount;
          }
          const createdMs =
            typeof raw.createdAt?.toMillis === 'function' ? raw.createdAt.toMillis() : 0;
          const item: PaymentTransaction = {
            id: parsed.id,
            type: parsed.type,
            method: parsed.method,
            amount: parsed.amount,
            status: parsed.status,
            timestamp: parsed.timestamp,
            note: parsed.note,
          };
          rows.push({ item, createdMs });
          nextStatusMap.set(docSnap.id, parsed.status);
        });

        rows.sort((a, b) => {
          if (b.createdMs !== a.createdMs) return b.createdMs - a.createdMs;
          return b.item.id.localeCompare(a.item.id);
        });
        const list = rows.map((r) => r.item);

        if (prevTxStatusesRef.current !== null) {
          for (const tx of list) {
            const prevStatus = prevTxStatusesRef.current.get(tx.id);
            if (prevStatus === 'Pending' || prevStatus === 'Processing') {
              if (tx.status === 'Completed' && tx.type === 'deposit') {
                pushToast({
                  title: 'Deposit Approved!',
                  subtitle: `+${currencyRef.current} ${tx.amount.toFixed(2)} credited via ${tx.method}`,
                  tone: 'win',
                });
              } else if (tx.status === 'Rejected' && tx.type === 'deposit') {
                pushToast({
                  title: 'Deposit Declined',
                  subtitle: `${tx.method} deposit request was rejected by admin.`,
                  tone: 'loss',
                });
              } else if (tx.status === 'Completed' && tx.type === 'withdraw') {
                pushToast({
                  title: 'Withdrawal Completed',
                  subtitle: `${currencyRef.current} ${tx.amount.toFixed(2)} sent via ${tx.method}`,
                  tone: 'win',
                });
              } else if (tx.status === 'Rejected' && tx.type === 'withdraw') {
                pushToast({
                  title: 'Withdrawal Refunded',
                  subtitle: `${currencyRef.current} ${tx.amount.toFixed(2)} returned to Live balance`,
                  tone: 'info',
                });
              }
            }
          }
        }
        prevTxStatusesRef.current = nextStatusMap;

        setPaymentTransactions(list);
        setLiveDepositedTotal(roundMoney(completedDeposits));
      },
      (err) => logFirestoreWarning(err, OperationType.LIST, 'transactions')
    );

    return () => {
      prevTxStatusesRef.current = null;
      unsubUser();
      unsubPrivate();
      unsubTrades();
      unsubTx();
    };
  }, [authUser, pushToast]);

  // Admin-Only Lazy Collection Listeners (bootstrapped owner holds collection-wide list rights)
  useEffect(() => {
    if (!db || !isAdminOpen || !isAdmin || !isBootstrappedOwner) return;

    const unsubAllUsers = onSnapshot(
      query(collection(db, 'users'), limit(100)),
      (snap) => {
        const list: FirestoreUserAccount[] = [];
        snap.forEach((docSnap) => {
          list.push(parseUserAccountSnapshot(docSnap.id, docSnap.data() as Record<string, unknown>));
        });
        setAdminUsersList(list);
      },
      (err) => logFirestoreWarning(err, OperationType.LIST, 'users')
    );

    const unsubAdmins = onSnapshot(
      query(collection(db, 'admins'), limit(50)),
      (snap) => {
        const ids = new Set<string>();
        snap.forEach((docSnap) => ids.add(docSnap.id));
        setAdminUids(ids);
      },
      (err) => logFirestoreWarning(err, OperationType.LIST, 'admins')
    );

    const unsubAllTrades = onSnapshot(
      query(collection(db, 'trades'), limit(120)),
      (snap) => {
        const list: ActiveTrade[] = [];
        snap.forEach((docSnap) => {
          list.push(parseTradeSnapshot(docSnap.id, docSnap.data() as Record<string, unknown>));
        });
        list.sort((a, b) => b.openedAt - a.openedAt);
        setAdminTrades(list);
      },
      (err) => logFirestoreWarning(err, OperationType.LIST, 'trades')
    );

    const unsubAllTx = onSnapshot(
      query(collection(db, 'transactions'), limit(120)),
      (snap) => {
        const rows: { item: AdminTransactionItem; createdMs: number }[] = [];
        snap.forEach((docSnap) => {
          const raw = docSnap.data() as Record<string, unknown> & {
            createdAt?: { toMillis?: () => number };
          };
          const parsed = parseTransactionSnapshot(docSnap.id, raw);
          const createdMs =
            typeof raw.createdAt?.toMillis === 'function' ? raw.createdAt.toMillis() : 0;
          rows.push({
            createdMs,
            item: {
              id: parsed.id,
              userId: parsed.userId,
              userLabel: parsed.userLabel,
              type: parsed.type,
              method: parsed.method,
              amount: parsed.amount,
              currency: parsed.currency,
              status: parsed.status,
              timestamp: parsed.timestamp,
              note: parsed.note,
            },
          });
        });
        rows.sort((a, b) => {
          const aPend = a.item.status === 'Pending' || a.item.status === 'Processing' ? 1 : 0;
          const bPend = b.item.status === 'Pending' || b.item.status === 'Processing' ? 1 : 0;
          if (bPend !== aPend) return bPend - aPend;
          if (b.createdMs !== a.createdMs) return b.createdMs - a.createdMs;
          return b.item.id.localeCompare(a.item.id);
        });
        setAdminTransactions(rows.map((r) => r.item));
      },
      (err) => logFirestoreWarning(err, OperationType.LIST, 'transactions')
    );

    return () => {
      unsubAllUsers();
      unsubAdmins();
      unsubAllTrades();
      unsubAllTx();
    };
  }, [isAdminOpen, isAdmin, isBootstrappedOwner]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has('login')) {
      setPortalView('login');
      window.history.replaceState(null, '', window.location.pathname);
    } else if (params.has('register')) {
      setPortalView('register');
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, []);

  const handleTraderGoogleAuth = useCallback(
    async (pendingProfile?: { fullName?: string; country?: string }) => {
      pendingRegistrationRef.current = pendingProfile ?? null;
      const user = await signInWithGooglePopup();
      const ownerAdmin = isVerifiedOwnerEmail(user);
      let authorizedAdmin = ownerAdmin;
      if (!authorizedAdmin && db && user.emailVerified) {
        try {
          const adminDoc = await getDoc(doc(db, 'admins', user.uid));
          authorizedAdmin = adminDoc.exists();
        } catch {
          authorizedAdmin = false;
        }
      }
      setAuthUser(user);
      setIsBootstrappedOwner(ownerAdmin);
      setIsAdmin(authorizedAdmin);
      setPortalView('terminal');
      if (authorizedAdmin) {
        setIsProfileOpen(false);
        setIsAdminOpen(true);
        pushToast({
          title: 'Admin Cloud Sync Active',
          subtitle: getUserNormalizedEmail(user) || 'Verified owner session',
          tone: 'win',
        });
      } else {
        pushToast({
          title: `Welcome, ${pendingProfile?.fullName || user.displayName || 'Trader'}`,
          subtitle: 'Signed in with Google account',
          tone: 'win',
        });
      }
    },
    [pushToast]
  );

  const handleEmailAuthComplete = useCallback(
    (payload: RegistrationPayload) => {
      pendingRegistrationRef.current = {
        fullName: payload.fullName,
        country: payload.country,
      };
      setAppSettings((prev) => ({
        ...prev,
        displayName: payload.fullName.slice(0, 40) || prev.displayName,
        fullName: payload.fullName.slice(0, 80) || prev.fullName,
        country: payload.country || prev.country,
        email: payload.email || prev.email,
      }));
      setPortalView('terminal');
      pushToast({
        title: `Welcome, ${payload.fullName || 'Trader'}`,
        subtitle: payload.emailVerified
          ? 'Account verified and synced'
          : 'Account ready — verify your email inbox anytime to sync cloud balances',
        tone: payload.emailVerified ? 'win' : 'info',
      });
    },
    [pushToast]
  );

  const handleApplyCurrencySetup = useCallback(
    ({
      currency: nextCurrency,
      liveBalance: nextLiveBalance,
      demoBalance: nextDemoBalance,
      vaultBalance: nextVaultBalance,
      activeAccount,
    }: {
      currency: AccountCurrency;
      liveBalance: number;
      demoBalance: number;
      vaultBalance?: number;
      activeAccount: AccountType;
    }) => {
      const prevRate = Math.max(0.0001, currencyConfigs[currency]?.ratePerUsd ?? 1);
      const nextRate = Math.max(0.0001, currencyConfigs[nextCurrency]?.ratePerUsd ?? 1);

      const safeLive = roundMoney(nextLiveBalance);
      const safeDemo = roundMoney(nextDemoBalance);
      const safeVault =
        typeof nextVaultBalance === 'number' ? roundMoney(nextVaultBalance) : undefined;

      currencyRef.current = nextCurrency;
      setCurrency(nextCurrency);
      liveBalanceRef.current = safeLive;
      setLiveBalance(safeLive);
      demoBalanceRef.current = safeDemo;
      setDemoBalance(safeDemo);
      if (safeVault !== undefined) {
        vaultBalanceRef.current = safeVault;
        setVaultBalance(safeVault);
      }
      setLiveDepositedTotal((prev) =>
        Math.round((prev / prevRate) * nextRate * 100) / 100
      );
      const prevMinTrade = currency === 'BDT' ? 40 : 1;
      const nextMinTrade = nextCurrency === 'BDT' ? 40 : 1;
      setAmount((prev) => {
        if (!amountTouchedRef.current || prev <= prevMinTrade) {
          return nextMinTrade;
        }
        const converted =
          nextCurrency === 'BDT'
            ? Math.round((prev / prevRate) * nextRate)
            : Math.round((prev / prevRate) * nextRate * 100) / 100;
        return Math.max(
          nextMinTrade,
          Math.min(platformConfig.maxTradeAmount, converted)
        );
      });
      setAccountType(activeAccount);
      void syncUserAccountToCloud({
        currency: nextCurrency,
        liveBalance: nextLiveBalance,
        demoBalance: nextDemoBalance,
        ...(typeof nextVaultBalance === 'number' ? { vaultBalance: nextVaultBalance } : {}),
        activeAccount,
      });
      pushToast({
        title: `Currency: ${nextCurrency}`,
        subtitle: `Live ${nextCurrency} ${nextLiveBalance.toLocaleString('en-US', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })} · Demo ${nextCurrency} ${nextDemoBalance.toLocaleString('en-US', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}`,
        tone: 'win',
      });
    },
    [
      currency,
      currencyConfigs,
      platformConfig.maxTradeAmount,
      pushToast,
      syncUserAccountToCloud,
    ]
  );

  const openTradesCount = useMemo(
    () => trades.reduce((acc, t) => (t.status === 'open' ? acc + 1 : acc), 0),
    [trades]
  );

  // Real-time Synchronized UTC Price Tick Engine (runs only when terminal chart is visible)
  useEffect(() => {
    if (isChartPaused) return;

    const stepTick = () => {
      const nowMs = Date.now();
      lastChartTickMsRef.current = nowMs;
      setCandlesByKey((prev) =>
        updateCappedCandlesMap(
          prev,
          seriesKey,
          stepSyncedCandles(
            prev[seriesKey],
            activeAssetBase,
            timeframe,
            nowMs,
            activeMarketSyncOptions,
            MAX_CANDLE_BUFFER
          )
        )
      );
    };

    stepTick();
    const intervalId = window.setInterval(stepTick, 180);
    return () => window.clearInterval(intervalId);
  }, [isChartPaused, seriesKey, activeAssetBase, timeframe, activeMarketSyncOptions]);

  // Trade Expiration Settlement Loop (runs ONLY when open trades exist; pure & StrictMode-safe)
  useEffect(() => {
    if (openTradesCount === 0) return;

    const timer = window.setInterval(() => {
      const now = Date.now();
      const currentTrades = tradesRef.current;
      const candlesMap = candlesByKeyRef.current;
      const tf = timeframeRef.current;
      const controlMode = userTradeControlRef.current;
      const chartWasRecentlyTicking = now - lastChartTickMsRef.current < 1000;

      let demoCredit = 0;
      let liveCredit = 0;
      let settledNetDelta = 0;
      let settledShieldRefund = 0;
      let lastSettledCcy: AccountCurrency = currencyRef.current;
      const settledLiveUpdates: Array<{
        id: string;
        status: 'won' | 'lost' | 'refunded';
        exitPrice: number;
        profit: number;
      }> = [];
      let anySettled = false;

      const nextTrades = currentTrades.map((trade) => {
        if (trade.status !== 'open' || now < trade.expiresAt) return trade;
        anySettled = true;

        const assetObj = TRADING_ASSETS.find((a) => a.id === trade.assetId);
        const minDelta = (assetObj?.volatility ?? 0.01) * 0.35;
        const assetCandles =
          candlesMap[`${trade.assetId}_${tf}`] ?? candlesMap[`${trade.assetId}_1m`];
        const lastCachedCandle =
          assetCandles && assetCandles.length > 0 ? assetCandles[assetCandles.length - 1] : undefined;
        const isFreshCached =
          chartWasRecentlyTicking &&
          lastCachedCandle !== undefined &&
          now - lastCachedCandle.time * 1000 <= TIMEFRAME_SECONDS[tf] * 1000 + 2000;
        const tradeAssetOv = assetOverridesRef.current[trade.assetId];
        let settlePrice =
          isFreshCached && lastCachedCandle
            ? lastCachedCandle.close
            : assetObj
            ? getSyncedTickPrice(assetObj, now, {
                globalVolatilityMultiplier: globalVolMultRef.current,
                volatilityMultiplier: tradeAssetOv?.volatilityMultiplier ?? 1,
                trendBias: tradeAssetOv?.trendBias ?? 'neutral',
                priceOverride: tradeAssetOv?.priceOverride ?? 0,
              })
            : trade.entryPrice;

        let won =
          trade.direction === 'up'
            ? settlePrice > trade.entryPrice
            : settlePrice < trade.entryPrice;
        let tie = settlePrice === trade.entryPrice;

        if (controlMode === 'force_win') {
          won = true;
          tie = false;
          if (trade.direction === 'up' && settlePrice <= trade.entryPrice) {
            settlePrice = trade.entryPrice + minDelta;
          } else if (trade.direction === 'down' && settlePrice >= trade.entryPrice) {
            settlePrice = Math.max(minDelta, trade.entryPrice - minDelta);
          }
        } else if (controlMode === 'force_loss') {
          won = false;
          tie = false;
          if (trade.direction === 'up' && settlePrice >= trade.entryPrice) {
            settlePrice = Math.max(minDelta, trade.entryPrice - minDelta);
          } else if (trade.direction === 'down' && settlePrice <= trade.entryPrice) {
            settlePrice = trade.entryPrice + minDelta;
          }
        }

        const ccyLabel = trade.currency ?? currencyRef.current;
        lastSettledCcy = ccyLabel;

          if (won) {
          const netProfit = (trade.amount * trade.payoutPercent) / 100;
          const totalReturn = trade.amount + netProfit;
          if (trade.accountType === 'demo') demoCredit += totalReturn;
          else liveCredit += totalReturn;
          settledNetDelta += netProfit;

          settledLiveUpdates.push({
            id: trade.id,
            status: 'won',
            exitPrice: settlePrice,
            profit: netProfit,
          });
          return {
            ...trade,
            status: 'won' as const,
            exitPrice: settlePrice,
            profit: netProfit,
          };
        }

        if (tie || trade.riskFree) {
          if (trade.accountType === 'demo') demoCredit += trade.amount;
          else liveCredit += trade.amount;
          settledShieldRefund += trade.amount;

          settledLiveUpdates.push({
            id: trade.id,
            status: 'refunded',
            exitPrice: settlePrice,
            profit: 0,
          });
          return {
            ...trade,
            status: 'refunded' as const,
            exitPrice: settlePrice,
            profit: 0,
          };
        }

        settledNetDelta -= trade.amount;
        settledLiveUpdates.push({
          id: trade.id,
          status: 'lost',
          exitPrice: settlePrice,
          profit: -trade.amount,
        });
        return {
          ...trade,
          status: 'lost' as const,
          exitPrice: settlePrice,
          profit: -trade.amount,
        };
      });

      if (!anySettled) return;

      // Keep max 10 latest settled Demo trades & max 10 latest settled Live trades
      const { kept: cleanedTrades, prunedIds } = normalizeVisibleTrades(nextTrades);
      tradesRef.current = cleanedTrades;
      setTrades(cleanedTrades);
      const nextDemo = roundMoney(demoBalanceRef.current + demoCredit);
      const nextLive = roundMoney(liveBalanceRef.current + liveCredit);
      if (demoCredit > 0) {
        demoBalanceRef.current = nextDemo;
        setDemoBalance(nextDemo);
      }
      if (liveCredit > 0) {
        liveBalanceRef.current = nextLive;
        setLiveBalance(nextLive);
      }

      const u = authUserRef.current;
      if (db && isCloudSignedInUser(u)) {
        const activeDb = db;
        const prunedSet = new Set(prunedIds);
        const batch = writeBatch(activeDb);
        let batchCount = 0;

        for (const s of settledLiveUpdates) {
          if (prunedSet.has(s.id)) continue;
          batch.update(doc(activeDb, 'trades', s.id), {
            status: s.status,
            exitPrice: s.exitPrice,
            profit: Math.round(s.profit * 100) / 100,
            updatedAt: serverTimestamp(),
          });
          batchCount++;
        }
        for (const oldId of prunedIds) {
          batch.delete(doc(activeDb, 'trades', oldId));
          batchCount++;
        }
        if (batchCount > 0) {
          void batch
            .commit()
            .catch((err) => logFirestoreWarning(err, OperationType.WRITE, 'trades/settle_batch'));
        }
        if (demoCredit > 0 || liveCredit > 0) {
          void syncUserAccountToCloud({
            demoBalance: nextDemo,
            liveBalance: nextLive,
          });
        }
      }

      if (tradeNotifyRef.current) {
        const ccyConfigsSnap = currencyConfigsRef.current;
        if (settledNetDelta > 0.0001) {
          showPnlPopup(
            formatToastMoney(settledNetDelta, lastSettledCcy, ccyConfigsSnap, true),
            'win'
          );
        } else if (settledNetDelta < -0.0001) {
          showPnlPopup(
            formatToastMoney(settledNetDelta, lastSettledCcy, ccyConfigsSnap),
            'loss'
          );
        } else if (settledShieldRefund > 0) {
          showPnlPopup(
            formatToastMoney(settledShieldRefund, lastSettledCcy, ccyConfigsSnap),
            'shield'
          );
        }
      }
    }, 250);

    return () => window.clearInterval(timer);
  }, [openTradesCount, showPnlPopup, syncUserAccountToCloud]);

  const handlePlaceTrade = (direction: 'up' | 'down') => {
    if (platformConfig.maintenanceMode && !isAdmin) {
      pushToast({
        title: 'Maintenance Mode',
        subtitle: 'Terminal trading is temporarily paused by admin.',
        tone: 'info',
      });
      return;
    }

    if (!platformConfig.tradingEnabled && !isAdmin) {
      pushToast({
        title: 'Trading Paused',
        subtitle: 'Order execution is currently disabled.',
        tone: 'info',
      });
      return;
    }

    if (userStatus === 'suspended' && !isAdmin) {
      pushToast({
        title: 'Account Frozen',
        subtitle: 'Please contact support or administrator.',
        tone: 'loss',
      });
      return;
    }

    if (activeAssetBase.enabled === false && !isAdmin) {
      pushToast({
        title: 'Market Locked',
        subtitle: `${selectedAsset.name} is temporarily unavailable for trading.`,
        tone: 'info',
      });
      return;
    }

    if (amount <= 0) {
      pushToast({
        title: 'Invalid Amount',
        subtitle: `Minimum allowed entry is ${minTradeLabel}.`,
        tone: 'info',
      });
      return;
    }

    if (amount < currencyMinTradeAmount) {
      setAmount(currencyMinTradeAmount);
      pushToast({
        title: 'Below Minimum Entry',
        subtitle: `Minimum allowed trade for ${activeCurrency} is ${minTradeLabel}.`,
        tone: 'info',
      });
      return;
    }

    if (!isAdmin && amount > platformConfig.maxTradeAmount) {
      pushToast({
        title: 'Exceeds Maximum Trade',
        subtitle: `Maximum allowed trade is ${activeCurrency} ${platformConfig.maxTradeAmount.toLocaleString()}.`,
        tone: 'info',
      });
      return;
    }

    if (activeBalance < amount) {
      if (accountType === 'demo') {
        pushToast({
          title: 'Demo Balance Low',
          subtitle: 'Tap Refill to restore 10,000 to your Demo Account.',
          tone: 'info',
        });
      } else {
        pushToast({
          title: 'Insufficient Balance',
          subtitle: `Top up your ${activeCurrency} Account or switch to Demo Account.`,
          tone: 'info',
        });
        setIsWalletOpen(true);
      }
      return;
    }

    const useShield = riskFreeEnabled && riskFreeShields > 0;
    if (riskFreeEnabled && riskFreeShields <= 0) {
      setRiskFreeEnabled(false);
    }

    const nextDemo =
      accountType === 'demo'
        ? roundMoney(Math.max(0, demoBalanceRef.current - amount))
        : demoBalanceRef.current;
    const nextLive =
      accountType === 'live'
        ? roundMoney(Math.max(0, liveBalanceRef.current - amount))
        : liveBalanceRef.current;
    const nextShields = useShield ? Math.max(0, riskFreeShields - 1) : riskFreeShields;

    if (accountType === 'demo') {
      demoBalanceRef.current = nextDemo;
      setDemoBalance(nextDemo);
    } else {
      liveBalanceRef.current = nextLive;
      setLiveBalance(nextLive);
    }

    if (useShield) {
      setRiskFreeShields(nextShields);
      if (nextShields <= 0) setRiskFreeEnabled(false);
    }

    const now = Date.now();
    const tradeId = `tr-${now}-${Math.random().toString(36).slice(2, 6)}`;
    const userLabel = safeStr(appSettings.displayName || authUser?.displayName, 'Quttex', 40);
    const newTrade: ActiveTrade = {
      id: tradeId,
      userId: authUser?.uid ?? 'local-trader',
      userLabel,
      assetId: selectedAsset.id,
      assetName: selectedAsset.name,
      direction,
      amount: roundMoney(amount, amount),
      payoutPercent: effectivePayout,
      entryPrice: currentPrice,
      openedAt: now,
      expiresAt: now + durationObj.seconds * 1000,
      durationLabel: durationObj.label,
      riskFree: useShield,
      status: 'open',
      profit: 0,
      accountType,
      currency: activeCurrency,
    };

    setTrades((prev) => [newTrade, ...prev]);

    if (db && isCloudSignedInUser(authUser)) {
      const signedInUid = authUser!.uid;
      void setDoc(doc(db, 'trades', tradeId), {
        id: tradeId,
        userId: signedInUid,
        userLabel,
        assetId: newTrade.assetId,
        assetName: newTrade.assetName,
        direction: newTrade.direction,
        amount: newTrade.amount,
        payoutPercent: newTrade.payoutPercent,
        entryPrice: newTrade.entryPrice,
        openedAt: newTrade.openedAt,
        expiresAt: newTrade.expiresAt,
        durationLabel: newTrade.durationLabel,
        riskFree: newTrade.riskFree,
        status: 'open',
        profit: 0,
        accountType: newTrade.accountType,
        currency: activeCurrency,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }).catch((err) => logFirestoreWarning(err, OperationType.CREATE, `trades/${tradeId}`));

      void syncUserAccountToCloud({
        demoBalance: nextDemo,
        liveBalance: nextLive,
        riskFreeShields: nextShields,
      });
    }

    if (appSettings.tradeNotifications) {
      showEntryPopup(currentPrice.toFixed(selectedAsset.decimals));
    }
  };

  const defaultDemoTarget =
    currencyConfigs[currency]?.defaultDemoBalance ??
    DEFAULT_CURRENCY_CONFIGS[currency]?.defaultDemoBalance ??
    10000;

  const handleRefillDemoBalance = useCallback(() => {
    const safeTarget = roundMoney(defaultDemoTarget, 10000);
    demoBalanceRef.current = safeTarget;
    setDemoBalance(safeTarget);
    setAccountType('demo');
    setAccountDropdownOpen(false);
    void syncUserAccountToCloud({
      demoBalance: safeTarget,
      activeAccount: 'demo',
    });
    pushToast({
      title: 'Demo Account Refilled',
      subtitle: `Practice balance restored to ${currency} ${safeTarget.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`,
      tone: 'win',
    });
  }, [defaultDemoTarget, currency, pushToast, syncUserAccountToCloud]);

  // Admin Control Handlers (Syncs both local preview state & Firestore DB with strict schema sanitization)
  const handleSavePlatformConfig = useCallback(
    async (next: PlatformConfig) => {
      const sanitized = sanitizePlatformConfig(next);
      setPlatformConfig(sanitized);
      if (db && isAdmin && isCloudVerifiedUser(authUser)) {
        try {
          await setDoc(doc(db, 'platform_config', 'global'), {
            ...sanitized,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, 'platform_config/global');
        }
      }
    },
    [isAdmin, authUser]
  );

  const handleSaveCurrencyConfig = useCallback(
    async (next: CurrencyConfig) => {
      const sanitized = sanitizeCurrencyConfig(next);
      setCurrencyConfigs((prev) => ({ ...prev, [sanitized.code]: sanitized }));
      if (db && isAdmin && isCloudVerifiedUser(authUser)) {
        try {
          await setDoc(doc(db, 'currencies', sanitized.code), {
            ...sanitized,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `currencies/${sanitized.code}`);
        }
      }
    },
    [isAdmin, authUser]
  );

  const handleSavePaymentMethod = useCallback(
    async (next: PaymentMethodConfig) => {
      const sanitized = sanitizePaymentMethodConfig(next);
      setPaymentMethods((prev) => {
        const exists = prev.some((m) => m.id === sanitized.id);
        return exists ? prev.map((m) => (m.id === sanitized.id ? sanitized : m)) : [...prev, sanitized];
      });
      if (db && isAdmin && isCloudVerifiedUser(authUser)) {
        try {
          await setDoc(doc(db, 'payment_methods', sanitized.id), {
            ...sanitized,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `payment_methods/${sanitized.id}`);
        }
      }
    },
    [isAdmin, authUser]
  );

  const handleSavePromoCode = useCallback(
    async (next: PromoCodeConfig) => {
      const normalized = sanitizePromoCodeConfig(next);
      if (!normalized) return;
      setPromoCodes((prev) => {
        const exists = prev.some((p) => p.code === normalized.code);
        return exists
          ? prev.map((p) => (p.code === normalized.code ? normalized : p))
          : [...prev, normalized];
      });
      if (db && isAdmin && isCloudVerifiedUser(authUser)) {
        try {
          await setDoc(doc(db, 'promo_codes', normalized.code), {
            ...normalized,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `promo_codes/${normalized.code}`);
        }
      }
    },
    [isAdmin, authUser]
  );

  const handleDeletePromoCode = useCallback(
    async (code: string) => {
      setPromoCodes((prev) => prev.filter((p) => p.code !== code));
      if (db && isAdmin && isCloudVerifiedUser(authUser)) {
        try {
          await deleteDoc(doc(db, 'promo_codes', code));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `promo_codes/${code}`);
        }
      }
    },
    [isAdmin, authUser]
  );

  const handleUpdateUserAccount = useCallback(
    async (uid: string, updates: Partial<FirestoreUserAccount>) => {
      const currentSelfUid = authUser?.uid ?? 'local-trader';
      if (uid === currentSelfUid) {
        if (typeof updates.liveBalance === 'number') {
          const safeLive = roundMoney(updates.liveBalance);
          liveBalanceRef.current = safeLive;
          setLiveBalance(safeLive);
        }
        if (typeof updates.demoBalance === 'number') {
          const safeDemo = roundMoney(updates.demoBalance);
          demoBalanceRef.current = safeDemo;
          setDemoBalance(safeDemo);
        }
        if (typeof updates.vaultBalance === 'number') {
          const safeVault = roundMoney(updates.vaultBalance);
          vaultBalanceRef.current = safeVault;
          setVaultBalance(safeVault);
        }
        if (typeof updates.riskFreeShields === 'number') {
          setRiskFreeShields(Math.round(safeNum(updates.riskFreeShields, 0, 0, 10000)));
        }
        if (updates.currency && isValidCurrency(updates.currency)) {
          currencyRef.current = updates.currency;
          setCurrency(updates.currency);
        }
        if (updates.status === 'active' || updates.status === 'suspended') {
          setUserStatus(updates.status);
        }
        if (typeof updates.kycVerified === 'boolean') {
          setAppSettings((prev) => ({ ...prev, kycVerified: updates.kycVerified! }));
        }
        if (updates.tradeControlMode) setUserTradeControlMode(updates.tradeControlMode);
      }

      if (db && isAdmin && isCloudVerifiedUser(authUser) && uid !== 'local-trader') {
        const safeUpdates: Record<string, unknown> = { updatedAt: serverTimestamp() };
        if (typeof updates.displayName === 'string') {
          safeUpdates.displayName = safeStr(updates.displayName, 'Quttex', 40);
        }
        if (updates.currency && isValidCurrency(updates.currency)) {
          safeUpdates.currency = updates.currency;
        }
        if (updates.activeAccount === 'demo' || updates.activeAccount === 'live') {
          safeUpdates.activeAccount = updates.activeAccount;
        }
        if (typeof updates.demoBalance === 'number') {
          safeUpdates.demoBalance = roundMoney(updates.demoBalance);
        }
        if (typeof updates.liveBalance === 'number') {
          safeUpdates.liveBalance = roundMoney(updates.liveBalance);
        }
        if (typeof updates.vaultBalance === 'number') {
          safeUpdates.vaultBalance = roundMoney(updates.vaultBalance);
        }
        if (typeof updates.riskFreeShields === 'number') {
          safeUpdates.riskFreeShields = Math.round(safeNum(updates.riskFreeShields, 0, 0, 10000));
        }
        if (typeof updates.boostCubesCount === 'number') {
          safeUpdates.boostCubesCount = Math.round(safeNum(updates.boostCubesCount, 0, 0, 1000));
        }
        if (typeof updates.kycVerified === 'boolean') safeUpdates.kycVerified = updates.kycVerified;
        if (updates.status === 'active' || updates.status === 'suspended') {
          safeUpdates.status = updates.status;
        }
        if (
          updates.tradeControlMode === 'normal' ||
          updates.tradeControlMode === 'force_win' ||
          updates.tradeControlMode === 'force_loss'
        ) {
          safeUpdates.tradeControlMode = updates.tradeControlMode;
        }

        try {
          await updateDoc(doc(db, 'users', uid), safeUpdates);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
        }
      }
    },
    [isAdmin, authUser]
  );

  const handleToggleAdminRole = useCallback(
    async (uid: string, makeAdmin: boolean, label: string) => {
      if (!db || !isBootstrappedOwner || !isCloudVerifiedUser(authUser) || !authUser?.email) {
        throw new Error('Only owner admin can manage admin roles');
      }
      try {
        if (makeAdmin) {
          await setDoc(doc(db, 'admins', uid), {
            uid,
            label: safeStr(label, 'Admin', 64),
            grantedBy: authUser.email.slice(0, 128),
            createdAt: serverTimestamp(),
          });
        } else {
          await deleteDoc(doc(db, 'admins', uid));
        }
      } catch (err) {
        handleFirestoreError(
          err,
          makeAdmin ? OperationType.WRITE : OperationType.DELETE,
          `admins/${uid}`
        );
      }
    },
    [isBootstrappedOwner, authUser]
  );

  const handleSaveAssetOverride = useCallback(
    async (ov: MarketAssetOverride) => {
      const sanitized = sanitizeMarketAssetConfig(ov);
      setAssetOverrides((prev) => ({ ...prev, [sanitized.id]: sanitized }));
      if (db && isAdmin && isCloudVerifiedUser(authUser)) {
        try {
          await setDoc(doc(db, 'market_assets', sanitized.id), {
            ...sanitized,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `market_assets/${sanitized.id}`);
        }
      }
    },
    [isAdmin, authUser]
  );

  const handleNudgeAssetPrice = useCallback(
    (assetId: string, direction: 'up' | 'down') => {
      const assetObj = TRADING_ASSETS.find((a) => a.id === assetId);
      if (!assetObj) return;
      const existingOv = assetOverrides[assetId];
      const baseNow = getSyncedTickPrice(assetObj, Date.now(), {
        globalVolatilityMultiplier: platformConfig.globalVolatilityMultiplier,
        volatilityMultiplier: existingOv?.volatilityMultiplier ?? 1,
        trendBias: existingOv?.trendBias ?? 'neutral',
        priceOverride: existingOv?.priceOverride ?? 0,
      });
      const step = assetObj.volatility * 3.0 * (direction === 'up' ? 1 : -1);
      const nextPriceOverride = Number(
        Math.max(assetObj.volatility * 5, baseNow + step).toFixed(assetObj.decimals)
      );
      const nextOverride = sanitizeMarketAssetConfig({
        id: assetId,
        name: existingOv?.name ?? assetObj.name,
        enabled: existingOv?.enabled ?? true,
        payout: existingOv?.payout ?? assetObj.payout,
        volatilityMultiplier: existingOv?.volatilityMultiplier ?? 1,
        trendBias: existingOv?.trendBias ?? 'neutral',
        priceOverride: nextPriceOverride,
      });

      setAssetOverrides((prev) => ({ ...prev, [assetId]: nextOverride }));

      if (db && isAdminRef.current && isCloudVerifiedUser(authUserRef.current)) {
        void setDoc(doc(db, 'market_assets', assetId), {
          ...nextOverride,
          updatedAt: serverTimestamp(),
        }).catch((err) =>
          logFirestoreWarning(err, OperationType.WRITE, `market_assets/${assetId}`)
        );
      }
    },
    [assetOverrides, platformConfig.globalVolatilityMultiplier]
  );

  const handleForceSettleTrade = useCallback(
    async (trade: ActiveTrade, outcome: 'won' | 'lost' | 'refunded') => {
      if (trade.status !== 'open' || inFlightTradeIdsRef.current.has(trade.id)) return;
      inFlightTradeIdsRef.current.add(trade.id);

      try {
        const assetObj = TRADING_ASSETS.find((a) => a.id === trade.assetId);
        const delta = (assetObj?.volatility ?? 0.01) * 0.6;
        let exitPrice = trade.entryPrice;
        let profit = 0;

        if (outcome === 'won') {
          profit = Math.round(((trade.amount * trade.payoutPercent) / 100) * 100) / 100;
          exitPrice =
            trade.direction === 'up'
              ? trade.entryPrice + delta
              : Math.max(delta, trade.entryPrice - delta);
        } else if (outcome === 'lost') {
          profit = -roundMoney(trade.amount);
          exitPrice =
            trade.direction === 'up'
              ? Math.max(delta, trade.entryPrice - delta)
              : trade.entryPrice + delta;
        }

        let prunedIds: string[] = [];
        setTrades((prev) => {
          const updated = prev.map((t) =>
            t.id === trade.id ? { ...t, status: outcome, exitPrice, profit } : t
          );
          const { kept, prunedIds: nextPrunedIds } = normalizeVisibleTrades(updated);
          prunedIds = nextPrunedIds;
          return kept;
        });

        const credit =
          outcome === 'won'
            ? roundMoney(trade.amount + profit)
            : outcome === 'refunded'
            ? roundMoney(trade.amount)
            : 0;

        if (credit > 0 && (!trade.userId || trade.userId === (authUser?.uid ?? 'local-trader'))) {
          if (trade.accountType === 'demo') {
            const nextDemo = roundMoney(demoBalanceRef.current + credit);
            demoBalanceRef.current = nextDemo;
            setDemoBalance(nextDemo);
          } else {
            const nextLive = roundMoney(liveBalanceRef.current + credit);
            liveBalanceRef.current = nextLive;
            setLiveBalance(nextLive);
          }
        }

        if (db && isAdmin && isCloudVerifiedUser(authUser)) {
          const activeDb = db;
          try {
            await runTransaction(activeDb, async (txRunner) => {
              const tradeRef = doc(activeDb, 'trades', trade.id);
              let tradeExists = false;
              const tradeSnap = await txRunner.get(tradeRef);
              if (tradeSnap.exists() && tradeSnap.data().status === 'open') {
                tradeExists = true;
              } else if (trade.accountType === 'live') {
                return;
              }

              let userRef: DocumentReference | null = null;
              let nextUserBalance = 0;
              const field = trade.accountType === 'demo' ? 'demoBalance' : 'liveBalance';

              if (credit > 0 && trade.userId && trade.userId !== 'local-trader') {
                userRef = doc(activeDb, 'users', trade.userId);
                const userSnap = await txRunner.get(userRef);
                if (userSnap.exists()) {
                  nextUserBalance = roundMoney(Number(userSnap.data()[field] ?? 0) + credit);
                } else {
                  userRef = null;
                }
              }

              if (tradeExists) {
                txRunner.update(tradeRef, {
                  status: outcome,
                  exitPrice,
                  profit,
                  updatedAt: serverTimestamp(),
                });
              }
              if (userRef) {
                txRunner.update(userRef, {
                  [field]: nextUserBalance,
                  updatedAt: serverTimestamp(),
                });
              }
            });

            if (prunedIds.length > 0) {
              const batch = writeBatch(activeDb);
              for (const oldId of prunedIds.slice(0, 100)) {
                batch.delete(doc(activeDb, 'trades', oldId));
              }
              void batch
                .commit()
                .catch((err) => logFirestoreWarning(err, OperationType.DELETE, 'trades/prune'));
            }
          } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, `trades/${trade.id}`);
          }
        }
      } finally {
        inFlightTradeIdsRef.current.delete(trade.id);
      }
    },
    [isAdmin, authUser]
  );

  const handleUpdateTransactionStatus = useCallback(
    async (tx: AdminTransactionItem, nextStatus: 'Completed' | 'Rejected') => {
      if (tx.status !== 'Pending' && tx.status !== 'Processing') {
        return;
      }
      if (inFlightTxIdsRef.current.has(tx.id)) {
        return;
      }
      inFlightTxIdsRef.current.add(tx.id);

      try {
        setPaymentTransactions((prev) =>
          prev.map((item) => (item.id === tx.id ? { ...item, status: nextStatus } : item))
        );
        setAdminTransactions((prev) =>
          prev.map((item) => (item.id === tx.id ? { ...item, status: nextStatus } : item))
        );

        if (db && isAdmin && isCloudVerifiedUser(authUser)) {
          const activeDb = db;
          try {
            await runTransaction(activeDb, async (txRunner) => {
              const txRef = doc(activeDb, 'transactions', tx.id);
              const txSnap = await txRunner.get(txRef);
              if (!txSnap.exists()) return;

              const txData = txSnap.data();
              const currentStatus = txData.status;
              if (currentStatus !== 'Pending' && currentStatus !== 'Processing') {
                return;
              }

              const txType = txData.type === 'withdraw' ? 'withdraw' : txData.type === 'transfer' ? 'transfer' : 'deposit';
              const txAmount = roundMoney(txData.amount, tx.amount);
              const targetUserId = String(txData.userId ?? tx.userId ?? '');
              const shouldCreditLive =
                targetUserId &&
                targetUserId !== 'local-trader' &&
                ((nextStatus === 'Completed' && txType === 'deposit') ||
                  (nextStatus === 'Rejected' && txType === 'withdraw'));

              let userRef: DocumentReference | null = null;
              let nextLiveBalance = 0;

              if (shouldCreditLive) {
                userRef = doc(activeDb, 'users', targetUserId);
                const userSnap = await txRunner.get(userRef);
                if (userSnap.exists()) {
                  nextLiveBalance = roundMoney(
                    Number(userSnap.data().liveBalance ?? 0) + txAmount
                  );
                } else {
                  userRef = null;
                }
              }

              txRunner.update(txRef, {
                status: nextStatus,
                note: tx.note.slice(0, 140),
                updatedAt: serverTimestamp(),
              });

              if (userRef) {
                txRunner.update(userRef, {
                  liveBalance: nextLiveBalance,
                  updatedAt: serverTimestamp(),
                });
              }
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, `transactions/${tx.id}`);
          }
        } else if (tx.userId === 'local-trader' || tx.userId === authUser?.uid) {
          if (nextStatus === 'Completed' && tx.type === 'deposit') {
            const nextLive = roundMoney(liveBalanceRef.current + tx.amount);
            liveBalanceRef.current = nextLive;
            setLiveBalance(nextLive);
            setLiveDepositedTotal((d) => roundMoney(d + tx.amount));
          } else if (nextStatus === 'Rejected' && tx.type === 'withdraw') {
            const nextLive = roundMoney(liveBalanceRef.current + tx.amount);
            liveBalanceRef.current = nextLive;
            setLiveBalance(nextLive);
          }
        }
      } finally {
        inFlightTxIdsRef.current.delete(tx.id);
      }
    },
    [isAdmin, authUser]
  );

  const handleResetAndReconfigureDatabase = useCallback(async () => {
    if (!db || !isBootstrappedOwner || !isCloudVerifiedUser(authUser) || !authUser) {
      throw new Error('Only verified owner admin can wipe and reconfigure the database');
    }
    const activeDb = db;
    const ownerUser = authUser;

    try {
      const wipeCollection = async (colName: string) => {
        while (true) {
          const snap = await getDocs(query(collection(activeDb, colName), limit(200)));
          if (snap.empty) break;
          const batch = writeBatch(activeDb);
          for (const docSnap of snap.docs) {
            if (colName === 'users') {
              batch.delete(doc(activeDb, 'users', docSnap.id, 'private', 'info'));
            }
            batch.delete(docSnap.ref);
          }
          await batch.commit();
          if (snap.size < 200) break;
        }
      };

      await wipeCollection('trades');
      await wipeCollection('transactions');
      await wipeCollection('market_series');
      await wipeCollection('market_assets');
      await wipeCollection('currencies');
      await wipeCollection('payment_methods');
      await wipeCollection('promo_codes');
      await wipeCollection('admins');
      await wipeCollection('users');
      try {
        await deleteDoc(doc(activeDb, 'platform_config', 'global'));
      } catch {
        // ignore if absent
      }

      // Clear any legacy localStorage candle series cache
      try {
        const keysToRemove: string[] = [];
        for (let i = 0; i < window.localStorage.length; i++) {
          const k = window.localStorage.key(i);
          if (k && k.startsWith('altrix_candles_v1_')) keysToRemove.push(k);
        }
        for (const k of keysToRemove) window.localStorage.removeItem(k);
      } catch {
        // ignore storage restrictions
      }

      // Seed fresh configuration & asset history into Firestore
      await writeAllDefaultConfigsToFirestore(false, true);

      // Recreate clean owner account documents
      const ownerDisplayName = safeStr(ownerUser.displayName, 'Quttex', 40);
      const userDocRef = doc(activeDb, 'users', ownerUser.uid);
      await setDoc(userDocRef, {
        uid: ownerUser.uid,
        displayName: ownerDisplayName,
        currency: 'BDT' as AccountCurrency,
        activeAccount: 'demo' as AccountType,
        demoBalance: 10000,
        liveBalance: 0,
        vaultBalance: 0,
        riskFreeShields: 2,
        boostCubesCount: 1,
        kycVerified: false,
        status: 'active' as const,
        tradeControlMode: 'normal' as const,
        chartBgTheme: 'slate_dark' as ChartBgThemeId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const recreatedSnap = await getDoc(userDocRef);
      userCreatedAtRef.current = recreatedSnap.exists()
        ? recreatedSnap.data().createdAt
        : serverTimestamp();

      await setDoc(doc(activeDb, 'users', ownerUser.uid, 'private', 'info'), {
        uid: ownerUser.uid,
        email: (ownerUser.email || '').slice(0, 120),
        phone: '+880 1700-000000',
        fullName: safeStr(ownerUser.displayName, 'Quttex Trader', 80),
        country: 'Bangladesh',
        updatedAt: serverTimestamp(),
      });

      // Reset local app states & refs to match fresh Firestore state
      setPlatformConfig(DEFAULT_PLATFORM_CONFIG);
      setCurrencyConfigs(DEFAULT_CURRENCY_CONFIGS);
      setPaymentMethods(DEFAULT_PAYMENT_METHODS);
      setPromoCodes(DEFAULT_PROMO_CODES);
      setAssetOverrides({});
      setTrades([]);
      setPaymentTransactions([]);
      setLiveDepositedTotal(0);
      currencyRef.current = 'BDT';
      setCurrency('BDT');
      amountTouchedRef.current = false;
      setAmount(40);
      setAccountType('demo');
      demoBalanceRef.current = 10000;
      setDemoBalance(10000);
      liveBalanceRef.current = 0;
      setLiveBalance(0);
      vaultBalanceRef.current = 0;
      setVaultBalance(0);
      setRiskFreeShields(2);
      setBoostCubesCount(1);
      chartBgThemeRef.current = 'slate_dark';
      setChartBgTheme('slate_dark');
      setCandlesByKey(() => {
        const freshMap: Record<string, Candle[]> = {};
        freshMap[seriesKey] = generateInitialCandles(
          activeAssetBase,
          timeframe,
          HISTORY_CANDLE_COUNT
        );
        return freshMap;
      });
      pushToast({
        title: 'Database Reconfigured',
        subtitle: 'Previous data cleared and fresh settings synced to Firestore',
        tone: 'win',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'database_reset_and_reconfigure');
    }
  }, [
    isBootstrappedOwner,
    authUser,
    pushToast,
    writeAllDefaultConfigsToFirestore,
    seriesKey,
    activeAssetBase,
    timeframe,
  ]);

  const handleModeChange = useCallback((newMode: TradingMode) => {
    setMode(newMode);
    const matching = TRADING_ASSETS.find((a) => a.category === newMode);
    if (matching) setSelectedAsset(matching);
  }, []);

  const handleToggleIndicator = useCallback((ind: IndicatorType) => {
    setActiveIndicators((prev) =>
      prev.includes(ind) ? prev.filter((x) => x !== ind) : [...prev, ind]
    );
  }, []);

  const handleOpenAssetPicker = useCallback(() => setIsAssetPickerOpen(true), []);
  const handleToggleSignals = useCallback(() => setShowSignals((v) => !v), []);

  const handleAmountInput = useCallback(
    (raw: string) => {
      amountTouchedRef.current = true;
      if (raw === '') {
        setAmount(0);
        return;
      }
      const parsed = Number(raw);
      if (Number.isFinite(parsed)) {
        setAmount(Math.max(0, Math.min(Math.max(1000000, platformConfig.maxTradeAmount), parsed)));
      }
    },
    [platformConfig.maxTradeAmount]
  );

  const clampAmountToMin = useCallback(() => {
    setAmount((prev) =>
      prev < currencyMinTradeAmount ? currencyMinTradeAmount : prev
    );
  }, [currencyMinTradeAmount]);

  const stepAmount = (delta: number) => {
    amountTouchedRef.current = true;
    setAmount((prev) => {
      const next = Math.round((prev + delta) * 100) / 100;
      return Math.max(currencyMinTradeAmount, Math.min(platformConfig.maxTradeAmount, next));
    });
  };

  const stepDuration = (delta: number) => {
    setDurationIdx((prev) =>
      Math.max(0, Math.min(DURATION_OPTIONS.length - 1, prev + delta))
    );
  };

  const currentPricesMap = useMemo(() => {
    const map: Record<string, number> = {
      [selectedAsset.id]: currentPrice,
    };

    if (!isAssetPickerOpen && openTradesCount === 0) {
      return map;
    }

    const nowMs = Date.now();
    if (isAssetPickerOpen) {
      for (const a of TRADING_ASSETS) {
        if (a.id === selectedAsset.id) continue;
        const ov = assetOverrides[a.id];
        map[a.id] = getSyncedTickPrice(a, nowMs, {
          globalVolatilityMultiplier: platformConfig.globalVolatilityMultiplier,
          volatilityMultiplier: ov?.volatilityMultiplier ?? 1,
          trendBias: ov?.trendBias ?? 'neutral',
          priceOverride: ov?.priceOverride ?? 0,
        });
      }
      return map;
    }

    for (const t of trades) {
      if (t.status !== 'open' || t.assetId in map) continue;
      const a = TRADING_ASSETS.find((item) => item.id === t.assetId);
      if (!a) continue;
      const ov = assetOverrides[a.id];
      map[a.id] = getSyncedTickPrice(a, nowMs, {
        globalVolatilityMultiplier: platformConfig.globalVolatilityMultiplier,
        volatilityMultiplier: ov?.volatilityMultiplier ?? 1,
        trendBias: ov?.trendBias ?? 'neutral',
        priceOverride: ov?.priceOverride ?? 0,
      });
    }
    return map;
  }, [
    selectedAsset.id,
    currentPrice,
    isAssetPickerOpen,
    openTradesCount,
    trades,
    assetOverrides,
    platformConfig.globalVolatilityMultiplier,
  ]);

  const handleNavSelect = (tab: NavTab) => {
    if (tab === 'help') {
      setIsMarketOpen(false);
      setIsHelpOpen((prev) => {
        const next = !prev;
        setActiveNav(next ? 'help' : 'terminal');
        return next;
      });
      return;
    }
    if (tab === 'store') {
      setIsHelpOpen(false);
      setIsMarketOpen((prev) => {
        const next = !prev;
        setActiveNav(next ? 'store' : 'terminal');
        return next;
      });
      return;
    }
    setIsHelpOpen(false);
    setIsMarketOpen(false);
    if (tab === 'terminal') {
      setActiveNav('terminal');
      return;
    }
    if (tab === 'trades') {
      setDesktopSideTab('trades');
    }
    setActiveNav((prev) => (prev === tab ? 'terminal' : tab));
  };

  const formattedBalance = activeBalance.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  return (
    <div
      className={`h-dvh w-screen overflow-hidden flex ${
        isPhoneFrame
          ? 'lg:items-center lg:justify-center lg:bg-[#090A0C] lg:p-4'
          : 'bg-[#121315]'
      } text-[#F1F3F5]`}
    >
      {/* Desktop Outer Frame Switcher when in Phone Frame Mode */}
      {isPhoneFrame && (
        <div className="hidden lg:flex fixed top-4 right-5 z-50 items-center gap-1.5 bg-[#1B1D22] border border-[#2C2F38] rounded-xl p-1 shadow-xl">
          <button
            type="button"
            onClick={() => setFrameMode('desktop')}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-[#9CA3AF] hover:text-white flex items-center gap-1.5 cursor-pointer"
          >
            <Monitor className="w-3.5 h-3.5" />
            Desktop Full
          </button>
          <button
            type="button"
            onClick={() => setFrameMode('phone')}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#2AD365] text-[#07140B] flex items-center gap-1.5 cursor-pointer"
          >
            <Smartphone className="w-3.5 h-3.5" />
            Phone Frame
          </button>
        </div>
      )}

      {/* Main App Shell (Full Screen by default; sleek 400px Phone Frame when toggled on desktop) */}
      <div
        className={`relative flex flex-col overflow-hidden bg-[#121315] ${
          isPhoneFrame
            ? 'w-full h-full lg:w-[400px] lg:h-[min(850px,calc(100dvh-2rem))] lg:rounded-[38px] lg:border-[7px] lg:border-[#242730] lg:shadow-[0_30px_90px_rgba(0,0,0,0.85)]'
            : `w-full h-full ${portalView === 'terminal' && Boolean(authUser) ? 'lg:flex-row' : ''}`
        }`}
      >
        {bootSplashMounted && (
          <AppBootSplash
            brandName={platformConfig.brandName}
            isExiting={isBootComplete}
            isAuthenticated={Boolean(authUser)}
          />
        )}

        {isAuthResolved &&
          (portalView === 'landing' || (portalView === 'terminal' && !authUser)) && (
            <div key="portal-landing" className="w-full h-full animate-fade-scale">
              <LandingView
                brandName={platformConfig.brandName}
                assets={effectiveAssets}
                isPhoneFrame={isPhoneFrame}
                frameMode={frameMode}
                onChangeFrameMode={setFrameMode}
                onNavigateAuth={(modeChoice) => setPortalView(modeChoice)}
              />
            </div>
          )}

        {isAuthResolved && (portalView === 'login' || portalView === 'register') && (
          <div key={`portal-auth-${portalView}`} className="w-full h-full animate-fade-scale">
            <AuthScreenView
              mode={portalView}
              brandName={platformConfig.brandName}
              isPhoneFrame={isPhoneFrame}
              frameMode={frameMode}
              onChangeFrameMode={setFrameMode}
              onSwitchMode={(nextMode) => setPortalView(nextMode)}
              onBackToLanding={() => setPortalView('landing')}
              onGoogleSignIn={handleTraderGoogleAuth}
              onEmailAuthComplete={handleEmailAuthComplete}
            />
          </div>
        )}

        {/* ================= DESKTOP LEFT NAVIGATION RAIL ================= */}
        {portalView === 'terminal' && Boolean(authUser) && !isPhoneFrame && (
          <aside className="hidden lg:flex flex-col items-center justify-between w-13 bg-[#15161A] py-3 shrink-0 z-30">
            <div className="flex flex-col items-center gap-2 w-full px-1.5">
              <button
                type="button"
                onClick={() => handleNavSelect('terminal')}
                title={platformConfig.brandName || 'Quttex'}
                className="mb-1 rounded-full cursor-pointer transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F028]"
              >
                <QuttexBrandLogo
                  sizeClass="w-9 h-9"
                  alt={`${platformConfig.brandName || 'Quttex'} Logo`}
                  priority
                />
              </button>

              <button
                type="button"
                onClick={() => handleNavSelect('terminal')}
                title="Trading Chart"
                className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                  activeNav === 'terminal' && !isMarketOpen && !isHelpOpen
                    ? 'bg-[#262830] text-white'
                    : 'text-[#7C828E] hover:text-white hover:bg-[#1F2128]'
                }`}
              >
                <LineChart className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={() => handleNavSelect('trades')}
                title="Trades & History"
                className={`relative w-10 h-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                  activeNav === 'trades' && !isMarketOpen && !isHelpOpen
                    ? 'bg-[#262830] text-white'
                    : 'text-[#7C828E] hover:text-white hover:bg-[#1F2128]'
                }`}
              >
                <ArrowUpDown className="w-5 h-5" />
                {openTradesCount > 0 && (
                  <span className="absolute top-1 right-1 min-w-[15px] h-3.5 px-1 rounded-full bg-[#2AD365] text-[#07140B] text-[9px] font-bold flex items-center justify-center">
                    {openTradesCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleNavSelect('store')}
                title="Market"
                className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                  isMarketOpen
                    ? 'bg-[#262830] text-white'
                    : 'text-[#7C828E] hover:text-white hover:bg-[#1F2128]'
                }`}
              >
                <ShoppingBag className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-col items-center gap-1.5">
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setIsAdminOpen((v) => !v)}
                  title="Admin Control Panel"
                  className={`relative w-10 h-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                    isAdminOpen
                      ? 'bg-[#173320] text-[#2AD365] border border-[#2AD365]/40'
                      : 'text-[#7C828E] hover:text-[#2AD365] hover:bg-[#1F2128]'
                  }`}
                >
                  <ShieldCheck className="w-5 h-5" />
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#2AD365]" />
                </button>
              )}

              <button
                type="button"
                onClick={() => handleNavSelect('help')}
                title="Help"
                className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                  isHelpOpen
                    ? 'bg-[#262830] text-white'
                    : 'text-[#7C828E] hover:text-white hover:bg-[#1F2128]'
                }`}
              >
                <HelpCircle className="w-5 h-5" />
              </button>
            </div>
          </aside>
        )}

        {/* ================= MAIN TERMINAL COLUMN ================= */}
        {portalView === 'terminal' && Boolean(authUser) && (
          <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
          {/* TOP HEADER */}
          <header
            className={`bg-[#151619] ${
              isPhoneFrame ? 'border-b border-[#22242A]/80' : ''
            } shrink-0 z-30`}
          >
            <div
              className={`px-3 pt-1.5 pb-1 flex items-center justify-between gap-2 ${
                !isPhoneFrame ? 'lg:pl-3.5 lg:pr-1.5 lg:py-1.5' : ''
              }`}
            >
              {/* Left: Profile Avatar + Desktop Mode Tabs */}
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setIsProfileOpen(true)}
                  className="cursor-pointer focus:outline-none"
                  aria-label="Open Trader Profile"
                >
                  <TraderAvatarBadge level={6} size="sm" avatarId={appSettings.avatarId} />
                </button>

                {!isPhoneFrame && (
                  <div className="hidden xl:flex items-center gap-1 ml-1.5 pl-1.5">
                    {effectiveAssets.slice(0, 3).map((a) => {
                      const active = a.id === selectedAsset.id;
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => setSelectedAsset(a)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-[#22242A] text-white'
                              : 'text-[#8D929D] hover:text-white hover:bg-[#1D1F24]'
                          }`}
                        >
                          <AssetIcon iconType={a.iconType} className="w-4 h-4" />
                          <span>{a.name}</span>
                          <span
                            className={`font-mono-num ${
                              a.enabled === false ? 'text-[#FF5A65]' : 'text-[#2AD365]'
                            }`}
                          >
                            {a.enabled === false ? 'Lock' : `${a.payout}%`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Center / Right Balance & Account Switcher */}
              <div
                ref={accountDropdownRef}
                className={`relative flex flex-col items-center ${
                  !isPhoneFrame ? 'lg:items-end lg:ml-auto lg:mr-1' : ''
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAccountDropdownOpen((v) => !v)}
                    className={`flex flex-col items-center ${
                      !isPhoneFrame ? 'lg:items-end' : ''
                    } leading-tight cursor-pointer group`}
                  >
                    <span className="text-[16px] font-bold text-white font-mono-num tracking-tight">
                      {activeCurrency} {formattedBalance}
                    </span>
                    <span className="text-[11px] text-[#8A8F9A] group-hover:text-[#D1D5DB] flex items-center gap-0.5 font-medium">
                      {accountType === 'demo' ? 'Demo Account' : `${currency} Account`}
                      <ChevronDown className="w-3 h-3" />
                    </span>
                  </button>

                  {accountType === 'demo' && demoBalance < defaultDemoTarget && (
                    <button
                      type="button"
                      onClick={handleRefillDemoBalance}
                      title={`Refill Demo to ${currency} ${defaultDemoTarget.toLocaleString()}`}
                      aria-label="Refill Demo Balance"
                      className={`h-8 px-2 rounded-lg flex items-center gap-1 text-[11px] font-bold transition-colors cursor-pointer shrink-0 ${
                        demoBalance < Math.max(amount, currencyMinTradeAmount)
                          ? 'bg-[#14301D] text-[#2AD365] hover:bg-[#1A3F26]'
                          : 'bg-[#1F2127] text-[#9CA3AF] hover:text-white hover:bg-[#262932]'
                      }`}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      {demoBalance < Math.max(amount, currencyMinTradeAmount) && (
                        <span>Refill</span>
                      )}
                    </button>
                  )}
                </div>

                {accountDropdownOpen && (
                  <div
                    className={`absolute top-11 left-1/2 -translate-x-1/2 ${
                      !isPhoneFrame ? 'lg:left-auto lg:right-0 lg:translate-x-0' : ''
                    } w-64 rounded-2xl bg-[#1D1E23] shadow-2xl p-1.5 z-50`}
                  >
                    <div
                      className={`w-full px-3 py-2 rounded-xl flex items-center justify-between gap-2 ${
                        accountType === 'demo' ? 'bg-[#26282E]' : 'hover:bg-[#23252B]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setAccountType('demo');
                          setAccountDropdownOpen(false);
                          void syncUserAccountToCloud({ activeAccount: 'demo' });
                        }}
                        className="flex-1 text-left cursor-pointer min-w-0"
                      >
                        <div className="text-xs font-bold text-white flex items-center gap-1.5">
                          <span>Demo Account</span>
                          {accountType === 'demo' && (
                            <span className="w-1.5 h-1.5 rounded-full bg-[#2AD365]" />
                          )}
                        </div>
                        <div className="text-[11px] font-mono-num text-[#2AD365] truncate">
                          {currency}{' '}
                          {demoBalance.toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={handleRefillDemoBalance}
                        title={`Refill to ${defaultDemoTarget.toLocaleString()}`}
                        className="px-2 py-1 rounded-lg bg-[#163420] hover:bg-[#1D442A] border border-[#2AD365]/35 text-[#2AD365] text-[10.5px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>{defaultDemoTarget.toLocaleString()}</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setAccountType('live');
                        setAccountDropdownOpen(false);
                        void syncUserAccountToCloud({ activeAccount: 'live' });
                      }}
                      className={`w-full px-3 py-2 rounded-xl text-left flex items-center justify-between mt-1 cursor-pointer ${
                        accountType === 'live' ? 'bg-[#26282E]' : 'hover:bg-[#23252B]'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-bold text-white">{currency} Account</div>
                        <div className="text-[11px] font-mono-num text-[#9CA3AF]">
                          {currency}{' '}
                          {liveBalance.toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </div>
                      </div>
                      {accountType === 'live' && (
                        <span className="w-2 h-2 rounded-full bg-[#00F028]" />
                      )}
                    </button>
                  </div>
                )}
              </div>

              {/* Right Controls: Desktop Frame Toggle + Sidebar Toggle + Neon Wallet */}
              <div className="flex items-center gap-2 shrink-0">
                {!isPhoneFrame && (
                  <>
                    <div className="hidden lg:flex items-center bg-[#1D1F25] rounded-xl p-0.5">
                      <button
                        type="button"
                        onClick={() => setFrameMode('desktop')}
                        title="Desktop Full-Screen Layout"
                        className="px-2 py-1 rounded-lg bg-[#2A2D36] text-white flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
                      >
                        <Monitor className="w-3.5 h-3.5" />
                        <span>Desktop</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setFrameMode('phone')}
                        title="Preview Phone Frame Layout"
                        className="px-2 py-1 rounded-lg text-[#8A8F9A] hover:text-white flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
                      >
                        <Smartphone className="w-3.5 h-3.5" />
                        <span>Phone</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsRightPanelOpen((v) => !v)}
                      title={isRightPanelOpen ? 'Expand Full-Screen Chart' : 'Show Trade Panel'}
                      className="hidden lg:flex w-9 h-9 rounded-xl bg-[#1F2128] hover:bg-[#282B34] text-[#D1D5DB] items-center justify-center cursor-pointer"
                    >
                      {isRightPanelOpen ? (
                        <PanelRightClose className="w-4 h-4" />
                      ) : (
                        <PanelRightOpen className="w-4 h-4 text-[#2AD365]" />
                      )}
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setIsWalletOpen(true)}
                  aria-label="Open Wallet"
                  className={`w-10 h-9 ${
                    !isPhoneFrame ? 'lg:w-auto lg:px-3.5' : ''
                  } rounded-xl bg-[#00F028] hover:bg-[#00DC25] active:scale-[0.97] text-[#051207] flex items-center justify-center gap-2 font-bold text-xs transition-all shrink-0 cursor-pointer shadow-md shadow-[#00F028]/15`}
                >
                  <Wallet className="w-4.5 h-4.5 stroke-[2.2]" />
                  {!isPhoneFrame && <span className="hidden lg:inline">Deposit</span>}
                </button>
              </div>
            </div>
          </header>

          {/* Optional Admin Broadcast / Maintenance Notice Bar */}
          {(platformConfig.maintenanceMode || platformConfig.announcementText) && (
            <div
              className={`px-3 py-1.5 border-b text-[11px] font-semibold flex items-center justify-center gap-2 shrink-0 ${
                platformConfig.maintenanceMode
                  ? 'bg-[#2D1519] border-[#FF5A65]/40 text-[#FF8A93]'
                  : 'bg-[#122619] border-[#2AD365]/30 text-[#9CF2B8]'
              }`}
            >
              <Megaphone className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {platformConfig.maintenanceMode
                  ? 'Scheduled maintenance in progress — trading temporarily paused'
                  : platformConfig.announcementText}
              </span>
            </div>
          )}

          {/* ================= WORKSPACE: MENU #2 DRAWER + LIVE CHART + RIGHT PANEL ================= */}
          <div className="flex-1 flex min-h-0 overflow-hidden relative">
            {/* DESKTOP MENU #2 TALL VERTICAL TRADES & HISTORY DRAWER (keeps chart visible beside it) */}
            {!isPhoneFrame && activeNav === 'trades' && (
              <aside className="hidden lg:flex flex-col w-[300px] xl:w-[330px] bg-[#15161A] shrink-0 h-full overflow-hidden z-20 shadow-[12px_0_32px_rgba(0,0,0,0.4)]">
                <TradesPanel
                  trades={activeAccountTrades}
                  currentPrices={currentPricesMap}
                  currency={activeCurrency}
                  variant="expanded"
                  onBackToChart={() => handleNavSelect('terminal')}
                />
              </aside>
            )}

            {/* FULL-SCREEN LIVE CHART AREA */}
            <main className="flex-1 relative min-w-0 h-full overflow-hidden">
              <CandlestickChart
                asset={effectiveAsset}
                candles={currentCandles}
                timeframe={timeframe}
                onSelectTimeframe={setTimeframe}
                onOpenAssetPicker={handleOpenAssetPicker}
                activeTrades={activeAccountTrades}
                activeIndicators={activeIndicators}
                onToggleIndicator={handleToggleIndicator}
                showSignals={showSignals}
                onToggleSignals={handleToggleSignals}
                durationSeconds={durationObj.seconds}
                floatingDockOpen={!isPhoneFrame && !isRightPanelOpen}
                showGrid={appSettings.showGrid}
                currency={activeCurrency}
                isPaused={isChartPaused}
                chartBgTheme={chartBgTheme}
                onChangeChartBgTheme={(nextTheme) => {
                  if (!isValidChartBgThemeId(nextTheme)) return;
                  chartBgThemeRef.current = nextTheme;
                  setChartBgTheme(nextTheme);
                  void syncUserAccountToCloud({ chartBgTheme: nextTheme });
                }}
              />

              {/* Floating Quick Trade Dock on Desktop for 100% Full-Screen Chart */}
              {!isPhoneFrame && !isRightPanelOpen && (
                <div className="hidden lg:flex absolute bottom-3 left-1/2 -translate-x-1/2 z-30 items-center gap-2 px-3 py-1.5 rounded-2xl bg-[#18191E]/95 shadow-2xl">
                  <div className="flex items-center gap-1 bg-[#121315] rounded-xl px-1.5 h-10">
                    <button
                      type="button"
                      onClick={() => stepAmount(-currencyTradeStep)}
                      aria-label="Decrease amount"
                      className="w-7 h-7 rounded-lg text-[#8A8F9A] hover:text-white hover:bg-[#22242A] flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <div className="px-1 text-center leading-tight">
                      <div className="text-[9px] text-[#8A8F9A] leading-none whitespace-nowrap">
                        Min {minTradeLabel}
                      </div>
                      <input
                        type="number"
                        min={currencyMinTradeAmount}
                        max={platformConfig.maxTradeAmount}
                        step={currencyTradeStep}
                        value={amount}
                        onChange={(e) => handleAmountInput(e.target.value)}
                        onBlur={clampAmountToMin}
                        className="w-14 text-center bg-transparent text-xs font-mono-num font-bold text-white focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => stepAmount(currencyTradeStep)}
                      aria-label="Increase amount"
                      className="w-7 h-7 rounded-lg text-[#8A8F9A] hover:text-white hover:bg-[#22242A] flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1 bg-[#121315] rounded-xl px-1.5 h-10">
                    <button
                      type="button"
                      onClick={() => stepDuration(-1)}
                      aria-label="Decrease duration"
                      className="w-7 h-7 rounded-lg text-[#8A8F9A] hover:text-white hover:bg-[#22242A] flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <div className="px-1.5 text-center leading-tight">
                      <div className="text-[9px] text-[#8A8F9A] leading-none">Duration</div>
                      <div className="text-xs font-mono-num font-bold text-white mt-0.5">
                        {durationObj.label}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => stepDuration(1)}
                      aria-label="Increase duration"
                      className="w-7 h-7 rounded-lg text-[#8A8F9A] hover:text-white hover:bg-[#22242A] flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (riskFreeShields > 0) setRiskFreeEnabled((v) => !v);
                      else handleNavSelect('store');
                    }}
                    title="Toggle Risk-Free Shield"
                    className={`h-10 px-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      riskFreeEnabled
                        ? 'bg-[#38BDF8]/15 text-[#38BDF8]'
                        : 'bg-[#121315] text-[#8A8F9A] hover:text-white'
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span className="font-mono-num">{riskFreeShields}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePlaceTrade('down')}
                    className="h-10 px-4 rounded-xl bg-[#FF5A65] hover:bg-[#FF4653] active:scale-[0.98] text-[#0D0E11] font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-lg shadow-[#FF5A65]/15"
                  >
                    <span>Down</span>
                    <ArrowDown className="w-3.5 h-3.5 stroke-[2.5]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePlaceTrade('up')}
                    className="h-10 px-4 rounded-xl bg-[#2AD365] hover:bg-[#22BF59] active:scale-[0.98] text-[#07140B] font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-lg shadow-[#2AD365]/15"
                  >
                    <span>Up</span>
                    <ArrowUp className="w-3.5 h-3.5 stroke-[2.5]" />
                  </button>

                  <div className="hidden xl:flex flex-col items-end pl-2 leading-tight">
                    <span className="text-[9.5px] text-[#8A8F9A]">Potential</span>
                    <span className="text-[11.5px] font-bold font-mono-num text-[#2AD365]">
                      +{activeSymbol}{potentialProfit.toFixed(2)}
                    </span>
                  </div>
                </div>
              )}

              {/* Entry Price Point Pop-Up & System Toasts (Top-Center) */}
              {(entryPopup || toasts.length > 0) && (
                <div className="pointer-events-none absolute top-13 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1.5 w-[92%] max-w-[332px]">
                  {entryPopup && (
                    <div
                      key={entryPopup.id}
                      className="inline-flex items-center gap-2 h-8 px-3.5 rounded-lg bg-[#13151B]/95 border border-white/[0.1] backdrop-blur-md shadow-[0_10px_26px_rgba(0,0,0,0.6)] animate-fade-scale"
                    >
                      <svg
                        viewBox="0 0 16 16"
                        fill="none"
                        aria-hidden="true"
                        className="w-3.5 h-3.5 text-[#8E96A4] shrink-0"
                      >
                        <circle cx="8" cy="8" r="5" stroke="currentColor" strokeWidth="1.25" />
                        <circle cx="8" cy="8" r="1.4" fill="currentColor" />
                      </svg>
                      <span className="font-mono-num text-[12.5px] font-semibold tracking-[0.015em] text-[#F3F4F6] whitespace-nowrap">
                        {entryPopup.priceText}
                      </span>
                    </div>
                  )}

                  {toasts.map((toast) => {
                    const cardStyle =
                      toast.tone === 'win'
                        ? 'bg-[#121B16]/95 border-[#24C46D]/35'
                        : toast.tone === 'loss'
                        ? 'bg-[#1D1316]/95 border-[#F2525E]/35'
                        : toast.tone === 'shield'
                        ? 'bg-[#121A22]/95 border-[#38BDF8]/35'
                        : 'bg-[#15171D]/95 border-white/[0.09]';

                    const iconColor =
                      toast.tone === 'win'
                        ? 'text-[#2AD365]'
                        : toast.tone === 'loss'
                        ? 'text-[#FF5A65]'
                        : toast.tone === 'shield'
                        ? 'text-[#38BDF8]'
                        : 'text-[#9CA3AF]';

                    return (
                      <div
                        key={toast.id}
                        className={`w-full px-3 py-2 rounded-xl border backdrop-blur-md shadow-[0_10px_28px_rgba(0,0,0,0.6)] flex items-center gap-2.5 animate-fade-scale ${cardStyle}`}
                      >
                        <div className={`shrink-0 flex items-center justify-center ${iconColor}`}>
                          {toast.tone === 'win' ? (
                            <CheckCircle2 className="w-4 h-4" />
                          ) : toast.tone === 'loss' ? (
                            <XCircle className="w-4 h-4" />
                          ) : toast.tone === 'shield' ? (
                            <Shield className="w-4 h-4" />
                          ) : (
                            <Info className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-[12px] font-semibold text-white leading-tight truncate">
                            {toast.title}
                          </div>
                          <div className="text-[11px] text-[#9BA3B2] leading-tight mt-0.5 truncate">
                            {toast.subtitle}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Dedicated Settled Profit / Loss Pop-Up Bar (Separate Spot, Amount Only) */}
              {pnlPopup && (
                <div
                  className={`pointer-events-none absolute ${
                    !isPhoneFrame && !isRightPanelOpen
                      ? 'bottom-[70px] lg:bottom-[120px]'
                      : 'bottom-[68px]'
                  } left-1/2 -translate-x-1/2 z-30 flex justify-center`}
                >
                  <div
                    key={pnlPopup.id}
                    className={`relative overflow-hidden inline-flex items-center gap-2.5 h-8.5 px-3.5 rounded-lg bg-[#121419]/96 backdrop-blur-md border shadow-[0_12px_30px_rgba(0,0,0,0.68)] animate-fade-scale ${
                      pnlPopup.tone === 'win'
                        ? 'border-[#24C46D]/35'
                        : pnlPopup.tone === 'loss'
                        ? 'border-[#F2525E]/35'
                        : 'border-[#38BDF8]/35'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 h-px bg-white/[0.06]"
                    />
                    <span
                      aria-hidden="true"
                      className={`w-[2.5px] h-3.5 rounded-full shrink-0 ${
                        pnlPopup.tone === 'win'
                          ? 'bg-[#24C46D]'
                          : pnlPopup.tone === 'loss'
                          ? 'bg-[#F2525E]'
                          : 'bg-[#38BDF8]'
                      }`}
                    />
                    <span
                      className={`font-mono-num text-[13.5px] font-bold tracking-[-0.01em] whitespace-nowrap ${
                        pnlPopup.tone === 'win'
                          ? 'text-[#2AD365]'
                          : pnlPopup.tone === 'loss'
                          ? 'text-[#FF5A65]'
                          : 'text-[#38BDF8]'
                      }`}
                    >
                      {pnlPopup.amountText}
                    </span>
                  </div>
                </div>
              )}
            </main>

            {/* ================= DESKTOP RIGHT SIDEBAR ================= */}
            {!isPhoneFrame && isRightPanelOpen && (
              <aside className="hidden lg:flex flex-col w-[176px] xl:w-[190px] bg-[#15161A] shrink-0 h-full overflow-hidden">
                <div className="pl-2 pr-1.5 py-2.5 space-y-2 shrink-0">
                  {/* Amount Stepper */}
                  <div className="bg-[#111215] rounded-xl h-10.5 px-1 flex items-center justify-between gap-0.5">
                    <button
                      type="button"
                      onClick={() => stepAmount(-currencyTradeStep)}
                      aria-label="Decrease amount"
                      className="w-6.5 h-6.5 rounded-lg text-[#9CA3AF] hover:text-white hover:bg-[#22242A] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <div className="text-center min-w-0 flex-1">
                      <div className="text-[9.5px] text-[#8A8F9A] leading-none mb-0.5 truncate">
                        Amount · Min {minTradeLabel}
                      </div>
                      <input
                        type="number"
                        min={currencyMinTradeAmount}
                        max={platformConfig.maxTradeAmount}
                        step={currencyTradeStep}
                        value={amount}
                        onChange={(e) => handleAmountInput(e.target.value)}
                        onBlur={clampAmountToMin}
                        className="w-full text-center bg-transparent text-[13px] font-bold text-white font-mono-num focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => stepAmount(currencyTradeStep)}
                      aria-label="Increase amount"
                      className="w-6.5 h-6.5 rounded-lg text-[#9CA3AF] hover:text-white hover:bg-[#22242A] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Duration Stepper */}
                  <div className="bg-[#111215] rounded-xl h-10.5 px-1 flex items-center justify-between gap-0.5">
                    <button
                      type="button"
                      onClick={() => stepDuration(-1)}
                      aria-label="Decrease duration"
                      className="w-6.5 h-6.5 rounded-lg text-[#9CA3AF] hover:text-white hover:bg-[#22242A] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <div className="text-center min-w-0 flex-1">
                      <div className="text-[9.5px] text-[#8A8F9A] leading-none mb-0.5">
                        Duration
                      </div>
                      <div className="text-[13px] font-bold text-white font-mono-num">
                        {durationObj.label}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => stepDuration(1)}
                      aria-label="Increase duration"
                      className="w-6.5 h-6.5 rounded-lg text-[#9CA3AF] hover:text-white hover:bg-[#22242A] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Risk-Free Toggle */}
                  <div className="bg-[#1B1C22] rounded-xl h-8.5 px-2 flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1 min-w-0">
                      <span
                        className={`text-[11.5px] font-medium truncate ${
                          riskFreeEnabled ? 'text-white' : 'text-[#7D828D]'
                        }`}
                      >
                        Risk-free
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsHowItWorksOpen(true)}
                        className="text-[#9CA3AF] hover:text-white cursor-pointer shrink-0"
                        aria-label="Risk-free info"
                      >
                        <HelpCircle className="w-3 h-3" />
                      </button>
                      <span className="text-[10px] font-mono-num text-[#38BDF8] shrink-0">
                        ({riskFreeShields})
                      </span>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={riskFreeEnabled}
                      onClick={() => {
                        if (riskFreeShields > 0) setRiskFreeEnabled((v) => !v);
                        else setDesktopSideTab('store');
                      }}
                      className={`w-8.5 h-4.5 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                        riskFreeEnabled ? 'bg-[#38BDF8]' : 'bg-[#2C2F37]'
                      }`}
                    >
                      <div
                        className={`w-3.5 h-3.5 rounded-full transition-transform ${
                          riskFreeEnabled ? 'translate-x-4 bg-white' : 'translate-x-0 bg-[#6B707B]'
                        }`}
                      />
                    </button>
                  </div>

                  {/* Payout & Potential Profit Summary */}
                  <div className="flex items-center justify-between px-1 text-[10.5px]">
                    <span className="text-[#8A8F9A]">
                      Profit <span className="text-[#2AD365] font-bold font-mono-num">+{effectivePayout}%</span>
                    </span>
                    <span className="text-[#D1D5DB] font-mono-num font-semibold">
                      +{activeSymbol}{potentialProfit.toFixed(2)}
                    </span>
                  </div>

                  {/* One-Tap Demo Refill Banner when Demo balance runs low */}
                  {accountType === 'demo' &&
                    demoBalance < Math.max(amount, currencyMinTradeAmount) && (
                      <button
                        type="button"
                        onClick={handleRefillDemoBalance}
                        className="w-full h-9 rounded-xl bg-[#142D1D] hover:bg-[#193B25] text-[#2AD365] font-bold text-xs px-2.5 flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Refill {currency} {defaultDemoTarget.toLocaleString()}</span>
                      </button>
                    )}

                  {/* Stacked Up / Down Trade Buttons aligned cleanly on the right edge */}
                  <div className="flex flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={() => handlePlaceTrade('up')}
                      className="h-10.5 w-full rounded-xl bg-[#2AD365] hover:bg-[#22BF59] active:scale-[0.98] text-[#07140B] font-bold text-[13.5px] px-3 flex items-center justify-between transition-all cursor-pointer shadow-lg shadow-[#2AD365]/15"
                    >
                      <span>Up</span>
                      <ArrowUp className="w-4 h-4 stroke-[2.5]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePlaceTrade('down')}
                      className="h-10.5 w-full rounded-xl bg-[#FF5A65] hover:bg-[#FF4653] active:scale-[0.98] text-[#0D0E11] font-bold text-[13.5px] px-3 flex items-center justify-between transition-all cursor-pointer shadow-lg shadow-[#FF5A65]/15"
                    >
                      <span>Down</span>
                      <ArrowDown className="w-4 h-4 stroke-[2.5]" />
                    </button>
                  </div>

                  <div className="flex items-center justify-center pt-0.5">
                    <button
                      type="button"
                      onClick={() => setIsHowItWorksOpen(true)}
                      className="text-[10.5px] text-[#2AD365] font-semibold flex items-center gap-1 hover:underline cursor-pointer"
                    >
                      <span>How it works</span>
                      <HelpCircle className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 bg-[#141518] shrink-0">
                  <button
                    type="button"
                    onClick={() => setDesktopSideTab('trades')}
                    className={`py-2 text-[11px] font-semibold border-b-2 transition-colors cursor-pointer ${
                      desktopSideTab === 'trades'
                        ? 'border-[#2AD365] text-white'
                        : 'border-transparent text-[#8A8F9A] hover:text-white'
                    }`}
                  >
                    Trades ({activeAccountTrades.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setDesktopSideTab('store')}
                    className={`py-2 text-[11px] font-semibold border-b-2 transition-colors cursor-pointer ${
                      desktopSideTab === 'store'
                        ? 'border-[#2AD365] text-white'
                        : 'border-transparent text-[#8A8F9A] hover:text-white'
                    }`}
                  >
                    Shields ({riskFreeShields})
                  </button>
                </div>

                <div className="flex-1 min-h-0 overflow-hidden">
                  {desktopSideTab === 'trades' && (
                    <TradesPanel trades={activeAccountTrades} currentPrices={currentPricesMap} currency={activeCurrency} />
                  )}
                  {desktopSideTab === 'store' && (
                    <StorePanel
                      shields={riskFreeShields}
                      currency={activeCurrency}
                      allowFreeShieldClaim={platformConfig.allowFreeShieldClaim || isAdmin}
                      onClaimFreeShield={() => {
                        if (!platformConfig.allowFreeShieldClaim && !isAdmin) {
                          pushToast({
                            title: 'Claims Paused',
                            subtitle: 'Free shield claims are currently paused by admin.',
                            tone: 'info',
                          });
                          return;
                        }
                        const nextShields = riskFreeShields + 1;
                        setRiskFreeShields(nextShields);
                        void syncUserAccountToCloud({ riskFreeShields: nextShields });
                        pushToast({
                          title: 'Shield Claimed',
                          subtitle: '+1 Risk-Free Shield added',
                          tone: 'shield',
                        });
                      }}
                    />
                  )}
                </div>
              </aside>
            )}

            {/* ================= MOBILE / PHONE FRAME OVERLAY SHEETS ================= */}
            {activeNav === 'trades' && (
              <div
                className={`${
                  isPhoneFrame ? 'absolute' : 'lg:hidden fixed'
                } inset-x-0 top-0 bottom-11 z-40 bg-[#17181C] flex flex-col`}
              >
                <div className="h-11 px-4 border-b border-[#24262C] flex items-center justify-between bg-[#151619] shrink-0">
                  <span className="text-sm font-bold text-white">Trades &amp; Positions</span>
                  <button
                    type="button"
                    onClick={() => setActiveNav('terminal')}
                    className="w-8 h-8 rounded-lg bg-[#24262C] text-[#D1D5DB] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex-1 min-h-0 overflow-hidden">
                  <TradesPanel trades={activeAccountTrades} currentPrices={currentPricesMap} currency={activeCurrency} />
                </div>
              </div>
            )}
          </div>

          {/* ================= MOBILE / PHONE FRAME COMPACT LOWERED TRADING DOCK ================= */}
          <section
            className={`${
              !isPhoneFrame ? 'lg:hidden' : ''
            } bg-[#18191D] border-t border-[#23252A] px-2.5 pt-0.5 pb-1 shrink-0 z-30`}
          >
            {/* Subtle handle to collapse dock for maximum full-screen chart inspection */}
            <div className="flex items-center justify-center mb-0.5">
              <button
                type="button"
                onClick={() => setIsMobileDockCollapsed((v) => !v)}
                aria-label={isMobileDockCollapsed ? 'Expand trade panel' : 'Collapse trade panel'}
                className="px-4 py-0.5 rounded-full hover:bg-[#23252C] text-[#6B707B] hover:text-white flex items-center gap-1 text-[10px] cursor-pointer"
              >
                <span className="w-8 h-1 rounded-full bg-[#32353E]" />
              </button>
            </div>

            {!isMobileDockCollapsed ? (
              <>
                <div className="grid grid-cols-2 gap-1.5">
                  <div className="bg-[#131417] border border-[#2A2C32] rounded-xl h-10 px-1 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => stepAmount(-currencyTradeStep)}
                      aria-label="Decrease amount"
                      className="w-7.5 h-7.5 rounded-lg text-[#7D828D] active:bg-[#23252C] flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <div className="text-center leading-tight min-w-0">
                      <div className="text-[9.5px] text-[#8A8F9A] truncate">
                        Min {minTradeLabel}
                      </div>
                      <input
                        type="number"
                        min={currencyMinTradeAmount}
                        max={platformConfig.maxTradeAmount}
                        step={currencyTradeStep}
                        value={amount}
                        onChange={(e) => handleAmountInput(e.target.value)}
                        onBlur={clampAmountToMin}
                        className="w-13 text-center bg-transparent text-[13.5px] font-bold text-white font-mono-num focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => stepAmount(currencyTradeStep)}
                      aria-label="Increase amount"
                      className="w-7.5 h-7.5 rounded-lg text-[#E5E7EB] active:bg-[#23252C] flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="bg-[#131417] border border-[#2A2C32] rounded-xl h-10 px-1 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => stepDuration(-1)}
                      aria-label="Decrease duration"
                      className="w-7.5 h-7.5 rounded-lg text-[#7D828D] active:bg-[#23252C] flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <div className="text-center leading-tight">
                      <div className="text-[9.5px] text-[#8A8F9A]">Duration</div>
                      <div className="text-[13.5px] font-bold text-white font-mono-num">
                        {durationObj.label}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => stepDuration(1)}
                      aria-label="Increase duration"
                      className="w-7.5 h-7.5 rounded-lg text-[#E5E7EB] active:bg-[#23252C] flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-1 bg-[#1D1E23] border border-[#26282E] rounded-xl h-8 px-3 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`text-[12px] font-medium ${
                        riskFreeEnabled ? 'text-white' : 'text-[#7D828D]'
                      }`}
                    >
                      Risk-free
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsHowItWorksOpen(true)}
                      aria-label="How risk-free works"
                      className="text-[#9CA3AF] cursor-pointer"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={riskFreeEnabled}
                    onClick={() => {
                      if (riskFreeShields > 0) setRiskFreeEnabled((v) => !v);
                      else handleNavSelect('store');
                    }}
                    className={`w-9 h-5 rounded-full p-0.5 transition-colors cursor-pointer ${
                      riskFreeEnabled ? 'bg-[#38BDF8]' : 'bg-[#2C2F37]'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full transition-transform ${
                        riskFreeEnabled ? 'translate-x-4 bg-white' : 'translate-x-0 bg-[#6B707B]'
                      }`}
                    />
                  </button>
                </div>

                {accountType === 'demo' &&
                  demoBalance < Math.max(amount, currencyMinTradeAmount) && (
                    <button
                      type="button"
                      onClick={handleRefillDemoBalance}
                      className="mt-1 w-full h-8.5 rounded-xl bg-[#142D1D] active:bg-[#193B25] border border-[#2AD365]/45 text-[#2AD365] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>
                        Refill Demo ({currency} {defaultDemoTarget.toLocaleString()})
                      </span>
                    </button>
                  )}

                <div className="grid grid-cols-2 gap-1.5 mt-1">
                  <button
                    type="button"
                    onClick={() => handlePlaceTrade('down')}
                    className="h-10 rounded-xl bg-[#FF5A65] active:scale-[0.98] text-[#0D0E11] font-bold text-[14px] px-3.5 flex items-center justify-between transition-transform cursor-pointer"
                  >
                    <span>Down</span>
                    <ArrowDown className="w-4 h-4 stroke-[2.5]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePlaceTrade('up')}
                    className="h-10 rounded-xl bg-[#2AD365] active:scale-[0.98] text-[#07140B] font-bold text-[14px] px-3.5 flex items-center justify-between transition-transform cursor-pointer"
                  >
                    <span>Up</span>
                    <ArrowUp className="w-4 h-4 stroke-[2.5]" />
                  </button>
                </div>

                <div className="flex items-center justify-between mt-1 px-0.5 text-[10px]">
                  <button
                    type="button"
                    onClick={() => setIsHowItWorksOpen(true)}
                    className="text-[#2AD365] font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <span>How it works</span>
                    <HelpCircle className="w-3 h-3" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsHowItWorksOpen(true)}
                    className="text-[#8A8F9A] flex items-center gap-1 font-mono-num cursor-pointer"
                  >
                    <span>
                      Potential profit: +{activeCurrency} {potentialProfit.toFixed(2)}
                    </span>
                    <HelpCircle className="w-3 h-3 text-[#6B707B]" />
                  </button>
                </div>
              </>
            ) : (
              /* Ultra-compact collapsed 1-row bar for 90%+ Full-Screen Chart */
              <div className="grid grid-cols-4 gap-1.5 pb-0.5">
                <div className="bg-[#131417] border border-[#2A2C32] rounded-xl h-9 px-2 flex items-center justify-center text-xs font-mono-num font-bold text-white">
                  {activeSymbol}{amount}
                </div>
                <div className="bg-[#131417] border border-[#2A2C32] rounded-xl h-9 px-2 flex items-center justify-center text-xs font-mono-num font-bold text-white">
                  {durationObj.label}
                </div>
                <button
                  type="button"
                  onClick={() => handlePlaceTrade('down')}
                  className="h-9 rounded-xl bg-[#FF5A65] text-[#0D0E11] font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
                >
                  <span>Down</span>
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handlePlaceTrade('up')}
                  className="h-9 rounded-xl bg-[#2AD365] text-[#07140B] font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
                >
                  <span>Up</span>
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </section>

          {/* ================= MOBILE / PHONE FRAME LOWERED BOTTOM 4-ICON MENU ================= */}
          <nav
            className={`${
              !isPhoneFrame ? 'lg:hidden' : ''
            } h-11 bg-[#131417] border-t border-[#22242A] grid grid-cols-4 items-center shrink-0 z-40 pb-[env(safe-area-inset-bottom)]`}
          >
            <button
              type="button"
              onClick={() => handleNavSelect('terminal')}
              aria-label="Trading Chart"
              className={`h-full flex items-center justify-center cursor-pointer ${
                activeNav === 'terminal' && !isMarketOpen && !isHelpOpen
                  ? 'text-white'
                  : 'text-[#767B86] hover:text-white'
              }`}
            >
              <LineChart className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => handleNavSelect('trades')}
              aria-label="Trades History"
              className={`relative h-full flex items-center justify-center cursor-pointer ${
                activeNav === 'trades' ? 'text-white' : 'text-[#767B86] hover:text-white'
              }`}
            >
              <ArrowUpDown className="w-5 h-5" />
              {openTradesCount > 0 && (
                <span className="absolute top-1.5 right-6 min-w-[14px] h-3.5 px-1 rounded-full bg-[#2AD365] text-[#07140B] text-[9px] font-bold flex items-center justify-center">
                  {openTradesCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleNavSelect('store')}
              aria-label="Market"
              className={`h-full flex items-center justify-center cursor-pointer ${
                activeNav === 'store' || isMarketOpen ? 'text-white' : 'text-[#767B86] hover:text-white'
              }`}
            >
              <ShoppingBag className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => handleNavSelect('help')}
              aria-label="Help"
              className={`h-full flex items-center justify-center cursor-pointer ${
                activeNav === 'help' || isHelpOpen ? 'text-white' : 'text-[#767B86] hover:text-white'
              }`}
            >
              <HelpCircle className="w-5 h-5" />
            </button>
          </nav>
        </div>
        )}

        {/* Help View (above bottom bar in Phone Frame, centered modal on Desktop) */}
        <HelpView
          isOpen={isHelpOpen}
          onClose={() => {
            setIsHelpOpen(false);
            if (activeNav === 'help') setActiveNav('terminal');
          }}
          isPhoneFrame={isPhoneFrame}
          onBackToChart={() => {
            setIsHelpOpen(false);
            setActiveNav('terminal');
          }}
        />

        {/* Market View (5th menu option — above bottom bar in Phone Frame, centered modal on Desktop) */}
        <MarketView
          isOpen={isMarketOpen}
          onClose={() => {
            setIsMarketOpen(false);
            if (activeNav === 'store') setActiveNav('terminal');
          }}
          isPhoneFrame={isPhoneFrame}
          activeBalance={activeBalance}
          accountType={accountType}
          currency={activeCurrency}
          allowFreeShieldClaim={platformConfig.allowFreeShieldClaim || isAdmin}
          riskFreeShields={riskFreeShields}
          riskFreeEnabled={riskFreeEnabled}
          onToggleRiskFree={() => {
            if (riskFreeShields > 0) setRiskFreeEnabled((v) => !v);
          }}
          onAddShields={(count, costBdt, title) => {
            if (costBdt > 0 && activeBalance < costBdt) {
              return false;
            }
            const nextDemo =
              accountType === 'demo' && costBdt > 0
                ? roundMoney(Math.max(0, demoBalanceRef.current - costBdt))
                : demoBalanceRef.current;
            const nextLive =
              accountType === 'live' && costBdt > 0
                ? roundMoney(Math.max(0, liveBalanceRef.current - costBdt))
                : liveBalanceRef.current;
            const nextShields = riskFreeShields + count;
            if (costBdt > 0) {
              if (accountType === 'demo') {
                demoBalanceRef.current = nextDemo;
                setDemoBalance(nextDemo);
              } else {
                liveBalanceRef.current = nextLive;
                setLiveBalance(nextLive);
              }
            }
            setRiskFreeShields(nextShields);
            void syncUserAccountToCloud({
              demoBalance: nextDemo,
              liveBalance: nextLive,
              riskFreeShields: nextShields,
            });
            setMarketPurchases((prev) => [
              {
                id: `mk-${Date.now()}`,
                title,
                category: 'Risk-Free & Shields',
                priceLabel: costBdt === 0 ? 'Free' : `${activeCurrency} ${costBdt}`,
                acquiredAt: 'Just now',
                active: true,
              },
              ...prev,
            ]);
            pushToast({
              title: 'Risk-Free Shields Added',
              subtitle: `+${count} Shield${count > 1 ? 's' : ''} ready to use`,
              tone: 'shield',
            });
            return true;
          }}
          activeIndicators={activeIndicators}
          onToggleIndicator={handleToggleIndicator}
          onApplyPreset={(inds, enableSignals, label) => {
            setActiveIndicators(inds);
            setShowSignals(enableSignals);
            setMarketPurchases((prev) => [
              {
                id: `mk-${Date.now()}`,
                title: `${label} Strategy`,
                category: 'Signals & Strategies',
                priceLabel: 'Included',
                acquiredAt: 'Active now',
                active: true,
              },
              ...prev,
            ]);
            pushToast({
              title: `${label} Applied`,
              subtitle: 'Indicators and live signals synced to chart',
              tone: 'win',
            });
          }}
          showSignals={showSignals}
          onToggleSignals={() => setShowSignals((v) => !v)}
          payoutBoostPercent={payoutBoostPercent}
          onActivatePayoutBoost={(percent, costBdt, title) => {
            if (costBdt > 0 && activeBalance < costBdt) {
              return false;
            }
            const nextDemo =
              accountType === 'demo' && costBdt > 0
                ? roundMoney(Math.max(0, demoBalanceRef.current - costBdt))
                : demoBalanceRef.current;
            const nextLive =
              accountType === 'live' && costBdt > 0
                ? roundMoney(Math.max(0, liveBalanceRef.current - costBdt))
                : liveBalanceRef.current;
            if (costBdt > 0) {
              if (accountType === 'demo') {
                demoBalanceRef.current = nextDemo;
                setDemoBalance(nextDemo);
              } else {
                liveBalanceRef.current = nextLive;
                setLiveBalance(nextLive);
              }
              void syncUserAccountToCloud({
                demoBalance: nextDemo,
                liveBalance: nextLive,
              });
            }
            setPayoutBoostPercent((curr) => Math.max(curr, percent));
            setMarketPurchases((prev) => [
              {
                id: `mk-${Date.now()}`,
                title,
                category: 'Trading Conditions',
                priceLabel: costBdt === 0 ? 'Free Perk' : `${activeCurrency} ${costBdt}`,
                acquiredAt: 'Active 24h',
                active: true,
              },
              ...prev,
            ]);
            pushToast({
              title: 'Payout Booster Activated',
              subtitle: `+${percent}% profitability applied across assets`,
              tone: 'win',
            });
            return true;
          }}
          purchases={marketPurchases}
          onSwitchMode={handleModeChange}
          onBackToChart={() => {
            setIsMarketOpen(false);
            setActiveNav('terminal');
          }}
        />

        {/* Profile View (renders full-screen inside Phone Frame, or centered modal on Desktop) */}
        <ProfileView
          isOpen={isProfileOpen}
          onClose={() => setIsProfileOpen(false)}
          isPhoneFrame={isPhoneFrame}
          trades={liveTradesOnly}
          liveDepositedTotal={liveDepositedTotal}
          boostCubesCount={boostCubesCount}
          onUseBoostCube={() => {
            const nextCubes = Math.max(0, boostCubesCount - 1);
            const nextShields = riskFreeShields + 1;
            setBoostCubesCount(nextCubes);
            setRiskFreeShields(nextShields);
            void syncUserAccountToCloud({
              boostCubesCount: nextCubes,
              riskFreeShields: nextShields,
            });
            pushToast({
              title: 'Boost Cube Opened',
              subtitle: '+1 Risk-Free Shield added to your account',
              tone: 'shield',
            });
            return {
              rewardTitle: '+1 Risk-Free Shield Unlocked!',
              rewardDesc: 'Toggle Risk-free ON in the trading bar to insure your next trade.',
            };
          }}
          onOpenWalletDeposit={() => setIsWalletOpen(true)}
          settings={appSettings}
          onUpdateSettings={(next) => {
            const prevSettings = appSettings;
            setAppSettings(next);

            const userPatch: {
              displayName?: string;
              avatarId?: TraderAvatarId;
              language?: AppLanguage;
              soundEnabled?: boolean;
              showGrid?: boolean;
              oneClickTrade?: boolean;
              tradeNotifications?: boolean;
              newsNotifications?: boolean;
            } = {};
            if (next.displayName !== prevSettings.displayName) {
              userPatch.displayName = next.displayName;
            }
            if (next.avatarId !== prevSettings.avatarId) {
              userPatch.avatarId = next.avatarId;
            }
            if (next.language !== prevSettings.language) {
              userPatch.language = next.language;
            }
            if (next.soundEnabled !== prevSettings.soundEnabled) {
              userPatch.soundEnabled = next.soundEnabled;
            }
            if (next.showGrid !== prevSettings.showGrid) {
              userPatch.showGrid = next.showGrid;
            }
            if (next.oneClickTrade !== prevSettings.oneClickTrade) {
              userPatch.oneClickTrade = next.oneClickTrade;
            }
            if (next.tradeNotifications !== prevSettings.tradeNotifications) {
              userPatch.tradeNotifications = next.tradeNotifications;
            }
            if (next.newsNotifications !== prevSettings.newsNotifications) {
              userPatch.newsNotifications = next.newsNotifications;
            }
            if (Object.keys(userPatch).length > 0) {
              void syncUserAccountToCloud(userPatch);
            }

            const privateChanged =
              next.email !== prevSettings.email ||
              next.phone !== prevSettings.phone ||
              next.fullName !== prevSettings.fullName ||
              next.country !== prevSettings.country;
            if (privateChanged && db && isCloudSignedInUser(authUser) && authUser) {
              const privateRef = doc(db, 'users', authUser.uid, 'private', 'info');
              const privatePayload = {
                uid: authUser.uid,
                email: (next.email || authUser.email || '').slice(0, 120),
                phone: (next.phone || '').slice(0, 32),
                fullName: safeStr(next.fullName, 'Quttex Trader', 80),
                country: safeStr(next.country, 'Bangladesh', 60),
                updatedAt: serverTimestamp(),
              };
              void setDoc(privateRef, privatePayload, { merge: true }).catch((err) =>
                logFirestoreWarning(err, OperationType.WRITE, `users/${authUser.uid}/private/info`)
              );
            }
          }}
          currency={currency}
          liveBalance={liveBalance}
          demoBalance={demoBalance}
          vaultBalance={vaultBalance}
          activeAccount={accountType}
          currencyConfigs={currencyConfigs}
          smartStatusUsdTarget={platformConfig.smartStatusUsdTarget}
          brandName={platformConfig.brandName}
          traderId={activeTraderId}
          onApplyCurrencySetup={handleApplyCurrencySetup}
          authUserEmail={getUserNormalizedEmail(authUser) || authUser?.email || null}
          authProviderHasPassword={Boolean(
            authUser?.providerData?.some((p) => p.providerId === 'password')
          )}
          authEmailVerified={Boolean(authUser?.emailVerified)}
          onSendEmailVerification={async () => {
            await resendVerificationEmail();
          }}
          onReloadEmailVerification={async () => {
            const refreshed = await reloadCurrentUser();
            if (refreshed) {
              setAuthUser(refreshed);
              return Boolean(refreshed.emailVerified);
            }
            return false;
          }}
          onSubmitKycVerification={async (payload: KycVerificationSubmitPayload) => {
            const verifiedAt = new Date().toISOString();
            const safeDocType: KycDocumentType = payload.docType;
            if (db && isCloudSignedInUser(authUser) && authUser) {
              const userRef = doc(db, 'users', authUser.uid);
              const privateRef = doc(db, 'users', authUser.uid, 'private', 'info');
              await syncUserAccountToCloud();
              const batch = writeBatch(db);
              batch.update(userRef, {
                kycVerified: true,
                updatedAt: serverTimestamp(),
              });
              batch.set(
                privateRef,
                {
                  uid: authUser.uid,
                  email: (appSettings.email || authUser.email || '').slice(0, 120),
                  phone: (appSettings.phone || '').slice(0, 32),
                  fullName: payload.fullName.slice(0, 80),
                  country: payload.country.slice(0, 60),
                  kycDocumentType: safeDocType,
                  kycDocumentMasked: payload.maskedDocNumber.slice(0, 32),
                  kycDob: payload.dob.slice(0, 16),
                  kycVerifiedAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                },
                { merge: true }
              );
              await batch.commit();
            }
            setAppSettings((prev) => ({
              ...prev,
              kycVerified: true,
              fullName: payload.fullName,
              country: payload.country,
              kycDocumentType: safeDocType,
              kycDocumentMasked: payload.maskedDocNumber,
              kycDob: payload.dob,
              kycVerifiedAt: verifiedAt,
            }));
          }}
          onSubmitContactsVerification={async (payload: ContactsVerificationSubmitPayload) => {
            const verifiedAt = new Date().toISOString();
            if (db && isCloudSignedInUser(authUser) && authUser) {
              const userRef = doc(db, 'users', authUser.uid);
              const privateRef = doc(db, 'users', authUser.uid, 'private', 'info');
              await syncUserAccountToCloud();
              const batch = writeBatch(db);
              batch.update(userRef, {
                contactsVerified: true,
                updatedAt: serverTimestamp(),
              });
              batch.set(
                privateRef,
                {
                  uid: authUser.uid,
                  email: payload.email.slice(0, 120),
                  phone: payload.phone.slice(0, 32),
                  fullName: safeStr(appSettings.fullName, 'Quttex Trader', 80),
                  country: safeStr(appSettings.country, 'Bangladesh', 60),
                  contactsVerifiedAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                },
                { merge: true }
              );
              await batch.commit();
            }
            setAppSettings((prev) => ({
              ...prev,
              email: payload.email,
              phone: payload.phone,
              contactsVerified: true,
              contactsVerifiedAt: verifiedAt,
            }));
          }}
          onToggleTwoFactor={async (payload: TwoFactorTogglePayload) => {
            if (db && isCloudSignedInUser(authUser) && authUser) {
              const userRef = doc(db, 'users', authUser.uid);
              const privateRef = doc(db, 'users', authUser.uid, 'private', 'info');
              await syncUserAccountToCloud();
              const batch = writeBatch(db);
              batch.update(userRef, {
                twoFactorEnabled: payload.enabled,
                updatedAt: serverTimestamp(),
              });
              batch.set(
                privateRef,
                {
                  uid: authUser.uid,
                  email: (appSettings.email || authUser.email || '').slice(0, 120),
                  phone: (appSettings.phone || '').slice(0, 32),
                  fullName: safeStr(appSettings.fullName, 'Quttex Trader', 80),
                  country: safeStr(appSettings.country, 'Bangladesh', 60),
                  twoFactorSecret: payload.secret.slice(0, 64),
                  twoFactorEnabledAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                },
                { merge: true }
              );
              await batch.commit();
            }
            setAppSettings((prev) => ({
              ...prev,
              twoFactorEnabled: payload.enabled,
              twoFactorSecret: payload.secret,
            }));
          }}
          onUpdatePassword={async (currPass: string, nextPass: string) => {
            try {
              await updateFirebaseUserPassword(currPass, nextPass);
            } catch (err) {
              throw new Error(formatFirebaseAuthError(err));
            }
          }}
          onSendPasswordReset={async () => {
            const targetEmail = authUser?.email || appSettings.email;
            if (!targetEmail) {
              throw new Error('No email address found on this account.');
            }
            try {
              await resetPasswordWithEmail(targetEmail);
            } catch (err) {
              throw new Error(formatFirebaseAuthError(err));
            }
          }}
          isAdmin={isAdmin}
          isPendingOwnerVerification={Boolean(
            authUser && !isAdmin && isOwnerEmailCandidate(authUser)
          )}
          onOpenAdminPanel={isAdmin ? () => setIsAdminOpen(true) : undefined}
          onActivateOwnerGoogle={
            authUser && !isAdmin && isOwnerEmailCandidate(authUser)
              ? () => handleTraderGoogleAuth()
              : undefined
          }
          onRefreshOwnerVerification={
            authUser && !isAdmin && isOwnerEmailCandidate(authUser)
              ? async () => {
                  const refreshed = await reloadCurrentUser();
                  if (refreshed && isVerifiedOwnerEmail(refreshed)) {
                    setAuthUser(refreshed);
                    setIsBootstrappedOwner(true);
                    setIsAdmin(true);
                    setIsProfileOpen(false);
                    setIsAdminOpen(true);
                    pushToast({
                      title: 'Admin Cloud Sync Active',
                      subtitle: getUserNormalizedEmail(refreshed),
                      tone: 'win',
                    });
                  } else {
                    try {
                      await resendVerificationEmail();
                      pushToast({
                        title: 'Verification Email Sent',
                        subtitle: 'Verify via Gmail inbox or use Sign In with Google.',
                        tone: 'info',
                      });
                    } catch {
                      pushToast({
                        title: 'Verification Pending',
                        subtitle: 'Use Sign In with Google for instant Admin activation.',
                        tone: 'info',
                      });
                    }
                  }
                }
              : undefined
          }
          onLogout={() => {
            setIsProfileOpen(false);
            setIsWalletOpen(false);
            setIsMarketOpen(false);
            setIsHelpOpen(false);
            setIsAdminOpen(false);
            if (authUser) {
              void signOutFirebase();
            }
            setPortalView('landing');
          }}
        />

        {/* Payments View (renders full-screen inside Phone Frame, or centered modal on Desktop) */}
        <PaymentsView
          isOpen={isWalletOpen}
          onClose={() => setIsWalletOpen(false)}
          isPhoneFrame={isPhoneFrame}
          accountType={accountType}
          liveCurrency={currency}
          currencyConfigs={currencyConfigs}
          paymentMethods={paymentMethods}
          promoCodes={promoCodes}
          smartStatusUsdTarget={platformConfig.smartStatusUsdTarget}
          brandName={platformConfig.brandName}
          onSwitchAccount={(nextAcc) => {
            setAccountType(nextAcc);
            void syncUserAccountToCloud({ activeAccount: nextAcc });
          }}
          demoBalance={demoBalance}
          liveBalance={liveBalance}
          liveDepositedTotal={liveDepositedTotal}
          vaultBalance={vaultBalance}
          onTopUpDemo={handleRefillDemoBalance}
          onDepositLive={(amt, method, bonusAmount = 0, referenceNote = '') => {
            if ((platformConfig.maintenanceMode || !platformConfig.depositsEnabled) && !isAdmin) {
              pushToast({
                title: 'Deposits Paused',
                subtitle: 'Deposits are temporarily disabled by administrator.',
                tone: 'info',
              });
              return false;
            }
            const totalCredit = roundMoney(amt + bonusAmount);
            if (totalCredit <= 0) return false;
            const nowStr = new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            });
            const txId = `tx-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
            const rawNote = referenceNote.trim()
              ? referenceNote.trim()
              : bonusAmount > 0
              ? `Includes +${currency} ${bonusAmount.toFixed(0)} Bonus`
              : `To ${currency} Account`;
            const note = rawNote.slice(0, 140);
            const safeLabel = safeStr(
              appSettings.displayName || authUser?.displayName,
              'Quttex',
              40
            );

            setPaymentTransactions((prev) => [
              {
                id: txId,
                type: 'deposit',
                method: safeStr(method, 'Wallet', 40),
                amount: totalCredit,
                status: 'Pending',
                timestamp: nowStr,
                note,
              },
              ...prev,
            ]);

            if (db && isCloudSignedInUser(authUser) && authUser) {
              void setDoc(doc(db, 'transactions', txId), {
                id: txId,
                userId: authUser.uid,
                userLabel: safeLabel,
                type: 'deposit',
                method: safeStr(method, 'Wallet', 40),
                amount: totalCredit,
                currency,
                status: 'Pending',
                timestampLabel: nowStr,
                note,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              }).catch((err) => logFirestoreWarning(err, OperationType.CREATE, `transactions/${txId}`));
            } else if (isAdmin) {
              setAdminTransactions((prev) => [
                {
                  id: txId,
                  userId: authUser?.uid ?? 'local-trader',
                  userLabel: safeLabel,
                  type: 'deposit',
                  method: safeStr(method, 'Wallet', 40),
                  amount: totalCredit,
                  currency,
                  status: 'Pending',
                  timestamp: nowStr,
                  note,
                },
                ...prev,
              ]);
            }

            pushToast({
              title: 'Deposit Request Submitted',
              subtitle: `${currency} ${totalCredit.toFixed(2)} via ${method} — Pending Admin Approval`,
              tone: 'info',
            });
            return true;
          }}
          onWithdrawLive={(amt, method, destination) => {
            if ((platformConfig.maintenanceMode || !platformConfig.withdrawalsEnabled) && !isAdmin) {
              pushToast({
                title: 'Withdrawals Paused',
                subtitle: 'Withdrawals are temporarily disabled by administrator.',
                tone: 'info',
              });
              return false;
            }
            const roundedAmt = roundMoney(amt);
            const prevLive = liveBalanceRef.current;
            if (roundedAmt <= 0 || roundedAmt > prevLive) return false;
            const nextLive = roundMoney(Math.max(0, prevLive - roundedAmt));
            liveBalanceRef.current = nextLive;
            setLiveBalance(nextLive);

            const nowStr = new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            });
            const txId = `tx-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
            const safeMethod = safeStr(method, 'Wallet', 40);
            const safeNote = destination.slice(0, 140);
            const safeLabel = safeStr(
              appSettings.displayName || authUser?.displayName,
              'Quttex',
              40
            );

            setPaymentTransactions((prev) => [
              {
                id: txId,
                type: 'withdraw',
                method: safeMethod,
                amount: roundedAmt,
                status: 'Processing',
                timestamp: nowStr,
                note: safeNote,
              },
              ...prev,
            ]);

            if (db && isCloudSignedInUser(authUser) && authUser) {
              const activeDb = db;
              const verifiedUid = authUser.uid;
              void runTransaction(activeDb, async (txRunner) => {
                const userRef = doc(activeDb, 'users', verifiedUid);
                const userSnap = await txRunner.get(userRef);
                if (!userSnap.exists()) {
                  throw new Error('USER_DOC_MISSING');
                }
                const serverLive = roundMoney(userSnap.data().liveBalance, 0);
                if (roundedAmt > serverLive) {
                  throw new Error('INSUFFICIENT_LIVE_BALANCE');
                }
                const updatedLive = roundMoney(Math.max(0, serverLive - roundedAmt));
                txRunner.update(userRef, {
                  liveBalance: updatedLive,
                  updatedAt: serverTimestamp(),
                });
                txRunner.set(doc(activeDb, 'transactions', txId), {
                  id: txId,
                  userId: verifiedUid,
                  userLabel: safeLabel,
                  type: 'withdraw',
                  method: safeMethod,
                  amount: roundedAmt,
                  currency,
                  status: 'Processing',
                  timestampLabel: nowStr,
                  note: safeNote,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
              }).catch((err) => {
                logFirestoreWarning(err, OperationType.WRITE, `transactions/${txId}`);
                liveBalanceRef.current = prevLive;
                setLiveBalance(prevLive);
                setPaymentTransactions((prev) => prev.filter((item) => item.id !== txId));
                pushToast({
                  title: 'Withdrawal Sync Failed',
                  subtitle: 'Balance restored — please verify your balance and try again.',
                  tone: 'loss',
                });
              });
            }

            pushToast({
              title: 'Withdrawal Submitted',
              subtitle: `${currency} ${roundedAmt.toFixed(2)} to ${safeMethod}`,
              tone: 'info',
            });
            return true;
          }}
          onTransferFunds={(direction, amt) => {
            const roundedAmt = roundMoney(amt);
            if (roundedAmt <= 0) return false;
            const prevLive = liveBalanceRef.current;
            const prevVault = vaultBalanceRef.current;
            let nextLive = prevLive;
            let nextVault = prevVault;
            if (direction === 'live_to_vault') {
              if (roundedAmt > prevLive) return false;
              nextLive = roundMoney(Math.max(0, prevLive - roundedAmt));
              nextVault = roundMoney(prevVault + roundedAmt);
            } else {
              if (roundedAmt > prevVault) return false;
              nextVault = roundMoney(Math.max(0, prevVault - roundedAmt));
              nextLive = roundMoney(prevLive + roundedAmt);
            }
            liveBalanceRef.current = nextLive;
            vaultBalanceRef.current = nextVault;
            setLiveBalance(nextLive);
            setVaultBalance(nextVault);

            const nowStr = new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            });
            const txId = `tx-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
            const note =
              direction === 'live_to_vault'
                ? `${currency} Account → Vault`
                : `Vault → ${currency} Account`;
            const safeLabel = safeStr(
              appSettings.displayName || authUser?.displayName,
              'Quttex',
              40
            );

            setPaymentTransactions((prev) => [
              {
                id: txId,
                type: 'transfer',
                method: 'Internal',
                amount: roundedAmt,
                status: 'Completed',
                timestamp: nowStr,
                note,
              },
              ...prev,
            ]);

            if (db && isCloudSignedInUser(authUser) && authUser) {
              const activeDb = db;
              const verifiedUid = authUser.uid;
              void runTransaction(activeDb, async (txRunner) => {
                const userRef = doc(activeDb, 'users', verifiedUid);
                const userSnap = await txRunner.get(userRef);
                if (!userSnap.exists()) {
                  throw new Error('USER_DOC_MISSING');
                }
                const serverLive = roundMoney(userSnap.data().liveBalance, 0);
                const serverVault = roundMoney(userSnap.data().vaultBalance, 0);
                let targetLive = serverLive;
                let targetVault = serverVault;
                if (direction === 'live_to_vault') {
                  if (roundedAmt > serverLive) throw new Error('INSUFFICIENT_LIVE_BALANCE');
                  targetLive = roundMoney(Math.max(0, serverLive - roundedAmt));
                  targetVault = roundMoney(serverVault + roundedAmt);
                } else {
                  if (roundedAmt > serverVault) throw new Error('INSUFFICIENT_VAULT_BALANCE');
                  targetVault = roundMoney(Math.max(0, serverVault - roundedAmt));
                  targetLive = roundMoney(serverLive + roundedAmt);
                }
                txRunner.update(userRef, {
                  liveBalance: targetLive,
                  vaultBalance: targetVault,
                  updatedAt: serverTimestamp(),
                });
                txRunner.set(doc(activeDb, 'transactions', txId), {
                  id: txId,
                  userId: verifiedUid,
                  userLabel: safeLabel,
                  type: 'transfer',
                  method: 'Internal',
                  amount: roundedAmt,
                  currency,
                  status: 'Completed',
                  timestampLabel: nowStr,
                  note,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
              }).catch((err) => {
                logFirestoreWarning(err, OperationType.WRITE, `transactions/${txId}`);
                liveBalanceRef.current = prevLive;
                vaultBalanceRef.current = prevVault;
                setLiveBalance(prevLive);
                setVaultBalance(prevVault);
                setPaymentTransactions((prev) => prev.filter((item) => item.id !== txId));
                pushToast({
                  title: 'Transfer Sync Failed',
                  subtitle: 'Balance restored — please retry transfer.',
                  tone: 'loss',
                });
              });
            }

            pushToast({
              title: 'Transfer Completed',
              subtitle: `${currency} ${roundedAmt.toFixed(2)} moved instantly`,
              tone: 'win',
            });
            return true;
          }}
          transactions={paymentTransactions}
        />

        {/* Tall Vertical Admin Control Sidebar (Strictly mounted ONLY for verified Admin) */}
        {isAdmin && (
          <AdminPanelSidebar
            isOpen={isAdminOpen}
            onClose={() => setIsAdminOpen(false)}
            isPhoneFrame={isPhoneFrame}
            isAuthenticated={Boolean(authUser)}
            isAdmin={isAdmin}
            isBootstrappedOwner={isBootstrappedOwner}
            currentUserEmail={getUserNormalizedEmail(authUser) || authUser?.email || null}
            currentUserUid={authUser?.uid ?? null}
            onSignInGoogle={() => handleTraderGoogleAuth()}
            platformConfig={platformConfig}
            onSavePlatformConfig={handleSavePlatformConfig}
            currencyConfigs={currencyConfigs}
            onSaveCurrencyConfig={handleSaveCurrencyConfig}
            paymentMethods={paymentMethods}
            onSavePaymentMethod={handleSavePaymentMethod}
            promoCodes={promoCodes}
            onSavePromoCode={handleSavePromoCode}
            onDeletePromoCode={handleDeletePromoCode}
            usersList={
              adminUsersList.length > 0
                ? adminUsersList
                : [
                    {
                      uid: authUser?.uid ?? 'local-trader',
                      displayName: appSettings.displayName || platformConfig.brandName || 'Quttex',
                      currency,
                      activeAccount: accountType,
                      demoBalance,
                      liveBalance,
                      vaultBalance,
                      riskFreeShields,
                      boostCubesCount,
                      kycVerified: appSettings.kycVerified,
                      status: userStatus,
                      tradeControlMode: userTradeControlMode,
                      email: authUser?.email ?? appSettings.email,
                    },
                  ]
            }
            adminUids={adminUids}
            onUpdateUserAccount={handleUpdateUserAccount}
            onToggleAdminRole={handleToggleAdminRole}
            assets={effectiveAssets}
            selectedAssetId={selectedAsset.id}
            onSelectAssetId={(id) => {
              const found = TRADING_ASSETS.find((a) => a.id === id);
              if (found) setSelectedAsset(found);
            }}
            assetOverrides={assetOverrides}
            onSaveAssetOverride={handleSaveAssetOverride}
            onNudgeAssetPrice={handleNudgeAssetPrice}
            allTrades={adminTrades.length > 0 ? adminTrades : trades}
            onForceSettleTrade={handleForceSettleTrade}
            allTransactions={
              adminTransactions.length > 0
                ? adminTransactions
                : paymentTransactions.map((tx) => ({
                    ...tx,
                    userId: authUser?.uid ?? 'local-trader',
                    userLabel: appSettings.displayName || platformConfig.brandName || 'Quttex',
                    currency,
                  }))
            }
            onUpdateTransactionStatus={handleUpdateTransactionStatus}
            onResetAndReconfigureDatabase={handleResetAndReconfigureDatabase}
            activeCurrency={activeCurrency}
          />
        )}
      </div>

      {/* ================= MODALS ================= */}
      <AssetPickerModal
        isOpen={isAssetPickerOpen}
        onClose={() => setIsAssetPickerOpen(false)}
        assets={effectiveAssets}
        selectedAssetId={selectedAsset.id}
        onSelectAsset={(a) => {
          setSelectedAsset(a);
          setMode(a.category);
        }}
        currentMode={mode}
        currentPrices={currentPricesMap}
      />

      <HowItWorksModal
        isOpen={isHowItWorksOpen}
        onClose={() => setIsHowItWorksOpen(false)}
      />
    </div>
  );
}
