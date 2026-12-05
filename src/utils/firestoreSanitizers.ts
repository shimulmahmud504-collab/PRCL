import {
  AccountCurrency,
  AccountType,
  ActiveTrade,
  AppLanguage,
  ChartBgThemeId,
  CurrencyConfig,
  FirestoreUserAccount,
  MarketAssetOverride,
  PaymentMethodCategory,
  PaymentMethodConfig,
  PlatformConfig,
  PromoCodeConfig,
  TradeControlMode,
  TraderAvatarId,
} from '../types/trading';
import {
  DEFAULT_CURRENCY_CONFIGS,
  DEFAULT_PLATFORM_CONFIG,
} from '../data/platformDefaults';
import { PaymentTransaction } from '../components/PaymentsView';

export const ALLOWED_CURRENCIES: readonly AccountCurrency[] = ['BDT', 'USD', 'USDT', 'EUR'];

export const ALLOWED_CHART_BG_THEMES: readonly ChartBgThemeId[] = [
  'slate_dark',
  'matte_black',
  'blue_violet_mist',
  'hex_grid',
  'teal_purple_aurora',
  'midnight_navy',
  'top_spotlight',
  'indigo_magenta',
  'dark_cubes',
  'bevel_charcoal',
  'night_dune_road',
  'mountain_mist_road',
  'canyon_highway',
  'black_pebbles',
  'slate_plates',
];

export const CHART_BG_THEME_SET = new Set<string>(ALLOWED_CHART_BG_THEMES);

export function isValidChartBgThemeId(val: unknown): val is ChartBgThemeId {
  return typeof val === 'string' && CHART_BG_THEME_SET.has(val);
}

export function isValidCurrency(val: unknown): val is AccountCurrency {
  return typeof val === 'string' && (ALLOWED_CURRENCIES as readonly string[]).includes(val);
}

export function safeNum(val: unknown, fallback: number, min = 0, max = 100000000): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

export function roundMoney(val: unknown, fallback = 0, max = 100000000): number {
  const bounded = safeNum(val, fallback, 0, max);
  return Math.round(bounded * 100) / 100;
}

export function safeStr(val: unknown, fallback: string, maxLen: number): string {
  const raw = typeof val === 'string' ? val.trim() : fallback;
  const text = raw.length > 0 ? raw : fallback;
  return text.slice(0, maxLen);
}

