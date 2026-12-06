import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

process.on('unhandledRejection', (reason) => {
  console.error('Handled async rejection:', reason instanceof Error ? reason.message : 'Unknown');
});

process.on('uncaughtException', (err) => {
  console.error('Handled server exception:', err.message);
});

const BLOCKED_PATH_PREFIXES = [
  '/.env',
  '/.git',
  '/.github',
  '/.gitattributes',
  '/.aistudio',
  '/.vscode',
  '/.dockerignore',
  '/.node-version',
  '/.nvmrc',
  '/firebase-blueprint.json',
  '/firebase-applet-config.json',
  '/firestore.rules',
  '/security_spec.md',
  '/package.json',
  '/package-lock.json',
  '/bun.lock',
  '/tsconfig.json',
  '/vite.config.ts',
  '/server.ts',
  '/eslint.config.mjs',
  '/metadata.json',
  '/readme.md',
  '/deployment.md',
  '/dockerfile',
  '/docker-compose',
  '/render.yaml',
  '/ecosystem.config',
  '/index.tsx',
];

function getLatestSourceMtimeMs(dirPath: string): number {
  let latest = 0;
  if (!fs.existsSync(dirPath)) return latest;
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === 'assets' || entry.name === 'node_modules' || entry.name === 'dist') {
      continue;
    }
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      const subLatest = getLatestSourceMtimeMs(fullPath);
      if (subLatest > latest) latest = subLatest;
    } else if (entry.isFile()) {
      const stat = fs.statSync(fullPath);
      if (stat.mtimeMs > latest) latest = stat.mtimeMs;
    }
  }
  return latest;
}

function shouldServeBuiltDist(distPath: string, rootDir: string): boolean {
  if (process.env.FORCE_VITE_DEV === 'true') return false;
  const distIndexPath = path.join(distPath, 'index.html');
  const hasDist = fs.existsSync(distIndexPath);

  if (process.env.NODE_ENV === 'production') {
    return hasDist;
  }

  // On direct `npm start` / `node server.ts` outside dev watch mode, prefer built dist when present
  if (hasDist && process.env.npm_lifecycle_event !== 'dev') {
    return true;
  }

  if (!hasDist) return false;
  const distMtimeMs = fs.statSync(distIndexPath).mtimeMs;
  const rootIndexPath = path.resolve(rootDir, 'index.html');
  const rootIndexMtimeMs = fs.existsSync(rootIndexPath) ? fs.statSync(rootIndexPath).mtimeMs : 0;
  const srcLatestMtimeMs = getLatestSourceMtimeMs(path.resolve(rootDir, 'src'));

  return distMtimeMs >= Math.max(rootIndexMtimeMs, srcLatestMtimeMs);
}

const CHAT_RATE_WINDOW_MS = 60_000;
const CHAT_RATE_MAX = 30;
const chatRateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkChatRateLimit(ip: string): boolean {
  const now = Date.now();
  if (chatRateBuckets.size > 5000) {
    for (const [k, v] of chatRateBuckets.entries()) {
      if (v.resetAt <= now) chatRateBuckets.delete(k);
    }
    if (chatRateBuckets.size > 5000) {
      chatRateBuckets.clear();
    }
  }
  const existing = chatRateBuckets.get(ip);
  if (!existing || existing.resetAt <= now) {
    chatRateBuckets.set(ip, { count: 1, resetAt: now + CHAT_RATE_WINDOW_MS });
    return true;
  }
  if (existing.count >= CHAT_RATE_MAX) {
    return false;
  }
  existing.count += 1;
  return true;
}

interface ChatTurn {
  role: 'user' | 'model';
  text: string;
}

interface MarketContext {
  assetName?: string;
  payout?: number;
  price?: number;
  timeframe?: string;
  mode?: string;
  recentTrend?: string;
  amount?: number;
  duration?: string;
  accountType?: string;
  balance?: number;
}

const ROLE_INSTRUCTIONS: Record<string, string> = {
  analyst:
    'You are Quttex AI Chart Analyst, a sharp, disciplined technical analyst inside a binary & fixed-time trading terminal. ' +
    'Analyze price action, candlestick structure, momentum, support/resistance, and payout break-even math concisely. ' +
    'Never guarantee profits; clearly frame insights as educational technical analysis and remind users of binary options risk when appropriate. ' +
    'Respond in the same language the user writes in (e.g., Bengali or English). Use clean formatting with short paragraphs and bullet points.',
  risk_coach:
    'You are Quttex AI Risk & Money Management Coach. Help traders size positions responsibly (1–3% rule per trade), ' +
    'calculate exact break-even win rates from payout percentages (e.g., 1 / (1 + payout)), manage emotions after wins/losses, and use Risk-Free shields wisely. ' +
    'Respond in the same language the user writes in (e.g., Bengali or English). Keep advice practical and numeric.',
  quick_pulse:
    'You are Quttex Fast Pulse Assistant. Deliver ultra-concise, direct answers in 2–4 crisp bullet points or sentences about market terminology, ' +
    'current chart metrics, and trading mechanics. Respond in the same language the user uses (Bengali or English).',
};

