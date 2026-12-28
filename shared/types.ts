export type MatchStatus = 'scheduled' | 'live' | 'finished' | 'postponed';

export type ExactSlotRole = 'GK' | 'LB' | 'CB' | 'RB' | 'DM' | 'CM' | 'AM' | 'LW' | 'RW' | 'ST';

export type ModelKey = 'ensemble' | 'dixonColes' | 'poisson' | 'logistic' | 'gradientBoost';

export interface ClubMeta {
  primaryColor: string;
  secondaryColor: string;
  stadium: string;
  city: string;
  founded: number;
  defaultFormation: '4-3-3' | '4-2-3-1' | '3-5-2' | '4-4-2';
}

export interface TeamInjury {
  name: string;
  position: string;
  status: 'injured' | 'doubtful' | 'suspended';
  news: string;
  chanceOfPlaying: number | null;
}

export interface TeamInfo {
  id: number;
  code: number;
  name: string;
  shortName: string;
  crestUrl: string;
  primaryColor: string;
  secondaryColor: string;
  stadium: string;
  city: string;
  founded: number;
  defaultFormation: '4-3-3' | '4-2-3-1' | '3-5-2' | '4-4-2';
  attackRating: number;
  defenseRating: number;
  homeStrength: number;
  awayStrength: number;
  overallStrength: number;
  injuries: TeamInjury[];
  injuryImpact: number;
}

export interface SplitStats {
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
  ppg: number;
  xGf: number;
  xGa: number;
  cleanSheets: number;
}

export interface StandingRow {
  position: number;
  teamId: number;
  teamName: string;
  shortName: string;
  crestUrl: string;
  primaryColor: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
  ppg: number;
  xPts: number;
  xGf: number;
  xGa: number;
  form: ('W' | 'D' | 'L')[];
  home: SplitStats;
  away: SplitStats;
  attackRating: number;
  defenseRating: number;
  cleanSheets: number;
  bttsRate: number;
  over25Rate: number;
}

export interface MatchEventItem {
  type: 'goal' | 'assist' | 'yellow_card' | 'red_card' | 'own_goal' | 'penalty_saved' | 'penalty_missed' | 'save';
  side: 'home' | 'away';
  player: string;
  value: number;
}

export interface ScoreMatrixCell {
  homeGoals: number;
  awayGoals: number;
  probability: number;
}

export interface ModelProbabilities {
  homeWin: number;
  draw: number;
  awayWin: number;
  homeXg: number;
  awayXg: number;
}

export interface PredictionOutput {
  fixtureId: number;
  modelVersion: string;
  generatedAt: string;
  homeWin: number;
  draw: number;
  awayWin: number;
  predictedOutcome: 'H' | 'D' | 'A';
  homeXg: number;
  awayXg: number;
  mostLikelyScore: string;
  mostLikelyScoreProb: number;
  bttsYes: number;
  bttsNo: number;
  over15: number;
  over25: number;
  over35: number;
  under25: number;
  confidence: 'High' | 'Medium' | 'Low';
  confidenceScore: number; // 0-100 calibrated certainty derived from entropy/margin
  explanation: string[];
  factors: {
    label: string;
    homeValue: number;
    awayValue: number;
    advantage: 'home' | 'away' | 'even';
    impact: string;
  }[];
  topScores: ScoreMatrixCell[];
  scoreMatrix: number[][]; // 7x7 matrix [home][away]
  models: Record<ModelKey, ModelProbabilities>;
  restDaysHome: number;
  restDaysAway: number;
  congestionHome: number;
  congestionAway: number;
}

export interface Fixture {
  id: number;
  code: number;
  season: string;
  matchweek: number;
  kickoffTime: string;
  status: MatchStatus;
  minutes: number;
  homeTeamId: number;
  awayTeamId: number;
  homeTeamName: string;
  awayTeamName: string;
  homeShortName: string;
  awayShortName: string;
  homeCrestUrl: string;
  awayCrestUrl: string;
  homeColor: string;
  awayColor: string;
  homeScore: number | null;
  awayScore: number | null;
  events: MatchEventItem[];
  prediction: PredictionOutput;
}

export interface HistoricalMatch {
  season: string;
  date: string;
  matchweek: number;
  homeTeam: string;
  awayTeam: string;
  homeScore: number;
  awayScore: number;
  htHomeScore?: number | null;
  htAwayScore?: number | null;
}

