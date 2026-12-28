# REST API Reference

Base URL: `/api` (rate-limited to 120 requests/minute/IP).

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Service liveness check |
| `GET` | `/api/bootstrap` | Season metadata, live standings, teams, upcoming highlights, recent results, and backtest summary |
| `POST` | `/api/sync` | Force-refreshes upstream Premier League data and recomputes models |
| `GET` | `/api/standings` | Live league standings with Home/Away splits and xPts |
| `GET` | `/api/fixtures` | Full schedule; supports `?matchweek=`, `?teamId=`, `?status=`, `?date=YYYY-MM-DD` |
| `GET` | `/api/fixtures/:id` | Single fixture with full prediction output, team profiles, and standings |
| `GET` | `/api/teams` | All 20 clubs with attack/defense ratings and injury lists |
| `GET` | `/api/teams/:id` | Detailed club profile, cumulative points trend, historical seasons, and upcoming schedule |
| `GET` | `/api/compare?teamA=&teamB=` | Head-to-head comparison, archive meetings, and hypothetical match forecast |
| `GET` | `/api/analytics` | Out-of-sample model comparison, calibration curve, matchweek trend, goal distribution, season trends, and feature weights |
| `GET` | `/api/history` | Walk-forward chronological prediction ledger and ensemble summary metrics |

All numeric IDs and query filters are strictly validated; invalid inputs return `400`, missing entities return `404`, and upstream failures return sanitized `503` JSON responses.
