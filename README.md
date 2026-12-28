# PitchIQ — Premier League Analytics, Forecasting & Tactical Studio

> A full-stack football intelligence platform combining Premier League data, probabilistic match forecasts, player and team analysis, and an interactive tactical workspace.

**Live application:** https://pitch-iqhero.ai.studio/  
**Repository:** https://github.com/Tobi212006/pitch-iq

PitchIQ explores how football data can be turned into useful matchday and coaching insights. It brings prediction models, expected lineups, player scouting, team comparisons, and tactical visualisation into one product.

The experience is designed around a modern sports-broadcast interface: a midnight-navy and slate-teal visual identity, responsive data views, and interactive pitch tools.

---

## Product overview

### Match forecasting and model comparison

- Home win / draw / away win (1X2) probability forecasts.
- Exact-score probability matrix and expected-goals (xG) estimates.
- Both-teams-to-score and goal-total market estimates.
- Side-by-side model views for Ensemble, Dixon–Coles, Poisson, Logistic Regression, and gradient-boosted approaches.
- Monte Carlo season simulations, Elo ratings, historical power rankings, and what-if scenarios.
- Forecasting lab controls for exploring model weights and backtest behaviour.

**Important:** Forecasts are statistical estimates, not guarantees. Their reliability depends on data coverage, assumptions, calibration, and validation. They should not be treated as betting advice.

### Expected Starting XI and player-role mapping

The expected-lineup engine combines player information such as:

- Position and player role.
- Minutes played and starts.
- Availability and injury-status fields where supplied by the data source.
- Club-specific tactical slot mapping.

The role atlas is designed to keep players in plausible positions (for example, centre-backs in central defensive slots and strikers in central attacking slots), rather than simply filling a formation by sorting players.

### 11v11 club matchup board

- Compare two Premier League clubs using expected lineups.
- Inspect player roles and available individual statistics.
- Explore flank battles, striker-versus-centre-back matchups, counter-attacking threats, and midfield comparisons.
- Use the comparison experience in the Compare area and Match Centre.

### Interactive manager board and coaching studio

- Drag players to adjust their positions on the pitch.
- Switch between 2D tactical work and 3D camera views.
- Create custom formations and phases from 4v4 through 11v11.
- Rename players and edit shirt numbers and roles.
- Draw curved passing and movement routes.
- Add coaching notes and animate tactical sequences.
- Share boards through encoded board links.
- Export tactical work as PNG images, storyboard sheets, and WebM clips.

### Player scouting and Team of the Season

- Sortable player leaderboards for goals, assists, form, impact, and clean sheets.
- Per-90 views and xG overperformance filters.
- Player profile dossiers with percentile radar visualisations.
- Side-by-side player comparisons.
- Role-aware Team of the Season XI builder with locally saved selections.

### Broadcast dashboard and personalisation

- Premier League club quick-access navigation.
- Favourite-club selection and personalised accent styling.
- Upcoming fixture display.
- Manager and club information views.
- Firebase Authentication and Firestore-backed cloud bookmarking, alongside local preferences where configured.

---

## Technology

| Area | Technologies |
| --- | --- |
| Frontend | React 19, TypeScript, Vite |
| Styling | Tailwind CSS v4 |
| Motion | Framer Motion, GSAP |
| 3D | Three.js |
| Charts and visualisation | Recharts, SVG tactical pitch components |
| Server | Node.js, Express, TypeScript |
| Authentication and persistence | Firebase Authentication, Cloud Firestore, browser localStorage |
| Football data | Premier League public data endpoints and OpenFootball historical data |

---

## Architecture at a glance

The application uses a React client with an Express server. The server-side services are responsible for football-data ingestion, tactical analysis, role-aware lineup construction, and match forecasting. Shared TypeScript contracts help keep data structures consistent between the client and server.

