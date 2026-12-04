import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActiveTrade,
  TradingAsset,
  TradingMode,
} from '../types/trading';
import { AssetIcon } from './Icons';
import { areModalPropsEqual } from '../utils/memoModal';
import {
  X,
  Search,
  Shield,
  TrendingUp,
  TrendingDown,
  ArrowUpRight,
  ArrowDownLeft,
  HelpCircle,
  Clock,
  ChevronDown,
  ChevronUp,
  Star,
  Info,
  ArrowLeft,
} from 'lucide-react';

const FAVORITE_ASSETS_STORAGE_KEY = 'altrix_favorite_otc_assets_v1';

type AssetSortKey = 'profitability_desc' | 'profitability_asc' | 'name_asc' | 'name_desc';
type MinProfitFilter = 0 | 80 | 85 | 90;

/* ---------------- Asset Picker Modal ---------------- */
interface AssetPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  assets: TradingAsset[];
  selectedAssetId: string;
  onSelectAsset: (asset: TradingAsset) => void;
  currentMode: TradingMode;
  currentPrices?: Record<string, number>;
}

const AssetPickerModalInner: React.FC<AssetPickerModalProps> = ({
  isOpen,
  onClose,
  assets,
  selectedAssetId,
  onSelectAsset,
  currentPrices,
}) => {
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<AssetSortKey>('profitability_desc');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [minProfit, setMinProfit] = useState<MinProfitFilter>(0);
  const [openMenu, setOpenMenu] = useState<'sort' | 'profit' | null>(null);
  const [infoAsset, setInfoAsset] = useState<TradingAsset | null>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(FAVORITE_ASSETS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.filter((x) => typeof x === 'string');
      }
    } catch {
      // ignore storage errors
    }
    return ['aud-chf-otc'];
  });

  const listRef = useRef<HTMLDivElement | null>(null);
  const filterBarRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITE_ASSETS_STORAGE_KEY, JSON.stringify(favoriteIds));
    } catch {
      // ignore
    }
  }, [favoriteIds]);

  useEffect(() => {
    if (!isOpen) {
      setOpenMenu(null);
      setInfoAsset(null);
      return;
    }
    const handlePointerDown = (e: PointerEvent) => {
      if (filterBarRef.current && !filterBarRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (openMenu) setOpenMenu(null);
        else if (infoAsset) setInfoAsset(null);
        else onClose();
      }
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, openMenu, infoAsset, onClose]);

  const toggleFavorite = (assetId: string) => {
    setFavoriteIds((prev) =>
      prev.includes(assetId) ? prev.filter((id) => id !== assetId) : [...prev, assetId]
    );
  };

  const filteredAndSorted = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matched = assets.filter((a) => {
      if (onlyFavorites && !favoriteIds.includes(a.id)) return false;
      if (minProfit > 0 && (a.enabled === false || a.payout < minProfit)) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.symbol.toLowerCase().includes(q) ||
        a.id.toLowerCase().includes(q)
      );
    });

    return [...matched].sort((a, b) => {
      if (sortBy === 'profitability_desc') {
        if (b.payout !== a.payout) return b.payout - a.payout;
        return a.name.localeCompare(b.name);
      }
      if (sortBy === 'profitability_asc') {
        if (a.payout !== b.payout) return a.payout - b.payout;
        return a.name.localeCompare(b.name);
      }
      if (sortBy === 'name_desc') {
        return b.name.localeCompare(a.name);
      }
      return a.name.localeCompare(b.name);
    });
  }, [assets, query, onlyFavorites, favoriteIds, minProfit, sortBy]);

  if (!isOpen) return null;

  const sortLabel =
    sortBy === 'name_asc'
      ? 'Name A–Z'
      : sortBy === 'name_desc'
      ? 'Name Z–A'
      : sortBy === 'profitability_asc'
      ? 'Lowest payout'
      : 'Profitability';

  const profitLabel = minProfit === 0 ? 'Any profitability' : `${minProfit}%+`;

  const handleListScroll = () => {
    if (!listRef.current) return;
    setShowScrollTop(listRef.current.scrollTop > 28);
  };

  const scrollListToTop = () => {
    listRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/80 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full sm:max-w-[520px] h-[92vh] sm:h-[82vh] max-h-[820px] bg-[#141518] border border-[#24262D] rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Top Header */}
        <div className="px-4 pt-4 pb-3 flex items-center justify-between shrink-0 bg-[#141518]">
          {infoAsset ? (
            <button
              type="button"
              onClick={() => setInfoAsset(null)}
              className="inline-flex items-center gap-2 text-base font-bold text-white hover:text-[#00E82A] transition-colors cursor-pointer min-h-[40px]"
            >
              <ArrowLeft className="w-5 h-5" />
              <span>Asset details</span>
            </button>
          ) : (
            <h2 className="text-[22px] font-bold tracking-tight text-white">Assets</h2>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Assets"
            className="w-10 h-10 rounded-xl text-[#D1D5DB] hover:text-white hover:bg-[#22242A] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {infoAsset ? (
          /* ================= ASSET DETAILS SUB-VIEW ================= */
          <div className="flex-1 overflow-y-auto px-4 pb-6 pt-1 space-y-4">
            <div className="p-4 rounded-2xl bg-[#1B1D22] border border-[#272A33] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <AssetIcon iconType={infoAsset.iconType} className="w-10 h-10" />
                <div className="min-w-0">
                  <div className="text-base font-bold text-white truncate">{infoAsset.name}</div>
                  <div className="text-xs text-[#8A8F9A] mt-0.5">
                    {infoAsset.symbol} · OTC 24/7 Market
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div
                  className={`text-lg font-bold font-mono-num tabular-nums ${
                    infoAsset.enabled === false ? 'text-[#FF5A65]' : 'text-[#00E82A]'
                  }`}
                >
                  {infoAsset.enabled === false ? 'Locked' : `${infoAsset.payout}%`}
                </div>
                <div className="text-[11px] text-[#8A8F9A]">Profitability</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3.5 rounded-xl bg-[#1A1C21] border border-[#262932]">
                <div className="text-[11px] text-[#8A8F9A]">Live Market Quote</div>
                <div className="text-sm font-bold text-white font-mono-num tabular-nums mt-1">
                  {(currentPrices?.[infoAsset.id] ?? infoAsset.basePrice).toFixed(infoAsset.decimals)}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#1A1C21] border border-[#262932]">
                <div className="text-[11px] text-[#8A8F9A]">24h Change</div>
                <div
                  className={`text-sm font-bold font-mono-num tabular-nums mt-1 ${
                    infoAsset.change24h >= 0 ? 'text-[#00E82A]' : 'text-[#FF5A65]'
                  }`}
                >
                  {infoAsset.change24h >= 0 ? '+' : ''}
                  {infoAsset.change24h.toFixed(2)}%
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#1A1C21] border border-[#262932]">
                <div className="text-[11px] text-[#8A8F9A]">Trading Schedule</div>
                <div className="text-sm font-semibold text-white mt-1">24/7 OTC</div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#1A1C21] border border-[#262932]">
                <div className="text-[11px] text-[#8A8F9A]">Execution Mode</div>
                <div className="text-sm font-semibold text-white mt-1">Fixed Time</div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => toggleFavorite(infoAsset.id)}
                className={`h-11 px-4 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  favoriteIds.includes(infoAsset.id)
                    ? 'bg-[#252218] border-[#FBBF24]/50 text-[#FBBF24]'
                    : 'bg-[#1D1F25] border-[#2E313B] text-[#D1D5DB] hover:text-white'
                }`}
              >
                <Star
                  className="w-4 h-4"
                  fill={favoriteIds.includes(infoAsset.id) ? 'currentColor' : 'none'}
                />
                <span>{favoriteIds.includes(infoAsset.id) ? 'Favorited' : 'Add to Favorites'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onSelectAsset(infoAsset);
                  onClose();
                }}
                className="flex-1 h-11 rounded-xl bg-[#00E82A] hover:bg-[#00D226] text-[#071409] font-bold text-sm cursor-pointer transition-colors"
              >
                Open {infoAsset.name}
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Search Bar + Filter Controls */}
            <div ref={filterBarRef} className="px-4 pb-3 space-y-3 shrink-0 bg-[#141518]">
              <div className="flex items-center gap-2 bg-[#232428] border border-[#2F3138] focus-within:border-[#434753] rounded-xl px-3.5 h-11 transition-colors">
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search"
                  aria-label="Search OTC assets"
                  className="flex-1 bg-transparent text-[15px] text-white placeholder-[#7C828E] focus:outline-none min-w-0"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Clear search"
                    className="w-7 h-7 rounded-lg text-[#8A8F9A] hover:text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                ) : (
                  <Search className="w-5 h-5 text-[#D1D5DB] shrink-0" />
                )}
              </div>

              {/* Filter Toolbar Row matching screenshot */}
              <div className="relative flex items-center gap-2">
                {/* Sort Control */}
                <button
                  type="button"
                  onClick={() => setOpenMenu((m) => (m === 'sort' ? null : 'sort'))}
                  className={`h-9 px-3 rounded-xl border text-[13px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    openMenu === 'sort' || sortBy !== 'profitability_desc'
                      ? 'bg-[#262830] border-[#454956] text-white'
                      : 'bg-[#1C1D21] border-[#34363E] text-[#E5E7EB] hover:bg-[#23252B]'
                  }`}
                >
                  <svg width="14" height="12" viewBox="0 0 14 12" className="text-[#9CA3AF]" aria-hidden="true">
                    <path d="M1 2 H13 M3 6 H11 M5 10 H9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                  <span>{sortLabel}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#9CA3AF]" />
                </button>

                <span className="w-px h-5 bg-[#2A2C33] shrink-0" aria-hidden="true" />

                {/* Favorites Toggle */}
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    setOnlyFavorites((v) => !v);
                  }}
                  className={`h-9 px-3.5 rounded-xl border text-[13px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    onlyFavorites
                      ? 'bg-[#26241B] border-[#FBBF24]/60 text-[#FBBF24]'
                      : 'bg-[#1C1D21] border-[#34363E] text-[#E5E7EB] hover:bg-[#23252B]'
                  }`}
                >
                  <span>Favorites</span>
                </button>

                {/* Any Profitability Dropdown Trigger */}
                <button
                  type="button"
                  onClick={() => setOpenMenu((m) => (m === 'profit' ? null : 'profit'))}
                  className={`h-9 px-3 rounded-xl border text-[13px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    openMenu === 'profit' || minProfit > 0
                      ? 'bg-[#19281D] border-[#00E82A]/50 text-[#00E82A]'
                      : 'bg-[#1C1D21] border-[#34363E] text-[#E5E7EB] hover:bg-[#23252B]'
                  }`}
                >
                  <span>{profitLabel}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#9CA3AF]" />
                </button>

                {/* Sort Popover */}
                {openMenu === 'sort' && (
                  <div className="absolute left-0 top-11 z-30 w-52 rounded-xl bg-[#1F2127] border border-[#323540] shadow-2xl py-1 overflow-hidden">
                    {(
                      [
                        ['profitability_desc', 'Profitability (High → Low)'],
                        ['profitability_asc', 'Profitability (Low → High)'],
                        ['name_asc', 'Name (A → Z)'],
                        ['name_desc', 'Name (Z → A)'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setSortBy(key);
                          setOpenMenu(null);
                        }}
                        className={`w-full px-3.5 py-2.5 text-left text-xs font-medium flex items-center justify-between cursor-pointer ${
                          sortBy === key
                            ? 'bg-[#2A2D36] text-[#00E82A]'
                            : 'text-[#D1D5DB] hover:bg-[#262932] hover:text-white'
                        }`}
                      >
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Minimum Profitability Popover */}
                {openMenu === 'profit' && (
                  <div className="absolute right-0 top-11 z-30 w-48 rounded-xl bg-[#1F2127] border border-[#323540] shadow-2xl py-1 overflow-hidden">
                    {(
                      [
                        [0, 'Any profitability'],
                        [80, '80% and higher'],
                        [85, '85% and higher'],
                        [90, '90% and higher'],
                      ] as const
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => {
                          setMinProfit(val);
                          setOpenMenu(null);
                        }}
                        className={`w-full px-3.5 py-2.5 text-left text-xs font-medium flex items-center justify-between cursor-pointer ${
                          minProfit === val
                            ? 'bg-[#2A2D36] text-[#00E82A]'
                            : 'text-[#D1D5DB] hover:bg-[#262932] hover:text-white'
                        }`}
                      >
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Scrollable OTC Assets List */}
            <div
              ref={listRef}
              onScroll={handleListScroll}
              className="flex-1 overflow-y-auto bg-[#141518] pb-6"
            >
              {filteredAndSorted.length === 0 ? (
                <div className="py-14 px-6 text-center space-y-3">
                  <div className="w-11 h-11 rounded-2xl bg-[#1E2026] border border-[#2B2E36] flex items-center justify-center mx-auto text-[#6B7280]">
                    <Search className="w-5 h-5" />
                  </div>
                  <div className="text-sm font-semibold text-white">No OTC assets match</div>
                  <p className="text-xs text-[#8A8F9A]">
                    {onlyFavorites
                      ? 'Tap the star icon on any OTC asset to add it to Favorites.'
                      : 'Try clearing your search or profitability filter.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setOnlyFavorites(false);
                      setMinProfit(0);
                    }}
                    className="h-9 px-4 rounded-xl bg-[#23252C] hover:bg-[#2C2F38] text-xs font-semibold text-white cursor-pointer"
                  >
                    Show all OTC assets
                  </button>
                </div>
              ) : (
                filteredAndSorted.map((a) => {
                  const isSelected = a.id === selectedAssetId;
                  const isFav = favoriteIds.includes(a.id);

                  return (
                    <div
                      key={a.id}
                      className={`group flex items-center justify-between gap-2 px-4 min-h-[54px] transition-colors ${
                        isSelected
                          ? 'bg-[#24262A]'
                          : 'hover:bg-[#1E2025]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectAsset(a);
                          onClose();
                        }}
                        className="flex-1 min-w-0 py-2.5 flex items-center gap-3.5 text-left cursor-pointer"
                      >
                        <AssetIcon iconType={a.iconType} className="w-7 h-7" />
                        <span className="text-[15.5px] font-medium text-[#F3F4F6] truncate tracking-[-0.01em]">
                          {a.name}
                        </span>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`text-[15px] font-medium font-mono-num tabular-nums mr-1 ${
                            a.enabled === false ? 'text-[#FF5A65]' : 'text-[#00E82A]'
                          }`}
                        >
                          {a.enabled === false ? 'Locked' : `${a.payout}%`}
                        </span>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFavorite(a.id);
                          }}
                          aria-label={
                            isFav ? `Remove ${a.name} from favorites` : `Add ${a.name} to favorites`
                          }
                          className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                            isFav
                              ? 'text-[#FBBF24] hover:bg-[#2B2D35]'
                              : 'text-[#6B7280] hover:text-[#D1D5DB] hover:bg-[#2B2D35]'
                          }`}
                        >
                          <Star className="w-4 h-4" fill={isFav ? 'currentColor' : 'none'} />
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setInfoAsset(a);
                          }}
                          aria-label={`${a.name} asset details`}
                          className="w-9 h-9 rounded-lg text-[#9CA3AF] hover:text-white hover:bg-[#2B2D35] flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Info className="w-[18px] h-[18px]" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Bottom-right Scroll-to-Top Floating Button */}
            {showScrollTop && (
              <button
                type="button"
                onClick={scrollListToTop}
                aria-label="Scroll to top"
                className="absolute bottom-4 right-4 z-20 w-10 h-10 rounded-xl bg-[#2A2C32] hover:bg-[#353841] border border-[#3A3D47] text-white shadow-xl flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronUp className="w-5 h-5" />
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export const AssetPickerModal = React.memo(AssetPickerModalInner, areModalPropsEqual);

/* ---------------- Trades History Panel ---------------- */
interface TradesPanelProps {
  trades: ActiveTrade[];
  currentPrices: Record<string, number>;
  currency?: string;
  variant?: 'compact' | 'expanded';
  onBackToChart?: () => void;
}

const TradesPanelInner: React.FC<TradesPanelProps> = ({
  trades,
  currentPrices,
  currency = 'BDT',
  variant = 'compact',
  onBackToChart,
}) => {
  const [filter, setFilter] = useState<'all' | 'open' | 'history'>('all');

  const { openTrades, closedTrades, winRate, netProfit, visibleTrades } = useMemo(() => {
    const open: ActiveTrade[] = [];
    const closed: ActiveTrade[] = [];
    let won = 0;
    let net = 0;

    for (let i = 0; i < trades.length; i++) {
      const t = trades[i];
      if (t.status === 'open') {
        open.push(t);
      } else {
        closed.push(t);
        if (t.status === 'won') {
          won++;
          net += t.profit;
        } else if (t.status === 'lost') {
          net -= t.amount;
        }
      }
    }

    const rate = closed.length > 0 ? Math.round((won / closed.length) * 100) : 0;
    const visible = filter === 'open' ? open : filter === 'history' ? closed : trades;
    return {
      openTrades: open,
      closedTrades: closed,
      winRate: rate,
      netProfit: net,
      visibleTrades: visible,
    };
  }, [trades, filter]);

  if (variant === 'expanded') {
    return (
      <div className="flex flex-col h-full bg-[#15161A] text-[#F1F3F5]">
        {/* Top Bar */}
        <div className="px-3.5 py-3 border-b border-[#23252C] bg-[#16171B] flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-white truncate">Trades &amp; History</h2>
            <p className="text-[11px] text-[#8A8F9A] truncate">
              Open &amp; completed positions
            </p>
          </div>

          {onBackToChart && (
            <button
              type="button"
              onClick={onBackToChart}
              aria-label="Close Trades & History"
              className="w-8 h-8 rounded-lg bg-[#22242C] hover:bg-[#2B2E38] text-[#D1D5DB] hover:text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-3 gap-2 px-3.5 py-2.5 border-b border-[#23252C] bg-[#141518] shrink-0">
          <div className="px-2.5 py-2 rounded-xl bg-[#1A1B21] border border-[#252730]">
            <div className="text-[10px] text-[#8A8F9A]">Open</div>
            <div className="text-sm font-bold text-white font-mono-num mt-0.5">
              {openTrades.length}
            </div>
          </div>
          <div className="px-2.5 py-2 rounded-xl bg-[#1A1B21] border border-[#252730]">
            <div className="text-[10px] text-[#8A8F9A]">Win Rate</div>
            <div className="text-sm font-bold text-[#2AD365] font-mono-num mt-0.5">
              {winRate}%
            </div>
          </div>
          <div className="px-2.5 py-2 rounded-xl bg-[#1A1B21] border border-[#252730] min-w-0">
            <div className="text-[10px] text-[#8A8F9A]">Net P&amp;L</div>
            <div
              className={`text-xs font-bold font-mono-num mt-1 truncate ${
                netProfit > 0
                  ? 'text-[#2AD365]'
                  : netProfit < 0
                  ? 'text-[#FF5A65]'
                  : 'text-white'
              }`}
            >
              {netProfit >= 0 ? '+' : '-'}
              {currency} {Math.abs(netProfit).toFixed(0)}
            </div>
          </div>
        </div>

        {/* Filter Segmented Control */}
        <div className="px-3.5 pt-2.5 pb-1.5 shrink-0">
          <div className="grid grid-cols-3 bg-[#101114] border border-[#252730] rounded-xl p-0.5 text-[11px] font-semibold">
            {(['all', 'open', 'history'] as const).map((key) => {
              const label =
                key === 'all'
                  ? `All (${trades.length})`
                  : key === 'open'
                  ? `Open (${openTrades.length})`
                  : `History (${closedTrades.length})`;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`py-1.5 rounded-lg transition-colors cursor-pointer truncate px-1 ${
                    filter === key
                      ? 'bg-[#252730] text-white'
                      : 'text-[#8A8F9A] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Vertical Trade List */}
        <div className="flex-1 overflow-y-auto px-3.5 py-2 space-y-2">
          {visibleTrades.length === 0 ? (
            <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center space-y-2 px-3">
              <div className="w-11 h-11 rounded-2xl bg-[#1A1C22] border border-[#272A33] flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-[#4B5160]" />
              </div>
              <p className="text-xs font-bold text-[#D1D5DB]">
                {filter === 'open'
                  ? 'No active open trades'
                  : filter === 'history'
                  ? 'No completed history yet'
                  : 'No trades placed yet'}
              </p>
              <p className="text-[11px] text-[#7C828E] leading-relaxed">
                Set amount &amp; duration on the right sidebar and place an Up or Down trade.
              </p>
            </div>
          ) : (
            visibleTrades.map((t) => {
              const liveP = currentPrices[t.assetId] ?? t.entryPrice;
              const isOpen = t.status === 'open';
              const isWinningNow =
                t.direction === 'up' ? liveP > t.entryPrice : liveP < t.entryPrice;
              const secLeft = Math.max(0, Math.ceil((t.expiresAt - Date.now()) / 1000));
              const timeStr = new Date(t.openedAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              });

              return (
                <div
                  key={t.id}
                  className="p-2.5 rounded-xl bg-[#111215] border border-[#24262E] hover:border-[#30333E] flex items-center justify-between gap-2.5 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        t.direction === 'up'
                          ? 'bg-[#2AD365]/15 text-[#2AD365]'
                          : 'bg-[#FF5A65]/15 text-[#FF5A65]'
                      }`}
                    >
                      {t.direction === 'up' ? (
                        <ArrowUpRight className="w-4 h-4" />
                      ) : (
                        <ArrowDownLeft className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1">
                        <span className="text-xs font-bold text-white truncate">
                          {t.assetName}
                        </span>
                        {t.riskFree && (
                          <Shield className="w-3 h-3 text-[#38BDF8] shrink-0" />
                        )}
                      </div>
                      <div className="text-[10.5px] text-[#8A8F9A] font-mono-num flex items-center gap-1.5 mt-0.5 truncate">
                        <span>
                          {currency} {t.amount.toLocaleString()} · {t.durationLabel}
                        </span>
                        <span className="text-[#5C616E]">•</span>
                        <span className="inline-flex items-center gap-0.5 text-[#7C828E]">
                          <Clock className="w-2.5 h-2.5" />
                          {timeStr}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0 font-mono-num">
                    {isOpen ? (
                      <>
                        <div
                          className={`text-xs font-bold ${
                            isWinningNow ? 'text-[#2AD365]' : 'text-[#FF5A65]'
                          }`}
                        >
                          {isWinningNow
                            ? `+${currency} ${((t.amount * t.payoutPercent) / 100).toFixed(2)}`
                            : `-${currency} ${t.amount.toFixed(2)}`}
                        </div>
                        <div className="text-[10px] text-[#9CA3AF]">Active · {secLeft}s</div>
                      </>
                    ) : (
                      <>
                        <div
                          className={`text-xs font-bold ${
                            t.status === 'won'
                              ? 'text-[#2AD365]'
                              : t.status === 'refunded'
                              ? 'text-[#38BDF8]'
                              : 'text-[#FF5A65]'
                          }`}
                        >
                          {t.status === 'won'
                            ? `+${currency} ${t.profit.toFixed(2)}`
                            : t.status === 'refunded'
                            ? 'Refunded'
                            : `-${currency} ${t.amount.toFixed(2)}`}
                        </div>
                        <div className="text-[9.5px] uppercase tracking-wide text-[#7C828E]">
                          {t.status}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-[#15161A] text-[#F1F3F5]">
      <div className="px-2.5 py-2 flex items-center justify-between gap-1.5">
        <div className="min-w-0">
          <h3 className="text-[11.5px] font-bold text-white truncate">Trades &amp; Positions</h3>
          <p className="text-[10px] text-[#8A8F9A] truncate">
            Open: {openTrades.length} · Closed: {closedTrades.length}
          </p>
        </div>
        <div className="text-right shrink-0">
          <div className="text-[9.5px] text-[#8A8F9A]">Win</div>
          <div className="text-[11px] font-bold text-[#2AD365] font-mono-num">{winRate}%</div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-1.5">
        {trades.length === 0 ? (
          <div className="py-6 text-center space-y-1.5 px-1.5">
            <TrendingUp className="w-6.5 h-6.5 text-[#3B3F4A] mx-auto" />
            <p className="text-[11.5px] font-semibold text-[#9CA3AF]">No trades placed yet</p>
            <p className="text-[10.5px] text-[#6B707B] leading-snug mx-auto">
              Set amount and duration, then tap Up or Down.
            </p>
          </div>
        ) : (
          trades.map((t) => {
            const liveP = currentPrices[t.assetId] ?? t.entryPrice;
            const isOpen = t.status === 'open';
            const isWinningNow =
              t.direction === 'up' ? liveP > t.entryPrice : liveP < t.entryPrice;
            const secLeft = Math.max(0, Math.ceil((t.expiresAt - Date.now()) / 1000));

            return (
              <div
                key={t.id}
                className="p-2 rounded-xl bg-[#111215] flex items-center justify-between gap-1.5"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                      t.direction === 'up'
                        ? 'bg-[#2AD365]/15 text-[#2AD365]'
                        : 'bg-[#FF5A65]/15 text-[#FF5A65]'
                    }`}
                  >
                    {t.direction === 'up' ? (
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    ) : (
                      <ArrowDownLeft className="w-3.5 h-3.5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="text-[11.5px] font-bold text-white truncate">
                        {t.assetName}
                      </span>
                      {t.riskFree && (
                        <Shield className="w-3 h-3 text-[#38BDF8] shrink-0" />
                      )}
                    </div>
                    <div className="text-[10px] text-[#8A8F9A] font-mono-num truncate">
                      {currency} {t.amount} · {t.durationLabel}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0 font-mono-num">
                  {isOpen ? (
                    <>
                      <div
                        className={`text-[11px] font-bold ${
                          isWinningNow ? 'text-[#2AD365]' : 'text-[#FF5A65]'
                        }`}
                      >
                        {isWinningNow
                          ? `+${currency} ${((t.amount * t.payoutPercent) / 100).toFixed(2)}`
                          : `-${currency} ${t.amount.toFixed(2)}`}
                      </div>
                      <div className="text-[10px] text-[#9CA3AF]">{secLeft}s</div>
                    </>
                  ) : (
                    <>
                      <div
                        className={`text-[11px] font-bold ${
                          t.status === 'won'
                            ? 'text-[#2AD365]'
                            : t.status === 'refunded'
                            ? 'text-[#38BDF8]'
                            : 'text-[#FF5A65]'
                        }`}
                      >
                        {t.status === 'won'
                          ? `+${currency} ${t.profit.toFixed(2)}`
                          : t.status === 'refunded'
                          ? 'Refunded'
                          : `-${currency} ${t.amount.toFixed(2)}`}
                      </div>
                      <div className="text-[9.5px] uppercase text-[#6B707B]">{t.status}</div>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

function areTradesPanelPropsEqual(
  prev: Readonly<TradesPanelProps>,
  next: Readonly<TradesPanelProps>
): boolean {
  if (
    prev.trades !== next.trades ||
    prev.currency !== next.currency ||
    prev.variant !== next.variant ||
    prev.onBackToChart !== next.onBackToChart
  ) {
    return false;
  }
  const hasOpen = next.trades.some((t) => t.status === 'open');
  if (!hasOpen) return true;
  return Object.is(prev.currentPrices, next.currentPrices);
}

export const TradesPanel = React.memo(TradesPanelInner, areTradesPanelPropsEqual);

/* ---------------- How It Works / Help Modal ---------------- */
const HowItWorksModalInner: React.FC<{ isOpen: boolean; onClose: () => void }> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/80 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md bg-[#191A1E] border border-[#2B2D35] rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-[#26282E]">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-[#2AD365]" />
            <h2 className="text-base font-bold text-white">How Fixed-Time Trading Works</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-[#24262C] text-[#9CA3AF] hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 text-xs leading-relaxed text-[#D1D5DB]">
          <div className="p-3 rounded-xl bg-[#121315] border border-[#24262C]">
            <div className="font-bold text-white mb-1">1. Choose Asset & Forecast Direction</div>
            Pick an OTC asset like ANT OTC or AUD/CAD OTC (85% payout) and decide if the price will close higher (Up) or lower (Down) than your entry price when the duration timer ends.
          </div>
          <div className="p-3 rounded-xl bg-[#121315] border border-[#24262C]">
            <div className="font-bold text-white mb-1">2. Set Amount & Duration</div>
            Adjust your trade amount in your active currency and expiration duration (from 5s up to 15m). Potential profit is calculated upfront before execution.
          </div>
          <div className="p-3 rounded-xl bg-[#121315] border border-[#24262C]">
            <div className="font-bold text-white mb-1">3. Risk-Free Protection</div>
            When the Risk-free toggle is enabled and you have a shield available, any losing trade is automatically refunded back to your account balance.
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-full h-11 rounded-xl bg-[#2AD365] text-[#07140B] font-bold text-sm cursor-pointer"
          >
            Got it, Back to Chart
          </button>
        </div>
      </div>
    </div>
  );
};

export const HowItWorksModal = React.memo(HowItWorksModalInner, areModalPropsEqual);

/* ---------------- Risk-Free Store Modal ---------------- */
interface StorePanelProps {
  shields: number;
  currency?: string;
  allowFreeShieldClaim?: boolean;
  onClaimFreeShield: () => void;
}

const StorePanelInner: React.FC<StorePanelProps> = ({
  shields,
  currency = 'BDT',
  allowFreeShieldClaim = true,
  onClaimFreeShield,
}) => {
  return (
    <div className="flex flex-col h-full bg-[#15161A] text-[#F1F3F5] p-2.5 space-y-2.5 overflow-y-auto">
      <div>
        <h3 className="text-xs font-bold text-white">Risk-Free Shields &amp; Boosters</h3>
        <p className="text-[11px] text-[#8A8F9A] mt-0.5 leading-snug">
          Protect trades from loss — if an insured trade expires out of the money, your stake is refunded.
        </p>
      </div>

      <div className="p-3 rounded-xl bg-[#121315] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8.5 h-8.5 rounded-xl bg-[#38BDF8]/15 flex items-center justify-center shrink-0">
            <Shield className="w-4 h-4 text-[#38BDF8]" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-white truncate">Active Shields</div>
            <div className="text-[10px] text-[#8A8F9A] truncate">Ready on trade bar</div>
          </div>
        </div>
        <span className="text-lg font-extrabold text-[#38BDF8] font-mono-num shrink-0">{shields}</span>
      </div>

      <div className="p-3 rounded-xl bg-[#121315] space-y-2.5">
        <div>
          <div className="text-xs font-bold text-white">Level 6 Trader Perk</div>
          <div className="text-[10.5px] text-[#8A8F9A]">
            Claim +1 Risk-Free Trade Shield (up to {currency} 500)
          </div>
        </div>
        <button
          type="button"
          disabled={!allowFreeShieldClaim}
          onClick={onClaimFreeShield}
          className={`w-full h-9 rounded-xl font-bold text-[11px] transition-colors ${
            allowFreeShieldClaim
              ? 'bg-[#2AD365] hover:bg-[#23BE5A] text-[#07140B] cursor-pointer'
              : 'bg-[#24262C] text-[#6B707B] cursor-not-allowed'
          }`}
        >
          {allowFreeShieldClaim ? 'Claim Free Shield' : 'Free Shield Claims Paused'}
        </button>
      </div>

      <div className="p-2.5 rounded-xl bg-[#121315] flex items-center gap-2.5">
        <TrendingDown className="w-4 h-4 text-[#FF5A65] shrink-0" />
        <p className="text-[10.5px] text-[#9CA3AF] leading-snug">
          Risk-free shields apply automatically to your next executed trade when the Risk-free switch is ON.
        </p>
      </div>
    </div>
  );
};

export const StorePanel = React.memo(StorePanelInner);
