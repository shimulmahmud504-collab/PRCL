export type TradingMode = 'Fixed Time' | 'InZone' | 'Forex' | 'Stocks';

export type TimeframeOption = '5s' | '15s' | '30s' | '1m' | '5m' | '15m';

export type AccountType = 'demo' | 'live';

export type AccountCurrency = 'BDT' | 'USD' | 'USDT' | 'EUR';

export type IndicatorType = 'sma' | 'ema' | 'bollinger';

export type NavTab = 'terminal' | 'trades' | 'store' | 'help';

export type TrendBias = 'bullish' | 'neutral' | 'bearish';

export type TradeControlMode = 'normal' | 'force_win' | 'force_loss';

export type ChartBgThemeId =
  | 'slate_dark'
  | 'matte_black'
  | 'blue_violet_mist'
  | 'hex_grid'
  | 'teal_purple_aurora'
  | 'midnight_navy'
  | 'top_spotlight'
  | 'indigo_magenta'
  | 'dark_cubes'
  | 'bevel_charcoal'
  | 'night_dune_road'
  | 'mountain_mist_road'
  | 'canyon_highway'
  | 'black_pebbles'
  | 'slate_plates';

export interface Candle {
  time: number; // Unix timestamp in seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export interface TradingAsset {
  id: string;
  symbol: string;
  name: string;
  category: TradingMode;
  payout: number; // percentage e.g. 95
  basePrice: number;
  decimals: number;
  volatility: number;
  iconType:
    | 'ant'
    | 'audcad'
    | 'audchf'
    | 'audjpy'
    | 'audnzd'
    | 'audusd'
    | 'cadchf'
    | 'cadjpy'
    | 'chfjpy'
    | 'euraud'
    | 'eurcad'
    | 'eurchf'
    | 'eurgbp'
    | 'eurjpy'
    | 'eurusd'
    | 'gbpaud'
    | 'gbpcad'
    | 'gbpchf'
    | 'gbpjpy'
    | 'gbpnzd'
    | 'gbpusd'
    | 'usdcad'
    | 'usdchf'
    | 'usdcop'
    | 'usdegp'
    | 'usdidr'
    | 'usdinr'
    | 'usdmxn'
    | 'usdphp'
    | 'usdpkr';
  change24h: number;
  enabled?: boolean;
  volatilityMultiplier?: number;
  trendBias?: TrendBias;
}

export interface MarketAssetOverride {
  id: string;
  name: string;
  enabled: boolean;
  payout: number;
  volatilityMultiplier: number;
  trendBias: TrendBias;
  priceOverride: number;
}

export type PaymentMethodCategory = 'Recommended' | 'E-payment systems' | 'Crypto';

export interface PaymentMethodConfig {
  id: string;
  name: string;
  enabled: boolean;
  timing: string;
  minBdt: number;
  maxBdt: number;
  minByCurrency?: Partial<Record<AccountCurrency, number>>;
  category: PaymentMethodCategory[];
  isCrypto?: boolean;
  agentLabel: string;
  agentAccount: string;
  agentAccounts?: string[];
  feePercent: number;
  qrCodeUrl?: string;
  withdrawEnabled?: boolean;
  withdrawTiming?: string;
  withdrawMinBdt?: number;
  withdrawMaxBdt?: number;
  withdrawFeePercent?: number;
  withdrawFieldLabel?: string;
  withdrawInstruction?: string;
}

export interface CurrencyConfig {
  code: AccountCurrency;
  name: string;
  symbol: string;
  rightText: string;
  isCrypto?: boolean;
  enabled: boolean;
  ratePerUsd: number;
  minDeposit: number;
  maxDeposit: number;
  minWithdraw: number;
  maxWithdraw: number;
  defaultDemoBalance: number;
  depositBonusPercent: number;
  quickDepositPresets: number[];
  quickWithdrawPresets: number[];
}

export interface PromoCodeConfig {
  code: string;
  subtitle: string;
  bonusPercent: number;
  enabled: boolean;
}

export interface PlatformConfig {
  maintenanceMode: boolean;
  tradingEnabled: boolean;
  depositsEnabled: boolean;
  withdrawalsEnabled: boolean;
  globalPayoutBoost: number;
  globalVolatilityMultiplier: number;
  announcementText: string;
  brandName: string;
  minTradeAmount: number;
  maxTradeAmount: number;
  smartStatusUsdTarget: number;
  allowFreeShieldClaim: boolean;
  supportNote: string;
}

export type TraderAvatarId =
  | 'neon_hoodie'
  | 'gold_bull'
  | 'cyber_wolf'
  | 'emerald_ninja'
  | 'crimson_bear'
  | 'obsidian_bot'
  | 'royal_falcon'
  | 'titanium_astro';

export type KycDocumentType = 'nid' | 'passport' | 'driving_license';

export type AppLanguage = 'English' | 'বাংলা' | 'हिन्दी' | 'Español';

export interface FirestoreUserAccount {
  uid: string;
  displayName: string;
  avatarId?: TraderAvatarId;
  traderId?: string;
  currency: AccountCurrency;
  activeAccount: AccountType;
  demoBalance: number;
  liveBalance: number;
  vaultBalance: number;
  riskFreeShields: number;
  boostCubesCount: number;
  kycVerified: boolean;
  contactsVerified?: boolean;
  twoFactorEnabled?: boolean;
  language?: AppLanguage;
  soundEnabled?: boolean;
  showGrid?: boolean;
  oneClickTrade?: boolean;
  tradeNotifications?: boolean;
  newsNotifications?: boolean;
  status: 'active' | 'suspended';
  tradeControlMode: TradeControlMode;
  chartBgTheme?: ChartBgThemeId;
  email?: string;
  phone?: string;
  fullName?: string;
  country?: string;
}

export interface ActiveTrade {
  id: string;
  userId?: string;
  userLabel?: string;
  assetId: string;
  assetName: string;
  direction: 'up' | 'down';
  amount: number;
  payoutPercent: number;
  entryPrice: number;
  exitPrice?: number;
  openedAt: number; // ms
  expiresAt: number; // ms
  durationLabel: string;
  riskFree: boolean;
  status: 'open' | 'won' | 'lost' | 'refunded';
  profit: number; // net profit or loss
  accountType: AccountType;
  currency?: AccountCurrency;
}
