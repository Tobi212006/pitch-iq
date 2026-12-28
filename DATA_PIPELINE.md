# Real Football Data Pipeline

## Provider Evaluation

| Provider | Free Tier | EPL Coverage | Historical Data | API Key Required | Status |
| --- | --- | --- | --- | --- | --- |
| **Official Premier League Feed (`fantasy.premierleague.com/api`)** | Unlimited public read (polite caching) | All 20 clubs, 380 live fixtures, kickoff times, scores, player events, injury news | Current season | **No** | **Primary Live Source** |
| **OpenFootball JSON (`openfootball/football.json`)** | Public GitHub archive | Complete EPL match results & dates | Multiple seasons (`2024/25`, `2025/26`+) | **No** | **Historical Training Source** |
| **football-data.org** | 10 req/min free tier | Standings, fixtures, scorers | Limited seasons | Yes | Optional adapter (`FOOTBALL_DATA_API_KEY`) |
| **TheSportsDB** | Test key `123` limited | Club metadata/stadiums | Limited | Test key / Paid | Evaluated |
| **API-Football / Sportmonks** | Strict daily caps | Rich stats & lineups | Paid tiers | Yes | Evaluated |

## Normalization & Reliability (`server/eplDataService.ts`)

- **Automatic Season Detection**: Inferred from Matchweek 1 kickoff year.
- **Name Canonicalization**: `TEAM_NAME_ALIASES` maps historical OpenFootball names (`Manchester United FC`, `Wolverhampton Wanderers FC`) cleanly to live Premier League names (`Man Utd`, `Wolves`).
- **Injury Filtering**: Only active `injured` (`i`), `doubtful` (`d`), and `suspended` (`s`) squad statuses contribute to availability reports and bounded xG adjustments. Outgoing transfers (`u`) are excluded.
- **Caching & Retries**: 10-minute TTL on live fixtures/standings, 60-minute TTL on historical archives, exponential backoff on transient failures/HTTP 429, and stale-cache fallback (`degraded` status) if upstream temporarily drops.
- **Crests**: Official Premier League PNG crests (`resources.premierleague.com`) paired with automatic club-color SVG monogram fallback.