export function sanitizeIdSegment(val: string, fallback = 'item', maxLen = 64): string {
  const cleaned = val.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function padPresets4(raw: unknown, fallback: number[]): number[] {
  const arr = Array.isArray(raw) ? raw : [];
  const valid = arr
    .map((n) => Number(n))
    .filter((n) => Number.isFinite(n) && n > 0 && n <= 100000000);
  const out: number[] = [];
  for (let i = 0; i < 4; i++) {
    out.push(valid[i] ?? fallback[i] ?? (i + 1) * 100);
  }
  return out;
}

export function sanitizePlatformConfig(next: PlatformConfig): PlatformConfig {
  const minTrade = Math.round(safeNum(next.minTradeAmount, DEFAULT_PLATFORM_CONFIG.minTradeAmount, 1, 100000) * 100) / 100;
  const maxTrade = Math.max(
    minTrade,
    Math.round(safeNum(next.maxTradeAmount, DEFAULT_PLATFORM_CONFIG.maxTradeAmount, minTrade, 10000000) * 100) / 100
  );
  return {
    maintenanceMode: Boolean(next.maintenanceMode),
    tradingEnabled: Boolean(next.tradingEnabled),
    depositsEnabled: Boolean(next.depositsEnabled),
    withdrawalsEnabled: Boolean(next.withdrawalsEnabled),
    globalPayoutBoost: Math.round(safeNum(next.globalPayoutBoost, 0, -20, 20)),
    globalVolatilityMultiplier:
      Math.round(safeNum(next.globalVolatilityMultiplier, 1, 0.2, 3.0) * 100) / 100,
    announcementText:
      typeof next.announcementText === 'string' ? next.announcementText.trim().slice(0, 200) : '',
    brandName: safeStr(next.brandName, 'Quttex', 40),
    minTradeAmount: minTrade,
    maxTradeAmount: maxTrade,
    smartStatusUsdTarget:
      Math.round(safeNum(next.smartStatusUsdTarget, 100, 1, 100000) * 100) / 100,
    allowFreeShieldClaim: Boolean(next.allowFreeShieldClaim),
    supportNote:
      typeof next.supportNote === 'string' ? next.supportNote.trim().slice(0, 160) : '',
  };
}

export function sanitizeCurrencyConfig(next: CurrencyConfig): CurrencyConfig {
  const fallback = DEFAULT_CURRENCY_CONFIGS[next.code] ?? DEFAULT_CURRENCY_CONFIGS.BDT;
  const minDep = roundMoney(next.minDeposit, fallback.minDeposit);
  const maxDep = Math.max(minDep, roundMoney(next.maxDeposit, fallback.maxDeposit));
  const minWd = roundMoney(next.minWithdraw, fallback.minWithdraw);
  const maxWd = Math.max(minWd, roundMoney(next.maxWithdraw, fallback.maxWithdraw));
  const rateRaw = safeNum(next.ratePerUsd, fallback.ratePerUsd, 0.0001, 100000);

  return {
    code: next.code,
    name: safeStr(next.name, fallback.name, 40),
    symbol: safeStr(next.symbol, fallback.symbol, 8),
    rightText: safeStr(next.rightText, fallback.rightText, 8),
    ...(typeof next.isCrypto === 'boolean' ? { isCrypto: next.isCrypto } : {}),
    enabled: Boolean(next.enabled),
    ratePerUsd: Math.max(0.0001, Math.min(100000, Number(rateRaw.toFixed(6)))),
    minDeposit: minDep,
    maxDeposit: maxDep,
    minWithdraw: minWd,
    maxWithdraw: maxWd,
    defaultDemoBalance: roundMoney(next.defaultDemoBalance, fallback.defaultDemoBalance),
    depositBonusPercent:
      Math.round(safeNum(next.depositBonusPercent, fallback.depositBonusPercent, 0, 300) * 100) / 100,
    quickDepositPresets: padPresets4(next.quickDepositPresets, fallback.quickDepositPresets),
    quickWithdrawPresets: padPresets4(next.quickWithdrawPresets, fallback.quickWithdrawPresets),
  };
}

export function sanitizeAgentAccounts(rawList: unknown, primaryFallback: unknown): string[] {
  const seen = new Set<string>();
  const out: string[] = [];

  if (Array.isArray(rawList)) {
    for (const item of rawList) {
      if (typeof item !== 'string') continue;
      const trimmed = item.trim().slice(0, 120);
      if (trimmed.length > 0 && !seen.has(trimmed)) {
        seen.add(trimmed);
        out.push(trimmed);
        if (out.length >= 50) break;
      }
    }
  }

  const primaryStr = typeof primaryFallback === 'string' ? primaryFallback.trim().slice(0, 120) : '';
  if (out.length === 0 && primaryStr.length > 0 && primaryStr !== 'N/A') {
    out.push(primaryStr);
  }
  if (out.length === 0) {
    out.push(primaryStr.length > 0 ? primaryStr : 'N/A');
  }
  return out;
}

export function sanitizeMinByCurrency(
  raw: unknown
): Partial<Record<AccountCurrency, number>> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const src = raw as Record<string, unknown>;
  const out: Partial<Record<AccountCurrency, number>> = {};
  let hasAny = false;
  for (const code of ALLOWED_CURRENCIES) {
    const val = Number(src[code]);
    if (Number.isFinite(val) && val > 0 && val <= 100000000) {
      out[code] = roundMoney(val, 0);
      hasAny = true;
    }
  }
  return hasAny ? out : undefined;
}

