# ApexTrade — Binary & Fixed-Time Trading Platform

Full-stack TypeScript trading terminal built with React 19, Vite, Tailwind CSS, Express, and Firebase (Authentication + Cloud Firestore).

## Key Features
- Live interactive candlestick chart engine with customizable chart backgrounds and multiple timeframes
- Demo and Real trading wallets with instant execution, active trade tracking, and full trade history
- Multi-currency Deposit & Withdrawal flows (bKash, Nagad, Binance Pay, USDT TRC20/BEP20/TON, Skrill, Bybit Pay, Ethereum, Bank Card)
- Real-time Admin Panel for managing asset payouts, deposit/withdraw requests, multi-number payment methods, and currency minimums
- Optional server-side Gemini AI market assistant (`/api/chat`)
- Production-ready Express + Vite server (`server.ts`) with Docker, Docker Compose, PM2, and Render support

## Quick Start

```bash
npm install --no-audit --no-fund
cp .env.example .env
npm run dev
```

Open `http://localhost:3000`.

## Production Build & Start

```bash
npm run lint
npm run build
NODE_ENV=production npm start
```

See [DEPLOYMENT.md](./DEPLOYMENT.md) for GitHub push, Render, Docker VPS, and Linux VPS (PM2) instructions.
