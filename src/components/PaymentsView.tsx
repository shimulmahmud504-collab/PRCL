import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccountCurrency,
  AccountType,
  CurrencyConfig,
  PaymentMethodConfig,
  PromoCodeConfig,
} from '../types/trading';
import {
  DEFAULT_CURRENCY_CONFIGS,
  DEFAULT_PAYMENT_METHODS,
  DEFAULT_PROMO_CODES,
  convertBdtToCurrency,
} from '../data/platformDefaults';
import { PaymentMethodBadge } from './PaymentLogos';
import { PaymentGatewayLoader } from './PaymentGatewayLoader';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  CreditCard,
  Globe,
  History,
  Lock,
  Plus,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Wallet,
  X,
} from 'lucide-react';
import { areModalPropsEqual } from '../utils/memoModal';

export interface PaymentTransaction {
  id: string;
  type: 'deposit' | 'withdraw' | 'transfer';
  method: string;
  amount: number;
  status: 'Pending' | 'Completed' | 'Processing' | 'Rejected';
  timestamp: string;
  note: string;
}

interface PaymentsViewProps {
  isOpen: boolean;
  onClose: () => void;
  isPhoneFrame: boolean;
  accountType: AccountType;
  liveCurrency?: AccountCurrency;
  currencyConfigs?: Record<AccountCurrency, CurrencyConfig>;
  paymentMethods?: PaymentMethodConfig[];
  promoCodes?: PromoCodeConfig[];
  smartStatusUsdTarget?: number;
  brandName?: string;
  onSwitchAccount: (type: AccountType) => void;
  demoBalance: number;
  liveBalance: number;
  liveDepositedTotal: number;
  vaultBalance: number;
  onTopUpDemo: () => void;
  onDepositLive: (
    amount: number,
    method: string,
    bonusAmount?: number,
    referenceNote?: string
  ) => boolean | void;
  onWithdrawLive: (amount: number, method: string, destination: string) => boolean;
  onTransferFunds: (direction: 'live_to_vault' | 'vault_to_live', amount: number) => boolean;
  transactions: PaymentTransaction[];
}

type PaymentsSubPage =
  | 'main'
  | 'deposit'
  | 'withdraw'
  | 'select_method'
  | 'gateway_loading'
  | 'checkout'
  | 'deposit_pending'
  | 'transfer'
  | 'transactions';

type MethodCategory = 'All' | 'Recommended' | 'E-payment systems' | 'Crypto';

const WithdrawWalletIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M4 7.5C4 6.12 5.12 5 6.5 5H17.5C18.88 5 20 6.12 20 7.5V9.5H15.5C14.12 9.5 13 10.62 13 12C13 13.38 14.12 14.5 15.5 14.5H20V16.5C20 17.88 18.88 19 17.5 19H15"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M4 7.5V16.5C4 17.88 5.12 19 6.5 19H8.5"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
    />
    <path d="M15.5 12H20.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    <path
      d="M11.5 13V19.5M11.5 19.5L9 17M11.5 19.5L14 17"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

interface GatewayThemeConfig {
  grad: string;
  accent: string;
  accentSoft: string;
  borderGlow: string;
  btnBg: string;
  btnText: string;
  gatewayTitle: string;
  railSubLabel: string;
  step1Label: string;
  step2Label: string;
  step3Label: string;
  step2Kind: 'phone' | 'wallet' | 'card' | 'globe';
  accountBoxLabel: string;
  senderLabel: string;
  senderPlaceholder: string;
  senderInputType: 'tel' | 'text' | 'email';
  trxLabel: string;
  trxPlaceholder: string;
  actionInstruction: string;
  networkGuard?: string;
  svgMotif: 'wave' | 'hex' | 'circuit' | 'card' | 'prism';
}

function getGatewayTheme(
  method: PaymentMethodConfig,
  liveCurrency: AccountCurrency
): GatewayThemeConfig {
  switch (method.id) {
    case 'bkash':
      return {
        grad: 'from-[#DF146E] via-[#C91163] to-[#980A49]',
        accent: '#E2136E',
        accentSoft: 'rgba(226,19,110,0.16)',
        borderGlow: 'border-[#E2136E]/35',
        btnBg: 'bg-gradient-to-r from-[#E2136E] to-[#C20E5C] hover:from-[#F01B79] hover:to-[#D11264]',
        btnText: 'text-white',
        gatewayTitle: 'bKash Payment Gateway',
        railSubLabel: `Mobile Wallet · ${liveCurrency} Settlement`,
        step1Label: '1. Copy Number',
        step2Label: '2. Send Money',
        step3Label: '3. Submit TrxID',
        step2Kind: 'phone',
        accountBoxLabel: 'bKash Account',
        senderLabel: 'Your bKash Number',
        senderPlaceholder: '01XXXXXXXXX',
        senderInputType: 'tel',
        trxLabel: 'bKash Transaction ID (TrxID) *',
        trxPlaceholder: 'e.g. BL74K9M2P8',
        actionInstruction: 'Send Money',
        svgMotif: 'wave',
      };
    case 'nagad':
      return {
        grad: 'from-[#F68B1F] via-[#EE4B23] to-[#C8161D]',
        accent: '#F26522',
        accentSoft: 'rgba(242,101,34,0.16)',
        borderGlow: 'border-[#F26522]/35',
        btnBg: 'bg-gradient-to-r from-[#F68B1F] via-[#ED4523] to-[#D91B23] hover:brightness-110',
        btnText: 'text-white',
        gatewayTitle: 'Nagad Payment Gateway',
        railSubLabel: `Mobile Wallet · ${liveCurrency} Settlement`,
        step1Label: '1. Copy Number',
        step2Label: '2. Send Money',
        step3Label: '3. Submit TrxID',
        step2Kind: 'phone',
        accountBoxLabel: 'Nagad Account',
        senderLabel: 'Your Nagad Number',
        senderPlaceholder: '01XXXXXXXXX',
        senderInputType: 'tel',
        trxLabel: 'Nagad Transaction ID (TrxID) *',
        trxPlaceholder: 'e.g. 7210482910',
        actionInstruction: 'Send Money',
        svgMotif: 'wave',
      };
    case 'binancepay':
      return {
        grad: 'from-[#C99400] via-[#9E7300] to-[#3B2B04]',
        accent: '#F0B90B',
        accentSoft: 'rgba(240,185,11,0.16)',
        borderGlow: 'border-[#F0B90B]/35',
        btnBg: 'bg-gradient-to-r from-[#F0B90B] to-[#D9A106] hover:brightness-105',
        btnText: 'text-[#181204]',
        gatewayTitle: 'Binance Pay Gateway',
        railSubLabel: `Instant Pay ID · ${liveCurrency} Terminal`,
        step1Label: '1. Copy Pay ID',
        step2Label: '2. Pay in App',
        step3Label: '3. Submit Order ID',
        step2Kind: 'wallet',
        accountBoxLabel: 'Binance Merchant Pay ID',
        senderLabel: 'Your Binance Pay ID / Email',
        senderPlaceholder: 'e.g. 49281730 or trader@email.com',
        senderInputType: 'text',
        trxLabel: 'Binance Order ID *',
        trxPlaceholder: 'e.g. 284910472910',
        actionInstruction: 'Binance Pay Send',
        networkGuard: 'Transfer via Binance App -> Pay -> Send using Pay ID with zero gas fee.',
        svgMotif: 'hex',
      };
    case 'usdt_bep20':
      return {
        grad: 'from-[#0E9F6E] via-[#0A7551] to-[#063D2B]',
        accent: '#10B981',
        accentSoft: 'rgba(16,185,129,0.16)',
        borderGlow: 'border-[#10B981]/35',
        btnBg: 'bg-gradient-to-r from-[#10B981] to-[#059669] hover:brightness-110',
        btnText: 'text-white',
        gatewayTitle: 'USDT (BEP-20) Gateway',
        railSubLabel: `BNB Smart Chain · ${liveCurrency} Bridge`,
        step1Label: '1. Copy Address',
        step2Label: '2. Send USDT',
        step3Label: '3. Submit TxHash',
        step2Kind: 'wallet',
        accountBoxLabel: 'BEP-20 Wallet Address',
        senderLabel: 'Sender Wallet (Optional)',
        senderPlaceholder: '0x...',
        senderInputType: 'text',
        trxLabel: 'Blockchain TxHash *',
        trxPlaceholder: 'e.g. 0x8f3a92d1...c91e',
        actionInstruction: 'USDT (BSC BEP-20) Transfer',
        networkGuard: 'Send only USDT on BNB Smart Chain (BEP-20). Other networks may be lost.',
        svgMotif: 'circuit',
      };
    case 'usdt_trc20':
      return {
        grad: 'from-[#0F766E] via-[#0D5F5B] to-[#083336]',
        accent: '#14B8A6',
        accentSoft: 'rgba(20,184,166,0.16)',
        borderGlow: 'border-[#14B8A6]/35',
        btnBg: 'bg-gradient-to-r from-[#14B8A6] to-[#0D9488] hover:brightness-110',
        btnText: 'text-[#031F1D]',
        gatewayTitle: 'USDT (TRC20) Gateway',
        railSubLabel: `TRON Mainnet · ${liveCurrency} Bridge`,
        step1Label: '1. Copy Address',
        step2Label: '2. Send TRC20',
        step3Label: '3. Submit TxHash',
        step2Kind: 'wallet',
        accountBoxLabel: 'TRC20 Wallet Address',
        senderLabel: 'Sender TRON Address (Optional)',
        senderPlaceholder: 'T...',
        senderInputType: 'text',
        trxLabel: 'TRON TxID / Hash *',
        trxPlaceholder: 'e.g. a49f81c2e7...93b0',
        actionInstruction: 'USDT (TRC20) Transfer',
        networkGuard: 'Ensure you select TRON (TRC20) network before confirming withdrawal.',
        svgMotif: 'circuit',
      };
    case 'usdt_ton':
      return {
        grad: 'from-[#0088CC] via-[#0069A3] to-[#063A5C]',
        accent: '#29A9EB',
        accentSoft: 'rgba(41,169,235,0.16)',
        borderGlow: 'border-[#29A9EB]/35',
        btnBg: 'bg-gradient-to-r from-[#29A9EB] to-[#0077B6] hover:brightness-110',
        btnText: 'text-white',
        gatewayTitle: 'USDT (TON) Gateway',
        railSubLabel: `The Open Network · ${liveCurrency} Bridge`,
        step1Label: '1. Copy Address',
        step2Label: '2. Send on TON',
        step3Label: '3. Submit TxHash',
        step2Kind: 'wallet',
        accountBoxLabel: 'TON Wallet Address',
        senderLabel: 'Sender TON Wallet (Optional)',
        senderPlaceholder: 'UQ... or EQ...',
        senderInputType: 'text',
        trxLabel: 'TON Transaction Hash *',
        trxPlaceholder: 'e.g. ton_8b20c41e9a...',
        actionInstruction: 'USDT (TON) Transfer',
        networkGuard: 'Use The Open Network (TON) chain only. Add your Order Ref in memo if prompted.',
        svgMotif: 'prism',
      };
    case 'bank_card':
      return {
        grad: 'from-[#2563EB] via-[#1D4ED8] to-[#1E1B4B]',
        accent: '#60A5FA',
        accentSoft: 'rgba(96,165,250,0.16)',
        borderGlow: 'border-[#60A5FA]/35',
        btnBg: 'bg-gradient-to-r from-[#3B82F6] to-[#1D4ED8] hover:brightness-110',
        btnText: 'text-white',
        gatewayTitle: '3D Secure Card Gateway',
        railSubLabel: `Visa / Mastercard · ${liveCurrency} Checkout`,
        step1Label: '1. Copy Ref',
        step2Label: '2. Card Payment',
        step3Label: '3. Submit Auth ID',
        step2Kind: 'card',
        accountBoxLabel: 'Merchant Settlement Terminal',
        senderLabel: 'Cardholder Name / Last 4 Digits',
        senderPlaceholder: 'e.g. Rahim · 4242',
        senderInputType: 'text',
        trxLabel: 'Bank Auth / Reference Code *',
        trxPlaceholder: 'e.g. AUTH-849201',
        actionInstruction: 'Card Checkout Transfer',
        svgMotif: 'card',
      };
    case 'skrill':
      return {
        grad: 'from-[#811E68] via-[#681654] to-[#3B0A2E]',
        accent: '#D946EF',
        accentSoft: 'rgba(217,70,239,0.16)',
        borderGlow: 'border-[#D946EF]/35',
        btnBg: 'bg-gradient-to-r from-[#A21CAF] to-[#701A75] hover:brightness-110',
        btnText: 'text-white',
        gatewayTitle: 'Skrill Merchant Gateway',
        railSubLabel: `Global E-Wallet · ${liveCurrency} Settlement`,
        step1Label: '1. Copy Email',
        step2Label: '2. Pay via Skrill',
        step3Label: '3. Submit Tx ID',
        step2Kind: 'globe',
        accountBoxLabel: 'Skrill Merchant Email',
        senderLabel: 'Your Skrill Account Email',
        senderPlaceholder: 'you@domain.com',
        senderInputType: 'email',
        trxLabel: 'Skrill Transaction ID *',
        trxPlaceholder: 'e.g. SK-59201847',
        actionInstruction: 'Skrill Send Money',
        svgMotif: 'wave',
      };
    case 'bybit_pay':
      return {
        grad: 'from-[#D9820B] via-[#A45D06] to-[#2B1B05]',
        accent: '#F7A600',
        accentSoft: 'rgba(247,166,0,0.16)',
        borderGlow: 'border-[#F7A600]/35',
        btnBg: 'bg-gradient-to-r from-[#F7A600] to-[#D9820B] hover:brightness-105',
        btnText: 'text-[#181102]',
        gatewayTitle: 'Bybit Pay Gateway',
        railSubLabel: `Bybit Internal UID · ${liveCurrency} Terminal`,
        step1Label: '1. Copy UID',
        step2Label: '2. Internal Pay',
        step3Label: '3. Submit Order ID',
        step2Kind: 'wallet',
        accountBoxLabel: 'Bybit Merchant UID',
        senderLabel: 'Your Bybit UID / Email',
        senderPlaceholder: 'e.g. 88201493',
        senderInputType: 'text',
        trxLabel: 'Bybit Order / Tx ID *',
        trxPlaceholder: 'e.g. BYB-94810293',
        actionInstruction: 'Bybit Internal Transfer',
        networkGuard: 'Send via Bybit App -> Assets -> Withdraw -> Internal Transfer (0 fee).',
        svgMotif: 'hex',
      };
    case 'ethereum':
      return {
        grad: 'from-[#4F46E5] via-[#3730A3] to-[#1E1B4B]',
        accent: '#818CF8',
        accentSoft: 'rgba(129,140,248,0.16)',
        borderGlow: 'border-[#818CF8]/35',
        btnBg: 'bg-gradient-to-r from-[#6366F1] to-[#4338CA] hover:brightness-110',
        btnText: 'text-white',
        gatewayTitle: 'Ethereum (ERC-20) Gateway',
        railSubLabel: `Ethereum Mainnet · ${liveCurrency} Bridge`,
        step1Label: '1. Copy Address',
        step2Label: '2. Send ETH',
        step3Label: '3. Submit TxHash',
        step2Kind: 'wallet',
        accountBoxLabel: 'ERC-20 Deposit Address',
        senderLabel: 'Sender ETH Address (Optional)',
        senderPlaceholder: '0x...',
        senderInputType: 'text',
        trxLabel: 'Ethereum TxHash *',
        trxPlaceholder: 'e.g. 0x5d2f...a84c',
        actionInstruction: 'ERC-20 Transfer',
        networkGuard: 'Use Ethereum Mainnet (ERC-20) only. Wait for 1+ confirmation before submitting.',
        svgMotif: 'prism',
      };
    case 'xrp':
      return {
        grad: 'from-[#0284C7] via-[#0369A1] to-[#082F49]',
        accent: '#38BDF8',
        accentSoft: 'rgba(56,189,248,0.16)',
        borderGlow: 'border-[#38BDF8]/35',
        btnBg: 'bg-gradient-to-r from-[#0EA5E9] to-[#0284C7] hover:brightness-110',
        btnText: 'text-white',
        gatewayTitle: 'XRP Ledger Gateway',
        railSubLabel: `Ripple Network · ${liveCurrency} Bridge`,
        step1Label: '1. Copy Address',
        step2Label: '2. Send XRP',
        step3Label: '3. Submit TxHash',
        step2Kind: 'wallet',
        accountBoxLabel: 'XRP Deposit Address',
        senderLabel: 'Sender Address / Tag (Optional)',
        senderPlaceholder: 'r... or Tag',
        senderInputType: 'text',
        trxLabel: 'XRP Ledger TxHash *',
        trxPlaceholder: 'e.g. 4B8C1F90E2...',
        actionInstruction: 'XRP Transfer',
        networkGuard: 'Send on Ripple (XRP) Ledger only and keep your transaction hash for instant check.',
        svgMotif: 'circuit',
      };
    default:
      return {
        grad: 'from-[#059669] via-[#047857] to-[#064E3B]',
        accent: '#10B981',
        accentSoft: 'rgba(16,185,129,0.16)',
        borderGlow: 'border-[#10B981]/35',
        btnBg: 'bg-gradient-to-r from-[#00F028] to-[#00C853] hover:brightness-105',
        btnText: 'text-[#051207]',
        gatewayTitle: `${method.name} Gateway`,
        railSubLabel: `Verified Rail · ${liveCurrency} Settlement`,
        step1Label: '1. Copy Details',
        step2Label: '2. Complete Pay',
        step3Label: '3. Submit Ref ID',
        step2Kind: method.isCrypto ? 'wallet' : 'globe',
        accountBoxLabel: `${method.name} Account`,
        senderLabel: `Your ${method.name} Account / Reference`,
        senderPlaceholder: method.isCrypto ? 'Wallet / UID' : 'Account / Email / Phone',
        senderInputType: 'text',
        trxLabel: 'Transaction / Reference ID (TrxID) *',
        trxPlaceholder: 'Enter payment reference / TX hash',
        actionInstruction: `${method.name} Transfer`,
        svgMotif: 'wave',
      };
  }
}

