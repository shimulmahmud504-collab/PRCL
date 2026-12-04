import React, { useEffect, useMemo, useState } from 'react';
import { AccountCurrency, AccountType, CurrencyConfig } from '../types/trading';
import { DEFAULT_CURRENCY_CONFIGS } from '../data/platformDefaults';
import { ArrowLeftRight, Check } from 'lucide-react';

export interface CurrencyOptionMeta {
  code: AccountCurrency;
  name: string;
  symbol: string;
  rightText: string;
  isCrypto?: boolean;
  enabled: boolean;
  ratePerUsd: number;
  defaultDemoBalance: number;
}

export const CURRENCY_OPTIONS: CurrencyOptionMeta[] = (
  Object.values(DEFAULT_CURRENCY_CONFIGS) as CurrencyConfig[]
).map((c) => ({
  code: c.code,
  name: c.name,
  symbol: c.symbol,
  rightText: c.rightText,
  isCrypto: c.isCrypto,
  enabled: c.enabled,
  ratePerUsd: c.ratePerUsd,
  defaultDemoBalance: c.defaultDemoBalance,
}));

export const getCurrencySymbol = (
  currency: AccountCurrency,
  currencyConfigs?: Record<AccountCurrency, CurrencyConfig>
): string => {
  if (currencyConfigs?.[currency]?.symbol) {
    return currencyConfigs[currency].symbol;
  }
  switch (currency) {
    case 'USD':
      return '$';
    case 'USDT':
      return '₮';
    case 'EUR':
      return '€';
    default:
      return '৳';
  }
};

export interface CurrencyApplyPayload {
  currency: AccountCurrency;
  liveBalance: number;
  demoBalance: number;
  vaultBalance: number;
  activeAccount: AccountType;
}

function convertBalanceAcrossCurrencies(
  amount: number,
  fromRatePerUsd: number,
  toRatePerUsd: number
): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  const safeFrom = Math.max(0.0001, fromRatePerUsd);
  const safeTo = Math.max(0.0001, toRatePerUsd);
  const converted = (amount / safeFrom) * safeTo;
  return Math.min(100000000, Math.round(converted * 100) / 100);
}

interface SettingsCurrencySelectorProps {
  currentCurrency: AccountCurrency;
  liveBalance: number;
  demoBalance: number;
  vaultBalance?: number;
  activeAccount: AccountType;
  currencyConfigs?: Record<AccountCurrency, CurrencyConfig>;
  onApply: (payload: CurrencyApplyPayload) => void;
}

