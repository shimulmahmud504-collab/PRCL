import React, { useEffect, useRef, useState, useCallback, useMemo, type CSSProperties } from 'react';
import {
  AccountCurrency,
  ActiveTrade,
  Candle,
  ChartBgThemeId,
  IndicatorType,
  TimeframeOption,
  TradingAsset,
} from '../types/trading';
import { isValidChartBgThemeId } from '../utils/firestoreSanitizers';
import { TIMEFRAME_SECONDS } from '../data/assets';
import { AssetIcon } from './Icons';
import { Radio, Compass, ChevronDown, Minus, Plus, RotateCcw, Check, Palette, X } from 'lucide-react';

interface CandlestickChartProps {
  asset: TradingAsset;
  candles: Candle[];
  timeframe: TimeframeOption;
  onSelectTimeframe: (tf: TimeframeOption) => void;
  onOpenAssetPicker: () => void;
  activeTrades: ActiveTrade[];
  activeIndicators: IndicatorType[];
  onToggleIndicator: (ind: IndicatorType) => void;
  showSignals: boolean;
  onToggleSignals: () => void;
  durationSeconds: number;
  floatingDockOpen?: boolean;
  showGrid?: boolean;
  currency?: AccountCurrency;
  isPaused?: boolean;
  chartBgTheme?: ChartBgThemeId;
  onChangeChartBgTheme?: (theme: ChartBgThemeId) => void;
}

const TIMEFRAMES: TimeframeOption[] = ['5s', '15s', '30s', '1m', '5m', '15m'];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const TRADE_CURRENCY_SYMBOLS: Record<AccountCurrency, string> = {
  BDT: '৳',
  USD: '$',
  USDT: '₮',
  EUR: '€',
};

interface CachedTimeMeta {
  label: string;
  dayId: number;
}

function formatCandleTimestampMeta(
  timeSec: number,
  tf: TimeframeOption,
  includeDate: boolean
): CachedTimeMeta {
  const d = new Date(timeSec * 1000);
  const dayId = d.getFullYear() * 10000 + d.getMonth() * 100 + d.getDate();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const isSubMinute = tf === '5s' || tf === '15s' || tf === '30s';
  const timePart = isSubMinute
    ? `${hh}:${mm}:${String(d.getSeconds()).padStart(2, '0')}`
    : `${hh}:${mm}`;
  const label = includeDate
    ? `${String(d.getDate()).padStart(2, '0')} ${MONTH_SHORT[d.getMonth()]} ${timePart}`
    : timePart;
  return { label, dayId };
}

function formatCandleTimestamp(
  timeSec: number,
  tf: TimeframeOption,
  includeDate: boolean
): string {
  return formatCandleTimestampMeta(timeSec, tf, includeDate).label;
}

function computeSMA(values: number[], period: number): (number | null)[] {
  const result: (number | null)[] = new Array(values.length);
  let rollingSum = 0;
  for (let i = 0; i < values.length; i++) {
    rollingSum += values[i];
    if (i >= period) {
      rollingSum -= values[i - period];
    }
    if (i < period - 1) {
      result[i] = null;
    } else {
      result[i] = rollingSum / period;
    }
  }
  return result;
}

function computeEMA(values: number[], period: number): (number | null)[] {
  const result: (number | null)[] = new Array(values.length);
  const k = 2 / (period + 1);
  let ema: number | null = null;
  let initSum = 0;
  for (let i = 0; i < values.length; i++) {
    if (i < period - 1) {
      initSum += values[i];
      result[i] = null;
    } else if (i === period - 1) {
      initSum += values[i];
      ema = initSum / period;
      result[i] = ema;
    } else {
      ema = values[i] * k + (ema as number) * (1 - k);
      result[i] = ema;
    }
  }
  return result;
}

function computeBollinger(
  values: number[],
  period = 20,
  mult = 2
): { upper: (number | null)[]; lower: (number | null)[] } {
  const sma = computeSMA(values, period);
  const upper: (number | null)[] = new Array(values.length);
  const lower: (number | null)[] = new Array(values.length);

  for (let i = 0; i < values.length; i++) {
    const m = sma[i];
    if (m === null) {
      upper[i] = null;
      lower[i] = null;
    } else {
      let sq = 0;
      for (let j = 0; j < period; j++) {
        const diff = values[i - j] - m;
        sq += diff * diff;
      }
      const sd = Math.sqrt(sq / period);
      upper[i] = m + mult * sd;
      lower[i] = m - mult * sd;
    }
  }
  return { upper, lower };
}

function computeRSI(candles: Candle[], period = 14): number {
  if (candles.length < period + 1) return 50;
  let gains = 0;
  let losses = 0;
  const start = candles.length - period;
  for (let i = start; i < candles.length; i++) {
    const diff = candles[i].close - candles[i - 1].close;
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }
  if (losses === 0) return 99;
  const rs = gains / losses;
  return 100 - 100 / (1 + rs);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const safeW = Math.max(1, w);
  const safeH = Math.max(1, h);
  const safeR = Math.max(0, Math.min(r, safeW / 2, safeH / 2));
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, safeW, safeH, safeR);
  } else {
    ctx.moveTo(x + safeR, y);
    ctx.lineTo(x + safeW - safeR, y);
    ctx.quadraticCurveTo(x + safeW, y, x + safeW, y + safeR);
    ctx.lineTo(x + safeW, y + safeH - safeR);
    ctx.quadraticCurveTo(x + safeW, y + safeH, x + safeW - safeR, y + safeH);
    ctx.lineTo(x + safeR, y + safeH);
    ctx.quadraticCurveTo(x, y + safeH, x, y + safeH - safeR);
    ctx.lineTo(x, y + safeR);
    ctx.quadraticCurveTo(x, y, x + safeR, y);
    ctx.closePath();
  }
}

interface IndicatorSeriesCache {
  sma14: (number | null)[] | null;
  ema9: (number | null)[] | null;
  bbUpper: (number | null)[] | null;
  bbLower: (number | null)[] | null;
}

interface ViewportState {
  stepPx: number;
  targetStepPx: number;
  panCandles: number; // Strictly >= 0 (0 = live anchored, >0 = scrolling back into history)
  targetPanCandles: number;
  smoothMinPrice: number | null;
  smoothMaxPrice: number | null;
  smoothLiveClose: number | null;
}


interface ChartBgThemeConfig {
  id: ChartBgThemeId;
  name: string;
  baseHex: string;
  imageUrl?: string;
  previewStyle?: CSSProperties;
  isHex?: boolean;
  isBevel?: boolean;
}

const CHART_BG_THEMES: ChartBgThemeConfig[] = [
  {
    id: 'slate_dark',
    name: 'Deep Slate',
    baseHex: '#121620',
  },
  {
    id: 'matte_black',
    name: 'Matte Obsidian',
    baseHex: '#0D0E12',
  },
  {
    id: 'blue_violet_mist',
    name: 'Blue Violet Mist',
    baseHex: '#0E111B',
    previewStyle: {
      backgroundImage:
        'radial-gradient(circle at 26% 30%, rgba(36, 86, 178, 0.5) 0%, transparent 58%), radial-gradient(circle at 80% 78%, rgba(92, 42, 138, 0.4) 0%, transparent 58%)',
    },
  },
  {
    id: 'hex_grid',
    name: 'Hexagon Matrix',
    baseHex: '#111622',
    isHex: true,
  },
  {
    id: 'teal_purple_aurora',
    name: 'Teal Violet Aurora',
    baseHex: '#0B0F1A',
    previewStyle: {
      backgroundImage:
        'radial-gradient(circle at 24% 26%, rgba(20, 128, 176, 0.62) 0%, transparent 58%), radial-gradient(circle at 78% 78%, rgba(124, 42, 152, 0.54) 0%, transparent 56%)',
    },
  },
  {
    id: 'midnight_navy',
    name: 'Midnight Navy',
    baseHex: '#192435',
  },
  {
    id: 'top_spotlight',
    name: 'Top Spotlight',
    baseHex: '#07090D',
    previewStyle: {
      backgroundImage:
        'radial-gradient(ellipse 68% 60% at 52% 16%, rgba(28, 66, 118, 0.65) 0%, transparent 72%)',
    },
  },
  {
    id: 'indigo_magenta',
    name: 'Indigo Magenta Haze',
    baseHex: '#0D0E16',
    previewStyle: {
      backgroundImage:
        'radial-gradient(circle at 24% 66%, rgba(68, 72, 192, 0.62) 0%, transparent 56%), radial-gradient(circle at 78% 24%, rgba(138, 36, 92, 0.54) 0%, transparent 56%)',
    },
  },
  {
    id: 'dark_cubes',
    name: '3D Dark Cubes',
    baseHex: '#15171A',
    imageUrl: '/src/assets/images/chart_bg_dark_cubes_1796397089087.jpg',
  },
  {
    id: 'bevel_charcoal',
    name: 'Charcoal Bevel',
    baseHex: '#1D2126',
    isBevel: true,
  },
  {
    id: 'night_dune_road',
    name: 'Night Dune Road',
    baseHex: '#08090B',
    imageUrl: '/src/assets/images/chart_bg_night_dune_road_1796397088731.jpg',
  },
  {
    id: 'mountain_mist_road',
    name: 'Mountain Horizon Road',
    baseHex: '#141518',
    imageUrl: '/src/assets/images/chart_bg_mountain_mist_road_1796397090595.jpg',
  },
  {
    id: 'canyon_highway',
    name: 'Canyon Highway',
    baseHex: '#13171D',
    imageUrl: '/src/assets/images/chart_bg_canyon_highway_1796397090417.jpg',
  },
  {
    id: 'black_pebbles',
    name: 'Basalt Pebbles',
    baseHex: '#141619',
    imageUrl: '/src/assets/images/chart_bg_black_pebbles_1796397090430.jpg',
  },
  {
    id: 'slate_plates',
    name: 'Charcoal Slate Plates',
    baseHex: '#16171A',
    imageUrl: '/src/assets/images/chart_bg_slate_plates_1796397090970.jpg',
  },
];