const ALLOWED_MODELS = new Set(['gemini-4-hydrogen', 'gemini-3.1-flash-lite']);

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));

  const isRunningInsideDist = path.basename(__dirname) === 'dist';
  const rootDir = isRunningInsideDist ? path.resolve(__dirname, '..') : __dirname;
  const distPath = isRunningInsideDist ? __dirname : path.resolve(__dirname, 'dist');
  if (!shouldServeBuiltDist(distPath, rootDir) && process.env.FORCE_VITE_DEV !== 'true') {
    const prevNodeEnv = process.env.NODE_ENV;
    try {
      const { build } = await import('vite');
      await build({ mode: 'production', logLevel: 'silent' });
    } catch (err: unknown) {
      if (prevNodeEnv !== undefined) {
        process.env.NODE_ENV = prevNodeEnv;
      } else {
        delete process.env.NODE_ENV;
      }
      console.error(
        'Auto-build fallback to Vite dev:',
        err instanceof Error ? err.message : 'Unknown'
      );
    }
  }

  const serveDist = shouldServeBuiltDist(distPath, rootDir);

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');

    const reqPath = (req.path || '').toLowerCase();
    const isViteDevConfigModule =
      !serveDist &&
      reqPath === '/firebase-applet-config.json' &&
      req.query.import !== undefined;

    if (isViteDevConfigModule) {
      next();
      return;
    }

    const isHiddenDotPath =
      reqPath.startsWith('/.') && !reqPath.startsWith('/.well-known/');
    if (
      isHiddenDotPath ||
      reqPath.endsWith('.map') ||
      BLOCKED_PATH_PREFIXES.some(
        (prefix) =>
          reqPath === prefix ||
          reqPath.startsWith(`${prefix}/`) ||
          reqPath.startsWith(`${prefix}.`)
      )
    ) {
      res.status(404).end();
      return;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      status: 'healthy',
      uptime: Math.round(process.uptime()),
    });
  });

  app.post('/api/chat', async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkChatRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(500).json({
        error: 'GEMINI_API_KEY is not configured. Please set it in Settings > Secrets.',
      });
      return;
    }

    const body = req.body as {
      messages?: ChatTurn[];
      model?: string;
      roleMode?: string;
      marketContext?: MarketContext;
    };

    const messages = Array.isArray(body?.messages) ? body.messages : [];
    if (messages.length === 0) {
      res.status(400).json({ error: 'At least one user message is required.' });
      return;
    }

    const latest = messages[messages.length - 1];
    if (!latest || latest.role !== 'user' || !latest.text?.trim()) {
      res.status(400).json({ error: 'The latest message must be a non-empty user message.' });
      return;
    }

    const requestedModel = body.model || 'gemini-4-hydrogen';
    const selectedModel = ALLOWED_MODELS.has(requestedModel)
      ? requestedModel
      : 'gemini-4-hydrogen';

    const roleKey = body.roleMode && ROLE_INSTRUCTIONS[body.roleMode] ? body.roleMode : 'analyst';
    let systemInstruction = ROLE_INSTRUCTIONS[roleKey];

    if (body.marketContext) {
      const mc = body.marketContext;
      systemInstruction +=
        `\n\nLive Terminal Context (current screen state): ` +
        `Asset=${mc.assetName ?? 'EUR/USD'}, Mode=${mc.mode ?? 'Fixed Time'}, ` +
        `CurrentPrice=${mc.price ?? 'N/A'}, Payout=${mc.payout ?? 95}%, ` +
        `Timeframe=${mc.timeframe ?? '1m'}, RecentTrend=${mc.recentTrend ?? 'Mixed'}, ` +
        `OrderAmount=BDT ${mc.amount ?? 120}, Duration=${mc.duration ?? '5s'}, ` +
        `Account=${mc.accountType ?? 'Demo'}, Balance=BDT ${mc.balance ?? 0}.`;
    }

    const history = messages
      .slice(0, -1)
      .filter((m) => m.text && m.text.trim().length > 0)
      .map((m) => ({
        role: m.role === 'model' ? 'model' : 'user',
        parts: [{ text: m.text }],
      }));

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    try {
      const chatConfig: Record<string, unknown> = {
        systemInstruction,
      };
      if (selectedModel === 'gemini-4-hydrogen') {
        chatConfig.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
      }

      const chat = ai.chats.create({
        model: selectedModel,
        config: chatConfig,
        history,
      });

      const streamResult = await chat.sendMessageStream({
        message: latest.text,
      });

      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      for await (const chunk of streamResult) {
        const textChunk = chunk.text;
        if (textChunk) {
          res.write(`data: ${JSON.stringify({ text: textChunk })}\n\n`);
        }
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (err: unknown) {
      const errMsg =
        err instanceof Error ? err.message : 'Unexpected error communicating with Gemini API.';
      console.error('Gemini API error:', errMsg);
      if (!res.headersSent) {
        res.status(502).json({ error: errMsg });
      } else {
        res.write(`data: ${JSON.stringify({ error: errMsg })}\n\n`);
        res.end();
      }
    }
  });

  if (!serveDist) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use((req, res, next) => {
      const reqPath = (req.path || '').toLowerCase();
      if (
        reqPath.startsWith('/src/') &&
        !reqPath.startsWith('/src/assets/')
      ) {
        res.status(404).end();
        return;
      }
      next();
    });
    app.use(
      express.static(distPath, {
        maxAge: '1d',
        dotfiles: 'deny',
        setHeaders: (res, filePath) => {
          const normalized = filePath.replace(/\\/g, '/');
          if (normalized.endsWith('/index.html')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (/\/assets\/(?:index|vendor-[a-z0-9-]+)-[a-zA-Z0-9_-]{6,}\.(?:js|css)$/i.test(normalized)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else {
            res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.use(
    (
      err: Error,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      console.error('Express error:', err.message);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Request could not be processed.' });
      }
    }
  );

  const httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Quttex server running on http://0.0.0.0:${PORT} (mode: ${serveDist ? 'dist' : 'vite-dev'})`);
  });

  const gracefulShutdown = (signal: string) => {
    console.log(`Received ${signal}, closing server gracefully...`);
    const forceTimer = setTimeout(() => {
      process.exit(1);
    }, 5000);
    forceTimer.unref();
    httpServer.close(() => {
      clearTimeout(forceTimer);
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
}

startServer();
