import { Candle, TimeframeOption, TradingAsset } from '../types/trading';

export const TRADING_ASSETS: TradingAsset[] = [
  {
    id: 'ant-otc',
    symbol: 'ANT/USD',
    name: 'ANT OTC',
    category: 'Fixed Time',
    payout: 85,
    basePrice: 8.462,
    decimals: 4,
    volatility: 0.0085,
    iconType: 'ant',
    change24h: 1.48,
  },
  {
    id: 'aud-cad-otc',
    symbol: 'AUD/CAD',
    name: 'AUD/CAD OTC',
    category: 'Fixed Time',
    payout: 85,
    basePrice: 0.90425,
    decimals: 5,
    volatility: 0.00018,
    iconType: 'audcad',
    change24h: 0.24,
  },
  {
    id: 'aud-chf-otc',
    symbol: 'AUD/CHF',
    name: 'AUD/CHF OTC',
    category: 'Fixed Time',
    payout: 85,
    basePrice: 0.5684,
    decimals: 5,
    volatility: 0.00014,
    iconType: 'audchf',
    change24h: -0.19,
  },
  {
    id: 'aud-jpy-otc',
    symbol: 'AUD/JPY',
    name: 'AUD/JPY OTC',
    category: 'Fixed Time',
    payout: 85,
    basePrice: 97.642,
    decimals: 3,
    volatility: 0.022,
    iconType: 'audjpy',
    change24h: 0.52,
  },
  {
    id: 'aud-nzd-otc',
    symbol: 'AUD/NZD',
    name: 'AUD/NZD OTC',
    category: 'Fixed Time',
    payout: 85,
    basePrice: 1.10285,
    decimals: 5,
    volatility: 0.00017,
    iconType: 'audnzd',
    change24h: 0.14,
  },
  {
    id: 'cad-chf-otc',
    symbol: 'CAD/CHF',
    name: 'CAD/CHF OTC',
    category: 'Fixed Time',
    payout: 85,
    basePrice: 0.62855,
    decimals: 5,
    volatility: 0.00015,
    iconType: 'cadchf',
    change24h: -0.28,
  },
  {
    id: 'cad-jpy-otc',
    symbol: 'CAD/JPY',
    name: 'CAD/JPY OTC',
    category: 'Fixed Time',
    payout: 85,
    basePrice: 107.985,
    decimals: 3,
    volatility: 0.024,
    iconType: 'cadjpy',
    change24h: 0.41,
  },
  {
    id: 'chf-jpy-otc',
    symbol: 'CHF/JPY',
    name: 'CHF/JPY OTC',
    category: 'Fixed Time',
    payout: 85,
    basePrice: 171.785,
    decimals: 3,
    volatility: 0.032,
    iconType: 'chfjpy',
    change24h: 0.63,
  },
  {
    id: 'eur-aud-otc',
    symbol: 'EUR/AUD',
    name: 'EUR/AUD OTC',
    category: 'Fixed Time',
    payout: 85,
    basePrice: 1.6648,
    decimals: 5,
    volatility: 0.00024,
    iconType: 'euraud',
    change24h: -0.35,
  },
  {
    id: 'eur-cad-otc',
    symbol: 'EUR/CAD',
    name: 'EUR/CAD OTC',
    category: 'Fixed Time',
    payout: 85,
    basePrice: 1.5054,
    decimals: 5,
    volatility: 0.00021,
    iconType: 'eurcad',
    change24h: 0.19,
  },
  {
    id: 'eur-chf-otc',
    symbol: 'EUR/CHF',
    name: 'EUR/CHF OTC',
    category: 'Fixed Time',
    payout: 85,
    basePrice: 0.94625,
    decimals: 5,
    volatility: 0.00016,
    iconType: 'eurchf',
    change24h: -0.11,
  },
  {
    id: 'eur-gbp-otc',
    symbol: 'EUR/GBP',
    name: 'EUR/GBP OTC',
    category: 'Fixed Time',
    payout: 85,
    basePrice: 0.84195,
    decimals: 5,
    volatility: 0.00014,
    iconType: 'eurgbp',
    change24h: 0.08,
  },
  {
    id: 'eur-usd',
    symbol: 'EUR/USD',
    name: 'EUR/USD',
    category: 'Fixed Time',
    payout: 92,
    basePrice: 1.07485,
    decimals: 5,
    volatility: 0.00018,
    iconType: 'eurusd',
    change24h: 0.17,
  },
  {
    id: 'gbp-usd',
    symbol: 'GBP/USD',
    name: 'GBP/USD',
    category: 'Fixed Time',
    payout: 92,
    basePrice: 1.2754,
    decimals: 5,
    volatility: 0.00021,
    iconType: 'gbpusd',
    change24h: 0.29,
  },
  {
    id: 'aud-usd',
    symbol: 'AUD/USD',
    name: 'AUD/USD',
    category: 'Fixed Time',
    payout: 88,
    basePrice: 0.6456,
    decimals: 5,
    volatility: 0.00014,
    iconType: 'audusd',
    change24h: -0.12,
  },
  {
    id: 'eur-jpy',
    symbol: 'EUR/JPY',
    name: 'EUR/JPY',
    category: 'Fixed Time',
    payout: 88,
    basePrice: 162.34,
    decimals: 3,
    volatility: 0.03,
    iconType: 'eurjpy',
    change24h: 0.37,
  },
  {
    id: 'gbp-chf',
    symbol: 'GBP/CHF',
    name: 'GBP/CHF',
    category: 'Fixed Time',
    payout: 85,
    basePrice: 1.1245,
    decimals: 5,
    volatility: 0.00019,
    iconType: 'gbpchf',
    change24h: 0.21,
  },
  {
    id: 'gbp-jpy',
    symbol: 'GBP/JPY',
    name: 'GBP/JPY',
    category: 'Fixed Time',
    payout: 86,
    basePrice: 192.485,
    decimals: 3,
    volatility: 0.036,
    iconType: 'gbpjpy',
    change24h: 0.48,
  },
  {
    id: 'usd-chf',
    symbol: 'USD/CHF',
    name: 'USD/CHF',
    category: 'Fixed Time',
    payout: 85,
    basePrice: 0.88125,
    decimals: 5,
    volatility: 0.00016,
    iconType: 'usdchf',
    change24h: -0.15,
  },
  {
    id: 'gbp-cad',
    symbol: 'GBP/CAD',
    name: 'GBP/CAD',
    category: 'Fixed Time',
    payout: 85,
    basePrice: 1.7864,
    decimals: 5,
    volatility: 0.00025,
    iconType: 'gbpcad',
    change24h: 0.31,
  },
  {
    id: 'usd-cad',
    symbol: 'USD/CAD',
    name: 'USD/CAD',
    category: 'Fixed Time',
    payout: 86,
    basePrice: 1.3992,
    decimals: 5,
    volatility: 0.0002,
    iconType: 'usdcad',
    change24h: 0.18,
  },
  {
    id: 'gbp-aud',
    symbol: 'GBP/AUD',
    name: 'GBP/AUD',
    category: 'Fixed Time',
    payout: 85,
    basePrice: 1.9762,
    decimals: 5,
    volatility: 0.00028,
    iconType: 'gbpaud',
    change24h: -0.22,
  },
  {
    id: 'gbp-nzd-otc',
    symbol: 'GBP/NZD',
    name: 'GBP/NZD (OTC)',
    category: 'Fixed Time',
    payout: 85,
    basePrice: 2.1785,
    decimals: 5,
    volatility: 0.00031,
    iconType: 'gbpnzd',
    change24h: 0.34,
  },
  {
    id: 'usd-mxn-otc',
    symbol: 'USD/MXN',
    name: 'USD/MXN (OTC)',
    category: 'Fixed Time',
    payout: 87,
    basePrice: 20.145,
    decimals: 4,
    volatility: 0.0042,
    iconType: 'usdmxn',
    change24h: 0.44,
  },
  {
    id: 'usd-idr-otc',
    symbol: 'USD/IDR',
    name: 'USD/IDR (OTC)',
    category: 'Fixed Time',
    payout: 85,
    basePrice: 15892.5,
    decimals: 1,
    volatility: 3.4,
    iconType: 'usdidr',
    change24h: 0.19,
  },
  {
    id: 'usd-egp-otc',
    symbol: 'USD/EGP',
    name: 'USD/EGP (OTC)',
    category: 'Fixed Time',
    payout: 85,
    basePrice: 49.685,
    decimals: 4,
    volatility: 0.0085,
    iconType: 'usdegp',
    change24h: 0.11,
  },
  {
    id: 'usd-pkr-otc',
    symbol: 'USD/PKR',
    name: 'USD/PKR (OTC)',
    category: 'Fixed Time',
    payout: 85,
    basePrice: 278.45,
    decimals: 3,
    volatility: 0.048,
    iconType: 'usdpkr',
    change24h: -0.09,
  },
  {
    id: 'usd-cop-otc',
    symbol: 'USD/COP',
    name: 'USD/COP (OTC)',
    category: 'Fixed Time',
    payout: 85,
    basePrice: 4385.2,
    decimals: 2,
    volatility: 0.92,
    iconType: 'usdcop',
    change24h: 0.27,
  },
  {
    id: 'usd-php-otc',
    symbol: 'USD/PHP',
    name: 'USD/PHP (OTC)',
    category: 'Fixed Time',
    payout: 85,
    basePrice: 58.642,
    decimals: 3,
    volatility: 0.011,
    iconType: 'usdphp',
    change24h: -0.14,
  },
  {
    id: 'usd-inr-otc',
    symbol: 'USD/INR',
    name: 'USD/INR (OTC)',
    category: 'Fixed Time',
    payout: 86,
    basePrice: 84.565,
    decimals: 3,
    volatility: 0.015,
    iconType: 'usdinr',
    change24h: 0.08,
  },
];

