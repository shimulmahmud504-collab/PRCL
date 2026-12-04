import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  HelpCircle,
  Info,
  LineChart,
  MessageCircle,
  Search,
  Send,
  X,
} from 'lucide-react';
import { areModalPropsEqual } from '../utils/memoModal';

interface HelpViewProps {
  isOpen: boolean;
  onClose: () => void;
  isPhoneFrame: boolean;
  onBackToChart: () => void;
}

type HelpSubPage = 'main' | 'support' | 'help_center' | 'traderpedia' | 'tutorials';

const HELP_CENTER_FAQS = [
  {
    q: 'How do Fixed Time trades work?',
    a: 'Select an asset, set your investment amount in BDT and expiration duration (5s–15m), then predict whether the price will close higher (Up) or lower (Down) than your entry price.',
  },
  {
    q: 'How do I switch between Demo Account and BDT Account?',
    a: 'Tap your balance at the top of the screen or open the green Wallet button to switch instantly between Demo Account (BDT 10,000.00) and BDT Account.',
  },
  {
    q: 'What is a Risk-Free Shield?',
    a: 'When Risk-free is toggled ON before placing a trade, a losing outcome automatically refunds 100% of your stake back to your account balance.',
  },
  {
    q: 'How are deposits and withdrawals processed?',
    a: 'Open the green Wallet button to top up via bKash, Nagad, Rocket, or USDT. Verified accounts receive priority settlement.',
  },
];

const TRADERPEDIA_ITEMS = [
  {
    term: 'Candlestick (OHLC)',
    tag: 'Charting',
    desc: 'Shows Open, High, Low, and Close prices for a timeframe. Green candles indicate buying pressure (Close ≥ Open); red candles indicate selling pressure.',
  },
  {
    term: 'SMA & EMA',
    tag: 'Indicators',
    desc: 'Moving Averages smooth price noise. EMA (9) reacts faster to recent price swings, while SMA (14) tracks medium-term trend direction.',
  },
  {
    term: 'Bollinger Bands (20, 2)',
    tag: 'Volatility',
    desc: 'Upper and lower bands measure 2 standard deviations around a 20-period SMA, helping spot overbought reversals or breakout squeezes.',
  },
  {
    term: 'Break-Even Win Rate',
    tag: 'Risk Math',
    desc: 'At 95% payout (Gold OTC), break-even win rate is 1 / (1 + 0.95) = 51.3%. Consistent sizing (1–3% per trade) protects capital during drawdowns.',
  },
];

const TUTORIAL_STEPS = [
  {
    step: 1,
    title: 'Choose Your Asset & Timeframe',
    desc: 'Tap the asset pill (e.g., Gold OTC • 95%) at the top-left of the chart to pick an instrument, and choose a candle timeframe (5s to 15m) on the top-right.',
  },
  {
    step: 2,
    title: 'Analyze Price Action & Indicators',
    desc: 'Toggle Signals or the Compass Indicators menu (SMA, EMA, Bollinger) and use pinch/scroll zoom to inspect support and resistance levels.',
  },
  {
    step: 3,
    title: 'Set Amount, Duration & Shield',
    desc: 'Use the Amount, BDT and Duration steppers at the bottom (or right sidebar on desktop). Toggle Risk-free ON if you want shield protection.',
  },
  {
    step: 4,
    title: 'Open Trade (Up or Down)',
    desc: 'Tap Up if you forecast price will close higher at expiry, or Down if lower. Track your live entry line and countdown directly on the chart.',
  },
];