export function sanitizePaymentMethodConfig(next: PaymentMethodConfig): PaymentMethodConfig {
  const minBdt = roundMoney(next.minBdt, next.id === 'bkash' || next.id === 'nagad' ? 500 : 960);
  const maxBdt = Math.max(minBdt, roundMoney(next.maxBdt, 1800000));
  const rawQr = typeof next.qrCodeUrl === 'string' ? next.qrCodeUrl.trim() : '';
  const validQr =
    rawQr.length > 0 &&
    rawQr.length <= 200000 &&
    /^(https:\/\/|data:image\/(png|jpeg|jpg|webp|gif);base64,)/i.test(rawQr)
      ? rawQr
      : undefined;

  const wdMin =
    typeof next.withdrawMinBdt === 'number' && Number.isFinite(next.withdrawMinBdt)
      ? roundMoney(next.withdrawMinBdt, 0)
      : undefined;
  const wdMaxRaw =
    typeof next.withdrawMaxBdt === 'number' && Number.isFinite(next.withdrawMaxBdt)
      ? roundMoney(next.withdrawMaxBdt, 0)
      : undefined;
  const wdMax =
    wdMaxRaw !== undefined && wdMaxRaw > 0 && wdMin !== undefined
      ? Math.max(wdMin, wdMaxRaw)
      : wdMaxRaw;
  const wdFee =
    typeof next.withdrawFeePercent === 'number' && Number.isFinite(next.withdrawFeePercent)
      ? Math.round(safeNum(next.withdrawFeePercent, 0, 0, 50) * 100) / 100
      : undefined;
  const wdTiming =
    typeof next.withdrawTiming === 'string' ? next.withdrawTiming.trim().slice(0, 48) : undefined;
  const wdLabel =
    typeof next.withdrawFieldLabel === 'string'
      ? next.withdrawFieldLabel.trim().slice(0, 60)
      : undefined;
  const wdNote =
    typeof next.withdrawInstruction === 'string'
      ? next.withdrawInstruction.trim().slice(0, 160)
      : undefined;

  const validCategories = (
    Array.isArray(next.category) && next.category.length > 0
      ? next.category.slice(0, 3)
      : (['Recommended'] as PaymentMethodCategory[])
  ) as PaymentMethodCategory[];

  const agentAccounts = sanitizeAgentAccounts(next.agentAccounts, next.agentAccount);
  const minByCurrency = sanitizeMinByCurrency(next.minByCurrency);

  return {
    id: sanitizeIdSegment(next.id, 'gateway', 40),
    name: safeStr(next.name, next.id, 48),
    enabled: Boolean(next.enabled),
    timing: safeStr(next.timing, '1 — 5 minutes', 48),
    minBdt,
    maxBdt,
    ...(minByCurrency ? { minByCurrency } : {}),
    category: validCategories,
    ...(typeof next.isCrypto === 'boolean' ? { isCrypto: next.isCrypto } : {}),
    agentLabel: safeStr(next.agentLabel, 'Merchant Wallet', 60),
    agentAccount: agentAccounts[0],
    agentAccounts,
    feePercent: Math.round(safeNum(next.feePercent, 0, 0, 50) * 100) / 100,
    ...(validQr ? { qrCodeUrl: validQr } : {}),
    ...(typeof next.withdrawEnabled === 'boolean'
      ? { withdrawEnabled: next.withdrawEnabled }
      : {}),
    ...(wdTiming !== undefined ? { withdrawTiming: wdTiming } : {}),
    ...(wdMin !== undefined ? { withdrawMinBdt: wdMin } : {}),
    ...(wdMax !== undefined ? { withdrawMaxBdt: wdMax } : {}),
    ...(wdFee !== undefined ? { withdrawFeePercent: wdFee } : {}),
    ...(wdLabel !== undefined ? { withdrawFieldLabel: wdLabel } : {}),
    ...(wdNote !== undefined ? { withdrawInstruction: wdNote } : {}),
  };
}

export function sanitizePromoCodeConfig(next: PromoCodeConfig): PromoCodeConfig | null {
  const code = next.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
  if (!code) return null;
  return {
    code,
    subtitle: safeStr(next.subtitle, 'Deposit Bonus', 60),
    bonusPercent: Math.round(safeNum(next.bonusPercent, 0, 0, 300) * 100) / 100,
    enabled: Boolean(next.enabled),
  };
}

export function sanitizeMarketAssetConfig(next: MarketAssetOverride): MarketAssetOverride {
  const bias: MarketAssetOverride['trendBias'] =
    next.trendBias === 'bullish' || next.trendBias === 'bearish' ? next.trendBias : 'neutral';
  return {
    id: sanitizeIdSegment(next.id, 'asset', 40),
    name: safeStr(next.name, next.id, 40),
    enabled: Boolean(next.enabled),
    payout: Math.round(safeNum(next.payout, 90, 50, 99)),
    volatilityMultiplier:
      Math.round(safeNum(next.volatilityMultiplier, 1, 0.2, 3.0) * 100) / 100,
    trendBias: bias,
    priceOverride: Math.max(0, safeNum(next.priceOverride, 0, 0, 100000000)),
  };
}

