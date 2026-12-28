# Testing & Verification

## Automated Checks Run
- **Type Checking**: `npm run lint` (`tsc --noEmit`) across client, shared, and server TypeScript code.
- **Production Build**: `npm run build` (`vite build`) verifying bundle generation and unbundled `src/assets` copy.
- **Live Data & ML Verification**: Verified end-to-end execution of `getRawLeagueDataset()` and `buildComputedEngine()`:
  - 380 live 2026/27 fixtures loaded (170 completed, 210 upcoming)
  - 733 historical archive matches loaded (`2024/25`–`2025/26`)
  - Validated normalized probabilities (`H + D + A = 1.0`)
  - Verified zero-leakage walk-forward backtest beats uniform & home-prior baselines
- **API Smoke Tests**: Verified `/api/health`, `/api/bootstrap`, `/api/fixtures`, `/api/standings`, `/api/teams`, `/api/compare`, `/api/analytics`, and `/api/history`.
- **Security Rules Deployment**: `firestore.rules` validated and deployed via Firebase Rules RPC.

## Recommended Additional Suites for CI/CD
- Unit tests (`vitest`) for Poisson PMF, Dixon-Coles `τ`, normalization invariants, and name aliases.
- End-to-end tests (`playwright`) covering navigation, filter bars, Match Centre modal reveal, and responsive mobile drawer.