export interface HistoricalPredictionRecord {
  fixtureId: number;
  season: string;
  matchweek: number;
  kickoffTime: string;
  homeTeamName: string;
  awayTeamName: string;
  homeShortName: string;
  awayShortName: string;
  homeCrestUrl: string;
  awayCrestUrl: string;
  predictedHomeXg: number;
  predictedAwayXg: number;
  homeWin: number;
  draw: number;
  awayWin: number;
  predictedOutcome: 'H' | 'D' | 'A';
  predictedScore: string;
  actualHomeScore: number;
  actualAwayScore: number;
  actualOutcome: 'H' | 'D' | 'A';
  correctOutcome: boolean;
  exactScore: boolean;
  bttsPredicted: boolean;
  bttsActual: boolean;
  over25Predicted: boolean;
  over25Actual: boolean;
  logLoss: number;
  brierScore: number;
  modelVersion: string;
}

export interface ModelMetricSummary {
  key: string;
  name: string;
  category: 'statistical' | 'ml' | 'ensemble' | 'baseline';
  samples: number;
  accuracy: number;
  logLoss: number;
  brierScore: number;
  ece: number;
  exactScoreRate: number;
  bttsAccuracy: number;
  over25Accuracy: number;
}

export interface CalibrationBin {
  binLabel: string;
  predictedAvg: number;
  actualRate: number;
  count: number;
}

export interface MatchweekAccuracyPoint {
  matchweek: number;
  accuracy: number;
  logLoss: number;
  matches: number;
  avgGoals: number;
}

export interface GoalDistributionPoint {
  goals: string;
  count: number;
  percentage: number;
  poissonExpected: number;
}

export interface SeasonScoringTrend {
  season: string;
  matches: number;
  avgGoals: number;
  homeWinPct: number;
  drawPct: number;
  awayWinPct: number;
  bttsPct: number;
  over25Pct: number;
}

export interface AnalyticsPayload {
  modelVersion: string;
  evaluatedMatches: number;
  trainingMatches: number;
  homeAdvantageFactor: number;
  leagueAvgHomeGoals: number;
  leagueAvgAwayGoals: number;
  dixonColesRho: number;
  models: ModelMetricSummary[];
  calibration: CalibrationBin[];
  matchweekTrend: MatchweekAccuracyPoint[];
  goalDistribution: GoalDistributionPoint[];
  seasonTrends: SeasonScoringTrend[];
  homeAwayComparison: {
    metric: string;
    home: number;
    away: number;
  }[];
  topScoringTeams: {
    shortName: string;
    teamName: string;
    gf: number;
    ga: number;
    xGf: number;
    xGa: number;
    points: number;
    color: string;
  }[];
  featureWeights: {
    feature: string;
    weight: number;
    direction: 'home' | 'away';
  }[];
  history: HistoricalPredictionRecord[];
}

export interface DataSourceMeta {
  primaryProvider: string;
  historicalProvider: string;
  optionalProviderConfigured: boolean;
  seasonLabel: string;
  currentMatchweek: number;
  lastUpdated: string;
  totalFixtures: number;
  completedFixtures: number;
  upcomingFixtures: number;
  historicalMatchesLoaded: number;
  cacheTtlSeconds: number;
  syncStatus: 'fresh' | 'cached' | 'degraded';
  errorMessage?: string;
}

export interface TeamDetailPayload {
  team: TeamInfo;
  standing: StandingRow;
  recentMatches: Fixture[];
  upcomingFixtures: Fixture[];
  scoringTrend: {
    matchweek: number;
    opponent: string;
    venue: 'H' | 'A';
    gf: number;
    ga: number;
    xGf: number;
    xGa: number;
    cumulativePts: number;
  }[];
  historicalSeasons: {
    season: string;
    played: number;
    won: number;
    drawn: number;
    lost: number;
    gf: number;
    ga: number;
    points: number;
    position: number;
  }[];
}

export interface TeamComparisonPayload {
  teamA: TeamDetailPayload;
  teamB: TeamDetailPayload;
  headToHead: {
    matches: HistoricalMatch[];
    teamAWins: number;
    draws: number;
    teamBWins: number;
    teamAGoals: number;
    teamBGoals: number;
  };
  hypotheticalPrediction: PredictionOutput;
}

export interface BootstrapPayload {
  meta: DataSourceMeta;
  standings: StandingRow[];
  teams: TeamInfo[];
  currentMatchweekFixtures: Fixture[];
  upcomingHighlights: Fixture[];
  recentResults: Fixture[];
  analyticsSummary: {
    modelVersion: string;
    accuracy: number;
    logLoss: number;
    brierScore: number;
    evaluatedMatches: number;
    leagueAvgGoals: number;
    homeWinRate: number;
  };
}

