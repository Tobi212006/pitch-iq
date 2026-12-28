# PitchIQ — Premier League Analytics, 3D Tactics & Match Forecasting

**PitchIQ** is a full-stack English Premier League intelligence platform combining live 2026/27 match and player data, probabilistic match prediction models, true-role Expected Starting XI lineups, interactive 3D and 2D tactical boards, a Star Players scouting desk, and a Team of the Season XI builder.

Designed with a crisp **Midnight Navy → Slate-Teal** sports broadcast identity on a daylight cool-mist workspace (`#EEF2F7`), PitchIQ turns raw Premier League data into an interactive matchday experience for fans, analysts, and coaches.

---

## Core Features

### 1. Match Prediction Engine & Walk-Forward Validation
- **Multi-Model Forecasts**: Calibrated 1X2 probabilities, exact scoreline probability matrix (heatmap), expected goals (`xG`), BTTS, Over/Under `1.5 / 2.5 / 3.5` markets, and confidence tiers.
- **Model Switching**: Compare **Ensemble**, **Dixon-Coles**, **Poisson**, **Logistic Regression**, and **Gradient-Boosted Stumps** side by side.
- **Forecasting Lab & Elo**: Full-season Monte Carlo table simulator, live Elo ratings, historical power rankings, interactive what-if scenario tester, and live model-weight tuner with instant backtest recompute.

### 2. Real-Position Expected Starting XI Engine (`playerRoleAtlas`)
- Combines live Premier League `element_type`, `minutes`, `starts`, and injury/availability status (`status`, `chance_of_playing_next_round`) with a club-disambiguated real-world tactical slot atlas (`GK`, `LB`, `CB`, `RB`, `DM`, `CM`, `AM`, `LW`, `RW`, `ST`).
- Prevents position scrambling (e.g., strikers stay at `ST`, wingers stay wide on `LW`/`RW`, full-backs stay on `LB`/`RB`, centre-backs stay central) and filters out low-minute fringe cameos ahead of regular starters.

### 3. 11v11 Head-to-Head Matchup Board
- Compare any two Premier League clubs on a straight, mirror-aligned **Expected Starting XI vs Expected Starting XI** pitch — inside both the **Compare** page and **Match Centre**.
- Inspect individual players (role, starts, minutes, goals, assists, `xG`) and review four key on-pitch tactical duels (`Flank Battles`, `ST vs CB Box Duel`, `Counter Threat`, `Midfield Engine`).

### 4. Interactive 3D Technical Manager Board & Coaching Studio
- **3D Manager Board**: Defaults to a flat, straight tactical view (`tilt: 0, rotate: 0`) with optional 3D camera presets, live club-specific buildup patterns, and direct drag-and-drop player positioning on the pitch.
- **2D Coaching Studio (`4v4` to `11v11`)**: Build custom phases, rename players, edit jersey numbers and roles, draw curved passing/movement arrows, attach phase coaching notes, play animated sequences, share auto-loading `#board=...` URLs, and export **PNGs**, **storyboard sheets**, or **WebM video clips**.

### 5. Star Players Scouting Desk & Team of the Season XI
- Live sortable leaderboards (`Top Scorers`, `Playmakers`, `Red-Hot Form`, `ICT Impact`, `Clean Sheets`) with **Per-90 toggles** and **xG overperformance filters** (`Clinical`, `Unlucky`, `Regular`).
- Click any player to open a **percentile radar dossier modal**, compare any two players head-to-head on dual Recharts radars, or assemble a custom **Team of the Season XI** with strict role enforcement and `localStorage` persistence.

### 6. Broadcast Dashboard & Personalization
- Two-tier broadcast command bar featuring a **Favorite Club pin switcher** (persisted in `localStorage` with dynamic club accent chrome) and a **live 20-club crest quick-dock**.
- Rotating conveyor belt of upcoming fixtures, updated **2026/27 manager profiles**, and Google Sign-In cloud bookmarking backed by **Firebase Firestore**.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4 |
| **Motion & 3D** | Framer Motion, GSAP, Three.js |
| **Data Visualization** | Recharts, Custom Interactive SVG Tactical Pitches |
| **Backend** | Node.js, Express (`server.ts` serving API + Vite middleware) |
| **Persistence & Auth** | Firebase Authentication & Cloud Firestore (`localStorage` for offline/client preferences) |
| **Data Sources** | Live official Premier League API (`bootstrap-static` / `fixtures`), OpenFootball archive |

---

## Project Structure

```text
├── server.ts                    # Express API entry point & Vite dev middleware
├── server/
│   ├── eplDataService.ts        # Live EPL ingestion, normalization, caching & retries
│   ├── playerRoleAtlas.ts       # Real-world 2026/27 slot atlas & Expected XI builder
│   ├── tacticalAnalysis.ts      # Club tactical profiles, phases & buildup geometry
│   └── predictionEngine.ts      # Dixon-Coles, Poisson, Logistic & Ensemble models
├── shared/
│   └── types.ts                 # Shared TypeScript contracts (client + server)
└── src/
    ├── App.tsx                  # Two-tier broadcast shell, nav, club dock & auth
    ├── components/
    │   ├── HeadToHeadLineupBoard.tsx  # 11v11 Expected XI vs XI matchup board
    │   ├── TacticalManager3D.tsx      # Straight/3D drag-and-drop manager board
    │   ├── MatchCentreModal.tsx       # Fixture modal (Forecast, Stats, H2H, Tactics)
    │   ├── MatchConveyorBelt.tsx      # Rotating upcoming fixtures carousel
    │   ├── StarPlayerProfileModal.tsx # Percentile radar player dossier
    │   ├── PlayerComparisonPanel.tsx  # Head-to-head player radar & duel bars
    │   └── TeamOfSeasonBuilder.tsx    # Strict-role Team of the Season XI pitch builder
    └── pages/                   # Dashboard, Stars & XI, Fixtures, Predictions, Tactics, Table, Clubs, Compare, History, Lab & Elo
```

---

## Local Development

```bash
# 1. Install dependencies
npm install

# 2. Configure optional environment variables
cp .env.example .env

# 3. Start full-stack dev server (port 3000)
npm run dev
```

Open `http://localhost:3000`. Live Premier League data and the OpenFootball historical archive require **no API key**. Optional enrichment can be configured via `FOOTBALL_DATA_API_KEY` in `.env` (see `.env.example`).

### Verification & Production Build

```bash
npm run lint     # TypeScript type-check (tsc --noEmit)
npm run build    # Production Vite bundle
npm start        # Serve production app via tsx server.ts
```

---

## Security & Architecture Notes
- Never commit `.env` files, service account keys, or private credentials.
- External player and crest images use `referrerPolicy="no-referrer"` with clean fallback initials.
- Firestore rules strictly scope saved predictions and tactical boards to authenticated owners.

---

## Documentation Index
- `PRD.md` — Product requirements and module specifications
- `ARCHITECTURE.md` — Full-stack runtime and module architecture
- `PREDICTION_ENGINE.md` — Statistical & ML methodology, zero-leakage validation
- `DATA_PIPELINE.md` — Football API ingestion, normalization, and caching
- `ANIMATION_SYSTEM.md` — Motion language, GSAP, Framer Motion, and Three.js
- `DATABASE.md` — Firestore schema & companion relational DDL
- `API.md` — Express REST API reference
- `TESTING.md` — Verification checks and QA checklist
- `DEPLOYMENT.md` — Cloud & hosting guide
- `SECURITY.md` — Security architecture and access rules

---

## License
Built as a full-stack sports analytics portfolio project. Premier League club crests, player names, and match statistics belong to their respective rights holders.
