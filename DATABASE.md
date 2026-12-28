# Database Design

## Active Persistence Layer (Firebase Firestore)

Live cloud persistence uses the provisioned Firebase Firestore database (`firebase-applet-config.json` with explicit `firestoreDatabaseId`).

### Collection: `/savedPredictions/{predictionId}`
Schema mirrors `firebase-blueprint.json` verbatim:
- `userId` (`string`, immutable, matches `request.auth.uid`)
- `fixtureId` (`int`, `1..1000000`)
- `matchweek` (`int`)
- `season` (`string`, max 16 chars)
- `homeTeamName`, `awayTeamName` (`string`, max 64 chars)
- `homeShortName`, `awayShortName` (`string`, max 8 chars)
- `kickoffTime` (`string`, ISO timestamp)
- `predictedOutcome` (`'H' | 'D' | 'A'`)
- `predictedScore` (`string`, `^[0-9]+-[0-9]+$`)
- `homeWin`, `draw`, `awayWin` (`number`, `0..1`)
- `homeXg`, `awayXg` (`number`, `0..10`)
- `modelVersion` (`string`, max 48 chars)
- `createdAt` (`timestamp`, immutable, enforced via `request.time`)

## Companion Relational Schema (PostgreSQL / Supabase)

For external relational deployments, see `database/migrations/001_initial_schema.sql`, which defines:
`teams`, `competitions`, `seasons`, `fixtures`, `match_results`, `team_statistics`, `standings`, `predictions`, `prediction_results`, `model_versions`, `model_evaluations`, and `data_sync_logs` with foreign keys, constraints, and indexes.