const HelpViewInner: React.FC<HelpViewProps> = ({
  isOpen,
  onClose,
  isPhoneFrame,
  onBackToChart,
}) => {
  const [subPage, setSubPage] = useState<HelpSubPage>('main');
  const [faqQuery, setFaqQuery] = useState('');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [submittedTicketId, setSubmittedTicketId] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleClose = () => {
    setSubPage('main');
    onClose();
  };

  const filteredFaqs = HELP_CENTER_FAQS.filter(
    (item) =>
      item.q.toLowerCase().includes(faqQuery.toLowerCase()) ||
      item.a.toLowerCase().includes(faqQuery.toLowerCase())
  );

  // On Mobile/Phone Frame: sits cleanly above the 6-icon bottom bar (bottom-11) matching the screenshot!
  // On Desktop: clean centered modal overlay with 2x2 grid.
  const wrapperClass = isPhoneFrame
    ? 'absolute inset-x-0 top-0 bottom-11 z-40 bg-[#121315] flex flex-col overflow-hidden'
    : 'lg:fixed lg:inset-0 lg:z-50 lg:bg-black/80 lg:flex lg:items-center lg:justify-center lg:p-6 fixed inset-x-0 top-0 bottom-11 z-40 bg-[#121315] flex flex-col overflow-hidden';

  const cardShellClass = isPhoneFrame
    ? 'w-full h-full bg-[#121315] flex flex-col overflow-hidden'
    : 'w-full h-full lg:h-auto lg:max-h-[85vh] lg:max-w-[520px] bg-[#121315] lg:rounded-3xl lg:shadow-2xl flex flex-col overflow-hidden';

  const subTitles: Record<HelpSubPage, string> = {
    main: 'Help',
    support: '24/7 Support',
    help_center: 'Help Center',
    traderpedia: 'Traderpedia',
    tutorials: 'Trading Tutorials',
  };

  return (
    <div className={wrapperClass}>
      <div className={cardShellClass}>
        {/* Header */}
        <div className="px-4 pt-3.5 pb-2.5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {subPage !== 'main' && (
              <button
                type="button"
                onClick={() => {
                  setSubPage('main');
                  setSubmittedTicketId(null);
                }}
                aria-label="Back to Help"
                className="w-8 h-8 rounded-xl bg-[#1D1F24] hover:bg-[#262930] text-white flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-4.5 h-4.5" />
              </button>
            )}
            <h1 className="text-[24px] font-bold text-white tracking-tight truncate">
              {subTitles[subPage]}
            </h1>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close Help"
            className="w-9 h-9 rounded-xl hover:bg-[#1D1F24] text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5.5 h-5.5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 pb-6">
          {/* ================= MAIN 2x2 GRID (EXACT SCREENSHOT MATCH) ================= */}
          {subPage === 'main' && (
            <div className="grid grid-cols-2 gap-3 pt-1">
              {/* Card 1: Support */}
              <button
                type="button"
                onClick={() => setSubPage('support')}
                className="p-4 rounded-2xl bg-[#1B1C20] hover:bg-[#22242A] border border-[#24262C] text-left flex flex-col justify-between min-h-[126px] transition-colors cursor-pointer"
              >
                <div className="w-8 h-8 flex items-center justify-start text-white">
                  <HelpCircle className="w-6 h-6 stroke-[1.8]" />
                </div>
                <div className="mt-4">
                  <div className="text-[15.5px] font-semibold text-white leading-snug">
                    Support
                  </div>
                  <div className="text-[12px] text-[#8D929D] mt-0.5 leading-snug">
                    We&apos;re here for you 24/7
                  </div>
                </div>
              </button>

              {/* Card 2: Help Center */}
              <button
                type="button"
                onClick={() => setSubPage('help_center')}
                className="p-4 rounded-2xl bg-[#1B1C20] hover:bg-[#22242A] border border-[#24262C] text-left flex flex-col justify-between min-h-[126px] transition-colors cursor-pointer"
              >
                <div className="w-8 h-8 flex items-center justify-start text-white">
                  <Info className="w-6 h-6 stroke-[1.8]" />
                </div>
                <div className="mt-4">
                  <div className="text-[15.5px] font-semibold text-white leading-snug">
                    Help Center
                  </div>
                  <div className="text-[12px] text-[#8D929D] mt-0.5 leading-snug">
                    Get to know the platform
                  </div>
                </div>
              </button>

              {/* Card 3: Traderpedia */}
              <button
                type="button"
                onClick={() => setSubPage('traderpedia')}
                className="p-4 rounded-2xl bg-[#1B1C20] hover:bg-[#22242A] border border-[#24262C] text-left flex flex-col justify-between min-h-[126px] transition-colors cursor-pointer"
              >
                <div className="w-8 h-8 flex items-center justify-start text-white">
                  <GraduationCap className="w-6 h-6 stroke-[1.8]" />
                </div>
                <div className="mt-4">
                  <div className="text-[15.5px] font-semibold text-white leading-snug">
                    Traderpedia
                  </div>
                  <div className="text-[12px] text-[#8D929D] mt-0.5 leading-snug">
                    Expand your knowledge
                  </div>
                </div>
              </button>

              {/* Card 4: Trading Tutorials */}
              <button
                type="button"
                onClick={() => setSubPage('tutorials')}
                className="p-4 rounded-2xl bg-[#1B1C20] hover:bg-[#22242A] border border-[#24262C] text-left flex flex-col justify-between min-h-[126px] transition-colors cursor-pointer"
              >
                <div className="w-8 h-8 flex items-center justify-start text-white">
                  <LineChart className="w-6 h-6 stroke-[1.8]" />
                </div>
                <div className="mt-4">
                  <div className="text-[15.5px] font-semibold text-white leading-snug">
                    Trading Tutorials
                  </div>
                  <div className="text-[12px] text-[#8D929D] mt-0.5 leading-snug">
                    Learn how to open a trade
                  </div>
                </div>
              </button>
            </div>
          )}

          {/* ================= 1. SUPPORT SUB-PAGE ================= */}
          {subPage === 'support' && (
            <div className="space-y-4 pt-1">
              <div className="p-4 rounded-2xl bg-[#1B1C20] border border-[#26282F] flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#2AD365]/15 text-[#2AD365] flex items-center justify-center shrink-0">
                  <MessageCircle className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-white">24/7 Support Desk</div>
                  <div className="text-xs text-[#8D929D]">
                    Average response time under 5 minutes for verified accounts
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#1B1C20] border border-[#26282F] space-y-3">
                <div className="text-sm font-bold text-white">Submit a Support Ticket</div>
                {submittedTicketId ? (
                  <div className="p-3.5 rounded-xl bg-[#14291A] border border-[#2AD365]/40 space-y-1">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#2AD365]">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Ticket {submittedTicketId} Created</span>
                    </div>
                    <p className="text-xs text-[#D1D5DB]">
                      Our 24/7 support desk has received your inquiry and will reply shortly.
                    </p>
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!ticketSubject.trim() || !ticketMessage.trim()) return;
                      setSubmittedTicketId(`#ALT-${Math.floor(10000 + Math.random() * 89999)}`);
                      setTicketSubject('');
                      setTicketMessage('');
                    }}
                    className="space-y-2.5"
                  >
                    <input
                      type="text"
                      value={ticketSubject}
                      onChange={(e) => setTicketSubject(e.target.value)}
                      placeholder="Topic (e.g., Deposit, Verification, Payout)"
                      className="w-full h-10 px-3 rounded-xl bg-[#121315] border border-[#2C2F37] text-xs text-white placeholder-[#6B707B] focus:outline-none focus:border-[#2AD365]"
                    />
                    <textarea
                      rows={3}
                      value={ticketMessage}
                      onChange={(e) => setTicketMessage(e.target.value)}
                      placeholder="Describe your issue..."
                      className="w-full p-3 rounded-xl bg-[#121315] border border-[#2C2F37] text-xs text-white placeholder-[#6B707B] focus:outline-none focus:border-[#2AD365] resize-none"
                    />
                    <button
                      type="submit"
                      disabled={!ticketSubject.trim() || !ticketMessage.trim()}
                      className="w-full h-10 rounded-xl bg-[#26282E] hover:bg-[#2F323A] disabled:opacity-40 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send Support Request</span>
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}

          {/* ================= 2. HELP CENTER SUB-PAGE ================= */}
          {subPage === 'help_center' && (
            <div className="space-y-3 pt-1">
              <div className="flex items-center gap-2 bg-[#1B1C20] border border-[#272A32] rounded-xl px-3 h-10">
                <Search className="w-4 h-4 text-[#6B707B]" />
                <input
                  type="text"
                  value={faqQuery}
                  onChange={(e) => setFaqQuery(e.target.value)}
                  placeholder="Search FAQs..."
                  className="flex-1 bg-transparent text-xs text-white placeholder-[#6B707B] focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                {filteredFaqs.map((faq, idx) => {
                  const isExpanded = openFaqIdx === idx;
                  return (
                    <div
                      key={faq.q}
                      className="rounded-2xl bg-[#1B1C20] border border-[#25272D] overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenFaqIdx(isExpanded ? null : idx)}
                        className="w-full px-4 py-3.5 flex items-center justify-between text-left gap-2 cursor-pointer"
                      >
                        <span className="text-xs font-bold text-white">{faq.q}</span>
                        <ChevronRight
                          className={`w-4 h-4 text-[#8A8F9A] shrink-0 transition-transform ${
                            isExpanded ? 'rotate-90 text-[#2AD365]' : ''
                          }`}
                        />
                      </button>
                      {isExpanded && (
                        <div className="px-4 pb-3.5 text-xs text-[#9CA3AF] leading-relaxed border-t border-[#25272D] pt-2.5">
                          {faq.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ================= 3. TRADERPEDIA SUB-PAGE ================= */}
          {subPage === 'traderpedia' && (
            <div className="space-y-2.5 pt-1">
              {TRADERPEDIA_ITEMS.map((item) => (
                <div
                  key={item.term}
                  className="p-4 rounded-2xl bg-[#1B1C20] border border-[#25272D] space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-white flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-[#2AD365]" />
                      {item.term}
                    </span>
                    <span className="text-[11px] font-medium text-[#8A8F9A]">{item.tag}</span>
                  </div>
                  <p className="text-xs text-[#9CA3AF] leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          )}

          {/* ================= 4. TRADING TUTORIALS SUB-PAGE ================= */}
          {subPage === 'tutorials' && (
            <div className="space-y-3 pt-1">
              {TUTORIAL_STEPS.map((s) => (
                <div
                  key={s.step}
                  className="p-4 rounded-2xl bg-[#1B1C20] border border-[#25272D] flex items-start gap-3"
                >
                  <div className="w-7 h-7 rounded-lg bg-[#2AD365]/15 text-[#2AD365] font-mono-num font-bold text-xs flex items-center justify-center shrink-0">
                    {s.step}
                  </div>
                  <div>
                    <div className="text-sm font-bold text-white">{s.title}</div>
                    <p className="text-xs text-[#9CA3AF] mt-1 leading-relaxed">{s.desc}</p>
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() => {
                  handleClose();
                  onBackToChart();
                }}
                className="w-full h-11 rounded-xl bg-[#2AD365] hover:bg-[#22BF59] text-[#07140B] font-bold text-sm cursor-pointer transition-colors"
              >
                Practice on Live Chart Now
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const HelpView = React.memo(HelpViewInner, areModalPropsEqual);