const CHART_BG_THEME_IDS = new Set<string>(CHART_BG_THEMES.map((t) => t.id));

const CandlestickChartInner: React.FC<CandlestickChartProps> = ({
  asset,
  candles,
  timeframe,
  onSelectTimeframe,
  onOpenAssetPicker,
  activeTrades,
  activeIndicators,
  onToggleIndicator,
  showSignals,
  onToggleSignals,
  durationSeconds,
  floatingDockOpen = false,
  showGrid = true,
  currency = 'BDT',
  isPaused = false,
  chartBgTheme: externalChartBgTheme,
  onChangeChartBgTheme,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const sizeRef = useRef<{ width: number; height: number }>({ width: 0, height: 0 });
  const timeLabelCacheRef = useRef<Map<string, CachedTimeMeta>>(new Map());
  const bgImagesRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const hexPatternRef = useRef<CanvasPattern | null>(null);
  const bgModalRef = useRef<HTMLDivElement | null>(null);
  const bgToggleBtnRef = useRef<HTMLButtonElement | null>(null);
  const isPausedRef = useRef<boolean>(isPaused);
  isPausedRef.current = isPaused;

  const [isTfMenuOpen, setIsTfMenuOpen] = useState(false);
  const [isIndMenuOpen, setIsIndMenuOpen] = useState(false);
  const [isPannedBack, setIsPannedBack] = useState(false);
  const isPannedBackRef = useRef(false);

  const getDefaultStepPx = () => {
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) return 15;
    return 12;
  };

  const viewRef = useRef<ViewportState>({
    stepPx: getDefaultStepPx(),
    targetStepPx: getDefaultStepPx(),
    panCandles: 0,
    targetPanCandles: 0,
    smoothMinPrice: null,
    smoothMaxPrice: null,
    smoothLiveClose: null,
  });

  // Precompute indicator overlays ONLY when candles or activeIndicators update (not 60fps!)
  const indicatorCache = useMemo<IndicatorSeriesCache>(() => {
    if (activeIndicators.length === 0 || candles.length === 0) {
      return { sma14: null, ema9: null, bbUpper: null, bbLower: null };
    }
    const closes = candles.map((c) => c.close);
    const hasBollinger = activeIndicators.includes('bollinger');
    const bb = hasBollinger ? computeBollinger(closes, 20, 2) : null;
    return {
      sma14: activeIndicators.includes('sma') ? computeSMA(closes, 14) : null,
      ema9: activeIndicators.includes('ema') ? computeEMA(closes, 9) : null,
      bbUpper: bb ? bb.upper : null,
      bbLower: bb ? bb.lower : null,
    };
  }, [candles, activeIndicators]);

  const [localChartBgTheme, setLocalChartBgTheme] = useState<ChartBgThemeId>(() => {
    if (externalChartBgTheme && isValidChartBgThemeId(externalChartBgTheme)) {
      return externalChartBgTheme;
    }
    try {
      const saved = localStorage.getItem('altrix_chart_bg_theme_v1');
      if (saved && CHART_BG_THEME_IDS.has(saved)) {
        return saved as ChartBgThemeId;
      }
      return 'slate_dark';
    } catch {
      return 'slate_dark';
    }
  });
  const [isChartBgModalOpen, setIsChartBgModalOpen] = useState(false);

  const chartBgTheme: ChartBgThemeId =
    externalChartBgTheme && isValidChartBgThemeId(externalChartBgTheme)
      ? externalChartBgTheme
      : localChartBgTheme;

  useEffect(() => {
    if (externalChartBgTheme && isValidChartBgThemeId(externalChartBgTheme)) {
      setLocalChartBgTheme(externalChartBgTheme);
    }
  }, [externalChartBgTheme]);

  useEffect(() => {
    try {
      localStorage.setItem('altrix_chart_bg_theme_v1', chartBgTheme);
    } catch {
      // ignore
    }
  }, [chartBgTheme]);

  const handleSelectChartBgTheme = useCallback(
    (nextTheme: ChartBgThemeId) => {
      setLocalChartBgTheme(nextTheme);
      onChangeChartBgTheme?.(nextTheme);
    },
    [onChangeChartBgTheme]
  );

  // Preload photographic/3D chart background assets once for zero-allocation 60fps canvas rendering
  useEffect(() => {
    for (const theme of CHART_BG_THEMES) {
      if (theme.imageUrl && !bgImagesRef.current.has(theme.id)) {
        const img = new Image();
        img.decoding = 'async';
        img.src = theme.imageUrl;
        bgImagesRef.current.set(theme.id, img);
      }
    }
  }, []);

  // Close CHART BG modal when clicking outside or pressing Escape
  useEffect(() => {
    if (!isChartBgModalOpen) return;
    const handleOutside = (e: PointerEvent) => {
      const target = e.target as Node;
      if (bgModalRef.current?.contains(target) || bgToggleBtnRef.current?.contains(target)) {
        return;
      }
      setIsChartBgModalOpen(false);
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsChartBgModalOpen(false);
    };
    window.addEventListener('pointerdown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('pointerdown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isChartBgModalOpen]);

  const dataRef = useRef({
    asset,
    candles,
    timeframe,
    activeTrades,
    indicators: indicatorCache,
    durationSeconds,
    floatingDockOpen,
    showGrid,
    currency,
    chartBgTheme,
  });
  dataRef.current = {
    asset,
    candles,
    timeframe,
    activeTrades,
    indicators: indicatorCache,
    durationSeconds,
    floatingDockOpen,
    showGrid,
    currency,
    chartBgTheme,
  };

  const crosshairRef = useRef<{
    x: number;
    y: number;
    candle?: Candle;
  } | null>(null);
  const prevHoveredTimeRef = useRef<number | null>(null);

  const [hoverOHLC, setHoverOHLC] = useState<Candle | null>(null);

  // Horizontal-only pan drag state
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startPanX: number;
  }>({
    active: false,
    startX: 0,
    startPanX: 0,
  });

  const pinchRef = useRef<{
    active: boolean;
    initialDist: number;
    initialStep: number;
  }>({
    active: false,
    initialDist: 0,
    initialStep: 12,
  });

  // Track container dimensions via ResizeObserver (zero DOM layout reads inside RAF!)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      sizeRef.current = {
        width: el.clientWidth,
        height: el.clientHeight,
      };
    };
    updateSize();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const cr = entry.contentRect;
          sizeRef.current = {
            width: Math.round(cr.width),
            height: Math.round(cr.height),
          };
        }
      });
      ro.observe(el);
      return () => ro.disconnect();
    }

    window.addEventListener('resize', updateSize, { passive: true });
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  // Reset pan & smooth price channel when switching asset or timeframe
  useEffect(() => {
    const defStep = getDefaultStepPx();
    viewRef.current = {
      stepPx: defStep,
      targetStepPx: defStep,
      panCandles: 0,
      targetPanCandles: 0,
      smoothMinPrice: null,
      smoothMaxPrice: null,
      smoothLiveClose: null,
    };
    isPannedBackRef.current = false;
    setIsPannedBack(false);
    crosshairRef.current = null;
    prevHoveredTimeRef.current = null;
    setHoverOHLC(null);
  }, [asset.id, timeframe]);

  const setPannedBackSafe = useCallback((val: boolean) => {
    if (isPannedBackRef.current !== val) {
      isPannedBackRef.current = val;
      setIsPannedBack(val);
    }
  }, []);

  const clampPan = useCallback((rawPan: number, stepPx: number, candlesLen: number) => {
    const width = sizeRef.current.width || containerRef.current?.clientWidth || 400;
    const rightAxisWidth = width < 500 ? 80 : 90;
    const plotWidth = Math.max(80, width - rightAxisWidth);
    const futureSpacePx = Math.min(plotWidth * 0.34, Math.max(90, plotWidth * 0.28));
    const anchorLiveX = plotWidth - futureSpacePx;
    const visibleToLeft = Math.floor(anchorLiveX / stepPx);
    const maxPan = Math.max(0, candlesLen - visibleToLeft - 2);
    return Math.max(0, Math.min(maxPan, rawPan));
  }, []);

  const resetToLive = useCallback(() => {
    viewRef.current.targetPanCandles = 0;
    setPannedBackSafe(false);
  }, [setPannedBackSafe]);

  const handleZoomButton = useCallback(
    (factor: number) => {
      const v = viewRef.current;
      const nextStep = Math.min(44, Math.max(6, v.targetStepPx * factor));
      v.targetStepPx = nextStep;
      v.targetPanCandles = clampPan(v.targetPanCandles, nextStep, dataRef.current.candles.length);
    },
    [clampPan]
  );

  // 60fps Zero-Allocation Canvas Render Loop (auto-pauses cleanly when hidden or covered)
  useEffect(() => {
    if (isPaused) return;
    let rafId = 0;
    let lastTs = performance.now();
    let disposed = false;

    const getTimeMeta = (
      timeSec: number,
      tf: TimeframeOption,
      includeDate: boolean
    ): CachedTimeMeta => {
      const cache = timeLabelCacheRef.current;
      const cacheKey = `${tf}:${includeDate ? 1 : 0}:${timeSec}`;
      let entry = cache.get(cacheKey);
      if (entry === undefined) {
        entry = formatCandleTimestampMeta(timeSec, tf, includeDate);
        if (cache.size > 3000) {
          cache.clear();
        }
        cache.set(cacheKey, entry);
      }
      return entry;
    };

    const scheduleNext = () => {
      if (!disposed && !document.hidden && !isPausedRef.current && rafId === 0) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const renderFrame = (frameTs: number) => {
      rafId = 0;
      if (disposed || document.hidden || isPausedRef.current) return;

      const dt = Math.min(0.05, Math.max(0.004, (frameTs - lastTs) / 1000));
      lastTs = frameTs;
      // Frame-rate independent exponential smoothing factor (matches ~0.25 at 60Hz)
      const fastLerp = 1 - Math.exp(-17 * dt);
      const scaleLerp = 1 - Math.exp(-11.5 * dt);

      const v = viewRef.current;
      const {
        asset: curAsset,
        candles: curCandles,
        timeframe: curTf,
        activeTrades: curTrades,
        indicators: curIndicators,
        durationSeconds: curDurSec,
        floatingDockOpen: isDockOpen,
        showGrid: isGridVisible,
        currency: curCurrency,
      } = dataRef.current;

      const canvas = canvasRef.current;
      if (canvas && curCandles.length > 0) {
        const width = sizeRef.current.width;
        const height = sizeRef.current.height;

        if (width > 0 && height > 0) {
          const dpr = Math.min(2, window.devicePixelRatio || 1);
          const targetW = Math.floor(width * dpr);
          const targetH = Math.floor(height * dpr);

          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
            ctxRef.current = canvas.getContext('2d', { alpha: false });
          }

          if (!ctxRef.current) {
            ctxRef.current = canvas.getContext('2d', { alpha: false });
          }

          const ctx = ctxRef.current;
          if (ctx) {
            // Smooth zoom & horizontal pan interpolation
            v.stepPx += (v.targetStepPx - v.stepPx) * fastLerp;
            v.panCandles += (v.targetPanCandles - v.panCandles) * fastLerp;
            if (Math.abs(v.targetStepPx - v.stepPx) < 0.01) v.stepPx = v.targetStepPx;
            if (Math.abs(v.targetPanCandles - v.panCandles) < 0.01) {
              v.panCandles = v.targetPanCandles;
            }

            // Smooth live candle close interpolation
            const lastCandle = curCandles[curCandles.length - 1];
            const rawLastClose = lastCandle.close;
            if (v.smoothLiveClose === null) {
              v.smoothLiveClose = rawLastClose;
            } else {
              v.smoothLiveClose += (rawLastClose - v.smoothLiveClose) * fastLerp;
            }

            const nowMs = Date.now();
            ctx.save();
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);



            const samplePriceStr = rawLastClose.toFixed(curAsset.decimals);
            ctx.font = '700 11px "JetBrains Mono", monospace';
            const measuredPriceW = ctx.measureText(samplePriceStr).width;
            const rightAxisWidth = Math.max(width < 500 ? 80 : 90, Math.ceil(measuredPriceW + 22));
            const bottomAxisHeight = 24;
            const topPadding = 64;
            const chartBottomPadding = isDockOpen ? 60 : 18;

            const plotWidth = Math.max(80, width - rightAxisWidth);
            const plotHeight = Math.max(80, height - bottomAxisHeight - topPadding - chartBottomPadding);

            // 1. Dynamic Chart Background Theme (60fps zero-allocation)
            const curBgTheme = dataRef.current.chartBgTheme;
            if (curBgTheme === 'matte_black') {
              ctx.fillStyle = '#0D0E12';
              ctx.fillRect(0, 0, width, height);
            } else if (curBgTheme === 'midnight_navy') {
              ctx.fillStyle = '#192435';
              ctx.fillRect(0, 0, width, height);
            } else if (curBgTheme === 'blue_violet_mist') {
              ctx.fillStyle = '#0E111B';
              ctx.fillRect(0, 0, width, height);
              const g1 = ctx.createRadialGradient(
                plotWidth * 0.25,
                height * 0.28,
                10,
                plotWidth * 0.25,
                height * 0.28,
                plotWidth * 0.65
              );
              g1.addColorStop(0, 'rgba(36, 86, 178, 0.34)');
              g1.addColorStop(1, 'rgba(14, 17, 27, 0)');
              ctx.fillStyle = g1;
              ctx.fillRect(0, 0, width, height);
              const g2 = ctx.createRadialGradient(
                plotWidth * 0.8,
                height * 0.78,
                10,
                plotWidth * 0.8,
                height * 0.78,
                plotWidth * 0.6
              );
              g2.addColorStop(0, 'rgba(92, 42, 138, 0.26)');
              g2.addColorStop(1, 'rgba(14, 17, 27, 0)');
              ctx.fillStyle = g2;
              ctx.fillRect(0, 0, width, height);
            } else if (curBgTheme === 'teal_purple_aurora') {
              ctx.fillStyle = '#0B0F1A';
              ctx.fillRect(0, 0, width, height);
              const g1 = ctx.createRadialGradient(
                plotWidth * 0.24,
                height * 0.26,
                10,
                plotWidth * 0.24,
                height * 0.26,
                plotWidth * 0.65
              );
              g1.addColorStop(0, 'rgba(20, 128, 176, 0.42)');
              g1.addColorStop(1, 'rgba(11, 15, 26, 0)');
              ctx.fillStyle = g1;
              ctx.fillRect(0, 0, width, height);
              const g2 = ctx.createRadialGradient(
                plotWidth * 0.78,
                height * 0.78,
                10,
                plotWidth * 0.78,
                height * 0.78,
                plotWidth * 0.6
              );
              g2.addColorStop(0, 'rgba(124, 42, 152, 0.34)');
              g2.addColorStop(1, 'rgba(11, 15, 26, 0)');
              ctx.fillStyle = g2;
              ctx.fillRect(0, 0, width, height);
            } else if (curBgTheme === 'top_spotlight') {
              ctx.fillStyle = '#07090D';
              ctx.fillRect(0, 0, width, height);
              const g1 = ctx.createRadialGradient(
                plotWidth * 0.5,
                height * 0.14,
                10,
                plotWidth * 0.5,
                height * 0.14,
                plotWidth * 0.7
              );
              g1.addColorStop(0, 'rgba(28, 66, 118, 0.42)');
              g1.addColorStop(1, 'rgba(7, 9, 13, 0)');
              ctx.fillStyle = g1;
              ctx.fillRect(0, 0, width, height);
            } else if (curBgTheme === 'indigo_magenta') {
              ctx.fillStyle = '#0D0E16';
              ctx.fillRect(0, 0, width, height);
              const g1 = ctx.createRadialGradient(
                plotWidth * 0.24,
                height * 0.66,
                10,
                plotWidth * 0.24,
                height * 0.66,
                plotWidth * 0.6
              );
              g1.addColorStop(0, 'rgba(68, 72, 192, 0.38)');
              g1.addColorStop(1, 'rgba(13, 14, 22, 0)');
              ctx.fillStyle = g1;
              ctx.fillRect(0, 0, width, height);
              const g2 = ctx.createRadialGradient(
                plotWidth * 0.78,
                height * 0.24,
                10,
                plotWidth * 0.78,
                height * 0.24,
                plotWidth * 0.58
              );
              g2.addColorStop(0, 'rgba(138, 36, 92, 0.34)');
              g2.addColorStop(1, 'rgba(13, 14, 22, 0)');
              ctx.fillStyle = g2;
              ctx.fillRect(0, 0, width, height);
            } else if (curBgTheme === 'hex_grid') {
              ctx.fillStyle = '#111622';
              ctx.fillRect(0, 0, width, height);
              if (!hexPatternRef.current) {
                const tile = document.createElement('canvas');
                const r = 24;
                const wTile = Math.round(Math.sqrt(3) * r);
                const hTile = r * 3;
                tile.width = wTile;
                tile.height = hTile;
                const tCtx = tile.getContext('2d');
                if (tCtx) {
                  tCtx.strokeStyle = 'rgba(84, 108, 145, 0.2)';
                  tCtx.lineWidth = 1.25;
                  const drawHex = (cx: number, cy: number) => {
                    tCtx.beginPath();
                    for (let k = 0; k < 6; k++) {
                      const ang = (Math.PI / 180) * (60 * k - 30);
                      const px = cx + r * Math.cos(ang);
                      const py = cy + r * Math.sin(ang);
                      if (k === 0) tCtx.moveTo(px, py);
                      else tCtx.lineTo(px, py);
                    }
                    tCtx.closePath();
                    tCtx.stroke();
                  };
                  drawHex(wTile / 2, r);
                  drawHex(0, r * 2.5);
                  drawHex(wTile, r * 2.5);
                  drawHex(0, -r * 0.5);
                  drawHex(wTile, -r * 0.5);
                  hexPatternRef.current = ctx.createPattern(tile, 'repeat');
                }
              }
              if (hexPatternRef.current) {
                ctx.fillStyle = hexPatternRef.current;
                ctx.fillRect(0, 0, width, height);
              }
            } else if (curBgTheme === 'bevel_charcoal') {
              ctx.fillStyle = '#1C2025';
              ctx.fillRect(0, 0, width, height);
              const flapW = Math.min(plotWidth * 0.72, 620);
              const flapX = (plotWidth - flapW) / 2;
              const flapH = 44;
              ctx.save();
              ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
              ctx.shadowBlur = 18;
              ctx.shadowOffsetY = 6;
              ctx.fillStyle = '#14171C';
              ctx.beginPath();
              ctx.moveTo(flapX, 0);
              ctx.lineTo(flapX + flapW, 0);
              ctx.lineTo(flapX + flapW, flapH - 18);
              ctx.quadraticCurveTo(flapX + flapW, flapH, flapX + flapW - 18, flapH);
              ctx.lineTo(flapX + 18, flapH);
              ctx.quadraticCurveTo(flapX, flapH, flapX, flapH - 18);
              ctx.closePath();
              ctx.fill();
              ctx.restore();
            } else {
              const bgImg = bgImagesRef.current.get(curBgTheme);
              if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
                const imgW = bgImg.naturalWidth;
                const imgH = bgImg.naturalHeight;
                const scale = Math.max(width / imgW, height / imgH);
                const drawW = imgW * scale;
                const drawH = imgH * scale;
                const drawX = (width - drawW) / 2;
                const drawY = (height - drawH) / 2;
                ctx.drawImage(bgImg, drawX, drawY, drawW, drawH);
                // Measured dark trading scrim so candlesticks & labels remain razor-sharp
                ctx.fillStyle = 'rgba(10, 12, 16, 0.36)';
                ctx.fillRect(0, 0, width, height);
              } else {
                ctx.fillStyle = '#121620';
                ctx.fillRect(0, 0, width, height);
              }
            }

            const futureSpacePx = Math.min(plotWidth * 0.34, Math.max(88, plotWidth * 0.28));
            const anchorLiveX = plotWidth - futureSpacePx;

            const stepPx = v.stepPx;
            const lastIdx = curCandles.length - 1;
            const panShift = lastIdx - v.panCandles;
            const indexToX = (globalIdx: number) => anchorLiveX - (panShift - globalIdx) * stepPx;

            const minVisibleIdx = Math.max(0, Math.floor(panShift - anchorLiveX / stepPx) - 1);
            const maxVisibleIdx = Math.min(
              lastIdx,
              Math.ceil(panShift + (plotWidth - anchorLiveX) / stepPx) + 1
            );

            // 2. Auto-Fit Visible Candles Inside Price Channel
            let targetMin = Infinity;
            let targetMax = -Infinity;
            for (let i = minVisibleIdx; i <= maxVisibleIdx; i++) {
              const c = curCandles[i];
              const cHigh = i === lastIdx ? Math.max(c.high, v.smoothLiveClose) : c.high;
              const cLow = i === lastIdx ? Math.min(c.low, v.smoothLiveClose) : c.low;
              if (cLow < targetMin) targetMin = cLow;
              if (cHigh > targetMax) targetMax = cHigh;
            }

            let visibleOpenCount = 0;
            for (let tIdx = 0; tIdx < curTrades.length; tIdx++) {
              const t = curTrades[tIdx];
              if (t.assetId === curAsset.id && t.status === 'open') {
                if (t.entryPrice < targetMin) targetMin = t.entryPrice;
                if (t.entryPrice > targetMax) targetMax = t.entryPrice;
                visibleOpenCount++;
                if (visibleOpenCount >= 3) break;
              }
            }

            const rawRange = Math.max(targetMax - targetMin, curAsset.volatility * 3.5);
            targetMin -= rawRange * 0.18;
            targetMax += rawRange * 0.18;

            if (v.smoothMinPrice === null || v.smoothMaxPrice === null) {
              v.smoothMinPrice = targetMin;
              v.smoothMaxPrice = targetMax;
            } else {
              v.smoothMinPrice += (targetMin - v.smoothMinPrice) * scaleLerp;
              v.smoothMaxPrice += (targetMax - v.smoothMaxPrice) * scaleLerp;
            }

            const viewMinPrice = v.smoothMinPrice;
            const viewMaxPrice = v.smoothMaxPrice;
            const effectiveSpan = Math.max(1e-8, viewMaxPrice - viewMinPrice);
            const invSpan = plotHeight / effectiveSpan;

            const priceToY = (p: number) => topPadding + (viewMaxPrice - p) * invSpan;

            // 3. Horizontal Grid Lines & Y-Axis Labels
            const gridRows = height < 380 ? 5 : 6;
            ctx.font = '500 11px "JetBrains Mono", monospace';
            ctx.textBaseline = 'middle';
            const axisCenterX = plotWidth + rightAxisWidth / 2;

            for (let i = 0; i <= gridRows; i++) {
              const ratio = i / gridRows;
              const y = topPadding + ratio * plotHeight;
              const pVal = viewMaxPrice - ratio * effectiveSpan;

              if (isGridVisible) {
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(0, y);
                ctx.lineTo(plotWidth, y);
                ctx.stroke();
              }

              ctx.fillStyle = '#737984';
              ctx.textAlign = 'center';
              ctx.fillText(pVal.toFixed(curAsset.decimals), axisCenterX, y);
            }

            // Seamless open chart-to-Y-axis transition (no vertical border line)

            // Vertical Time Grid Lines & X-Axis Labels
            const isSubMinuteTf = curTf === '5s' || curTf === '15s' || curTf === '30s';
            const minLabelSpacingPx = isSubMinuteTf ? 104 : 96;
            const timeStepCandles = Math.max(4, Math.round(minLabelSpacingPx / stepPx));
            ctx.textAlign = 'center';
            ctx.textBaseline = 'top';

            const firstGridIdx = Math.max(
              0,
              Math.floor(minVisibleIdx / timeStepCandles) * timeStepCandles
            );
            let prevDayId: number | null = null;
            for (let i = firstGridIdx; i <= maxVisibleIdx; i += timeStepCandles) {
              const x = indexToX(i);
              if (x > 20 && x < plotWidth - 18) {
                const cTime = curCandles[i].time;
                const baseMeta = getTimeMeta(cTime, curTf, false);
                const isDayTransition = prevDayId !== null && prevDayId !== baseMeta.dayId;
                prevDayId = baseMeta.dayId;

                if (isGridVisible) {
                  ctx.strokeStyle = isDayTransition
                    ? 'rgba(255, 255, 255, 0.085)'
                    : 'rgba(255, 255, 255, 0.04)';
                  ctx.lineWidth = 1;
                  ctx.beginPath();
                  ctx.moveTo(x, 0);
                  ctx.lineTo(x, height - bottomAxisHeight);
                  ctx.stroke();
                }

                const labelText = isDayTransition
                  ? getTimeMeta(cTime, curTf, true).label
                  : baseMeta.label;
                ctx.fillStyle = isDayTransition ? '#9CA3AF' : '#686D76';
                ctx.fillText(labelText, x, height - bottomAxisHeight + 6);
              }
            }

            // ================= STRICT CLIPPED PLOT AREA =================
            ctx.save();
            ctx.beginPath();
            ctx.rect(0, 0, plotWidth, height - bottomAxisHeight);
            ctx.clip();

            // 4. "Trade start" & "Trade end" vertical dotted markers
            const liveCandleX = indexToX(lastIdx);
            const tfSec = TIMEFRAME_SECONDS[curTf];
            const expiryCandlesAhead = Math.max(2, Math.min(10, Math.round(curDurSec / tfSec) || 3));
            const tradeEndX = liveCandleX + expiryCandlesAhead * stepPx;

            if (liveCandleX > 10 && liveCandleX < plotWidth) {
              ctx.save();
              ctx.setLineDash([2, 3]);
              ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(liveCandleX, topPadding - 4);
              ctx.lineTo(liveCandleX, height - bottomAxisHeight);
              ctx.stroke();

              if (tradeEndX > liveCandleX + 26 && tradeEndX < plotWidth) {
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
                ctx.beginPath();
                ctx.moveTo(tradeEndX, topPadding - 4);
                ctx.lineTo(tradeEndX, height - bottomAxisHeight);
                ctx.stroke();
              }
              ctx.restore();

              ctx.font = '500 11px "Plus Jakarta Sans", sans-serif';
              ctx.fillStyle = '#555A64';
              ctx.textAlign = 'right';
              ctx.textBaseline = 'top';
              ctx.fillText('Trade', liveCandleX - 8, topPadding + 2);
              ctx.fillText('start', liveCandleX - 8, topPadding + 16);

              ctx.textAlign = 'left';
              ctx.fillText('Trade', liveCandleX + 8, topPadding + 2);
              ctx.fillText('end', liveCandleX + 8, topPadding + 16);
            }

            // 5. Precomputed Technical Indicators (Zero-GC at 60fps!)
            const drawSeries = (series: (number | null)[] | null, color: string, lw: number) => {
              if (!series) return;
              ctx.strokeStyle = color;
              ctx.lineWidth = lw;
              ctx.beginPath();
              let started = false;
              for (let i = minVisibleIdx; i <= maxVisibleIdx; i++) {
                const val = series[i];
                if (val !== null && val !== undefined) {
                  const x = indexToX(i);
                  const y = priceToY(val);
                  if (!started) {
                    ctx.moveTo(x, y);
                    started = true;
                  } else {
                    ctx.lineTo(x, y);
                  }
                }
              }
              ctx.stroke();
            };

            if (curIndicators.bbUpper && curIndicators.bbLower) {
              drawSeries(curIndicators.bbUpper, 'rgba(139, 92, 246, 0.72)', 1.3);
              drawSeries(curIndicators.bbLower, 'rgba(139, 92, 246, 0.72)', 1.3);
            }
            if (curIndicators.sma14) {
              drawSeries(curIndicators.sma14, '#F59E0B', 1.6);
            }
            if (curIndicators.ema9) {
              drawSeries(curIndicators.ema9, '#38BDF8', 1.6);
            }

            // Prepare up to 3 newest active trades on this asset anchored at their exact entry center
            const openAssetTrades: ActiveTrade[] = [];
            for (let tIdx = 0; tIdx < curTrades.length; tIdx++) {
              const t = curTrades[tIdx];
              if (t.assetId === curAsset.id && t.status === 'open') {
                openAssetTrades.push(t);
              }
            }
            openAssetTrades.sort((a, b) => b.openedAt - a.openedAt);
            const cappedTrades = openAssetTrades.slice(0, 3);

            const isCompactChart = plotWidth < 430;
            const pillH = isCompactChart ? 23 : 27;
            const circleR = isCompactChart ? 9 : 10.5;
            const pillPadL = isCompactChart ? 9 : 11;
            const pillInnerGap = isCompactChart ? 5 : 6;
            const pillPadR = (pillH - circleR * 2) / 2;
            const pillGapX = isCompactChart ? 5 : 7;
            const minPillY = topPadding + 4;
            const maxPillY = Math.max(minPillY, height - bottomAxisHeight - pillH - 4);
            const dottedEndX =
              liveCandleX > 0 && liveCandleX <= plotWidth ? liveCandleX : plotWidth;

            interface PlacedTradePill {
              trade: ActiveTrade;
              yEntry: number;
              x: number;
              y: number;
              w: number;
              label: string;
              isUp: boolean;
            }

            const placedPills: PlacedTradePill[] = [];
            if (cappedTrades.length > 0) {
              ctx.font = isCompactChart
                ? '700 11.5px "Plus Jakarta Sans", "JetBrains Mono", sans-serif'
                : '700 12.5px "Plus Jakarta Sans", "JetBrains Mono", sans-serif';

              for (let i = 0; i < cappedTrades.length; i++) {
                const trade = cappedTrades[i];
                const isUp = trade.direction === 'up';
                const yEntry = priceToY(trade.entryPrice);
                const prefix =
                  trade.accountType === 'demo'
                    ? 'Đ'
                    : TRADE_CURRENCY_SYMBOLS[trade.currency ?? curCurrency] ?? '৳';
                const amtText = Number.isInteger(trade.amount)
                  ? String(trade.amount)
                  : trade.amount.toFixed(1);
                const label = `${prefix}${amtText}`;
                const textW = ctx.measureText(label).width;
                const pillW = Math.ceil(pillPadL + textW + pillInnerGap + circleR * 2 + pillPadR);

                const anchorRightX = Math.max(
                  pillW + 8,
                  Math.min(plotWidth - 8, liveCandleX - 10)
                );
                const baseCandX = Math.max(
                  6,
                  Math.min(plotWidth - pillW - 6, anchorRightX - pillW)
                );
                // Keep every entry pill anchored right on its exact entry center line (no vertical scatter)
                const finalY = Math.max(minPillY, Math.min(maxPillY, yEntry - pillH / 2));

                let finalX = baseCandX;
                for (let iter = 0; iter < 6; iter++) {
                  let blocker: PlacedTradePill | null = null;
                  for (let pIdx = 0; pIdx < placedPills.length; pIdx++) {
                    const p = placedPills[pIdx];
                    if (
                      Math.abs(p.y - finalY) < pillH - 2 &&
                      finalX < p.x + p.w + pillGapX &&
                      finalX + pillW + pillGapX > p.x
                    ) {
                      if (!blocker || p.x < blocker.x) {
                        blocker = p;
                      }
                    }
                  }
                  if (!blocker) break;
                  const shifted = blocker.x - pillW - pillGapX;
                  if (shifted < 6) break;
                  finalX = shifted;
                }

                placedPills.push({
                  trade,
                  yEntry,
                  x: finalX,
                  y: finalY,
                  w: pillW,
                  label,
                  isUp,
                });
              }

              // Soft feathered horizontal entry lines drawn BEHIND candlesticks (zero shadowBlur lag)
              ctx.save();
              ctx.setLineDash([2, 4]);
              for (let i = 0; i < placedPills.length; i++) {
                const p = placedPills[i];
                ctx.lineWidth = 3;
                ctx.strokeStyle = p.isUp
                  ? 'rgba(36, 196, 109, 0.08)'
                  : 'rgba(242, 82, 94, 0.08)';
                ctx.beginPath();
                ctx.moveTo(0, p.yEntry);
                ctx.lineTo(dottedEndX, p.yEntry);
                ctx.stroke();

                ctx.lineWidth = 1;
                ctx.strokeStyle = p.isUp
                  ? 'rgba(36, 196, 109, 0.28)'
                  : 'rgba(242, 82, 94, 0.28)';
                ctx.beginPath();
                ctx.moveTo(0, p.yEntry);
                ctx.lineTo(dottedEndX, p.yEntry);
                ctx.stroke();
              }
              ctx.restore();

              if (liveCandleX >= 0 && liveCandleX <= plotWidth) {
                ctx.save();
                for (let i = 0; i < placedPills.length; i++) {
                  const p = placedPills[i];
                  const grad = ctx.createRadialGradient(
                    liveCandleX,
                    p.yEntry,
                    0.5,
                    liveCandleX,
                    p.yEntry,
                    8
                  );
                  grad.addColorStop(
                    0,
                    p.isUp ? 'rgba(42, 211, 101, 0.42)' : 'rgba(255, 90, 101, 0.42)'
                  );
                  grad.addColorStop(
                    0.55,
                    p.isUp ? 'rgba(42, 211, 101, 0.16)' : 'rgba(255, 90, 101, 0.16)'
                  );
                  grad.addColorStop(1, 'rgba(18, 19, 21, 0)');
                  ctx.fillStyle = grad;
                  ctx.beginPath();
                  ctx.arc(liveCandleX, p.yEntry, 8, 0, Math.PI * 2);
                  ctx.fill();
                }
                ctx.restore();
              }
            }

            // 6. Official Institutional Candlesticks (Drawn cleanly ON TOP of subtle entry lines/dots)
            const bodyWidth = Math.max(3.5, Math.min(28, stepPx * 0.72));
            const halfBody = bodyWidth / 2;
            const wickWidth = Math.max(1.2, Math.min(2, stepPx * 0.13));
            const bodyRadius = bodyWidth >= 7 ? 1.5 : 0.75;

            for (let i = minVisibleIdx; i <= maxVisibleIdx; i++) {
              const c = curCandles[i];
              const isLast = i === lastIdx;
              const cClose = isLast ? v.smoothLiveClose : c.close;
              const cHigh = isLast ? Math.max(c.high, cClose) : c.high;
              const cLow = isLast ? Math.min(c.low, cClose) : c.low;

              const x = indexToX(i);
              if (x < -bodyWidth || x > plotWidth + bodyWidth) continue;

              const isUp = cClose >= c.open;
              const color = isUp ? '#24C46D' : '#F2525E';

              const yHigh = priceToY(cHigh);
              const yLow = priceToY(cLow);
              const yOpen = priceToY(c.open);
              const yClose = priceToY(cClose);

              // Subpixel crisp wick
              const wickX = Math.round(x) + 0.5;
              ctx.strokeStyle = isLast ? (isUp ? '#36E284' : '#FF6B76') : color;
              ctx.lineWidth = wickWidth;
              ctx.beginPath();
              ctx.moveTo(wickX, yHigh);
              ctx.lineTo(wickX, yLow);
              ctx.stroke();

              // Crisp rounded-cap candle body
              const bodyTop = Math.min(yOpen, yClose);
              const bodyH = Math.max(1.75, Math.abs(yClose - yOpen));
              ctx.fillStyle = isLast ? (isUp ? '#2AD365' : '#FF5A65') : color;
              drawRoundedRect(ctx, x - halfBody, bodyTop, bodyWidth, bodyH, bodyRadius);
              ctx.fill();
            }

            // 7. Live Price Line + Glowing Dot + Countdown Pill
            const livePrice = v.smoothLiveClose;
            const yLive = priceToY(livePrice);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(0, yLive);
            ctx.lineTo(plotWidth, yLive);
            ctx.stroke();

            if (liveCandleX >= 0 && liveCandleX <= plotWidth) {
              ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
              ctx.beginPath();
              ctx.arc(liveCandleX, yLive, 5.5, 0, Math.PI * 2);
              ctx.fill();

              ctx.fillStyle = '#FFFFFF';
              ctx.beginPath();
              ctx.arc(liveCandleX, yLive, 2.75, 0, Math.PI * 2);
              ctx.fill();
            }

            const nowSec = Math.floor(nowMs / 1000);
            const secRemaining = tfSec - (nowSec % tfSec);
            const mm = String(Math.floor(secRemaining / 60)).padStart(2, '0');
            const ss = String(secRemaining % 60).padStart(2, '0');
            const countdownText = `${mm}:${ss}`;

            const cdW = 46;
            const cdX = plotWidth - cdW - 8;
            if (cdX > Math.max(0, liveCandleX) + 8) {
              ctx.fillStyle = '#25272D';
              drawRoundedRect(ctx, cdX, yLive - 11, cdW, 22, 6);
              ctx.fill();

              ctx.fillStyle = '#D1D5DB';
              ctx.font = '500 11px "JetBrains Mono", monospace';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(countdownText, cdX + cdW / 2, yLive);

              ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
              ctx.beginPath();
              ctx.moveTo(cdX + cdW, yLive);
              ctx.lineTo(plotWidth, yLive);
              ctx.stroke();
            }

            // 8. Soft Frosted Entry Capsules (max 3, vertical frosted blur from top & bottom)
            if (placedPills.length > 0) {
              for (let i = placedPills.length - 1; i >= 0; i--) {
                const p = placedPills[i];
                const pillRadius = pillH / 2;

                ctx.save();
                ctx.fillStyle = 'rgba(12, 13, 16, 0.22)';
                drawRoundedRect(ctx, p.x - 1.5, p.y - 1.5, p.w + 3, pillH + 3, pillRadius + 1.5);
                ctx.fill();

                const frostGrad = ctx.createLinearGradient(0, p.y, 0, p.y + pillH);
                frostGrad.addColorStop(0, 'rgba(30, 32, 38, 0.34)');
                frostGrad.addColorStop(0.24, 'rgba(26, 28, 34, 0.68)');
                frostGrad.addColorStop(0.5, 'rgba(22, 24, 30, 0.76)');
                frostGrad.addColorStop(0.76, 'rgba(26, 28, 34, 0.68)');
                frostGrad.addColorStop(1, 'rgba(30, 32, 38, 0.34)');

                ctx.fillStyle = frostGrad;
                drawRoundedRect(ctx, p.x, p.y, p.w, pillH, pillRadius);
                ctx.fill();

                ctx.strokeStyle = p.isUp
                  ? 'rgba(36, 196, 109, 0.16)'
                  : 'rgba(242, 82, 94, 0.16)';
                ctx.lineWidth = 0.9;
                ctx.stroke();

                ctx.globalAlpha = 0.92;
                ctx.fillStyle = '#F3F4F6';
                ctx.font = isCompactChart
                  ? '700 11.5px "Plus Jakarta Sans", "JetBrains Mono", sans-serif'
                  : '700 12.5px "Plus Jakarta Sans", "JetBrains Mono", sans-serif';
                ctx.textAlign = 'left';
                ctx.textBaseline = 'middle';
                ctx.fillText(p.label, p.x + pillPadL, p.y + pillH / 2 + 0.5);

                // Circular direction icon badge tucked inside right end
                const circleCx = p.x + p.w - pillPadR - circleR;
                const circleCy = p.y + pillH / 2;
                ctx.fillStyle = p.isUp ? 'rgba(36, 196, 109, 0.92)' : 'rgba(242, 82, 94, 0.92)';
                ctx.beginPath();
                ctx.arc(circleCx, circleCy, circleR, 0, Math.PI * 2);
                ctx.fill();

                // Crisp vector Up / Down arrow inside circle
                const dir = p.isUp ? 1 : -1;
                const arrowHalf = circleR * 0.43;
                const wing = circleR * 0.36;
                ctx.strokeStyle = p.isUp ? '#07140B' : '#FFFFFF';
                ctx.lineWidth = isCompactChart ? 1.85 : 2.1;
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                ctx.beginPath();
                ctx.moveTo(circleCx, circleCy + dir * arrowHalf);
                ctx.lineTo(circleCx, circleCy - dir * arrowHalf);
                ctx.moveTo(circleCx - wing, circleCy - dir * (arrowHalf - wing));
                ctx.lineTo(circleCx, circleCy - dir * arrowHalf);
                ctx.lineTo(circleCx + wing, circleCy - dir * (arrowHalf - wing));
                ctx.stroke();
                ctx.restore();
              }
            }

            // 9. Crosshair inside clipped plot
            const ch = crosshairRef.current;
            if (ch && ch.x < plotWidth && ch.y < height - bottomAxisHeight) {
              ctx.save();
              ctx.setLineDash([3, 3]);
              ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(ch.x, 0);
              ctx.lineTo(ch.x, height - bottomAxisHeight);
              ctx.moveTo(0, ch.y);
              ctx.lineTo(plotWidth, ch.y);
              ctx.stroke();
              ctx.restore();
            }

            ctx.restore(); // End clipped plot

            // 10. White Current-Price Pill in Y-axis column
            const priceText = livePrice.toFixed(curAsset.decimals);
            ctx.font = '700 11px "JetBrains Mono", monospace';
            const pricePillW = rightAxisWidth - 6;
            const pricePillX = plotWidth + 3;
            const clampedYLive = Math.max(
              topPadding,
              Math.min(topPadding + plotHeight, yLive)
            );

            ctx.fillStyle = '#FFFFFF';
            drawRoundedRect(ctx, pricePillX, clampedYLive - 12, pricePillW, 24, 12);
            ctx.fill();

            ctx.fillStyle = '#111215';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(priceText, pricePillX + pricePillW / 2, clampedYLive + 0.5);

            if (ch && ch.x < plotWidth && ch.y >= topPadding - 8 && ch.y < height - bottomAxisHeight) {
              const clampedHoverY = Math.max(
                topPadding,
                Math.min(height - bottomAxisHeight - 12, ch.y)
              );
              const hoverPrice =
                viewMaxPrice - ((clampedHoverY - topPadding) / plotHeight) * effectiveSpan;
              ctx.fillStyle = '#2E313A';
              drawRoundedRect(ctx, plotWidth + 3, clampedHoverY - 10, rightAxisWidth - 6, 20, 6);
              ctx.fill();
              ctx.fillStyle = '#E5E7EB';
              ctx.font = '500 10.5px "JetBrains Mono", monospace';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(
                hoverPrice.toFixed(curAsset.decimals),
                plotWidth + rightAxisWidth / 2,
                clampedHoverY
              );
            }

            ctx.restore();
          }
        }
      }

      scheduleNext();
    };

    const handleVisibility = () => {
      if (!document.hidden && !isPausedRef.current) {
        lastTs = performance.now();
        scheduleNext();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    scheduleNext();
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isPaused]);

  const updateCrosshair = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    const rightAxisWidth = rect.width < 500 ? 80 : 90;
    const plotWidth = Math.max(80, rect.width - rightAxisWidth);
    const futureSpacePx = Math.min(plotWidth * 0.34, Math.max(88, plotWidth * 0.28));
    const anchorLiveX = plotWidth - futureSpacePx;

    const v = viewRef.current;
    const { candles: curCandles } = dataRef.current;
    const distFromLive = (anchorLiveX - x) / v.stepPx;
    const idx = Math.round(curCandles.length - 1 - v.panCandles - distFromLive);
    const hovered = idx >= 0 && idx < curCandles.length ? curCandles[idx] : undefined;

    crosshairRef.current = { x, y, candle: hovered };

    const nextTime = hovered ? hovered.time : null;
    if (nextTime !== prevHoveredTimeRef.current) {
      prevHoveredTimeRef.current = nextTime;
      setHoverOHLC(hovered ?? null);
    }
  }, []);

  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'touch') return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startPanX: viewRef.current.targetPanCandles,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }, []);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (e.pointerType === 'touch') return;
      updateCrosshair(e.clientX, e.clientY);

      if (!dragRef.current.active) return;

      const v = viewRef.current;
      const dx = e.clientX - dragRef.current.startX;
      const shiftCandles = dx / v.stepPx;
      const nextPan = clampPan(
        dragRef.current.startPanX + shiftCandles,
        v.stepPx,
        dataRef.current.candles.length
      );

      v.targetPanCandles = nextPan;
      v.panCandles = nextPan;
      setPannedBackSafe(nextPan > 1.5);
    },
    [clampPan, setPannedBackSafe, updateCrosshair]
  );

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current.active = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  }, []);

  const handlePointerLeave = useCallback(() => {
    dragRef.current.active = false;
    crosshairRef.current = null;
    if (prevHoveredTimeRef.current !== null) {
      prevHoveredTimeRef.current = null;
      setHoverOHLC(null);
    }
  }, []);

  const handleTouchStart = useCallback(
    (e: React.TouchEvent<HTMLCanvasElement>) => {
      const v = viewRef.current;
      if (e.touches.length === 1) {
        const t = e.touches[0];
        pinchRef.current.active = false;
        dragRef.current = {
          active: true,
          startX: t.clientX,
          startPanX: v.targetPanCandles,
        };
        updateCrosshair(t.clientX, t.clientY);
      } else if (e.touches.length === 2) {
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
        dragRef.current.active = false;
        pinchRef.current = {
          active: true,
          initialDist: Math.max(10, dist),
          initialStep: v.targetStepPx,
        };
      }
    },
    [updateCrosshair]
  );

  const handleTouchMove = useCallback(
    (e: React.TouchEvent<HTMLCanvasElement>) => {
      const v = viewRef.current;
      if (e.touches.length === 2 && pinchRef.current.active) {
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
        const scale = dist / pinchRef.current.initialDist;
        const nextStep = Math.min(44, Math.max(6, pinchRef.current.initialStep * scale));
        v.targetStepPx = nextStep;
        v.stepPx = nextStep;
        v.targetPanCandles = clampPan(v.targetPanCandles, nextStep, dataRef.current.candles.length);
        v.panCandles = v.targetPanCandles;
        return;
      }

      if (e.touches.length === 1 && dragRef.current.active) {
        const t = e.touches[0];
        const dx = t.clientX - dragRef.current.startX;
        const shiftCandles = dx / v.stepPx;
        const nextPan = clampPan(
          dragRef.current.startPanX + shiftCandles,
          v.stepPx,
          dataRef.current.candles.length
        );
        v.targetPanCandles = nextPan;
        v.panCandles = nextPan;
        setPannedBackSafe(nextPan > 1.5);
        updateCrosshair(t.clientX, t.clientY);
      }
    },
    [clampPan, setPannedBackSafe, updateCrosshair]
  );

  const handleTouchEnd = useCallback(() => {
    dragRef.current.active = false;
    pinchRef.current.active = false;
  }, []);

  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLCanvasElement>) => {
      const v = viewRef.current;
      const zoomFactor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
      const nextStep = Math.min(44, Math.max(6, v.targetStepPx * zoomFactor));
      v.targetStepPx = nextStep;
      v.targetPanCandles = clampPan(v.targetPanCandles, nextStep, dataRef.current.candles.length);
    },
    [clampPan]
  );

  const rsi = useMemo(() => computeRSI(candles, 14), [candles]);
  const bullPercent = Math.round(Math.min(88, Math.max(12, rsi)));
  const bearPercent = 100 - bullPercent;

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full select-none overflow-hidden bg-[#121315]"
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onDoubleClick={resetToLive}
        onWheel={handleWheel}
        className="w-full h-full block cursor-crosshair touch-none"
      />

      {/* Top-left Asset Selector Chip */}
      <div className="absolute top-2.5 left-3 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenAssetPicker}
          className="h-9 px-2.5 rounded-xl bg-[#222429]/95 hover:bg-[#2A2D34] flex items-center gap-2 transition-colors shadow-lg cursor-pointer"
        >
          <AssetIcon iconType={asset.iconType} className="w-5.5 h-5.5" />
          <span className="text-[13px] font-semibold text-[#F1F3F5] whitespace-nowrap">
            {asset.name}
          </span>
          <span className="text-[#6B7280] text-xs" aria-hidden="true">
            •
          </span>
          <span className="text-[13px] font-bold text-[#2AD365] tabular-nums whitespace-nowrap">
            {asset.payout}%
          </span>
          <ChevronDown className="w-3.5 h-3.5 text-[#8A8F9A]" />
        </button>

        {hoverOHLC && (
          <div className="hidden sm:flex items-center gap-2.5 px-2.5 h-8 rounded-lg bg-[#1A1B1F]/95 text-[11px] font-mono-num text-[#9CA3AF]">
            <span className="text-[#D1D5DB] font-semibold">
              {formatCandleTimestamp(hoverOHLC.time, timeframe, true)}
            </span>
            <span className="text-[#4B5563]">|</span>
            <span>O {hoverOHLC.open.toFixed(asset.decimals)}</span>
            <span>H {hoverOHLC.high.toFixed(asset.decimals)}</span>
            <span>L {hoverOHLC.low.toFixed(asset.decimals)}</span>
            <span
              className={
                hoverOHLC.close >= hoverOHLC.open ? 'text-[#24C46D]' : 'text-[#F2525E]'
              }
            >
              C {hoverOHLC.close.toFixed(asset.decimals)}
            </span>
          </div>
        )}
      </div>

      {/* Top-right Chart Toolbar: Signals | Indicators | Timeframe */}
      <div className="absolute top-2.5 right-3 z-20 flex items-center bg-[#222429]/95 rounded-xl shadow-lg">
        <button
          type="button"
          onClick={onToggleSignals}
          title="Live Technical Signals"
          aria-label="Live Technical Signals"
          className={`h-9 px-2.5 flex items-center justify-center rounded-l-xl transition-colors cursor-pointer ${
            showSignals ? 'text-[#2AD365] bg-[#2AD365]/10' : 'text-[#E5E7EB] hover:bg-[#2C2F36]'
          }`}
        >
          <Radio className="w-[17px] h-[17px]" />
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setIsIndMenuOpen((v) => !v);
              setIsTfMenuOpen(false);
            }}
            title="Chart Indicators"
            aria-label="Chart Indicators"
            className={`h-9 px-2.5 flex items-center justify-center transition-colors cursor-pointer ${
              activeIndicators.length > 0
                ? 'text-[#38BDF8] bg-[#38BDF8]/10'
                : 'text-[#E5E7EB] hover:bg-[#2C2F36]'
            }`}
          >
            <Compass className="w-[17px] h-[17px]" />
          </button>

          {isIndMenuOpen && (
            <div className="absolute right-0 mt-1.5 w-48 rounded-xl bg-[#1D1F24] shadow-2xl p-1.5 z-30">
              <div className="px-2.5 py-1 text-[11px] font-semibold text-[#8A8F9A]">
                Indicators
              </div>
              {(
                [
                  { id: 'sma', label: 'SMA (14)', color: 'bg-[#F59E0B]' },
                  { id: 'ema', label: 'EMA (9)', color: 'bg-[#38BDF8]' },
                  { id: 'bollinger', label: 'Bollinger (20, 2)', color: 'bg-[#8B5CF6]' },
                ] as const
              ).map((item) => {
                const active = activeIndicators.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onToggleIndicator(item.id)}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#2A2D35] text-white'
                        : 'text-[#B5BAC4] hover:bg-[#24272E]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${item.color}`} />
                      {item.label}
                    </span>
                    <span className="text-[11px] text-[#2AD365] font-semibold">
                      {active ? 'ON' : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setIsTfMenuOpen((v) => !v);
              setIsIndMenuOpen(false);
            }}
            className="h-9 px-3 flex items-center justify-center text-[12.5px] font-bold text-[#F1F3F5] hover:bg-[#2C2F36] rounded-r-xl transition-colors cursor-pointer font-mono-num"
          >
            {timeframe}
          </button>

          {isTfMenuOpen && (
            <div className="absolute right-0 mt-1.5 w-28 rounded-xl bg-[#1D1F24] shadow-2xl p-1.5 z-30 grid grid-cols-2 gap-1">
              {TIMEFRAMES.map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => {
                    onSelectTimeframe(tf);
                    setIsTfMenuOpen(false);
                  }}
                  className={`py-1.5 rounded-lg text-xs font-mono-num font-semibold transition-colors cursor-pointer ${
                    timeframe === tf
                      ? 'bg-[#2AD365] text-[#07140B]'
                      : 'text-[#D1D5DB] hover:bg-[#2A2D35]'
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Live Signals Sentiment HUD */}
      {showSignals && (
        <div className="absolute top-13 right-3 z-20 w-48 rounded-xl bg-[#1B1D22]/95 p-2.5 shadow-xl">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#D1D5DB] mb-1.5">
            <span>RSI Sentiment</span>
            <span className="font-mono-num text-white">
              {bullPercent >= 50 ? 'BUY BIAS' : 'SELL BIAS'}
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-[#F2525E] overflow-hidden flex">
            <div
              className="h-full bg-[#24C46D] transition-all duration-300"
              style={{ width: `${bullPercent}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono-num mt-1">
            <span className="text-[#24C46D]">Up {bullPercent}%</span>
            <span className="text-[#F2525E]">Down {bearPercent}%</span>
          </div>
        </div>
      )}

      {/* Bottom-center Zoom Controls [ BG ] [ - | + ] */}
      <div
        className={`absolute ${
          floatingDockOpen ? 'bottom-7 lg:bottom-[76px]' : 'bottom-6'
        } left-1/2 -translate-x-1/2 z-20 flex items-center gap-2`}
      >
        <button
          ref={bgToggleBtnRef}
          type="button"
          onClick={() => {
            setIsChartBgModalOpen((v) => !v);
            setIsIndMenuOpen(false);
            setIsTfMenuOpen(false);
          }}
          title="Chart Background"
          aria-label="Chart Background"
          aria-expanded={isChartBgModalOpen}
          className={`h-8.5 px-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-lg cursor-pointer transition-colors ${
            isChartBgModalOpen
              ? 'bg-[#2AD365] text-[#07140B]'
              : 'bg-[#23252B]/95 text-[#D1D5DB] hover:text-white hover:bg-[#2D3038]'
          }`}
        >
          <Palette className="w-3.5 h-3.5" />
          <span>BG</span>
        </button>

        <div className="flex items-center bg-[#23252B]/95 rounded-xl shadow-lg">
          <button
            type="button"
            onClick={() => handleZoomButton(0.8)}
            aria-label="Zoom out chart"
            className="w-10 h-8.5 flex items-center justify-center text-[#D1D5DB] hover:text-white hover:bg-[#2D3038] rounded-l-xl transition-colors cursor-pointer"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleZoomButton(1.25)}
            aria-label="Zoom in chart"
            className="w-10 h-8.5 flex items-center justify-center text-[#D1D5DB] hover:text-white hover:bg-[#2D3038] rounded-r-xl transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {isPannedBack && (
          <button
            type="button"
            onClick={resetToLive}
            className="h-8.5 px-2.5 rounded-xl bg-[#23252B]/95 text-xs font-semibold text-white hover:bg-[#2E3139] flex items-center gap-1.5 shadow-lg cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#2AD365]" />
            Live
          </button>
        )}
      </div>

      {/* CHART BG Selector Modal (exact 15 themes from screenshot) */}
      {isChartBgModalOpen && (
        <div
          ref={bgModalRef}
          className={`absolute ${
            floatingDockOpen ? 'bottom-18 lg:bottom-[120px]' : 'bottom-16'
          } left-1/2 -translate-x-1/2 z-40 w-[440px] max-w-[calc(100%-20px)] max-h-[calc(100%-24px)] overflow-y-auto rounded-2xl bg-[#1C1E22] border border-white/10 shadow-2xl p-4`}
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-[13px] font-extrabold uppercase tracking-wider text-white">
              CHART BG
            </span>
            <button
              type="button"
              onClick={() => setIsChartBgModalOpen(false)}
              aria-label="Close chart background selector"
              className="w-6 h-6 rounded-lg text-[#9CA3AF] hover:text-white hover:bg-white/10 flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {CHART_BG_THEMES.map((theme) => {
              const isSelected = chartBgTheme === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => handleSelectChartBgTheme(theme.id)}
                  title={theme.name}
                  aria-label={theme.name}
                  aria-pressed={isSelected}
                  style={{ backgroundColor: theme.baseHex, ...(theme.previewStyle || {}) }}
                  className={`relative aspect-[16/10] rounded-lg overflow-hidden cursor-pointer transition-all ${
                    isSelected
                      ? 'border-2 border-[#22C55E] ring-1 ring-[#22C55E]/50 shadow-[0_0_12px_rgba(34,197,94,0.3)]'
                      : 'border border-white/10 hover:border-white/35 opacity-90 hover:opacity-100'
                  }`}
                >
                  {theme.imageUrl && (
                    <img
                      src={theme.imageUrl}
                      alt={theme.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover block"
                    />
                  )}

                  {theme.isHex && (
                    <svg
                      viewBox="0 0 120 75"
                      className="w-full h-full block"
                      preserveAspectRatio="xMidYMid slice"
                    >
                      <defs>
                        <pattern
                          id="chartBgHexThumb"
                          width="28"
                          height="48.5"
                          patternUnits="userSpaceOnUse"
                        >
                          <path
                            d="M14 0 L28 8.08 L28 24.25 L14 32.33 L0 24.25 L0 8.08 Z M14 32.33 L14 48.5 M28 24.25 L42 32.33 M0 24.25 L-14 32.33"
                            fill="none"
                            stroke="rgba(88, 114, 152, 0.42)"
                            strokeWidth="1.2"
                          />
                        </pattern>
                      </defs>
                      <rect width="120" height="75" fill="url(#chartBgHexThumb)" />
                    </svg>
                  )}

                  {theme.isBevel && (
                    <div className="absolute inset-0 pointer-events-none flex justify-center">
                      <div className="w-[82%] h-[28%] bg-[#13161B] rounded-b-lg shadow-[0_3px_8px_rgba(0,0,0,0.7)] border-b border-white/5" />
                    </div>
                  )}

                  {isSelected && (
                    <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                      <Check className="w-5 h-5 text-white stroke-[3] drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export const CandlestickChart = React.memo(CandlestickChartInner);
