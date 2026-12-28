-- Companion relational schema for optional Supabase / PostgreSQL deployments.
-- EPL Predictor active runtime uses Firebase Firestore (firebase-blueprint.json / firestore.rules).

CREATE TABLE IF NOT EXISTS competitions (
  id SERIAL PRIMARY KEY,
  code VARCHAR(16) UNIQUE NOT NULL,
  name VARCHAR(120) NOT NULL,
  country VARCHAR(80) NOT NULL DEFAULT 'England',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS seasons (
  id SERIAL PRIMARY KEY,
  competition_id INT NOT NULL REFERENCES competitions(id) ON DELETE CASCADE,
  label VARCHAR(16) UNIQUE NOT NULL,
  start_date DATE,
  end_date DATE,
  is_current BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS teams (
  id SERIAL PRIMARY KEY,
  external_id INT UNIQUE NOT NULL,
  name VARCHAR(80) NOT NULL,
  short_name VARCHAR(16) NOT NULL,
  crest_url TEXT,
  primary_color VARCHAR(16),
  stadium VARCHAR(120),
  city VARCHAR(80),
  founded INT
);

CREATE TABLE IF NOT EXISTS fixtures (
  id SERIAL PRIMARY KEY,
  external_id INT UNIQUE NOT NULL,
  season_id INT NOT NULL REFERENCES seasons(id) ON DELETE CASCADE,
  matchweek INT NOT NULL,
  kickoff_time TIMESTAMPTZ,
  status VARCHAR(24) NOT NULL DEFAULT 'scheduled',
  home_team_id INT NOT NULL REFERENCES teams(id),
  away_team_id INT NOT NULL REFERENCES teams(id),
  CHECK (home_team_id <> away_team_id)
);
CREATE INDEX IF NOT EXISTS idx_fixtures_season_mw ON fixtures(season_id, matchweek);
CREATE INDEX IF NOT EXISTS idx_fixtures_status ON fixtures(status);

CREATE TABLE IF NOT EXISTS match_results (
  fixture_id INT PRIMARY KEY REFERENCES fixtures(id) ON DELETE CASCADE,
  home_score INT NOT NULL CHECK (home_score >= 0),
  away_score INT NOT NULL CHECK (away_score >= 0),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS team_statistics (
  id SERIAL PRIMARY KEY,
  season_id INT NOT NULL REFERENCES seasons(id) ON DELETE CASCADE,
  team_id INT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  attack_rating NUMERIC(5,2) NOT NULL DEFAULT 1.00,
  defense_rating NUMERIC(5,2) NOT NULL DEFAULT 1.00,
  xgf NUMERIC(6,2) NOT NULL DEFAULT 0,
  xga NUMERIC(6,2) NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(season_id, team_id)
);

CREATE TABLE IF NOT EXISTS standings (
  id SERIAL PRIMARY KEY,
  season_id INT NOT NULL REFERENCES seasons(id) ON DELETE CASCADE,
  team_id INT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  position INT NOT NULL,
  played INT NOT NULL DEFAULT 0,
  won INT NOT NULL DEFAULT 0,
  drawn INT NOT NULL DEFAULT 0,
  lost INT NOT NULL DEFAULT 0,
  gf INT NOT NULL DEFAULT 0,
  ga INT NOT NULL DEFAULT 0,
  gd INT NOT NULL DEFAULT 0,
  points INT NOT NULL DEFAULT 0,
  xpts NUMERIC(6,2) NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(season_id, team_id)
);

CREATE TABLE IF NOT EXISTS model_versions (
  id SERIAL PRIMARY KEY,
  version_tag VARCHAR(48) UNIQUE NOT NULL,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS predictions (
  id SERIAL PRIMARY KEY,
  fixture_id INT NOT NULL REFERENCES fixtures(id) ON DELETE CASCADE,
  model_version_id INT NOT NULL REFERENCES model_versions(id),
  home_win NUMERIC(6,4) NOT NULL CHECK (home_win BETWEEN 0 AND 1),
  draw NUMERIC(6,4) NOT NULL CHECK (draw BETWEEN 0 AND 1),
  away_win NUMERIC(6,4) NOT NULL CHECK (away_win BETWEEN 0 AND 1),
  home_xg NUMERIC(5,2) NOT NULL,
  away_xg NUMERIC(5,2) NOT NULL,
  most_likely_score VARCHAR(8) NOT NULL,
  btts_yes NUMERIC(6,4) NOT NULL,
  over_25 NUMERIC(6,4) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(fixture_id, model_version_id)
);

CREATE TABLE IF NOT EXISTS prediction_results (
  prediction_id INT PRIMARY KEY REFERENCES predictions(id) ON DELETE CASCADE,
  actual_outcome CHAR(1) NOT NULL CHECK (actual_outcome IN ('H', 'D', 'A')),
  correct_outcome BOOLEAN NOT NULL,
  exact_score BOOLEAN NOT NULL,
  log_loss NUMERIC(6,4) NOT NULL,
  brier_score NUMERIC(6,4) NOT NULL,
  evaluated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS model_evaluations (
  id SERIAL PRIMARY KEY,
  model_version_id INT NOT NULL REFERENCES model_versions(id),
  season_id INT NOT NULL REFERENCES seasons(id),
  samples INT NOT NULL,
  accuracy NUMERIC(6,4) NOT NULL,
  log_loss NUMERIC(6,4) NOT NULL,
  brier_score NUMERIC(6,4) NOT NULL,
  ece NUMERIC(6,4) NOT NULL,
  evaluated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS data_sync_logs (
  id SERIAL PRIMARY KEY,
  provider VARCHAR(80) NOT NULL,
  status VARCHAR(24) NOT NULL,
  fixtures_synced INT NOT NULL DEFAULT 0,
  error_message TEXT,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
