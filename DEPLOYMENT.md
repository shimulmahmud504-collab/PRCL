# Deployment Guide (VPS, Docker VPS & Render)

## Requirements
- **Node.js**: `>= 22.18.0` (pinned via `.node-version` and `.nvmrc` to `22.20.0`)
- **Health Check Endpoint**: `GET /api/health`

## 0. Push to Any GitHub Repository (One-Shot)
```bash
# If .git is not initialized yet, initialize on main
git init -b main 2>/dev/null || git branch -M main

# Stage all tracked files (.gitignore excludes node_modules, dist, .env*, temp files)
git add -A
git commit -m "Deploy Quttex platform" || true

# Point to your GitHub repository and push cleanly
git remote remove origin 2>/dev/null || true
git remote add origin https://github.com/<USERNAME>/<REPO_NAME>.git
git push -u origin main
```
*Note: Secret files (`.env`), `node_modules/`, `dist/`, and internal temporary folders are automatically excluded by `.gitignore`.*

## 1. Deploy on Render
1. Push your repository to GitHub / GitLab.
2. In Render, click **New + -> Blueprint** (auto-reads `render.yaml`) or create a **Web Service**:
   - **Runtime**: `Node`
   - **Build Command**: `npm install --include=dev --no-audit --no-fund && npm run build`
   - **Start Command**: `node dist/server.mjs`
   - **Health Check Path**: `/api/health`
3. Optional Environment Variables in Render Dashboard:
   - `NODE_ENV=production`
   - `APP_URL=https://your-app.onrender.com`
   - `GEMINI_API_KEY=...` (only if using `/api/chat`)

## 2. Deploy on Docker VPS
```bash
# Build & start in background
docker compose up -d --build

# View logs
docker compose logs -f

# Update after pulling new code
git pull && docker compose up -d --build
```
Set `PORT=80` (or keep `3000` behind Nginx/Caddy/Cloudflare SSL) via `.env` or shell environment.

## 3. Deploy Directly on Linux VPS (Ubuntu / Debian + PM2)
```bash
# Install dependencies & build production bundle
npm install --include=dev --no-audit --no-fund
npm run build

# Start with PM2 (runs compiled dist/server.mjs on Node 18/20/22+)
pm2 start ecosystem.config.cjs
pm2 save

# Or run directly without PM2
NODE_ENV=production PORT=3000 node dist/server.mjs

# Update later
git pull && npm install --include=dev --no-audit --no-fund && npm run build && pm2 restart quttex-web
```

## 4. Firebase Domain Checklist (Important!)
When deploying to a new domain (`yourdomain.com`, VPS IP, or `*.onrender.com`), add that domain in:
**Firebase Console -> Authentication -> Settings -> Authorized domains**
so Google Sign-In works smoothly on the live domain.