export function parsePlatformConfigSnapshot(d: Record<string, unknown>): PlatformConfig {
  return sanitizePlatformConfig({
    maintenanceMode: Boolean(d.maintenanceMode),
    tradingEnabled: d.tradingEnabled !== false,
    depositsEnabled: d.depositsEnabled !== false,
    withdrawalsEnabled: d.withdrawalsEnabled !== false,
    globalPayoutBoost: Number(d.globalPayoutBoost ?? DEFAULT_PLATFORM_CONFIG.globalPayoutBoost),
    globalVolatilityMultiplier: Number(
      d.globalVolatilityMultiplier ?? DEFAULT_PLATFORM_CONFIG.globalVolatilityMultiplier
    ),
    announcementText: String(d.announcementText ?? DEFAULT_PLATFORM_CONFIG.announcementText),
    brandName: (() => {
      const rawBrand = String(d.brandName ?? DEFAULT_PLATFORM_CONFIG.brandName).trim();
      const lower = rawBrand.toLowerCase();
      if (!rawBrand || lower === 'altrix' || lower === 'apextrade') {
        return DEFAULT_PLATFORM_CONFIG.brandName;
      }
      return rawBrand;
    })(),
    minTradeAmount: Number(d.minTradeAmount ?? DEFAULT_PLATFORM_CONFIG.minTradeAmount),
    maxTradeAmount: Number(d.maxTradeAmount ?? DEFAULT_PLATFORM_CONFIG.maxTradeAmount),
    smartStatusUsdTarget: Number(
      d.smartStatusUsdTarget ?? DEFAULT_PLATFORM_CONFIG.smartStatusUsdTarget
    ),
    allowFreeShieldClaim:
      d.allowFreeShieldClaim !== undefined
        ? Boolean(d.allowFreeShieldClaim)
        : DEFAULT_PLATFORM_CONFIG.allowFreeShieldClaim,
    supportNote: String(d.supportNote ?? DEFAULT_PLATFORM_CONFIG.supportNote),
  });
}

export function parseCurrencyConfigSnapshot(
  code: AccountCurrency,
  d: Record<string, unknown>,
  fallback: CurrencyConfig
): CurrencyConfig {
  return sanitizeCurrencyConfig({
    code,
    name: String(d.name ?? fallback.name),
    symbol: String(d.symbol ?? fallback.symbol),
    rightText: String(d.rightText ?? fallback.rightText),
    isCrypto: typeof d.isCrypto === 'boolean' ? d.isCrypto : fallback.isCrypto,
    enabled: d.enabled !== false,
    ratePerUsd: Number(d.ratePerUsd ?? fallback.ratePerUsd),
    minDeposit: Number(d.minDeposit ?? fallback.minDeposit),
    maxDeposit: Number(d.maxDeposit ?? fallback.maxDeposit),
    minWithdraw: Number(d.minWithdraw ?? fallback.minWithdraw),
    maxWithdraw: Number(d.maxWithdraw ?? fallback.maxWithdraw),
    defaultDemoBalance: Number(d.defaultDemoBalance ?? fallback.defaultDemoBalance),
    depositBonusPercent: Number(d.depositBonusPercent ?? fallback.depositBonusPercent),
    quickDepositPresets: padPresets4(d.quickDepositPresets, fallback.quickDepositPresets),
    quickWithdrawPresets: padPresets4(d.quickWithdrawPresets, fallback.quickWithdrawPresets),
  });
}