```text
pitch-iq/
├── server.ts
├── server/
│   ├── eplDataService.ts
│   ├── playerRoleAtlas.ts
│   ├── tacticalAnalysis.ts
│   └── predictionEngine.ts
├── shared/
│   └── types.ts
└── src/
    ├── App.tsx
    ├── components/
    │   ├── HeadToHeadLineupBoard.tsx
    │   ├── TacticalManager3D.tsx
    │   ├── MatchCentreModal.tsx
    │   ├── MatchConveyorBelt.tsx
    │   ├── StarPlayerProfileModal.tsx
    │   ├── PlayerComparisonPanel.tsx
    │   └── TeamOfSeasonBuilder.tsx
    └── pages/
```

The tree above highlights key modules; it is not intended to be an exhaustive file listing.

---

## Run locally

### Requirements

- Node.js (use a current supported LTS release).
- npm.
- Firebase project credentials only if you want to use the Firebase-backed features.

### Setup

```bash
git clone https://github.com/Tobi212006/pitch-iq.git
cd pitch-iq
npm install
```

Create a local environment file from the example if the repository contains one:

```bash
cp .env.example .env
```

Then start the development server:

```bash
npm run dev
```

Open the local URL printed by the server (the documented default is `http://localhost:3000`).

### Available scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Express/Vite development server |
| `npm run lint` | Run the TypeScript compiler check |
| `npm run build` | Create the production frontend build |
| `npm start` | Start the server in production mode |
| `npm run preview` | Preview a Vite build |

Before deploying, run:

```bash
npm run lint
npm run build
```

---

## Data, modelling and interpretation

PitchIQ combines current-season football information with historical data where available. External data availability, endpoint behaviour, player availability fields, and fixture updates can change over time.

A few principles matter when interpreting the application:

1. **Live data is not the same as guaranteed real-time data.** Refresh frequency and completeness depend on the upstream source.
2. **Expected lineups are estimates.** They are not official team sheets and may differ from a manager's confirmed selection.
3. **xG and probability values are model outputs.** Different providers and modelling assumptions can produce different values.
4. **Backtesting matters.** A model should be evaluated on time-ordered historical data, with no future information leaking into training or feature construction.
5. **Missing data should be visible.** Treat unavailable statistics as unknown rather than silently interpreting them as zero.

---

## Configuration and security

- Keep `.env` files, API keys, Firebase service-account credentials, and private configuration out of Git.
- Use environment variables for server-side secrets; never expose privileged credentials in client-side bundles.
- Configure Firebase Authentication and Firestore security rules for the intended users and data ownership model.
- Restrict Firestore reads and writes to authenticated, authorised users.
- Validate and sanitise data received from external APIs and user-generated tactical-board content.
- Do not rely on client-side checks as the only access-control mechanism.

The optional football-data enrichment key is configured with `FOOTBALL_DATA_API_KEY` when supported by the local environment configuration. Check `.env.example` and the relevant service implementation for the exact variables currently used.

---

## Roadmap ideas

Potential areas for continued development include:

- Automated tests for prediction calculations and lineup-role constraints.
- Reproducible, time-based model evaluation and calibration reporting.
- Clear source timestamps and data freshness indicators in the interface.
- Better graceful-degradation behaviour when upstream data is unavailable.
- Accessibility and responsive-layout testing across devices.
- Deployment health checks, structured logging, and documented API contracts.

---

## Contributing and feedback

Ideas, bug reports, and constructive feedback are welcome. When reporting an issue, include:

- The page or feature affected.
- Steps to reproduce the behaviour.
- Expected versus actual results.
- Browser/device details and relevant console or server errors (with secrets removed).

For code contributions, keep changes focused and run the available checks before opening a pull request.

---

## Project note

PitchIQ is an independent football analytics and software-development project. It is not affiliated with or endorsed by the Premier League or its clubs. Club names, crests, player identities, and relevant statistics may be subject to the rights of their respective owners.

Predictions and analytics are provided for exploration and informational purposes only.

---

## License

No open-source licence is currently specified in this README. Unless a licence is added to the repository, do not assume that the source code is available for reuse, redistribution, or modification under an open-source licence.