export const TIMEFRAME_SECONDS: Record<TimeframeOption, number> = {
  '5s': 5,
  '15s': 15,
  '30s': 30,
  '1m': 60,
  '5m': 300,
  '15m': 900,
};

export const DURATION_OPTIONS = [
  { label: '5s', seconds: 5 },
  { label: '15s', seconds: 15 },
  { label: '30s', seconds: 30 },
  { label: '1m', seconds: 60 },
  { label: '3m', seconds: 180 },
  { label: '5m', seconds: 300 },
  { label: '15m', seconds: 900 },
];

export const HISTORY_CANDLE_COUNT = 2000;
export const MAX_CANDLE_BUFFER = 2100;

export interface MarketSyncOptions {
  globalVolatilityMultiplier?: number;
  volatilityMultiplier?: number;
  trendBias?: 'bullish' | 'neutral' | 'bearish';
  priceOverride?: number;
}

// Fixed UTC global anchor (2025-01-01T00:00:00Z) so every user worldwide sees
// the exact same candles and live prices at the exact same UTC millisecond,
// unaffected by deployments, updates, or device clocks skewing initial state.
const GLOBAL_EPOCH_SEC = 1735689600;

const assetSeedCache = new Map<string, number>();

function getAssetSeed(assetId: string): number {
  const cached = assetSeedCache.get(assetId);
  if (cached !== undefined) return cached;
  let h = 2166136261;
  for (let i = 0; i < assetId.length; i++) {
    h ^= assetId.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const seed = h >>> 0;
  assetSeedCache.set(assetId, seed);
  return seed;
}

function hashUint(a: number, b: number, c: number): number {
  let h = (a ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (b >>> 0), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (c >>> 0), 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

function hash01(assetSeed: number, slot: number, channel: number): number {
  return hashUint(assetSeed, slot, channel) / 4294967296;
}

function signedHash(assetSeed: number, slot: number, channel: number): number {
  return hash01(assetSeed, slot, channel) * 2 - 1;
}

function smoothNoise(
  assetSeed: number,
  tRel: number,
  periodSec: number,
  channel: number
): number {
  const x = tRel / periodSec;
  const i0 = Math.floor(x);
  const f = x - i0;
  const u = f * f * (3 - 2 * f);
  const v0 = signedHash(assetSeed, i0, channel);
  const v1 = signedHash(assetSeed, i0 + 1, channel);
  return v0 + (v1 - v0) * u;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function impulseShape(val: number, power: number): number {
  return Math.sign(val) * Math.pow(Math.abs(val), power);
}

/**
 * Pure global UTC-synchronized tick price.
 * Produces identical, silky-smooth institutional real-time prices across all clients
 * and updates, without harsh discontinuities or erratic whip spikes.
 */
export function getSyncedTickPrice(
  asset: TradingAsset,
  timeMs: number,
  options?: MarketSyncOptions
): number {
  const assetSeed = getAssetSeed(asset.id);
  const tSecExact = timeMs / 1000;
  const tRel = tSecExact - GLOBAL_EPOCH_SEC;

  const volMult =
    (options?.volatilityMultiplier ?? asset.volatilityMultiplier ?? 1) *
    (options?.globalVolatilityMultiplier ?? 1);
  const vol = asset.volatility * Math.max(0.2, Math.min(3.0, volMult));

  // Multi-horizon continuous structural waves (macro -> swing -> impulse -> micro -> sub-second)
  const macroTrend = smoothNoise(assetSeed, tRel, 4200, 11) * 13.0;
  const swingWave = impulseShape(smoothNoise(assetSeed, tRel, 540, 23), 0.92) * 6.8;
  const mesoImpulse = impulseShape(smoothNoise(assetSeed, tRel, 125, 37), 0.86) * 3.35;
  const microBreak = impulseShape(smoothNoise(assetSeed, tRel, 28, 53), 0.88) * 1.65;
  const candleFlow = smoothNoise(assetSeed, tRel, 6.5, 71) * 0.78;
  const subTick = smoothNoise(assetSeed, tRel, 1.5, 89) * 0.34;
  const silkFlick = smoothNoise(assetSeed, tRel, 0.5, 103) * 0.14;

  // Continuous institutional regime envelope (~3.5m swing cycles, zero vertical jumps)
  const regimeGate = smoothNoise(assetSeed, tRel, 210, 127);
  const regimeWeight = smoothstep(0.24, 0.78, Math.abs(regimeGate));
  const liquidityImpulse =
    regimeWeight * impulseShape(smoothNoise(assetSeed, tRel, 18, 149), 0.85) * 1.2;

  const biasMode = options?.trendBias ?? asset.trendBias ?? 'neutral';
  const biasWave =
    biasMode === 'bullish'
      ? 1.85 * vol
      : biasMode === 'bearish'
      ? -1.85 * vol
      : 0;

  const anchor =
    options?.priceOverride && options.priceOverride > 0
      ? options.priceOverride
      : asset.basePrice;

  const rawPrice =
    anchor +
    biasWave +
    (macroTrend +
      swingWave +
      mesoImpulse +
      microBreak +
      candleFlow +
      subTick +
      silkFlick +
      liquidityImpulse) *
      vol;

  const floorPrice = Math.max(asset.volatility * 5, anchor * 0.15);
  return Math.max(floorPrice, rawPrice);
}

/**
 * Builds an official-grade candlestick for bucket [bucketStartSec, bucketStartSec + stepSec],
 * deriving authentic proportional highs/lows from intra-candle price path without
 * artificial oversized wicks, and clipping deterministically at nowMs for the live candle.
 */
export function buildSyncedCandle(
  asset: TradingAsset,
  bucketStartSec: number,
  stepSec: number,
  nowMs: number,
  options?: MarketSyncOptions
): Candle {
  const nowSec = nowMs / 1000;
  const bucketEndSec = bucketStartSec + stepSec;
  const isLiveCandle = nowSec < bucketEndSec;
  const effectiveEndSec = isLiveCandle ? Math.max(bucketStartSec + 0.05, nowSec) : bucketEndSec;

  const open = getSyncedTickPrice(asset, bucketStartSec * 1000, options);
  const close = getSyncedTickPrice(asset, effectiveEndSec * 1000, options);

  let high = Math.max(open, close);
  let low = Math.min(open, close);

  // Sample dense fixed UTC sub-grid points inside the bucket so every client
  // arriving at any timestamp computes the exact same authentic high & low.
  const subStepCount =
    stepSec <= 5 ? 12 : stepSec <= 15 ? 16 : stepSec <= 30 ? 20 : stepSec <= 60 ? 24 : 30;
  const subGridSec = stepSec / subStepCount;

  for (let k = 1; k < subStepCount; k++) {
    const sampleSec = bucketStartSec + k * subGridSec;
    if (sampleSec > effectiveEndSec) break;
    const p = getSyncedTickPrice(asset, sampleSec * 1000, options);
    if (p > high) high = p;
    if (p < low) low = p;
  }

  const assetSeed = getAssetSeed(asset.id);
  const volMult =
    (options?.volatilityMultiplier ?? asset.volatilityMultiplier ?? 1) *
    (options?.globalVolatilityMultiplier ?? 1);
  const vol = asset.volatility * Math.max(0.2, Math.min(3.0, volMult));
  const elapsedFrac = Math.min(1, Math.max(0, (effectiveEndSec - bucketStartSec) / stepSec));
  const bodySize = Math.abs(close - open);
  const naturalSpan = Math.max(high - low, vol * 0.28);

  // Subtle proportional institutional micro-wick spread (no artificial giant hair spikes)
  const wickScale = Math.min(
    vol * 0.2,
    Math.max(vol * 0.03, naturalSpan * 0.22 + bodySize * 0.06)
  );
  const upperSpread =
    elapsedFrac >= 0.15 ? hash01(assetSeed, bucketStartSec, 301 + stepSec) * wickScale : 0;
  const lowerSpread =
    elapsedFrac >= 0.15 ? hash01(assetSeed, bucketStartSec, 302 + stepSec) * wickScale : 0;

  high += upperSpread;
  low = Math.max(vol * 2, low - lowerSpread);

  const wickSpan = high - low;
  const volume = Math.max(
    12,
    Math.round(
      (22 + (bodySize / Math.max(1e-8, vol)) * 46 + (wickSpan / Math.max(1e-8, vol)) * 20) *
        (isLiveCandle ? Math.max(0.25, elapsedFrac) : 1) +
        hash01(assetSeed, bucketStartSec, 309) * 28
    )
  );

  return {
    time: bucketStartSec,
    open,
    high,
    low,
    close,
    volume,
  };
}

/**
 * Generates the canonical global 2,000-candle UTC series for any asset & timeframe
 * with zero timestamp or open-to-close price gaps.
 */
export function generateInitialCandles(
  asset: TradingAsset,
  timeframe: TimeframeOption,
  count = HISTORY_CANDLE_COUNT,
  options?: MarketSyncOptions,
  nowMs = Date.now()
): Candle[] {
  const stepSec = TIMEFRAME_SECONDS[timeframe];
  const nowSec = Math.floor(nowMs / 1000);
  const currentBucket = Math.floor(nowSec / stepSec) * stepSec;

  const candles: Candle[] = new Array(count);
  for (let i = 0; i < count; i++) {
    const bucketSec = currentBucket - (count - 1 - i) * stepSec;
    const candle = buildSyncedCandle(asset, bucketSec, stepSec, nowMs, options);
    if (i > 0) {
      const prevClose = candles[i - 1].close;
      candle.open = prevClose;
      if (prevClose > candle.high) candle.high = prevClose;
      if (prevClose < candle.low) candle.low = prevClose;
    }
    candles[i] = candle;
  }
  return candles;
}

/**
 * Fast O(1) synchronized tick step for the live chart engine.
 * Keeps previous closed history intact and deterministically updates the
 * live forming candle (or transitions cleanly to new buckets) with zero gaps.
 */
export function stepSyncedCandles(
  prevCandles: Candle[] | undefined,
  asset: TradingAsset,
  timeframe: TimeframeOption,
  nowMs: number,
  options?: MarketSyncOptions,
  maxCount = MAX_CANDLE_BUFFER
): Candle[] {
  const stepSec = TIMEFRAME_SECONDS[timeframe];
  const nowSec = Math.floor(nowMs / 1000);
  const currentBucket = Math.floor(nowSec / stepSec) * stepSec;

  if (!prevCandles || prevCandles.length < 30) {
    return generateInitialCandles(asset, timeframe, HISTORY_CANDLE_COUNT, options, nowMs);
  }

  const last = prevCandles[prevCandles.length - 1];
  if (last.time > currentBucket) {
    return generateInitialCandles(asset, timeframe, HISTORY_CANDLE_COUNT, options, nowMs);
  }

  const nextList = prevCandles.slice();

  if (last.time === currentBucket) {
    const freshLive = buildSyncedCandle(asset, currentBucket, stepSec, nowMs, options);
    const prevClosed = nextList.length >= 2 ? nextList[nextList.length - 2] : undefined;
    const liveOpen = prevClosed ? prevClosed.close : freshLive.open;
    nextList[nextList.length - 1] = {
      ...freshLive,
      open: liveOpen,
      high: Math.max(last.high, freshLive.high, liveOpen),
      low: Math.min(last.low, freshLive.low, liveOpen),
    };
    return nextList;
  }

  // Finalize elapsed candle(s) and open the new bucket seamlessly with zero gaps
  const gapSteps = Math.floor((currentBucket - last.time) / stepSec);
  if (gapSteps > 60) {
    return generateInitialCandles(asset, timeframe, HISTORY_CANDLE_COUNT, options, nowMs);
  }

  const lastIdx = nextList.length - 1;
  const finalizedLast = buildSyncedCandle(asset, last.time, stepSec, nowMs, options);
  if (lastIdx > 0) {
    finalizedLast.open = nextList[lastIdx - 1].close;
    finalizedLast.high = Math.max(finalizedLast.high, finalizedLast.open);
    finalizedLast.low = Math.min(finalizedLast.low, finalizedLast.open);
  }
  nextList[lastIdx] = finalizedLast;

  for (let s = 1; s <= gapSteps; s++) {
    const bucketSec = last.time + s * stepSec;
    const nextCandle = buildSyncedCandle(asset, bucketSec, stepSec, nowMs, options);
    const prevClose = nextList[nextList.length - 1].close;
    nextCandle.open = prevClose;
    nextCandle.high = Math.max(nextCandle.high, prevClose);
    nextCandle.low = Math.min(nextCandle.low, prevClose);
    nextList.push(nextCandle);
  }

  return nextList.length > maxCount ? nextList.slice(-maxCount) : nextList;
}

// Reconcile helper kept for API compatibility; returns synchronized global UTC series
export function reconcileSavedCandles(
  _saved: Candle[],
  asset: TradingAsset,
  timeframe: TimeframeOption,
  maxCount = HISTORY_CANDLE_COUNT,
  options?: MarketSyncOptions
): Candle[] {
  return generateInitialCandles(asset, timeframe, maxCount, options, Date.now());
}
