# Architecture Overview

EPL Predictor is built as a clean full-stack TypeScript monorepo serving a React 19 + Vite frontend alongside a Node.js Express API server on port `3000`.

## Directory Layout

- `shared/types.ts` — Canonical normalized domain types shared by server and client.
- `server/eplDataService.ts` — Centralized live data ingestion, retry/backoff, TTL caching, club alias normalization, and injury extraction.
- `server/predictionEngine.ts` — Statistical & ML forecasting engine (Poisson, Dixon-Coles, Multinomial Logistic Regression, Gradient-Boosted Stumps, Ensemble calibration, walk-forward backtesting).
- `server.ts` — Express REST API with validation, security headers, rate limiting, and Vite middleware (dev) / static `dist/` serving (production).
- `src/lib/` — Frontend API client, Firebase Auth & Firestore helpers, centralized motion tokens, and formatting utilities.
- `src/components/` — Reusable broadcast UI primitives (`ClubCrest`, `MatchCard`, `MatchCentreModal`, `TacticalPitch`, `StadiumFootball3D`, `CinematicIntro`, `AnimatedNumber`, `ErrorBoundary`).
- `src/pages/` — Modular views for all 8 product modules.
- `firebase-blueprint.json` & `firestore.rules` — Document schema blueprint and deployed zero-trust Firestore access rules.
- `database/migrations/001_initial_schema.sql` — Companion relational PostgreSQL schema for optional Supabase/Postgres hosting.

## Request Flow

1. Client loads `/api/bootstrap` for live season metadata, standings, upcoming highlights, recent results, and backtest summary.
2. Express serves computed state from an in-memory TTL cache backed by live Premier League and OpenFootball feeds.
3. Authenticated users bookmark pre-kickoff match forecasts directly to Firestore under `/savedPredictions/{predictionId}`, enforced strictly by `firestore.rules`.
