# Deployment Guide

## Current Hosted Environment
The app runs as a unified Express + Vite server on port `3000` with Firebase Firestore already provisioned (`firebase-applet-config.json`).

## Production Build & Start
```bash
npm install
npm run build
NODE_ENV=production npm start
```

## Environment Variables
Copy `.env.example` to `.env`:
- `PORT` — HTTP server port (defaults to `3000`).
- `FOOTBALL_DATA_API_KEY` — Optional key for `football-data.org` enrichment. Never prefix with `VITE_`.
- `SUPABASE_URL` / `SUPABASE_ANON_KEY` — Optional if using the companion PostgreSQL migration schema.

## Free-Tier External Hosting Blueprint
- **Full-Stack Container**: Render Web Service (free/starter tier) or Cloud Run running `npm run build` and `npm start`.
- **CI/CD**: `.github/workflows/ci.yml` executes TypeScript checks and production build verification on every push/PR to `main`.
- **Database**: Firebase Firestore (Spark free tier) or Supabase PostgreSQL using `database/migrations/001_initial_schema.sql`.