export function parsePaymentMethodSnapshot(
  docId: string,
  d: Record<string, unknown>,
  fallback?: PaymentMethodConfig
): PaymentMethodConfig {
  const isLegacyMfsDefault =
    (docId === 'nagad' || docId === 'bkash') &&
    d.agentAccounts === undefined &&
    Number(d.minBdt) === 1500;
  const resolvedMinBdt = isLegacyMfsDefault
    ? 500
    : Number(d.minBdt ?? fallback?.minBdt ?? 500);

  return sanitizePaymentMethodConfig({
    id: docId,
    name: String(d.name ?? fallback?.name ?? docId),
    enabled: d.enabled !== false,
    timing: String(d.timing ?? fallback?.timing ?? '1 — 5 minutes'),
    minBdt: resolvedMinBdt,
    maxBdt: Number(d.maxBdt ?? fallback?.maxBdt ?? 1800000),
    minByCurrency: sanitizeMinByCurrency(d.minByCurrency) ?? fallback?.minByCurrency,
    category:
      Array.isArray(d.category) && d.category.length > 0
        ? (d.category as PaymentMethodCategory[])
        : fallback?.category ?? ['Recommended'],
    isCrypto: typeof d.isCrypto === 'boolean' ? d.isCrypto : fallback?.isCrypto,
    agentLabel: String(d.agentLabel ?? fallback?.agentLabel ?? 'Merchant Wallet'),
    agentAccount: String(d.agentAccount ?? fallback?.agentAccount ?? 'N/A'),
    agentAccounts: Array.isArray(d.agentAccounts)
      ? (d.agentAccounts as string[])
      : fallback?.agentAccounts,
    feePercent: Number(d.feePercent ?? fallback?.feePercent ?? 0),
    qrCodeUrl:
      typeof d.qrCodeUrl === 'string' && d.qrCodeUrl.trim().length > 0
        ? d.qrCodeUrl
        : fallback?.qrCodeUrl,
    withdrawEnabled:
      typeof d.withdrawEnabled === 'boolean' ? d.withdrawEnabled : fallback?.withdrawEnabled,
    withdrawTiming:
      typeof d.withdrawTiming === 'string' ? d.withdrawTiming : fallback?.withdrawTiming,
    withdrawMinBdt:
      typeof d.withdrawMinBdt === 'number' ? d.withdrawMinBdt : fallback?.withdrawMinBdt,
    withdrawMaxBdt:
      typeof d.withdrawMaxBdt === 'number' ? d.withdrawMaxBdt : fallback?.withdrawMaxBdt,
    withdrawFeePercent:
      typeof d.withdrawFeePercent === 'number'
        ? d.withdrawFeePercent
        : fallback?.withdrawFeePercent,
    withdrawFieldLabel:
      typeof d.withdrawFieldLabel === 'string'
        ? d.withdrawFieldLabel
        : fallback?.withdrawFieldLabel,
    withdrawInstruction:
      typeof d.withdrawInstruction === 'string'
        ? d.withdrawInstruction
        : fallback?.withdrawInstruction,
  });
}

const VALID_AVATAR_IDS = new Set<TraderAvatarId>([
  'neon_hoodie',
  'gold_bull',
  'cyber_wolf',
  'emerald_ninja',
  'crimson_bear',
  'obsidian_bot',
  'royal_falcon',
  'titanium_astro',
]);

export function isValidTraderAvatarId(val: unknown): val is TraderAvatarId {
  return typeof val === 'string' && VALID_AVATAR_IDS.has(val as TraderAvatarId);
}

const VALID_LANGUAGES = new Set<AppLanguage>(['English', 'বাংলা', 'हिन्दी', 'Español']);

export function isValidAppLanguage(val: unknown): val is AppLanguage {
  return typeof val === 'string' && VALID_LANGUAGES.has(val as AppLanguage);
}

export function parseUserAccountSnapshot(
  uid: string,
  d: Record<string, unknown>
): FirestoreUserAccount {
  return {
    uid,
    displayName: safeStr(d.displayName, 'Quttex', 40),
    ...(isValidTraderAvatarId(d.avatarId) ? { avatarId: d.avatarId } : {}),
    ...(typeof d.traderId === 'string' && /^[0-9]{6,16}$/.test(d.traderId)
      ? { traderId: d.traderId }
      : {}),
    currency: isValidCurrency(d.currency) ? d.currency : 'BDT',
    activeAccount: (d.activeAccount === 'live' ? 'live' : 'demo') as AccountType,
    demoBalance: roundMoney(d.demoBalance, 10000),
    liveBalance: roundMoney(d.liveBalance, 0),
    vaultBalance: roundMoney(d.vaultBalance, 0),
    riskFreeShields: Math.round(safeNum(d.riskFreeShields, 0, 0, 10000)),
    boostCubesCount: Math.round(safeNum(d.boostCubesCount, 0, 0, 1000)),
    kycVerified: Boolean(d.kycVerified),
    ...(typeof d.contactsVerified === 'boolean'
      ? { contactsVerified: d.contactsVerified }
      : {}),
    ...(typeof d.twoFactorEnabled === 'boolean'
      ? { twoFactorEnabled: d.twoFactorEnabled }
      : {}),
    ...(isValidAppLanguage(d.language) ? { language: d.language } : {}),
    ...(typeof d.soundEnabled === 'boolean' ? { soundEnabled: d.soundEnabled } : {}),
    ...(typeof d.showGrid === 'boolean' ? { showGrid: d.showGrid } : {}),
    ...(typeof d.oneClickTrade === 'boolean' ? { oneClickTrade: d.oneClickTrade } : {}),
    ...(typeof d.tradeNotifications === 'boolean'
      ? { tradeNotifications: d.tradeNotifications }
      : {}),
    ...(typeof d.newsNotifications === 'boolean'
      ? { newsNotifications: d.newsNotifications }
      : {}),
    status: d.status === 'suspended' ? 'suspended' : 'active',
    tradeControlMode: (
      d.tradeControlMode === 'force_win' || d.tradeControlMode === 'force_loss'
        ? d.tradeControlMode
        : 'normal'
    ) as TradeControlMode,
    ...(isValidChartBgThemeId(d.chartBgTheme) ? { chartBgTheme: d.chartBgTheme } : {}),
  };
}

