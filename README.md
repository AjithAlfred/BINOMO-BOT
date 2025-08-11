
# WinInOne - Demo Bot (No Login)

This repository contains a demo trading bot UI + backend. This version **does not require login** — open the site and use features directly.

## What's inside
- `backend/` - Node.js Express server (serves frontend + API endpoints)
- `frontend/` - Static HTML + JS (Tailwind CDN)
- Signals generated from synthetic data (RSI + Bollinger logic)
- Auto-trade simulated (no real exchange calls)

## How to run locally
1. Install Node.js (v16+ recommended)
2. Clone the repo
3. In project root, run:
```bash
cd backend
npm install
node server.js
```
4. Open http://localhost:3000 in your browser

## Notes
- To enable real trading, implement Binomo API calls in `/api/auto-trade` and provide credentials.
- This is a demo. Use at your own risk.