export const SettingsCurrencySelector: React.FC<SettingsCurrencySelectorProps> = ({
  currentCurrency,
  liveBalance,
  demoBalance,
  vaultBalance = 0,
  activeAccount,
  currencyConfigs,
  onApply,
}) => {
  const [selectedCurrency, setSelectedCurrency] = useState<AccountCurrency>(currentCurrency);

  useEffect(() => {
    setSelectedCurrency(currentCurrency);
  }, [currentCurrency]);

  const optionsList = useMemo<CurrencyOptionMeta[]>(() => {
    const source = currencyConfigs ?? DEFAULT_CURRENCY_CONFIGS;
    const all = (['BDT', 'USD', 'USDT', 'EUR'] as AccountCurrency[]).map((code) => {
      const cfg = source[code] ?? DEFAULT_CURRENCY_CONFIGS[code];
      return {
        code: cfg.code,
        name: cfg.name,
        symbol: cfg.symbol,
        rightText: cfg.rightText,
        isCrypto: cfg.isCrypto,
        enabled: cfg.enabled,
        ratePerUsd: Math.max(0.0001, cfg.ratePerUsd || DEFAULT_CURRENCY_CONFIGS[code].ratePerUsd),
        defaultDemoBalance: Math.max(0, cfg.defaultDemoBalance || 10000),
      };
    });
    const enabledOnly = all.filter((c) => c.enabled);
    return enabledOnly.length > 0 ? enabledOnly : all;
  }, [currencyConfigs]);

  const currentMeta =
    optionsList.find((c) => c.code === currentCurrency) ??
    ({
      code: currentCurrency,
      name: DEFAULT_CURRENCY_CONFIGS[currentCurrency].name,
      symbol: DEFAULT_CURRENCY_CONFIGS[currentCurrency].symbol,
      rightText: DEFAULT_CURRENCY_CONFIGS[currentCurrency].rightText,
      enabled: true,
      ratePerUsd:
        currencyConfigs?.[currentCurrency]?.ratePerUsd ??
        DEFAULT_CURRENCY_CONFIGS[currentCurrency].ratePerUsd,
      defaultDemoBalance:
        currencyConfigs?.[currentCurrency]?.defaultDemoBalance ??
        DEFAULT_CURRENCY_CONFIGS[currentCurrency].defaultDemoBalance,
    } as CurrencyOptionMeta);

  const selectedMeta =
    optionsList.find((c) => c.code === selectedCurrency) ?? optionsList[0];

  const isSameCurrency = selectedMeta.code === currentCurrency;

  const previewLiveBalance = isSameCurrency
    ? liveBalance
    : convertBalanceAcrossCurrencies(liveBalance, currentMeta.ratePerUsd, selectedMeta.ratePerUsd);

  const previewDemoBalance = isSameCurrency
    ? demoBalance
    : convertBalanceAcrossCurrencies(demoBalance, currentMeta.ratePerUsd, selectedMeta.ratePerUsd);

  const previewVaultBalance = isSameCurrency
    ? vaultBalance
    : convertBalanceAcrossCurrencies(vaultBalance, currentMeta.ratePerUsd, selectedMeta.ratePerUsd);

  const formatAmt = (val: number) =>
    val.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  return (
    <div className="space-y-4 pt-1">
      <p className="text-[13.5px] text-[#8D929D] leading-snug">
        Choose the display currency for your Live Account and Demo Account balances.
      </p>

      {/* Live & Demo Account Balance Display Preview */}
      <div className="rounded-2xl bg-[#191A1F] border border-[#272A33] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#8A8F9A]">
            Account Balance Preview
          </span>
          <span className="px-2 py-0.5 rounded-md bg-[#15241A] border border-[#00F028]/35 text-[#00F028] text-[10.5px] font-bold font-mono-num inline-flex items-center gap-1">
            <ArrowLeftRight className="w-2.5 h-2.5" />
            <span>{selectedMeta.code}</span>
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="p-3 rounded-xl bg-[#121316] border border-[#242730]">
            <div className="text-[11px] text-[#8A8F9A]">Live Balance</div>
            <div className="text-[14.5px] font-bold text-white font-mono-num mt-0.5 truncate">
              {selectedMeta.code} {formatAmt(previewLiveBalance)}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#121316] border border-[#242730]">
            <div className="text-[11px] text-[#8A8F9A]">Demo Balance</div>
            <div className="text-[14.5px] font-bold text-[#2AD365] font-mono-num mt-0.5 truncate">
              {selectedMeta.code} {formatAmt(previewDemoBalance)}
            </div>
          </div>
        </div>

        {!isSameCurrency && (
          <div className="text-[11px] text-[#8D929D] font-mono-num">
            1 {currentMeta.code} ={' '}
            {(selectedMeta.ratePerUsd / currentMeta.ratePerUsd).toLocaleString('en-US', {
              maximumFractionDigits: 4,
            })}{' '}
            {selectedMeta.code} · Balances convert automatically
          </div>
        )}
      </div>

      {/* Manual Currency Radio List */}
      <div className="space-y-1">
        {optionsList.map((item) => {
          const selected = selectedMeta.code === item.code;
          const isCurrent = currentCurrency === item.code;
          return (
            <button
              key={item.code}
              type="button"
              onClick={() => setSelectedCurrency(item.code)}
              className={`w-full py-3.5 px-3 rounded-2xl border flex items-center justify-between gap-3 transition-colors cursor-pointer text-left ${
                selected
                  ? 'bg-[#17231A] border-[#00F028]/50'
                  : 'bg-[#1D1E22] hover:bg-[#24262C] border-[#25272D]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-[20px] h-[20px] rounded-full shrink-0 flex items-center justify-center transition-colors ${
                    selected ? 'border-[2px] border-[#00F028]' : 'border-[2px] border-[#525763]'
                  }`}
                >
                  {selected && <span className="w-[10px] h-[10px] rounded-full bg-[#00F028]" />}
                </span>

                <div className="min-w-0">
                  <div className="text-[14.5px] font-semibold text-[#F1F3F5] truncate">
                    {item.code} - {item.name}
                  </div>
                  {isCurrent && (
                    <div className="text-[11px] text-[#2AD365] font-medium">
                      Active currency
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {item.isCrypto && (
                  <span className="px-2 py-0.5 rounded-[6px] bg-[#18A957] text-[#041409] text-[10px] font-extrabold tracking-wide uppercase leading-tight">
                    CRYPTO
                  </span>
                )}
                <span
                  className={`text-[14px] font-mono-num min-w-[24px] text-right ${
                    selected ? 'font-extrabold text-white' : 'font-medium text-[#8D929D]'
                  }`}
                >
                  {item.rightText}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Save Button */}
      <button
        type="button"
        disabled={isSameCurrency}
        onClick={() =>
          onApply({
            currency: selectedMeta.code,
            liveBalance: previewLiveBalance,
            demoBalance: previewDemoBalance,
            vaultBalance: previewVaultBalance,
            activeAccount,
          })
        }
        className={`w-full h-[50px] rounded-2xl font-bold text-[15px] flex items-center justify-center gap-2 transition-all ${
          isSameCurrency
            ? 'bg-[#1D1F25] text-[#6E7480] border border-[#282B33] cursor-default'
            : 'bg-[#00F028] hover:bg-[#00DE24] active:scale-[0.99] text-[#051207] cursor-pointer'
        }`}
      >
        <Check className="w-4.5 h-4.5 stroke-[2.5]" />
        <span>
          {isSameCurrency
            ? `Active Currency (${currentCurrency})`
            : `Save ${selectedMeta.code} Currency`}
        </span>
      </button>
    </div>
  );
};