export interface TacticalPlayerProfile {
  id: number;
  name: string;
  position: 'GK' | 'DEF' | 'MID' | 'FWD';
  minutes: number;
  goals: number;
  assists: number;
  expectedGoals: number;
  expectedAssists: number;
  cleanSheets: number;
  bps: number;
  creativity: number;
  threat: number;
  influence: number;
  tacticalRole: string;
  slotRole: ExactSlotRole;
  starts: number;
  status: string;
  instruction: string;
}

export interface TeamTacticalReport {
  teamId: number;
  teamName: string;
  shortName: string;
  defaultFormation: '4-3-3' | '4-2-3-1' | '3-5-2' | '4-4-2';
  generatedAt: string;
  offensiveSummary: string;
  defensiveSummary: string;
  formationAssessment: string;
  keyAdaptations: string[];
  teamMetrics: {
    goalsPerGame: number;
    concededPerGame: number;
    xGPerGame: number;
    xGaPerGame: number;
    homePpg: number;
    awayPpg: number;
    cleanSheetPct: number;
    bttsPct: number;
    over25Pct: number;
  };
  playerProfiles: TacticalPlayerProfile[];
}

export interface MonteCarloClubRow {
  teamId: number;
  teamName: string;
  shortName: string;
  crestUrl: string;
  primaryColor: string;
  currentPosition: number;
  currentPoints: number;
  played: number;
  remaining: number;
  avgPoints: number;
  p10Points: number;
  p90Points: number;
  expectedPosition: number;
  titlePct: number;
  top4Pct: number;
  top5Pct: number;
  relegationPct: number;
}

export interface MonteCarloPayload {
  iterations: number;
  remainingFixtures: number;
  seasonLabel: string;
  generatedAt: string;
  clubs: MonteCarloClubRow[];
}

export interface EloClubRow {
  rank: number;
  teamId: number;
  teamName: string;
  shortName: string;
  crestUrl: string;
  primaryColor: string;
  elo: number;
  delta5: number;
  peakElo: number;
  currentPosition: number;
  rankGap: number; // positive = model rates club higher than table position
  trend: { matchweek: number; elo: number }[];
}

export interface EloPayload {
  matchesProcessed: number;
  baseElo: number;
  homeBonus: number;
  kFactor: number;
  clubs: EloClubRow[];
}

export interface ModelWeightsInput {
  dixonColes: number;
  poisson: number;
  logistic: number;
  gradientBoost: number;
}

export interface WeightTuneResult {
  normalizedWeights: ModelWeightsInput;
  accuracy: number;
  logLoss: number;
  brierScore: number;
  exactScoreRate: number;
  baselineAccuracy: number;
  baselineLogLoss: number;
  baselineBrier: number;
  samples: number;
}

export interface WhatIfInput {
  homeTeamId: number;
  awayTeamId: number;
  neutralVenue?: boolean;
  homeAttackMod?: number; // -30 to +30 (%)
  awayAttackMod?: number; // -30 to +30 (%)
  homeDefenseMod?: number; // -30 to +30 (%)
  awayDefenseMod?: number; // -30 to +30 (%)
  homeRestDays?: number;
  awayRestDays?: number;
}

export interface WhatIfResult {
  baseline: PredictionOutput;
  adjusted: PredictionOutput;
  deltaHomeWin: number;
  deltaDraw: number;
  deltaAwayWin: number;
  deltaHomeXg: number;
  deltaAwayXg: number;
}

export interface StarPlayer {
  id: number;
  code: number;
  name: string;
  teamId: number;
  teamName: string;
  shortName: string;
  crestUrl: string;
  primaryColor: string;
  secondaryColor: string;
  photoUrl: string;
  position: 'GK' | 'DEF' | 'MID' | 'FWD';
  slotRole: ExactSlotRole;
  starts: number;
  status: string;
  minutes: number;
  goals: number;
  assists: number;
  goalContributions: number;
  cleanSheets: number;
  expectedGoals: number;
  expectedAssists: number;
  xgDelta: number;
  bps: number;
  bonus: number;
  ictIndex: number;
  form: number;
  totalPoints: number;
  pointsPerGame: number;
  creativity: number;
  threat: number;
  influence: number;
}

export interface StarPlayersPayload {
  seasonLabel: string;
  currentMatchweek: number;
  lastUpdated: string;
  totalPlayersAnalyzed: number;
  topScorers: StarPlayer[];
  topAssists: StarPlayer[];
  topForm: StarPlayer[];
  topImpact: StarPlayer[];
  topCleanSheets: StarPlayer[];
  allPlayers: StarPlayer[];
}