export function parseTradeSnapshot(docId: string, d: Record<string, unknown>): ActiveTrade {
  const st =
    d.status === 'won' || d.status === 'lost' || d.status === 'refunded' ? d.status : 'open';
  const accType: AccountType = d.accountType === 'live' ? 'live' : 'demo';
  return {
    id: docId,
    userId: String(d.userId ?? ''),
    userLabel: safeStr(d.userLabel, 'Trader', 40),
    assetId: String(d.assetId ?? 'ant_otc'),
    assetName: safeStr(d.assetName, 'Asset', 48),
    direction: d.direction === 'down' ? 'down' : 'up',
    amount: roundMoney(d.amount, 10, 10000000),
    payoutPercent: Math.round(safeNum(d.payoutPercent, 90, 50, 99)),
    entryPrice: safeNum(d.entryPrice, 1, 0.000001, 100000000),
    exitPrice:
      typeof d.exitPrice === 'number' && Number.isFinite(d.exitPrice) && d.exitPrice > 0
        ? d.exitPrice
        : undefined,
    openedAt: safeNum(d.openedAt, Date.now(), 1, 9999999999999),
    expiresAt: safeNum(d.expiresAt, Date.now() + 5000, 1, 9999999999999),
    durationLabel: safeStr(d.durationLabel, '5 sec', 16),
    riskFree: Boolean(d.riskFree),
    status: st,
    profit: Number.isFinite(Number(d.profit))
      ? Math.round(Math.max(-10000000, Math.min(10000000, Number(d.profit))) * 100) / 100
      : 0,
    accountType: accType,
    currency: isValidCurrency(d.currency) ? d.currency : 'BDT',
  };
}

export function parseTransactionSnapshot(
  docId: string,
  d: Record<string, unknown>
): PaymentTransaction & { userId: string; userLabel: string; currency: AccountCurrency } {
  const type =
    d.type === 'withdraw' || d.type === 'transfer' ? d.type : ('deposit' as const);
  const status =
    d.status === 'Pending' ||
    d.status === 'Processing' ||
    d.status === 'Rejected' ||
    d.status === 'Completed'
      ? d.status
      : ('Completed' as const);
  return {
    id: docId,
    userId: String(d.userId ?? ''),
    userLabel: safeStr(d.userLabel, 'Trader', 40),
    type,
    method: safeStr(d.method, 'Wallet', 40),
    amount: roundMoney(d.amount, 0),
    currency: isValidCurrency(d.currency) ? d.currency : 'BDT',
    status,
    timestamp: safeStr(d.timestampLabel, '', 32),
    note: typeof d.note === 'string' ? d.note.slice(0, 140) : '',
  };
}

export function extractMissingDefaultFields<T extends Record<string, unknown>>(
  existingData: Record<string, unknown>,
  defaults: T
): Partial<T> | null {
  const patch: Record<string, unknown> = {};
  let hasMissing = false;
  for (const key of Object.keys(defaults)) {
    if (existingData[key] === undefined && defaults[key] !== undefined) {
      patch[key] = defaults[key];
      hasMissing = true;
    }
  }
  return hasMissing ? (patch as Partial<T>) : null;
}
