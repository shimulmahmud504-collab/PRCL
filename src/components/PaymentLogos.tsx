import React, { useState } from 'react';

interface PaymentMethodBadgeProps {
  id: string;
  size?: 'sm' | 'md' | 'lg';
}

const OFFICIAL_IMAGE_ASSETS: Record<
  string,
  { src: string; alt: string; shapeClass: string }
> = {
  nagad: {
    src: '/assets/payments/nagad.png',
    alt: 'Nagad',
    shapeClass: 'rounded-[9px]',
  },
  bkash: {
    src: '/assets/payments/bkash.png',
    alt: 'bKash',
    shapeClass: 'rounded-[9px]',
  },
  binancepay: {
    src: '/assets/payments/binancepay.png',
    alt: 'BinancePay',
    shapeClass: 'rounded-full',
  },
  usdt_bep20: {
    src: '/assets/payments/usdt_bep20.png',
    alt: 'USDT (BSC BEP-20)',
    shapeClass: 'rounded-none',
  },
  bank_card: {
    src: '/assets/payments/bank_card.png',
    alt: 'Bank card',
    shapeClass: 'rounded-none',
  },
  usdt_trc20: {
    src: '/assets/payments/usdt_trc20.png',
    alt: 'USDT (TRC20)',
    shapeClass: 'rounded-none',
  },
  usdt_ton: {
    src: '/assets/payments/usdt_ton.png',
    alt: 'USDT (TON)',
    shapeClass: 'rounded-none',
  },
  skrill: {
    src: '/assets/payments/skrill.png',
    alt: 'Skrill',
    shapeClass: 'rounded-full',
  },
  bybit_pay: {
    src: '/assets/payments/bybit_pay.png',
    alt: 'Bybit Pay',
    shapeClass: 'rounded-[9px]',
  },
  ethereum: {
    src: '/assets/payments/ethereum.png',
    alt: 'Ethereum',
    shapeClass: 'rounded-full',
  },
};

export const PaymentMethodBadge: React.FC<PaymentMethodBadgeProps> = ({
  id,
  size = 'md',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const dim =
    size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-10 h-10' : 'w-[34px] h-[34px]';

  const asset = OFFICIAL_IMAGE_ASSETS[id];

  if (asset && !imgFailed) {
    return (
      <div
        className={`${dim} ${asset.shapeClass} shrink-0 overflow-hidden flex items-center justify-center select-none`}
      >
        <img
          src={asset.src}
          alt={asset.alt}
          draggable={false}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain block"
        />
      </div>
    );
  }

  // Fallback for XRP (and graceful fallback if any image fails)
  return (
    <div
      className={`${dim} rounded-full shrink-0 border border-[#323642] overflow-hidden`}
    >
      <svg viewBox="0 0 40 40" className="w-full h-full" aria-label={asset?.alt ?? 'XRP'}>
        <circle cx="20" cy="20" r="20" fill="#191B21" />
        <path
          d="M10.5 11.5H14.2L20 17.2L25.8 11.5H29.5L21.9 19C20.8 20.1 19.2 20.1 18.1 19L10.5 11.5Z"
          fill="#FFFFFF"
        />
        <path
          d="M29.5 28.5H25.8L20 22.8L14.2 28.5H10.5L18.1 21C19.2 19.9 20.8 19.9 21.9 21L29.5 28.5Z"
          fill="#FFFFFF"
        />
      </svg>
    </div>
  );
};
