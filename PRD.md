# Product Requirements Document — EPL Predictor

## Product Vision
EPL Predictor combines broadcast-grade football visualization, real-time English Premier League data, and transparent statistical/machine-learning match forecasting in a single responsive platform.

## Core Modules
1. **Home Dashboard**: Season overview, stadium hero with 3D football, out-of-sample KPIs, upcoming prediction highlights, top-6 standings, expected-points leaders, and recent results vs forecasts.
2. **Fixtures**: Full 380-match schedule with matchweek, team, date, search, and status filtering.
3. **Match Prediction Centre**: Per-fixture 1X2 probabilities, exact scoreline heatmap, expected goals, BTTS, Over/Under 1.5/2.5/3.5, confidence tier, model switcher, tactical pitch view, and analytical explanation.
4. **Team Profiles**: Current table standing, W/D/L, home/away splits, attack/defense strength, injury/availability report, cumulative points trajectory, xG charts, and multi-season history.
5. **Team Comparison**: Side-by-side club selector, venue swap, hypothetical match forecast, head-to-head archive, and tactical pressure view.
6. **League Standings**: Automatically computed EPL table with Overall, Home, and Away views plus `xGF`, `xGA`, `xPts`, and form.
7. **Prediction History**: Chronological out-of-sample ledger of model predictions vs actual scores plus authenticated user Saved Picks.
8. **Analytics**: Model comparison vs baselines, calibration reliability curve, matchweek accuracy trend, Poisson goal distribution, multi-season scoring trends, and feature weights.

## Non-Functional Requirements
- Responsive desktop-first and mobile-ready layout
- Honest, leak-free backtesting metrics (no fabricated accuracy claims)
- WCAG AA contrast, tabular numerals, and `prefers-reduced-motion` support
- Zero client-exposed secrets and hardened database access rules