const GatewayHeaderArtwork: React.FC<{ motif: GatewayThemeConfig['svgMotif'] }> = ({ motif }) => {
  if (motif === 'hex') {
    return (
      <svg
        viewBox="0 0 400 180"
        className="absolute inset-0 w-full h-full pointer-events-none opacity-20"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <polygon points="340,10 380,32 380,76 340,98 300,76 300,32" fill="none" stroke="#FFFFFF" strokeWidth="2.5" />
        <polygon points="355,45 390,65 390,105 355,125 320,105 320,65" fill="#FFFFFF" fillOpacity="0.14" />
        <polygon points="50,110 85,130 85,170 50,190 15,170 15,130" fill="none" stroke="#FFFFFF" strokeWidth="1.5" strokeOpacity="0.5" />
      </svg>
    );
  }
  if (motif === 'circuit') {
    return (
      <svg
        viewBox="0 0 400 180"
        className="absolute inset-0 w-full h-full pointer-events-none opacity-20"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d="M260 20 H340 L370 50 V120" fill="none" stroke="#FFFFFF" strokeWidth="2" />
        <circle cx="260" cy="20" r="4" fill="#FFFFFF" />
        <circle cx="370" cy="120" r="5" fill="#FFFFFF" />
        <path d="M290 150 H355 L385 120" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeOpacity="0.6" />
        <circle cx="290" cy="150" r="3.5" fill="#FFFFFF" />
        <circle cx="35" cy="145" r="46" fill="#FFFFFF" fillOpacity="0.1" />
      </svg>
    );
  }
  if (motif === 'card') {
    return (
      <svg
        viewBox="0 0 400 180"
        className="absolute inset-0 w-full h-full pointer-events-none opacity-20"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <circle cx="330" cy="48" r="34" fill="#FFFFFF" fillOpacity="0.22" />
        <circle cx="362" cy="48" r="34" fill="#FFFFFF" fillOpacity="0.14" />
        <rect x="24" y="112" width="52" height="36" rx="7" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeOpacity="0.5" />
        <line x1="24" y1="126" x2="76" y2="126" stroke="#FFFFFF" strokeWidth="1.5" strokeOpacity="0.45" />
      </svg>
    );
  }
  if (motif === 'prism') {
    return (
      <svg
        viewBox="0 0 400 180"
        className="absolute inset-0 w-full h-full pointer-events-none opacity-20"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <polygon points="340,14 384,78 340,142 296,78" fill="#FFFFFF" fillOpacity="0.14" stroke="#FFFFFF" strokeWidth="1.8" />
        <line x1="340" y1="14" x2="340" y2="142" stroke="#FFFFFF" strokeWidth="1.4" strokeOpacity="0.55" />
        <line x1="296" y1="78" x2="384" y2="78" stroke="#FFFFFF" strokeWidth="1.4" strokeOpacity="0.55" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 400 180"
      className="absolute inset-0 w-full h-full pointer-events-none opacity-20"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <circle cx="345" cy="24" r="68" fill="#FFFFFF" fillOpacity="0.18" />
      <circle cx="368" cy="140" r="90" fill="#FFFFFF" fillOpacity="0.12" />
      <path
        d="M0 125 Q 110 80 215 128 T 400 105 L 400 180 L 0 180 Z"
        fill="#FFFFFF"
        fillOpacity="0.16"
      />
    </svg>
  );
};

interface PaymentsErrorBoundaryProps {
  isPhoneFrame: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

class PaymentsDrawerErrorBoundary extends React.Component<
  PaymentsErrorBoundaryProps,
  { hasError: boolean }
> {
  constructor(props: PaymentsErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      const containerClasses = this.props.isPhoneFrame
        ? 'absolute inset-0 z-50 bg-[#121315] flex items-center justify-center p-5'
        : 'fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-5';
      return (
        <div className={containerClasses}>
          <div className="w-full max-w-[360px] rounded-2xl bg-[#18191D] border border-[#2A2C34] p-5 text-center space-y-3.5 shadow-2xl">
            <div className="w-11 h-11 rounded-2xl bg-[#FF5A65]/15 text-[#FF5A65] flex items-center justify-center mx-auto">
              <AlertCircle className="w-5.5 h-5.5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-bold text-white">Payments Reloading</h2>
              <p className="text-xs text-[#9CA3AF]">
                Could not load payment view cleanly. Tap Retry to open Deposit again.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={this.props.onClose}
                className="h-10 rounded-xl bg-[#24262D] text-xs font-semibold text-white cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => this.setState({ hasError: false })}
                className="h-10 rounded-xl bg-[#00F028] text-[#051207] text-xs font-bold cursor-pointer"
              >
                Retry Deposit
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const PaymentsViewContent: React.FC<PaymentsViewProps> = ({
  onClose,
  isPhoneFrame,
  accountType,
  liveCurrency = 'BDT',
  currencyConfigs,
  paymentMethods,
  promoCodes,
  smartStatusUsdTarget = 100,
  brandName = 'Quttex',
  onSwitchAccount,
  demoBalance,
  liveBalance,
  liveDepositedTotal,
  vaultBalance,
  onTopUpDemo,
  onDepositLive,
  onWithdrawLive,
  onTransferFunds,
  transactions,
}) => {
  const [subPage, setSubPage] = useState<PaymentsSubPage>('main');
  const [flowMode, setFlowMode] = useState<'deposit' | 'withdraw'>('deposit');

  const ccyMap = currencyConfigs ?? DEFAULT_CURRENCY_CONFIGS;
  const activeCurrencyConfig = ccyMap[liveCurrency] ?? DEFAULT_CURRENCY_CONFIGS.BDT;
  const bdtRatePerUsd = ccyMap.BDT?.ratePerUsd ?? 120;

  const activeMethods = useMemo(() => {
    const source = paymentMethods && paymentMethods.length > 0 ? paymentMethods : DEFAULT_PAYMENT_METHODS;
    const enabled = source.filter((m) => m.enabled !== false);
    return enabled.length > 0 ? enabled : source;
  }, [paymentMethods]);

  const activeWithdrawMethods = useMemo(() => {
    const source = paymentMethods && paymentMethods.length > 0 ? paymentMethods : DEFAULT_PAYMENT_METHODS;
    const enabled = source.filter((m) => m.enabled !== false && m.withdrawEnabled !== false);
    return enabled.length > 0 ? enabled : activeMethods;
  }, [paymentMethods, activeMethods]);

  const activePromosList = useMemo(() => {
    const source = promoCodes && promoCodes.length > 0 ? promoCodes : DEFAULT_PROMO_CODES;
    return source.filter((p) => p.enabled !== false);
  }, [promoCodes]);

  // Shared active payment method (default Nagad or first enabled)
  const [selectedMethodId, setSelectedMethodId] = useState<string>('nagad');
  const [methodCategory, setMethodCategory] = useState<MethodCategory>('All');

  const depositPresets = useMemo(
    () =>
      activeCurrencyConfig.quickDepositPresets?.length === 4
        ? activeCurrencyConfig.quickDepositPresets
        : (DEFAULT_CURRENCY_CONFIGS[liveCurrency] ?? DEFAULT_CURRENCY_CONFIGS.BDT)
            .quickDepositPresets,
    [activeCurrencyConfig.quickDepositPresets, liveCurrency]
  );

  const withdrawPresets = useMemo(
    () =>
      activeCurrencyConfig.quickWithdrawPresets?.length === 4
        ? activeCurrencyConfig.quickWithdrawPresets
        : (DEFAULT_CURRENCY_CONFIGS[liveCurrency] ?? DEFAULT_CURRENCY_CONFIGS.BDT)
            .quickWithdrawPresets,
    [activeCurrencyConfig.quickWithdrawPresets, liveCurrency]
  );

  // Deposit & Withdraw amounts synced to active currency presets
  const [depositAmt, setDepositAmt] = useState<number>(() => depositPresets[1] ?? 3600);
  const [customPromos, setCustomPromos] = useState<PromoCodeConfig[]>([]);
  const [selectedPromoCode, setSelectedPromoCode] = useState<string | null>(null);
  const [showCustomPromoInput, setShowCustomPromoInput] = useState(false);
  const [customPromoInput, setCustomPromoInput] = useState('');

  const [withdrawAmt, setWithdrawAmt] = useState<number>(() => withdrawPresets[0] ?? 1500);
  const [withdrawDestination, setWithdrawDestination] = useState<string>('00');

  // Reset presets when currency changes
  useEffect(() => {
    setDepositAmt(depositPresets[1] ?? depositPresets[0] ?? 100);
    setWithdrawAmt(withdrawPresets[0] ?? 100);
  }, [liveCurrency, depositPresets, withdrawPresets]);

  const modeMethods = flowMode === 'withdraw' ? activeWithdrawMethods : activeMethods;

  // Ensure selected method exists in enabled methods for the current flowMode
  useEffect(() => {
    if (!modeMethods.some((m) => m.id === selectedMethodId) && modeMethods.length > 0) {
      setSelectedMethodId(modeMethods[0].id);
    }
  }, [modeMethods, selectedMethodId]);

  // Checkout state
  const [checkoutRefId, setCheckoutRefId] = useState<string>('');
  const [invoiceCode, setInvoiceCode] = useState<string>('');
  const [senderWalletNumber, setSenderWalletNumber] = useState<string>('');
  const [gatewayCountdownSec, setGatewayCountdownSec] = useState<number>(900);
  const [submittedPendingSummary, setSubmittedPendingSummary] = useState<{
    methodId: string;
    methodName: string;
    amount: number;
    bonusAmount: number;
    displayCurrency?: AccountCurrency;
    bdtAmount?: number;
    trxId: string;
    sender: string;
    invoice: string;
  } | null>(null);
  const [copiedAgent, setCopiedAgent] = useState<boolean>(false);
  const [selectedAgentIdx, setSelectedAgentIdx] = useState<number>(0);
  const [qrImgFailed, setQrImgFailed] = useState<boolean>(false);

  const selectedMethod =
    modeMethods.find((m) => m.id === selectedMethodId) ?? modeMethods[0];

  const merchantAccounts = useMemo(() => {
    const raw = Array.isArray(selectedMethod?.agentAccounts)
      ? selectedMethod.agentAccounts.map((s) => s.trim()).filter(Boolean)
      : [];
    if (raw.length > 0) return raw;
    return selectedMethod?.agentAccount ? [selectedMethod.agentAccount] : [];
  }, [selectedMethod]);

  const activeMerchantAccount =
    merchantAccounts[selectedAgentIdx] ?? merchantAccounts[0] ?? selectedMethod?.agentAccount ?? '';

  useEffect(() => {
    setSelectedAgentIdx(0);
  }, [selectedMethodId]);

  useEffect(() => {
    if (selectedAgentIdx >= merchantAccounts.length) {
      setSelectedAgentIdx(0);
    }
  }, [selectedAgentIdx, merchantAccounts.length]);

  useEffect(() => {
    setQrImgFailed(false);
  }, [selectedMethodId, selectedMethod?.qrCodeUrl]);

  useEffect(() => {
    if (subPage !== 'checkout' || flowMode !== 'deposit') return;
    setGatewayCountdownSec(900);
    const timer = window.setInterval(() => {
      setGatewayCountdownSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [subPage, flowMode, selectedMethodId]);

  // Transfer state
  const [transferDir, setTransferDir] = useState<'live_to_vault' | 'vault_to_live'>('live_to_vault');
  const [transferAmt, setTransferAmt] = useState<number>(500);

  // Transactions filter
  const [txFilter, setTxFilter] = useState<'all' | 'deposit' | 'withdraw' | 'transfer'>('all');

  // Feedback banners
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const msgTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (msgTimerRef.current) window.clearTimeout(msgTimerRef.current);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleGatewayComplete = useCallback(() => {
    setSubPage('checkout');
  }, []);

  const handleGatewayCancel = useCallback(() => {
    setSubPage(flowMode);
  }, [flowMode]);

  const isMfsGateway = (id: string) => id === 'bkash' || id === 'nagad';
  const safeBdtRate = Math.max(0.0001, bdtRatePerUsd);
  const activeRatePerUsd = Math.max(0.0001, activeCurrencyConfig.ratePerUsd || 1);
  const convertCurrencyToBdt = (amt: number) => Math.round((amt / activeRatePerUsd) * safeBdtRate);
  const effectiveRateToBdt = Number((safeBdtRate / activeRatePerUsd).toFixed(2));
  const dollarDepositCcy: AccountCurrency = liveCurrency === 'USDT' ? 'USDT' : 'USD';
  const dollarDepositConfig =
    ccyMap[dollarDepositCcy] ?? DEFAULT_CURRENCY_CONFIGS[dollarDepositCcy] ?? activeCurrencyConfig;
  const dollarDepositRatePerUsd = Math.max(0.0001, dollarDepositConfig.ratePerUsd || 1);
  const isSelectedMfs = isMfsGateway(selectedMethod.id);
  const isDollarOnlyDeposit = flowMode === 'deposit' && !isSelectedMfs;
  const activeFormCurrency: AccountCurrency = isDollarOnlyDeposit ? dollarDepositCcy : liveCurrency;

  const getMethodBounds = useCallback(
    (m: PaymentMethodConfig, mode: 'deposit' | 'withdraw') => {
      const mfs = isMfsGateway(m.id);
      const safeMinBdt =
        Number.isFinite(m.minBdt) && m.minBdt > 0 ? m.minBdt : mfs ? 500 : 960;
      const safeMaxBdt =
        Number.isFinite(m.maxBdt) && m.maxBdt >= safeMinBdt
          ? m.maxBdt
          : mfs
          ? 20000
          : 1800000;

      if (mode === 'withdraw') {
        const currencyMin = Number.isFinite(activeCurrencyConfig.minWithdraw)
          ? Math.max(0, activeCurrencyConfig.minWithdraw)
          : 0;
        const rawCurrencyMax = Number.isFinite(activeCurrencyConfig.maxWithdraw)
          ? activeCurrencyConfig.maxWithdraw
          : 1800000;
        const currencyMax = Math.max(currencyMin, rawCurrencyMax);
        const hasCustomWdMin = typeof m.withdrawMinBdt === 'number' && m.withdrawMinBdt > 0;
        const hasCustomWdMax = typeof m.withdrawMaxBdt === 'number' && m.withdrawMaxBdt > 0;

        const min = hasCustomWdMin
          ? convertBdtToCurrency(m.withdrawMinBdt!, activeCurrencyConfig, bdtRatePerUsd)
          : currencyMin;
        const rawMax = hasCustomWdMax
          ? convertBdtToCurrency(m.withdrawMaxBdt!, activeCurrencyConfig, bdtRatePerUsd)
          : currencyMax;
        const max = Math.max(min, rawMax);
        return { min, max };
      }

      if (!mfs) {
        const explicitMin = m.minByCurrency?.[dollarDepositCcy];
        const gatewayMin = convertBdtToCurrency(safeMinBdt, dollarDepositConfig, bdtRatePerUsd);
        const ccyMin =
          Number.isFinite(dollarDepositConfig.minDeposit) && dollarDepositConfig.minDeposit > 0
            ? dollarDepositConfig.minDeposit
            : 0;
        const min =
          typeof explicitMin === 'number' && Number.isFinite(explicitMin) && explicitMin > 0
            ? explicitMin
            : safeMinBdt !== 960
            ? gatewayMin
            : ccyMin > 0 && ccyMin !== 10
            ? ccyMin
            : gatewayMin;

        const gatewayMax = convertBdtToCurrency(safeMaxBdt, dollarDepositConfig, bdtRatePerUsd);
        const ccyMax =
          Number.isFinite(dollarDepositConfig.maxDeposit) && dollarDepositConfig.maxDeposit > 0
            ? dollarDepositConfig.maxDeposit
            : 1800000;
        const max = Math.max(min, Math.min(ccyMax, gatewayMax));
        return { min, max };
      }

      const explicitMfsMin = m.minByCurrency?.[liveCurrency];
      const gatewayMin = convertBdtToCurrency(safeMinBdt, activeCurrencyConfig, bdtRatePerUsd);
      const min =
        typeof explicitMfsMin === 'number' && Number.isFinite(explicitMfsMin) && explicitMfsMin > 0
          ? explicitMfsMin
          : gatewayMin;

      const gatewayMax = convertBdtToCurrency(safeMaxBdt, activeCurrencyConfig, bdtRatePerUsd);
      const currencyMax =
        Number.isFinite(activeCurrencyConfig.maxDeposit) && activeCurrencyConfig.maxDeposit > 0
          ? activeCurrencyConfig.maxDeposit
          : 1800000;
      const max = Math.max(min, Math.min(currencyMax, gatewayMax));
      return { min, max };
    },
    [
      activeCurrencyConfig,
      bdtRatePerUsd,
      dollarDepositCcy,
      dollarDepositConfig,
      liveCurrency,
    ]
  );

  const selectedBounds = getMethodBounds(selectedMethod, flowMode);
  const showMfsBdtConversion = isSelectedMfs && liveCurrency !== 'BDT';

  const effectiveWithdrawPresets = useMemo(
    () =>
      withdrawPresets
        .map((v) => Math.min(selectedBounds.max, Math.max(selectedBounds.min, v)))
        .filter((v, idx, arr) => arr.indexOf(v) === idx),
    [withdrawPresets, selectedBounds.min, selectedBounds.max]
  );

  const activeDepositPresets = useMemo(() => {
    const minVal = selectedBounds.min;
    const maxVal = selectedBounds.max;
    const formCcyCfg = ccyMap[activeFormCurrency] ?? activeCurrencyConfig;
    const rawCcyPresets =
      Array.isArray(formCcyCfg.quickDepositPresets) && formCcyCfg.quickDepositPresets.length > 0
        ? formCcyCfg.quickDepositPresets
        : depositPresets;

    const scaledCandidates =
      showMfsBdtConversion && activeFormCurrency !== 'BDT'
        ? [
            minVal,
            Number((10 * activeRatePerUsd).toFixed(2)),
            Number((25 * activeRatePerUsd).toFixed(2)),
            Number((100 * activeRatePerUsd).toFixed(2)),
          ]
        : rawCcyPresets;

    const higherCandidates = scaledCandidates
      .filter((v) => Number.isFinite(v) && v > minVal + 0.005 && v <= maxVal)
      .sort((a, b) => a - b);

    const out: number[] = [minVal];
    for (const v of higherCandidates) {
      if (!out.some((x) => Math.abs(x - v) < 0.005)) {
        out.push(v);
      }
      if (out.length >= 4) break;
    }

    const fallbackMultipliers = [2, 5, 10];
    for (const mult of fallbackMultipliers) {
      if (out.length >= 4) break;
      const candidate = Number((minVal * mult).toFixed(minVal >= 50 ? 0 : 2));
      if (candidate <= maxVal && !out.some((x) => Math.abs(x - candidate) < 0.005)) {
        out.push(candidate);
      }
    }

    return out;
  }, [
    selectedBounds.min,
    selectedBounds.max,
    ccyMap,
    activeFormCurrency,
    activeCurrencyConfig,
    depositPresets,
    showMfsBdtConversion,
    activeRatePerUsd,
  ]);

  useEffect(() => {
    if (flowMode !== 'deposit') return;
    setDepositAmt((curr) => {
      if (curr < selectedBounds.min) return activeDepositPresets[0] ?? selectedBounds.min;
      if (curr > selectedBounds.max) return selectedBounds.max;
      return curr;
    });
  }, [flowMode, selectedBounds.min, selectedBounds.max, activeDepositPresets]);

  const prevDollarDepositRef = useRef<boolean>(isDollarOnlyDeposit);
  useEffect(() => {
    if (prevDollarDepositRef.current === isDollarOnlyDeposit) return;
    prevDollarDepositRef.current = isDollarOnlyDeposit;
    if (isDollarOnlyDeposit) {
      setDepositAmt((curr) => {
        const converted =
          liveCurrency === 'USD' || liveCurrency === 'USDT'
            ? curr
            : Math.round((curr / activeRatePerUsd) * dollarDepositRatePerUsd);
        if (converted >= selectedBounds.min && converted <= selectedBounds.max) {
          return converted;
        }
        return activeDepositPresets[1] ?? activeDepositPresets[0] ?? selectedBounds.min;
      });
    } else if (flowMode === 'deposit') {
      setDepositAmt(activeDepositPresets[1] ?? activeDepositPresets[0] ?? selectedBounds.min);
    }
  }, [
    isDollarOnlyDeposit,
    liveCurrency,
    activeRatePerUsd,
    dollarDepositRatePerUsd,
    selectedBounds.min,
    selectedBounds.max,
    flowMode,
    activeDepositPresets,
  ]);

  const filteredMethods = useMemo(
    () =>
      methodCategory === 'All'
        ? modeMethods
        : modeMethods.filter((m) =>
            (Array.isArray(m.category) ? m.category : []).includes(methodCategory)
          ),
    [methodCategory, modeMethods]
  );

  const filteredTx = useMemo(() => {
    const safeList = Array.isArray(transactions) ? transactions : [];
    return txFilter === 'all' ? safeList : safeList.filter((t) => t.type === txFilter);
  }, [txFilter, transactions]);

  const combinedPromos = [...customPromos, ...activePromosList];
  const activePromo = combinedPromos.find((p) => p.code === selectedPromoCode) ?? null;

  const showNotice = (type: 'success' | 'error', text: string) => {
    if (type === 'success') {
      setErrorMsg(null);
      setSuccessMsg(text);
    } else {
      setSuccessMsg(null);
      setErrorMsg(text);
    }
    if (msgTimerRef.current) window.clearTimeout(msgTimerRef.current);
    msgTimerRef.current = window.setTimeout(() => {
      setSuccessMsg(null);
      setErrorMsg(null);
    }, 3400);
  };

  const handleClose = () => {
    setSubPage('main');
    setSuccessMsg(null);
    setErrorMsg(null);
    setShowCustomPromoInput(false);
    onClose();
  };

  const handleBack = () => {
    setSuccessMsg(null);
    setErrorMsg(null);
    if (subPage === 'select_method') {
      setSubPage(flowMode);
    } else if (subPage === 'checkout') {
      setSubPage(flowMode);
    } else if (subPage === 'deposit_pending') {
      setSubPage('transactions');
    } else {
      setSubPage('main');
    }
  };

  const handleCopyAgent = async () => {
    try {
      await navigator.clipboard.writeText(activeMerchantAccount);
    } catch {
      // ignore
    }
    setCopiedAgent(true);
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopiedAgent(false), 1800);
  };

  const containerClasses = isPhoneFrame
    ? 'absolute inset-0 z-50 bg-[#121315] flex flex-col overflow-hidden'
    : 'fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end lg:items-stretch lg:justify-end lg:p-0';

  const sheetClasses = isPhoneFrame
    ? 'relative w-full h-full bg-[#121315] flex flex-col overflow-hidden'
    : 'relative w-full h-full lg:w-[400px] xl:w-[420px] lg:h-full bg-[#121315] lg:shadow-[-20px_0_60px_rgba(0,0,0,0.8)] flex flex-col overflow-hidden';

  const smartThreshold = Math.max(
    1,
    convertBdtToCurrency(
      smartStatusUsdTarget * bdtRatePerUsd,
      activeCurrencyConfig,
      bdtRatePerUsd
    )
  );
  const depositCreditForProgress = isDollarOnlyDeposit
    ? depositAmt * (activeRatePerUsd / dollarDepositRatePerUsd)
    : depositAmt;
  const projectedProgress = Math.min(
    100,
    Math.round(
      ((liveDepositedTotal + (flowMode === 'deposit' ? depositCreditForProgress : 0)) /
        smartThreshold) *
        100
    )
  );
  const totalBonusPct =
    (activePromo ? activePromo.bonusPercent : 0) +
    (activeCurrencyConfig.depositBonusPercent || 0);
  const depositBonusAmt = totalBonusPct > 0 ? (depositAmt * totalBonusPct) / 100 : 0;

  return (
    <div onClick={!isPhoneFrame ? handleClose : undefined} className={containerClasses}>
      <div
        onClick={!isPhoneFrame ? (e) => e.stopPropagation() : undefined}
        className={sheetClasses}
      >
        {subPage === 'gateway_loading' && (
          <PaymentGatewayLoader
            flowMode={flowMode}
            methodId={selectedMethod.id}
            methodName={selectedMethod.name}
            amount={flowMode === 'deposit' ? depositAmt : withdrawAmt}
            currency={activeFormCurrency}
            brandName={brandName}
            onComplete={handleGatewayComplete}
            onCancel={handleGatewayCancel}
          />
        )}
        {/* Top Bar */}
        <div className="px-4 pt-3.5 pb-1 flex items-center justify-between shrink-0">
          {subPage === 'main' ? (
            <h1 className="text-[24px] font-bold text-white tracking-tight">Payments</h1>
          ) : (
            <button
              type="button"
              onClick={handleBack}
              aria-label="Back"
              className="w-9 h-9 -ml-1.5 rounded-xl hover:bg-[#1D1F24] text-white flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="w-5.5 h-5.5" />
            </button>
          )}

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close Payments"
            className="w-9 h-9 rounded-xl hover:bg-[#1D1F24] text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5.5 h-5.5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 pb-6">
          {successMsg && (
            <div className="mb-3 p-3 rounded-xl bg-[#13291A] border border-[#2AD365]/40 text-xs text-[#2AD365] font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}
          {errorMsg && (
            <div className="mb-3 p-3 rounded-xl bg-[#2C161A] border border-[#FF5A65]/40 text-xs text-[#FF5A65] font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* ================= 0. PAYMENTS HOME SCREEN ================= */}
          {subPage === 'main' && (
            <div className="space-y-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setFlowMode('deposit');
                  setSubPage('deposit');
                }}
                className="w-full h-[54px] rounded-2xl bg-[#00F028] hover:bg-[#00DE24] active:scale-[0.99] text-[#051207] font-semibold text-[15.5px] relative flex items-center justify-center px-4 transition-all cursor-pointer"
              >
                <Wallet className="w-5 h-5 stroke-[1.9] absolute left-4 text-[#051207]" />
                <span>Deposit</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setFlowMode('withdraw');
                  setSubPage('withdraw');
                }}
                className="w-full h-[54px] rounded-2xl bg-[#222327] hover:bg-[#2A2B30] active:scale-[0.99] text-white font-semibold text-[15.5px] relative flex items-center justify-center px-4 transition-all cursor-pointer"
              >
                <WithdrawWalletIcon className="w-5 h-5 absolute left-4 text-white" />
                <span>Withdraw</span>
              </button>

              <button
                type="button"
                onClick={() => setSubPage('transfer')}
                className="w-full h-[54px] rounded-2xl bg-[#222327] hover:bg-[#2A2B30] active:scale-[0.99] text-white font-semibold text-[15.5px] relative flex items-center justify-center px-4 transition-all cursor-pointer"
              >
                <ArrowLeftRight className="w-5 h-5 stroke-[1.9] absolute left-4 text-white" />
                <span>Transfer</span>
              </button>

              <button
                type="button"
                onClick={() => setSubPage('transactions')}
                className="w-full h-[54px] rounded-2xl bg-[#222327] hover:bg-[#2A2B30] active:scale-[0.99] text-white font-semibold text-[15.5px] relative flex items-center justify-center px-4 transition-all cursor-pointer"
              >
                <History className="w-5 h-5 stroke-[1.9] absolute left-4 text-white" />
                <span>Transactions</span>
              </button>
            </div>
          )}

          {/* ================= 1. DEPOSIT & WITHDRAW FORM (EXACT SCREENSHOT 1) ================= */}
          {(subPage === 'deposit' || subPage === 'withdraw') && (
            <div className="space-y-4 pt-1">
              <h1 className="text-[26px] font-bold text-white tracking-tight">
                {subPage === 'deposit' ? 'Deposit' : 'Withdraw'}
              </h1>

              {/* Payment Method Selector Card (Clicking opens Screenshot 2: Select Payment Method) */}
              <button
                type="button"
                onClick={() => setSubPage('select_method')}
                className="w-full px-4 py-3.5 rounded-2xl bg-[#1E1F23] hover:bg-[#25272D] border border-[#282A30] flex items-center justify-between transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <PaymentMethodBadge id={selectedMethod.id} size="sm" />
                  <span className="text-[15.5px] font-semibold text-white truncate">
                    {selectedMethod.name}
                  </span>
                </div>
                <ChevronRight className="w-4.5 h-4.5 text-[#9CA3AF] shrink-0" />
              </button>

              {/* Promo Code Section (Deposit) OR Destination Input (Withdraw) */}
              {subPage === 'deposit' ? (
                <div className="space-y-2.5">
                  <div className="text-[15.5px] font-bold text-white">Promo Code</div>

                  <div className="flex items-stretch gap-2.5 overflow-x-auto pb-1">
                    {/* Add Promo (+) square */}
                    <button
                      type="button"
                      onClick={() => setShowCustomPromoInput((v) => !v)}
                      aria-label="Add custom promo code"
                      className="w-12 min-h-[58px] rounded-xl bg-[#1E1F23] hover:bg-[#26282E] border border-[#2A2C33] flex items-center justify-center text-[#D1D5DB] shrink-0 cursor-pointer transition-colors"
                    >
                      <Plus className="w-4.5 h-4.5" />
                    </button>

                    {/* Ticket Promo Cards with semicircular side notches */}
                    {combinedPromos.map((promo) => {
                      const active = selectedPromoCode === promo.code;
                      return (
                        <button
                          key={promo.code}
                          type="button"
                          onClick={() =>
                            setSelectedPromoCode((curr) =>
                              curr === promo.code ? null : promo.code
                            )
                          }
                          className={`relative min-w-[148px] px-4 py-2.5 rounded-xl border text-left shrink-0 transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#17281C] border-[#00F028]'
                              : 'bg-[#1E1F23] hover:bg-[#25272D] border-[#2A2C33]'
                          }`}
                        >
                          {/* Left & Right Ticket Notches */}
                          <span className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-3.5 rounded-full bg-[#121315]" />
                          <span className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 w-2.5 h-3.5 rounded-full bg-[#121315]" />

                          <div className="text-[11px] font-extrabold tracking-wide text-white uppercase">
                            {promo.code}
                          </div>
                          <div className="text-[12px] text-[#9CA3AF] mt-0.5 whitespace-nowrap">
                            {promo.subtitle}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {showCustomPromoInput && (
                    <div className="flex items-center gap-2 pt-0.5">
                      <input
                        type="text"
                        value={customPromoInput}
                        onChange={(e) => setCustomPromoInput(e.target.value.toUpperCase())}
                        placeholder="Enter promo code (e.g. ONPAY)"
                        className="flex-1 h-10 px-3 rounded-xl bg-[#191A1D] border border-[#2C2E35] text-xs font-bold uppercase text-white placeholder-[#6B707B] focus:outline-none focus:border-[#00F028]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const code = customPromoInput.trim().toUpperCase();
                          if (code.length < 3) {
                            showNotice('error', 'Promo code must be at least 3 characters.');
                            return;
                          }
                          if (!combinedPromos.some((p) => p.code === code)) {
                            setCustomPromos((prev) => [
                              { code, subtitle: 'Up to 50% Bonus', bonusPercent: 50, enabled: true },
                              ...prev,
                            ]);
                          }
                          setSelectedPromoCode(code);
                          setCustomPromoInput('');
                          setShowCustomPromoInput(false);
                          showNotice('success', `Promo code ${code} applied!`);
                        }}
                        className="h-10 px-4 rounded-xl bg-[#00F028] text-[#051207] text-xs font-bold cursor-pointer"
                      >
                        Apply
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[15.5px] font-bold text-white">
                      {selectedMethod.withdrawFieldLabel?.trim()
                        ? selectedMethod.withdrawFieldLabel
                        : selectedMethod.isCrypto
                        ? 'Wallet ID / Address'
                        : `${selectedMethod.name} Wallet / Number`}
                    </span>
                    <span className="text-[11px] text-[#8A8F9A] font-mono-num">
                      Available: {liveCurrency} {liveBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="rounded-2xl bg-[#191A1D] border border-[#2C2E35] focus-within:border-[#4A4E5A] px-4 py-2">
                    <div className="text-[11px] text-[#8A8F9A]">
                      {selectedMethod.isCrypto ? 'Wallet ID / UID' : 'Wallet ID / Account Number'}
                    </div>
                    <input
                      type="text"
                      value={withdrawDestination}
                      onFocus={() => {
                        if (withdrawDestination === '00') setWithdrawDestination('');
                      }}
                      onBlur={() => {
                        if (!withdrawDestination.trim()) setWithdrawDestination('00');
                      }}
                      onChange={(e) => setWithdrawDestination(e.target.value)}
                      placeholder="00"
                      className="w-full bg-transparent text-[15px] font-bold font-mono-num text-white placeholder-[#6B707B] focus:outline-none mt-0.5"
                    />
                  </div>
                </div>
              )}

              {/* Amount Section */}
              <div className="space-y-2.5">
                <div className="text-[15.5px] font-bold text-white">Amount</div>

                <div className="rounded-2xl bg-[#191A1D] border border-[#2C2E35] focus-within:border-[#4A4E5A] px-4 py-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-[#8A8F9A]">Amount</span>
                    {subPage === 'withdraw' && (
                      <button
                        type="button"
                        onClick={() =>
                          setWithdrawAmt(
                            Math.min(selectedBounds.max, Number(liveBalance.toFixed(2)))
                          )
                        }
                        disabled={liveBalance <= 0}
                        className="text-[11px] font-bold text-[#00F028] disabled:opacity-40 cursor-pointer"
                      >
                        Use Max
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="text-[16.5px] font-semibold text-white">
                      {activeFormCurrency}
                    </span>
                    <input
                      type="number"
                      step="any"
                      min={selectedBounds.min}
                      value={subPage === 'deposit' ? depositAmt : withdrawAmt}
                      onChange={(e) => {
                        const n = Number(e.target.value);
                        const safeVal = Number.isFinite(n)
                          ? Math.max(0, Math.min(selectedBounds.max, n))
                          : 0;
                        if (subPage === 'deposit') setDepositAmt(safeVal);
                        else setWithdrawAmt(safeVal);
                      }}
                      className="w-full min-w-0 bg-transparent text-[16.5px] font-semibold font-mono-num text-white focus:outline-none"
                    />
                  </div>
                </div>

                {/* 4 Quick Currency Preset Chips */}
                <div className="grid grid-cols-4 gap-2">
                  {(subPage === 'deposit' ? activeDepositPresets : effectiveWithdrawPresets).map(
                    (preset) => {
                      const currentVal = subPage === 'deposit' ? depositAmt : withdrawAmt;
                      const active = Math.abs(currentVal - preset) < 0.005;
                      const formattedPreset = Number.isInteger(preset)
                        ? preset.toLocaleString()
                        : preset.toFixed(2);
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() =>
                            subPage === 'deposit' ? setDepositAmt(preset) : setWithdrawAmt(preset)
                          }
                          className={`h-9 rounded-xl text-[12px] font-semibold font-mono-num border transition-colors cursor-pointer whitespace-nowrap px-1 truncate ${
                            active
                              ? 'bg-[#252A26] border-[#00F028] text-white'
                              : 'bg-[#1E1F23] hover:bg-[#26282E] border-[#2A2C33] text-[#D1D5DB]'
                          }`}
                        >
                          {activeFormCurrency} {formattedPreset}
                        </button>
                      );
                    }
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 text-[11.5px] text-[#8D929D] font-mono-num pt-0.5">
                  <span>
                    Min:{' '}
                    <strong className="text-[#D1D5DB]">
                      {activeFormCurrency}{' '}
                      {Number.isInteger(selectedBounds.min)
                        ? selectedBounds.min.toLocaleString()
                        : selectedBounds.min.toFixed(2)}
                    </strong>
                  </span>
                  <span>
                    Max:{' '}
                    <strong className="text-[#D1D5DB]">
                      {activeFormCurrency}{' '}
                      {Number.isInteger(selectedBounds.max)
                        ? selectedBounds.max.toLocaleString()
                        : selectedBounds.max.toFixed(2)}
                    </strong>
                  </span>
                </div>

                {subPage === 'withdraw' && selectedMethod.withdrawInstruction?.trim() && (
                  <div className="px-3 py-2 rounded-xl bg-[#181A20] border border-[#252832] text-[11px] text-[#9CA3AF] leading-snug">
                    {selectedMethod.withdrawInstruction}
                  </div>
                )}

                {/* Smart Status Progress Track */}
                {subPage === 'deposit' && (
                  <div className="space-y-2 pt-1">
                    <div className="w-full h-[3px] rounded-full bg-[#2C2E35] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#4C7BFF] transition-all duration-300"
                        style={{ width: `${Math.max(4, projectedProgress)}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[12px] text-[#8D929D]">
                      <span>
                        Deposit{' '}
                        <button
                          type="button"
                          onClick={() =>
                            setDepositAmt(
                              isDollarOnlyDeposit
                                ? Math.min(
                                    selectedBounds.max,
                                    Math.max(
                                      selectedBounds.min,
                                      Number(
                                        (smartStatusUsdTarget * dollarDepositRatePerUsd).toFixed(2)
                                      )
                                    )
                                  )
                                : Math.min(
                                    selectedBounds.max,
                                    Math.max(selectedBounds.min, smartThreshold)
                                  )
                            )
                          }
                          className="underline decoration-[#6B707B] underline-offset-2 hover:text-white cursor-pointer"
                        >
                          USD {smartStatusUsdTarget}
                        </button>{' '}
                        to get Smart Status
                      </span>
                      <svg width="16" height="18" viewBox="0 0 18 22" className="shrink-0">
                        <path d="M9 1 L17 11 L9 21 L1 11 Z" fill="#4C7BFF" />
                      </svg>
                    </div>
                  </div>
                )}
              </div>

              {/* Summary */}
              {(() => {
                const wdFeePct = selectedMethod.withdrawFeePercent ?? selectedMethod.feePercent;
                const wdFeeAmt = wdFeePct > 0 ? (withdrawAmt * wdFeePct) / 100 : 0;
                const wdNetAmt = Math.max(0, withdrawAmt - wdFeeAmt);
                return (
                  <div className="space-y-2 pt-1">
                    <div className="text-[15.5px] font-bold text-white">Summary</div>
                    <div className="flex items-center gap-2 text-[14px]">
                      <span className="text-[#8D929D] shrink-0">
                        {subPage === 'deposit' ? 'Real funds' : 'Withdrawal amount'}
                      </span>
                      <span className="flex-1 border-b border-dotted border-[#2E313A] translate-y-0.5" />
                      <span className="text-white font-mono-num font-semibold shrink-0">
                        {activeFormCurrency}{' '}
                        {(subPage === 'deposit' ? depositAmt : withdrawAmt).toLocaleString('en-US', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </span>
                    </div>

                    {subPage === 'withdraw' && (
                      <div className="flex items-center gap-2 text-[13.5px]">
                        <span className="text-[#8D929D] shrink-0">
                          Net payout {wdFeePct > 0 ? `(${wdFeePct}% fee)` : '(0% fee)'}
                        </span>
                        <span className="flex-1 border-b border-dotted border-[#2E313A] translate-y-0.5" />
                        <span className="text-[#00F028] font-mono-num font-semibold shrink-0">
                          {activeFormCurrency}{' '}
                          {wdNetAmt.toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      </div>
                    )}

                    {subPage === 'deposit' && totalBonusPct > 0 && (
                      <div className="flex items-center gap-2 text-[13.5px]">
                        <span className="text-[#00F028] shrink-0">
                          Bonus ({activePromo ? `${activePromo.code} ` : ''}+{totalBonusPct}%)
                        </span>
                        <span className="flex-1 border-b border-dotted border-[#2E313A] translate-y-0.5" />
                        <span className="text-[#00F028] font-mono-num font-semibold shrink-0">
                          +{activeFormCurrency}{' '}
                          {depositBonusAmt.toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Next Button */}
              <button
                type="button"
                onClick={() => {
                  const amt = subPage === 'deposit' ? depositAmt : withdrawAmt;
                  if (amt < selectedBounds.min) {
                    showNotice(
                      'error',
                      showMfsBdtConversion
                        ? `Minimum for ${selectedMethod.name} is ${activeFormCurrency} ${selectedBounds.min.toFixed(2)}.`
                        : `Minimum for ${selectedMethod.name} is ${activeFormCurrency} ${selectedBounds.min.toLocaleString()}.`
                    );
                    return;
                  }
                  if (amt > selectedBounds.max) {
                    showNotice(
                      'error',
                      `Maximum for ${selectedMethod.name} is ${activeFormCurrency} ${selectedBounds.max.toLocaleString()}.`
                    );
                    return;
                  }
                  if (subPage === 'withdraw') {
                    const cleanDest = withdrawDestination.trim();
                    if (
                      !cleanDest ||
                      cleanDest === '00' ||
                      /^0+$/.test(cleanDest) ||
                      cleanDest.length < 4
                    ) {
                      showNotice(
                        'error',
                        `Please enter a valid ${selectedMethod.name} wallet ID / number.`
                      );
                      return;
                    }
                    if (amt > liveBalance) {
                      showNotice('error', `Insufficient ${liveCurrency} Account balance for withdrawal.`);
                      return;
                    }
                  }
                  const inv = `${selectedMethod.id.toUpperCase().slice(0, 3)}-${Math.floor(
                    100000 + Math.random() * 899999
                  )}`;
                  setInvoiceCode(inv);
                  if (subPage === 'deposit') {
                    setCheckoutRefId('');
                    setSenderWalletNumber('');
                  } else {
                    setCheckoutRefId(inv);
                  }
                  setSubPage('gateway_loading');
                }}
                className="w-full h-[52px] rounded-2xl bg-[#00F028] hover:bg-[#00DE24] active:scale-[0.99] text-[#051207] font-bold text-[15.5px] transition-all cursor-pointer"
              >
                Next
              </button>

              {/* 256-bit SSL Security Footer */}
              <div className="pt-2 pb-1 text-center space-y-2.5">
                <div className="w-11 h-11 rounded-xl bg-[#191A1D] border border-[#26282E] mx-auto flex items-center justify-center">
                  <Lock className="w-5 h-5 text-[#2AD365]" />
                </div>
                <p className="text-[11.5px] text-[#6B707B] leading-snug max-w-[300px] mx-auto">
                  Your data is encrypted using 256-bit SSL certificates, providing you with the
                  strongest security available
                </p>
              </div>
            </div>
          )}

          {/* ================= 2. SELECT PAYMENT METHOD (EXACT SCREENSHOT 2) ================= */}
          {subPage === 'select_method' && (
            <div className="space-y-3.5 pt-1">
              <h1 className="text-[26px] font-bold text-white tracking-tight">
                Select Payment Method
              </h1>

              {/* Category Filter Pills */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {(
                  [
                    { id: 'All', label: 'All' },
                    { id: 'Recommended', label: 'Recommended' },
                    { id: 'E-payment systems', label: 'E-payment systems' },
                    { id: 'Crypto', label: 'Crypto ✨' },
                  ] as const
                ).map((cat) => {
                  const active = methodCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setMethodCategory(cat.id)}
                      className={`h-8.5 px-3.5 rounded-full text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#2C2E35] text-white border border-[#3E414A]'
                          : 'bg-transparent text-[#D1D5DB] border border-[#2A2C33] hover:bg-[#1E1F24]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>

              {/* Payment Method List */}
              <div className="-mx-4 divide-y divide-[#1E2025]">
                {filteredMethods.map((method) => {
                  const isSelected = method.id === selectedMethodId;
                  const bounds = getMethodBounds(method, flowMode);
                  const methodIsDollarDeposit = flowMode === 'deposit' && !isMfsGateway(method.id);
                  const rowCurrency = methodIsDollarDeposit ? dollarDepositCcy : liveCurrency;
                  return (
                    <button
                      key={method.id}
                      type="button"
                      onClick={() => {
                        setSelectedMethodId(method.id);
                        if (flowMode === 'deposit') {
                          setDepositAmt((curr) => {
                            const nextIsDollar = !isMfsGateway(method.id);
                            if (nextIsDollar === isDollarOnlyDeposit) {
                              return Math.max(bounds.min, Math.min(bounds.max, curr));
                            }
                            if (nextIsDollar) {
                              const converted =
                                liveCurrency === 'USD' || liveCurrency === 'USDT'
                                  ? curr
                                  : Math.round((curr / activeRatePerUsd) * dollarDepositRatePerUsd);
                              return converted >= bounds.min && converted <= bounds.max
                                ? converted
                                : Math.max(bounds.min, Math.min(bounds.max, 20));
                            }
                            const convertedBack =
                              liveCurrency === 'USD' || liveCurrency === 'USDT'
                                ? curr
                                : Math.round((curr / dollarDepositRatePerUsd) * activeRatePerUsd);
                            return convertedBack >= bounds.min && convertedBack <= bounds.max
                              ? convertedBack
                              : Math.max(bounds.min, Math.min(bounds.max, depositPresets[1] ?? bounds.min));
                          });
                        } else {
                          setWithdrawAmt((curr) => Math.max(bounds.min, Math.min(bounds.max, curr)));
                        }
                        setSubPage(flowMode);
                      }}
                      className={`w-full px-4 py-3.5 flex items-center gap-3.5 text-left transition-colors cursor-pointer ${
                        isSelected ? 'bg-[#1D1E23]' : 'hover:bg-[#191A1E]'
                      }`}
                    >
                      <PaymentMethodBadge id={method.id} />

                      <div className="min-w-0 flex-1">
                        <div className="text-[15.5px] font-semibold text-white leading-snug">
                          {method.name}
                        </div>
                        <div className="text-[12.5px] text-[#8D929D] font-mono-num mt-0.5 truncate">
                          {(() => {
                            const rowTiming =
                              flowMode === 'withdraw'
                                ? method.withdrawTiming?.trim() || method.timing
                                : method.timing;
                            const minStr = Number.isInteger(bounds.min)
                              ? bounds.min.toLocaleString()
                              : bounds.min.toFixed(2);
                            const maxStr = Number.isInteger(bounds.max)
                              ? bounds.max.toLocaleString()
                              : bounds.max.toFixed(2);
                            return `${rowTiming} · ${rowCurrency} ${minStr} — ${rowCurrency} ${maxStr}`;
                          })()}
                        </div>
                      </div>

                      {isSelected && (
                        <Check className="w-4.5 h-4.5 text-[#00F028] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ================= 3. UNIVERSAL BRANDED GATEWAY CHECKOUT ================= */}
          {subPage === 'checkout' && (() => {
            const checkoutCurrency = isDollarOnlyDeposit ? dollarDepositCcy : liveCurrency;
            const gwTheme = getGatewayTheme(selectedMethod, checkoutCurrency);
            const gwMinutes = String(Math.floor(gatewayCountdownSec / 60)).padStart(2, '0');
            const gwSeconds = String(gatewayCountdownSec % 60).padStart(2, '0');
            const ratePerUsd = activeRatePerUsd;
            const activeAmount = flowMode === 'deposit' ? depositAmt : withdrawAmt;
            const usdEquivalent = activeAmount / ratePerUsd;
            const showUsdConversion =
              !isDollarOnlyDeposit && liveCurrency !== 'USD' && liveCurrency !== 'USDT';
            const bdtEquivalent = convertCurrencyToBdt(activeAmount);
            const effectiveFeePercent =
              flowMode === 'withdraw'
                ? selectedMethod.withdrawFeePercent ?? selectedMethod.feePercent
                : selectedMethod.feePercent;
            const effectiveTiming =
              flowMode === 'withdraw'
                ? selectedMethod.withdrawTiming?.trim() || selectedMethod.timing
                : selectedMethod.timing;
            const feeAmt =
              effectiveFeePercent > 0 ? (activeAmount * effectiveFeePercent) / 100 : 0;
            const netAmount = Math.max(0, activeAmount - feeAmt);
            const netBdtAmount = convertCurrencyToBdt(netAmount);

            const handleSubmitDepositRequest = () => {
              const cleanTrx = checkoutRefId.trim();
              if (cleanTrx.length < 4) {
                showNotice(
                  'error',
                  `Please enter your valid ${selectedMethod.name} Transaction / Reference ID.`
                );
                return;
              }
              const cleanSender = senderWalletNumber.trim();
              if (cleanSender.length > 0 && cleanSender.length < 4) {
                showNotice('error', `Please enter a valid ${gwTheme.senderLabel}.`);
                return;
              }

              const refParts = [`TrxID: ${cleanTrx}`];
              if (isDollarOnlyDeposit) {
                refParts.push(`Paid: $${netAmount.toFixed(2)} ${checkoutCurrency}`);
              } else if (showMfsBdtConversion) {
                refParts.push(`Paid: ৳${bdtEquivalent} BDT`);
              }
              if (merchantAccounts.length > 1 && activeMerchantAccount) {
                refParts.push(`To: ${activeMerchantAccount}`);
              }
              if (cleanSender) refParts.push(`From: ${cleanSender}`);
              if (invoiceCode) refParts.push(`Inv: ${invoiceCode}`);
              const referenceNote = refParts.join(' · ');

              const creditMultiplier = isDollarOnlyDeposit
                ? activeRatePerUsd / dollarDepositRatePerUsd
                : 1;
              const creditNetAmount = Number((netAmount * creditMultiplier).toFixed(2));
              const creditBonusAmount = Number((depositBonusAmt * creditMultiplier).toFixed(2));

              const ok = onDepositLive(
                creditNetAmount,
                selectedMethod.name,
                creditBonusAmount,
                referenceNote
              );
              if (ok === false) return;

              setSubmittedPendingSummary({
                methodId: selectedMethod.id,
                methodName: selectedMethod.name,
                amount: netAmount + depositBonusAmt,
                bonusAmount: depositBonusAmt,
                displayCurrency: checkoutCurrency,
                bdtAmount: showMfsBdtConversion ? bdtEquivalent : undefined,
                trxId: cleanTrx,
                sender: cleanSender || 'Verified Sender',
                invoice: invoiceCode || cleanTrx,
              });
              setSubPage('deposit_pending');
            };

            const Step2Icon =
              gwTheme.step2Kind === 'phone'
                ? Smartphone
                : gwTheme.step2Kind === 'card'
                ? CreditCard
                : gwTheme.step2Kind === 'globe'
                ? Globe
                : Wallet;

            if (flowMode === 'deposit') {
              return (
                <div className="space-y-3.5 pt-0.5 pb-2">
                  {/* Branded Gateway Header Card with Custom SVG Backdrop & Live Timer */}
                  <div
                    className={`relative overflow-hidden rounded-[22px] bg-gradient-to-br ${gwTheme.grad} p-4 text-white shadow-[0_16px_40px_rgba(0,0,0,0.45)]`}
                  >
                    <GatewayHeaderArtwork motif={gwTheme.svgMotif} />

                    <div className="relative z-10 space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-11 h-11 rounded-2xl bg-white p-1 shadow-md flex items-center justify-center shrink-0">
                            <PaymentMethodBadge id={selectedMethod.id} size="lg" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[14.5px] font-extrabold tracking-tight leading-tight truncate">
                              {gwTheme.gatewayTitle}
                            </div>
                            <div className="flex items-center gap-1.5 text-[11px] text-white/85 mt-0.5">
                              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{gwTheme.railSubLabel}</span>
                            </div>
                          </div>
                        </div>

                        <div className="px-2.5 py-1 rounded-xl bg-black/25 backdrop-blur-sm border border-white/20 text-[11.5px] font-mono-num font-bold flex items-center gap-1 shrink-0">
                          <Clock className="w-3 h-3" />
                          <span>
                            {gwMinutes}:{gwSeconds}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-end justify-between gap-3 pt-2 border-t border-white/20">
                        <div className="min-w-0">
                          <div className="text-[10.5px] uppercase tracking-wider text-white/80 font-semibold">
                            {showMfsBdtConversion ? 'Payable Amount (BDT)' : 'Payable Amount'}
                          </div>
                          {showMfsBdtConversion ? (
                            <>
                              <div className="text-[26px] font-extrabold font-mono-num tracking-tight leading-none mt-1">
                                ৳{bdtEquivalent.toLocaleString('en-US')}{' '}
                                <span className="text-[14px] font-bold text-white/85">BDT</span>
                              </div>
                              <div className="text-[11.5px] font-mono-num text-white/90 font-semibold mt-1.5">
                                = {liveCurrency}{' '}
                                {depositAmt.toLocaleString('en-US', {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })}{' '}
                                · 1 {liveCurrency} = ৳{effectiveRateToBdt}
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="text-[24px] font-extrabold font-mono-num tracking-tight leading-none mt-1">
                                {checkoutCurrency}{' '}
                                {depositAmt.toLocaleString('en-US', {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })}
                              </div>
                              {showUsdConversion && (
                                <div className="text-[11px] font-mono-num text-white/85 mt-1">
                                  ≈ {usdEquivalent.toFixed(2)}{' '}
                                  {selectedMethod.isCrypto ? 'USDT' : 'USD'} · 1 USD = {ratePerUsd}{' '}
                                  {liveCurrency}
                                </div>
                              )}
                            </>
                          )}
                          {depositBonusAmt > 0 && (
                            <div className="text-[11px] font-bold text-[#BBF7D0] mt-1 font-mono-num">
                              + {checkoutCurrency} {depositBonusAmt.toLocaleString()} Bonus on Approval
                            </div>
                          )}
                        </div>

                        <div className="text-right shrink-0">
                          <div className="text-[10px] uppercase tracking-wider text-white/75">
                            Order Ref
                          </div>
                          <div className="text-[11.5px] font-mono-num font-bold bg-black/20 px-2 py-0.5 rounded-lg mt-0.5">
                            {invoiceCode || 'GATEWAY'}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 3-Step Visual Payment Flow Strip */}
                  <div className="rounded-2xl bg-[#181A20] border border-[#262933] px-3 py-3">
                    <div className="grid grid-cols-3 gap-1.5 items-center text-center">
                      <div className="flex flex-col items-center gap-1.5">
                        <div
                          className="w-8 h-8 rounded-xl flex items-center justify-center border border-white/10"
                          style={{ backgroundColor: gwTheme.accentSoft, color: gwTheme.accent }}
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </div>
                        <span className="text-[10.5px] font-semibold text-[#D1D5DB] leading-tight">
                          {gwTheme.step1Label}
                        </span>
                      </div>

                      <div className="flex flex-col items-center gap-1.5">
                        <div
                          className="w-8 h-8 rounded-xl flex items-center justify-center border border-white/10"
                          style={{ backgroundColor: gwTheme.accentSoft, color: gwTheme.accent }}
                        >
                          <Step2Icon className="w-3.5 h-3.5" />
                        </div>
                        <span className="text-[10.5px] font-semibold text-[#D1D5DB] leading-tight">
                          {gwTheme.step2Label}
                        </span>
                      </div>

                      <div className="flex flex-col items-center gap-1.5">
                        <div
                          className="w-8 h-8 rounded-xl flex items-center justify-center border border-white/10"
                          style={{ backgroundColor: gwTheme.accentSoft, color: gwTheme.accent }}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </div>
                        <span className="text-[10.5px] font-semibold text-[#D1D5DB] leading-tight">
                          {gwTheme.step3Label}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Merchant / Crypto Wallet Terminal Box */}
                  <div
                    className={`p-3.5 rounded-2xl bg-[#17191F] border ${gwTheme.borderGlow} space-y-2.5`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11.5px]">
                      <span className="font-semibold text-[#9CA3AF]">
                        {selectedMethod.agentLabel}
                      </span>
                      <span
                        className="font-bold font-mono-num"
                        style={{ color: gwTheme.accent }}
                      >
                        {selectedMethod.feePercent > 0
                          ? `${selectedMethod.feePercent}% Fee · ${selectedMethod.timing}`
                          : `0% Fee · ${selectedMethod.timing}`}
                      </span>
                    </div>

                    {selectedMethod.qrCodeUrl && !qrImgFailed && (
                      <div className="p-3 rounded-xl bg-[#111318] border border-[#252832] flex flex-col items-center text-center space-y-2">
                        <div
                          className="flex items-center gap-1.5 text-[11px] font-bold"
                          style={{ color: gwTheme.accent }}
                        >
                          <QrCode className="w-3.5 h-3.5" />
                          <span>Scan {selectedMethod.name} QR Code</span>
                        </div>
                        <div className="bg-white p-2 rounded-xl shadow-md">
                          <img
                            src={selectedMethod.qrCodeUrl}
                            alt={`${selectedMethod.name} Deposit QR Code`}
                            referrerPolicy="no-referrer"
                            onError={() => setQrImgFailed(true)}
                            className="w-36 h-36 object-contain block"
                          />
                        </div>
                      </div>
                    )}

                    {merchantAccounts.length > 1 && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[10.5px] text-[#9CA3AF]">
                          <span className="font-semibold">
                            Choose {selectedMethod.name} Number
                          </span>
                          <span className="font-mono-num text-[#2AD365] font-bold">
                            {merchantAccounts.length} available
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {merchantAccounts.map((acct, idx) => {
                            const active = idx === selectedAgentIdx;
                            return (
                              <button
                                key={`checkout-acct-${idx}-${acct}`}
                                type="button"
                                onClick={() => {
                                  setSelectedAgentIdx(idx);
                                  setCopiedAgent(false);
                                }}
                                className={`px-2.5 py-2 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-1.5 min-w-0 ${
                                  active
                                    ? 'bg-[#132219] border-[#2AD365]/60 text-white'
                                    : 'bg-[#101216] border-[#262933] text-[#9CA3AF] hover:text-white'
                                }`}
                              >
                                <span className="text-[11px] font-mono-num font-bold truncate">
                                  #{idx + 1} · {acct}
                                </span>
                                {active && (
                                  <Check className="w-3.5 h-3.5 text-[#2AD365] shrink-0" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 bg-[#101216] border border-[#2A2D36] rounded-xl px-3.5 py-2.5">
                      <div className="min-w-0">
                        <div className="text-[10px] text-[#7D8492] uppercase tracking-wider">
                          {gwTheme.accountBoxLabel}
                          {merchantAccounts.length > 1 ? ` (#${selectedAgentIdx + 1})` : ''}
                        </div>
                        <div className="text-[14px] font-extrabold font-mono-num text-white tracking-wide break-all mt-0.5">
                          {activeMerchantAccount}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyAgent}
                        className="min-h-[40px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 transition-all border border-white/10"
                        style={{
                          backgroundColor: copiedAgent ? '#163621' : gwTheme.accentSoft,
                          color: copiedAgent ? '#2AD365' : '#FFFFFF',
                        }}
                      >
                        {copiedAgent ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedAgent ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>

                    <p className="text-[11px] text-[#8E95A4] leading-relaxed">
                      {gwTheme.networkGuard ? (
                        gwTheme.networkGuard
                      ) : (
                        <>
                          Complete{' '}
                          <span className="text-white font-semibold">
                            {gwTheme.actionInstruction}
                          </span>{' '}
                          for{' '}
                          <span className="text-white font-mono-num font-bold">
                            {showMfsBdtConversion
                              ? `৳${bdtEquivalent.toLocaleString('en-US')} BDT (${checkoutCurrency} ${depositAmt.toFixed(2)})`
                              : `${checkoutCurrency} ${depositAmt.toLocaleString()}`}
                          </span>
                          , then enter your transaction reference below.
                        </>
                      )}
                    </p>
                  </div>

                  {/* Verification Inputs */}
                  <div className="space-y-2.5">
                    <div className="rounded-2xl bg-[#181A20] border border-[#2A2D36] focus-within:border-[#4B5163] px-3.5 py-2.5">
                      <label className="text-[10.5px] font-semibold text-[#8E95A4] block">
                        {gwTheme.senderLabel}
                      </label>
                      <input
                        type={gwTheme.senderInputType}
                        value={senderWalletNumber}
                        onChange={(e) => setSenderWalletNumber(e.target.value)}
                        placeholder={gwTheme.senderPlaceholder}
                        className="w-full bg-transparent text-[14px] font-bold font-mono-num text-white placeholder-[#555B68] focus:outline-none mt-0.5"
                      />
                    </div>

                    <div className="rounded-2xl bg-[#181A20] border border-[#2A2D36] focus-within:border-white/40 px-3.5 py-2.5">
                      <label className="text-[10.5px] font-semibold text-[#D1D5DB] flex items-center justify-between">
                        <span>{gwTheme.trxLabel}</span>
                        <span className="text-[10px] text-[#8E95A4]">Required</span>
                      </label>
                      <input
                        type="text"
                        value={checkoutRefId}
                        onChange={(e) => setCheckoutRefId(e.target.value)}
                        placeholder={gwTheme.trxPlaceholder}
                        className="w-full bg-transparent text-[14.5px] font-extrabold font-mono-num text-white placeholder-[#555B68] focus:outline-none mt-0.5"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleSubmitDepositRequest}
                    className={`w-full h-[52px] rounded-2xl ${gwTheme.btnBg} ${gwTheme.btnText} font-bold text-[15px] shadow-lg flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-[0.99]`}
                  >
                    <Lock className="w-4 h-4" />
                    <span>
                      {showMfsBdtConversion
                        ? `Verify & Submit ৳${bdtEquivalent.toLocaleString('en-US')} (${checkoutCurrency} ${depositAmt.toFixed(2)})`
                        : `Verify & Submit ${checkoutCurrency} ${depositAmt.toLocaleString()}`}
                    </span>
                  </button>

                  <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#7D8594] pt-0.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#2AD365]" />
                    <span>Request goes directly to Admin · Live balance credits after approval</span>
                  </div>
                </div>
              );
            }

            // Branded Withdrawal Confirmation Terminal (all currencies & methods)
            return (
              <div className="space-y-3.5 pt-0.5 pb-2">
                <div
                  className={`relative overflow-hidden rounded-[22px] bg-gradient-to-br ${gwTheme.grad} p-4 text-white shadow-[0_16px_40px_rgba(0,0,0,0.45)]`}
                >
                  <GatewayHeaderArtwork motif={gwTheme.svgMotif} />
                  <div className="relative z-10 space-y-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-11 h-11 rounded-2xl bg-white p-1 shadow-md flex items-center justify-center shrink-0">
                          <PaymentMethodBadge id={selectedMethod.id} size="lg" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[14.5px] font-extrabold tracking-tight leading-tight truncate">
                            {selectedMethod.name} Payout
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] text-white/85 mt-0.5">
                            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{gwTheme.railSubLabel}</span>
                          </div>
                        </div>
                      </div>
                      <div className="text-[11px] font-mono-num font-bold bg-black/25 px-2.5 py-1 rounded-xl border border-white/20 shrink-0">
                        {invoiceCode || 'PAYOUT'}
                      </div>
                    </div>

                    <div className="flex items-end justify-between gap-3 pt-2 border-t border-white/20">
                      <div>
                        <div className="text-[10.5px] uppercase tracking-wider text-white/80 font-semibold">
                          Withdrawal Amount
                        </div>
                        <div className="text-[24px] font-extrabold font-mono-num tracking-tight leading-none mt-1">
                          {liveCurrency}{' '}
                          {withdrawAmt.toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </div>
                        {showMfsBdtConversion ? (
                          <div className="text-[12px] font-mono-num font-bold text-white/95 mt-1.5">
                            Receive ≈ ৳{bdtEquivalent.toLocaleString('en-US')} BDT · 1 {liveCurrency} = ৳{effectiveRateToBdt}
                          </div>
                        ) : (
                          showUsdConversion && (
                            <div className="text-[11px] font-mono-num text-white/85 mt-1">
                              ≈ {usdEquivalent.toFixed(2)} {selectedMethod.isCrypto ? 'USDT' : 'USD'}
                            </div>
                          )
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[10px] uppercase tracking-wider text-white/75">
                          Arrival
                        </div>
                        <div className="text-[11.5px] font-semibold mt-0.5">
                          {effectiveTiming}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div
                  className={`p-4 rounded-2xl bg-[#17191F] border ${gwTheme.borderGlow} space-y-2.5 text-xs`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[#8D929D] shrink-0">
                      {selectedMethod.withdrawFieldLabel?.trim() || 'Wallet ID'}
                    </span>
                    <span className="font-mono-num font-bold text-white text-right break-all">
                      {withdrawDestination}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[#8D929D]">Reference</span>
                    <span className="font-mono-num text-[#D1D5DB]">{checkoutRefId}</span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[#8D929D]">Gateway Fee</span>
                    <span className="font-mono-num text-[#D1D5DB]">
                      {effectiveFeePercent > 0 ? `${effectiveFeePercent}%` : '0% (Free)'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#252832]">
                    <span className="text-[#D1D5DB] font-semibold">Net Payout</span>
                    <span className="font-mono-num font-extrabold text-[#2AD365]">
                      {liveCurrency}{' '}
                      {netAmount.toLocaleString('en-US', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                      {showMfsBdtConversion && ` (৳${netBdtAmount.toLocaleString('en-US')} BDT)`}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const ok = onWithdrawLive(
                      withdrawAmt,
                      selectedMethod.name,
                      withdrawDestination.trim()
                    );
                    if (ok) {
                      setWithdrawDestination('00');
                      setSubPage('transactions');
                      showNotice(
                        'success',
                        showMfsBdtConversion
                          ? `Withdrawal of ${liveCurrency} ${withdrawAmt.toFixed(2)} (৳${bdtEquivalent.toLocaleString('en-US')} BDT) submitted!`
                          : `Withdrawal of ${liveCurrency} ${withdrawAmt.toLocaleString()} submitted!`
                      );
                    }
                  }}
                  className={`w-full h-[52px] rounded-2xl ${gwTheme.btnBg} ${gwTheme.btnText} font-bold text-[15px] shadow-lg flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-[0.99]`}
                >
                  <Lock className="w-4 h-4" />
                  <span>
                    {showMfsBdtConversion
                      ? `Confirm Withdrawal · ${liveCurrency} ${withdrawAmt.toFixed(2)} (৳${bdtEquivalent.toLocaleString('en-US')})`
                      : `Confirm Withdrawal · ${liveCurrency} ${withdrawAmt.toLocaleString()}`}
                  </span>
                </button>
              </div>
            );
          })()}

          {/* ================= 3B. DEPOSIT REQUEST PENDING SCREEN ================= */}
          {subPage === 'deposit_pending' && submittedPendingSummary && (
            <div className="py-4 space-y-4 text-center">
              <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
                <div className="absolute inset-0 rounded-full bg-[#F59E0B]/20 animate-ping" />
                <div className="relative w-18 h-18 rounded-2xl bg-[#271F0E] border border-[#F59E0B]/45 flex items-center justify-center shadow-[0_12px_32px_rgba(245,158,11,0.2)]">
                  <Clock className="w-8 h-8 text-[#F59E0B]" />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#2B220F] border border-[#F59E0B]/40 text-[#F59E0B] text-xs font-extrabold uppercase tracking-wider">
                  <span className="w-2 h-2 rounded-full bg-[#F59E0B] animate-pulse" />
                  Pending Verification
                </div>
                <h2 className="text-[22px] font-bold text-white tracking-tight pt-1">
                  Deposit Request Submitted
                </h2>
                <p className="text-[12.5px] text-[#9CA3AF] max-w-[300px] mx-auto leading-relaxed">
                  Your {submittedPendingSummary.methodName} request is in queue for Admin approval.
                  Once accepted, your{' '}
                  {submittedPendingSummary.displayCurrency &&
                  submittedPendingSummary.displayCurrency !== liveCurrency
                    ? 'account balance'
                    : `${liveCurrency} Account balance`}{' '}
                  will credit automatically.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#181A20] border border-[#282B34] text-left space-y-2.5 text-xs">
                <div className="flex items-center justify-between pb-2 border-b border-[#252831]">
                  <div className="flex items-center gap-2.5">
                    <PaymentMethodBadge id={submittedPendingSummary.methodId} size="sm" />
                    <span className="font-bold text-white">
                      {submittedPendingSummary.methodName}
                    </span>
                  </div>
                  <span className="font-mono-num font-bold text-[#F59E0B]">Pending</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-[#8D929D]">Amount</span>
                  <span className="font-mono-num font-extrabold text-white">
                    {submittedPendingSummary.displayCurrency ?? liveCurrency}{' '}
                    {submittedPendingSummary.amount.toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </div>
                {submittedPendingSummary.bdtAmount !== undefined && (
                  <div className="flex items-center justify-between">
                    <span className="text-[#8D929D]">Sent in BDT</span>
                    <span className="font-mono-num font-bold text-[#00F028]">
                      ৳{submittedPendingSummary.bdtAmount.toLocaleString('en-US')} BDT
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-[#8D929D]">Transaction ID</span>
                  <span className="font-mono-num font-bold text-[#E5E7EB]">
                    {submittedPendingSummary.trxId}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#8D929D]">Sender</span>
                  <span className="font-mono-num text-[#D1D5DB]">
                    {submittedPendingSummary.sender}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setSubPage('transactions')}
                  className="h-11 rounded-xl bg-[#22242B] hover:bg-[#2B2E37] text-white font-bold text-xs cursor-pointer transition-colors"
                >
                  View Transactions
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="h-11 rounded-xl bg-[#00F028] hover:bg-[#00DC25] text-[#051207] font-bold text-xs cursor-pointer transition-colors"
                >
                  Back to Chart
                </button>
              </div>
            </div>
          )}

          {/* ================= 4. TRANSFER SUB-PAGE ================= */}
          {subPage === 'transfer' && (
            <div className="space-y-4 pt-1">
              <h1 className="text-[24px] font-bold text-white tracking-tight">Transfer</h1>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#8A8F9A]">Active Trading Account</div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => onSwitchAccount('demo')}
                    className={`p-3 rounded-2xl border text-left transition-colors cursor-pointer ${
                      accountType === 'demo'
                        ? 'bg-[#2AD365]/10 border-[#2AD365]'
                        : 'bg-[#1B1C20] border-[#26282E]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] text-[#9CA3AF]">
                      <span>Demo Account</span>
                      {accountType === 'demo' && <Check className="w-3.5 h-3.5 text-[#2AD365]" />}
                    </div>
                    <div className="text-sm font-bold text-white font-mono-num mt-0.5">
                      {liveCurrency} {demoBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onSwitchAccount('live')}
                    className={`p-3 rounded-2xl border text-left transition-colors cursor-pointer ${
                      accountType === 'live'
                        ? 'bg-[#00F028]/10 border-[#00F028]'
                        : 'bg-[#1B1C20] border-[#26282E]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] text-[#9CA3AF]">
                      <span>{liveCurrency} Account</span>
                      {accountType === 'live' && <Check className="w-3.5 h-3.5 text-[#00F028]" />}
                    </div>
                    <div className="text-sm font-bold text-white font-mono-num mt-0.5">
                      {liveCurrency} {liveBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </div>
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#1B1C20] border border-[#26282E] space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[11px] text-[#8A8F9A]">From</div>
                    <div className="text-sm font-bold text-white">
                      {transferDir === 'live_to_vault' ? `${liveCurrency} Account` : 'Savings Vault'}
                    </div>
                    <div className="text-[11px] font-mono-num text-[#9CA3AF]">
                      {liveCurrency}{' '}
                      {(transferDir === 'live_to_vault'
                        ? liveBalance
                        : vaultBalance
                      ).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setTransferDir((d) =>
                        d === 'live_to_vault' ? 'vault_to_live' : 'live_to_vault'
                      )
                    }
                    aria-label="Swap accounts"
                    className="w-9 h-9 rounded-xl bg-[#26282E] hover:bg-[#31343D] text-[#00F028] flex items-center justify-center cursor-pointer"
                  >
                    <ArrowLeftRight className="w-4 h-4" />
                  </button>

                  <div className="text-right">
                    <div className="text-[11px] text-[#8A8F9A]">To</div>
                    <div className="text-sm font-bold text-white">
                      {transferDir === 'live_to_vault' ? 'Savings Vault' : `${liveCurrency} Account`}
                    </div>
                    <div className="text-[11px] font-mono-num text-[#9CA3AF]">
                      {liveCurrency}{' '}
                      {(transferDir === 'live_to_vault'
                        ? vaultBalance
                        : liveBalance
                      ).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </div>
                  </div>
                </div>

                <input
                  type="number"
                  min={10}
                  value={transferAmt}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    setTransferAmt(Number.isFinite(n) ? Math.max(0, Math.min(1000000, n)) : 0);
                  }}
                  className="w-full h-11 px-3.5 rounded-xl bg-[#121315] border border-[#2C2F37] text-sm font-bold font-mono-num text-white focus:outline-none focus:border-[#00F028]"
                />

                <button
                  type="button"
                  onClick={() => {
                    if (transferAmt <= 0) {
                      showNotice('error', `Enter a transfer amount greater than ${liveCurrency} 0.`);
                      return;
                    }
                    const available = transferDir === 'live_to_vault' ? liveBalance : vaultBalance;
                    if (transferAmt > available) {
                      showNotice('error', 'Insufficient balance in source wallet.');
                      return;
                    }
                    const ok = onTransferFunds(transferDir, transferAmt);
                    if (ok) {
                      showNotice(
                        'success',
                        `Transferred ${liveCurrency} ${transferAmt.toLocaleString()} instantly`
                      );
                    }
                  }}
                  className="w-full h-11 rounded-xl bg-[#00F028] hover:bg-[#00DC25] text-[#051207] font-bold text-xs transition-colors cursor-pointer"
                >
                  Confirm Instant Transfer
                </button>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#1B1C20] border border-[#26282E] flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-white">Demo Balance Reset</div>
                  <div className="text-[11px] text-[#8A8F9A]">
                    Restore practice balance to {liveCurrency}{' '}
                    {activeCurrencyConfig.defaultDemoBalance.toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onTopUpDemo();
                    showNotice(
                      'success',
                      `Demo Account replenished to ${liveCurrency} ${activeCurrencyConfig.defaultDemoBalance.toLocaleString()}`
                    );
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#26282E] hover:bg-[#31343D] text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[#2AD365]" />
                  <span>Refill</span>
                </button>
              </div>
            </div>
          )}

          {/* ================= 5. TRANSACTIONS SUB-PAGE ================= */}
          {subPage === 'transactions' && (
            <div className="space-y-3 pt-1">
              <h1 className="text-[24px] font-bold text-white tracking-tight">Transactions</h1>

              <div className="grid grid-cols-4 gap-1.5">
                {(['all', 'deposit', 'withdraw', 'transfer'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setTxFilter(tab)}
                    className={`py-2 rounded-xl text-xs font-semibold capitalize cursor-pointer transition-colors ${
                      txFilter === tab
                        ? 'bg-[#00F028] text-[#051207] font-bold'
                        : 'bg-[#1B1C20] text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              {filteredTx.length === 0 ? (
                <div className="py-12 text-center space-y-2 rounded-2xl bg-[#1B1C20] border border-[#24262C]">
                  <History className="w-8 h-8 text-[#4E535E] mx-auto" />
                  <div className="text-sm font-semibold text-[#D1D5DB]">No transactions yet</div>
                  <p className="text-xs text-[#8A8F9A] max-w-[230px] mx-auto">
                    Your deposits, withdrawals, and internal wallet transfers will appear here.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredTx.map((tx) => (
                    <div
                      key={tx.id}
                      className="p-3.5 rounded-2xl bg-[#1B1C20] border border-[#25272D] flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            tx.type === 'deposit'
                              ? 'bg-[#00F028]/15 text-[#00F028]'
                              : tx.type === 'withdraw'
                              ? 'bg-[#FF5A65]/15 text-[#FF5A65]'
                              : 'bg-[#38BDF8]/15 text-[#38BDF8]'
                          }`}
                        >
                          {tx.type === 'deposit' ? (
                            <ArrowDownLeft className="w-4.5 h-4.5" />
                          ) : tx.type === 'withdraw' ? (
                            <ArrowUpRight className="w-4.5 h-4.5" />
                          ) : (
                            <ArrowLeftRight className="w-4.5 h-4.5" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-white capitalize truncate">
                            {tx.type} · {tx.method}
                          </div>
                          <div className="text-[11px] text-[#8A8F9A] truncate">
                            {tx.note} · {tx.timestamp}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0 font-mono-num">
                        <div
                          className={`text-xs font-bold ${
                            tx.type === 'deposit'
                              ? 'text-[#00F028]'
                              : tx.type === 'withdraw'
                              ? 'text-[#FF5A65]'
                              : 'text-white'
                          }`}
                        >
                          {tx.type === 'deposit' ? '+' : tx.type === 'withdraw' ? '-' : ''}
                          {liveCurrency}{' '}
                          {tx.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </div>
                        <div
                          className={`text-[10.5px] font-bold inline-flex items-center justify-end gap-1 ${
                            tx.status === 'Completed'
                              ? 'text-[#2AD365]'
                              : tx.status === 'Rejected'
                              ? 'text-[#FF5A65]'
                              : 'text-[#F59E0B]'
                          }`}
                        >
                          {(tx.status === 'Pending' || tx.status === 'Processing') && (
                            <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B] animate-pulse" />
                          )}
                          <span>{tx.status}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const PaymentsViewGate: React.FC<PaymentsViewProps> = (props) => {
  if (!props.isOpen) return null;
  return (
    <PaymentsDrawerErrorBoundary isPhoneFrame={props.isPhoneFrame} onClose={props.onClose}>
      <PaymentsViewContent {...props} />
    </PaymentsDrawerErrorBoundary>
  );
};

export const PaymentsView = React.memo(PaymentsViewGate, areModalPropsEqual);
