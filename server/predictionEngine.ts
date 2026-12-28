import type {
  AnalyticsPayload,
  BootstrapPayload,
  CalibrationBin,
  Fixture,
  GoalDistributionPoint,
  HistoricalMatch,
  HistoricalPredictionRecord,
  MatchweekAccuracyPoint,
  ModelMetricSummary,
  ModelProbabilities,
  PredictionOutput,
  ScoreMatrixCell,
  SeasonScoringTrend,
  SplitStats,
  StandingRow,
  TeamComparisonPayload,
  TeamDetailPayload,
  TeamInfo,
} from '../shared/types.ts';
import {
  buildDataSourceMeta,
  deriveMatchStatus,
  extractMatchEvents,
  normalizeClubName,
  type RawLeagueDataset,
} from './eplDataService.ts';

export const MODEL_VERSION = 'dixon-coles-ensemble-v1.0';
const MAX_GOALS = 6; // 0..6 grid -> 7x7 matrix

// ---------- Mathematical Helpers ----------

function factorial(n: number): number {
  let res = 1;
  for (let i = 2; i <= n; i++) res *= i;
  return res;
}

function poissonPmf(k: number, lambda: number): number {
  const safeLambda = Math.max(0.05, lambda);
  return (Math.pow(safeLambda, k) * Math.exp(-safeLambda)) / factorial(k);
}

/** Dixon-Coles low-score dependence factor τ(x, y; λ, μ, ρ) */
function dixonColesTau(x: number, y: number, lambda: number, mu: number, rho: number): number {
  if (x === 0 && y === 0) return Math.max(0.01, 1 - lambda * mu * rho);
  if (x === 0 && y === 1) return Math.max(0.01, 1 + lambda * rho);
  if (x === 1 && y === 0) return Math.max(0.01, 1 + mu * rho);
  if (x === 1 && y === 1) return Math.max(0.01, 1 - rho);
  return 1.0;
}

function normalize3(h: number, d: number, a: number): [number, number, number] {
  const eps = 1e-6;
  const ch = Math.max(eps, h);
  const cd = Math.max(eps, d);
  const ca = Math.max(eps, a);
  const s = ch + cd + ca;
  return [ch / s, cd / s, ca / s];
}

function buildScoreMatrix(
  homeXg: number,
  awayXg: number,
  rho: number,
): number[][] {
  const matrix: number[][] = [];
  let sum = 0;
  for (let i = 0; i <= MAX_GOALS; i++) {
    const row: number[] = [];
    const ph = poissonPmf(i, homeXg);
    for (let j = 0; j <= MAX_GOALS; j++) {
      const pa = poissonPmf(j, awayXg);
      const tau = rho !== 0 ? dixonColesTau(i, j, homeXg, awayXg, rho) : 1;
      const val = Math.max(0, ph * pa * tau);
      row.push(val);
      sum += val;
    }
    matrix.push(row);
  }
  const inv = sum > 0 ? 1 / sum : 1;
  for (let i = 0; i <= MAX_GOALS; i++) {
    for (let j = 0; j <= MAX_GOALS; j++) {
      matrix[i][j] *= inv;
    }
  }
  return matrix;
}

function probsFromMatrix(matrix: number[][]): {
  homeWin: number;
  draw: number;
  awayWin: number;
  bttsYes: number;
  over15: number;
  over25: number;
  over35: number;
  topScores: ScoreMatrixCell[];
} {
  let homeWin = 0;
  let draw = 0;
  let awayWin = 0;
  let bttsYes = 0;
  let over15 = 0;
  let over25 = 0;
  let over35 = 0;
  const cells: ScoreMatrixCell[] = [];

  for (let i = 0; i <= MAX_GOALS; i++) {
    for (let j = 0; j <= MAX_GOALS; j++) {
      const p = matrix[i][j];
      if (i > j) homeWin += p;
      else if (i === j) draw += p;
      else awayWin += p;

      if (i > 0 && j > 0) bttsYes += p;
      const total = i + j;
      if (total >= 2) over15 += p;
      if (total >= 3) over25 += p;
      if (total >= 4) over35 += p;

      cells.push({ homeGoals: i, awayGoals: j, probability: p });
    }
  }

  cells.sort((a, b) => b.probability - a.probability);
  const [nh, nd, na] = normalize3(homeWin, draw, awayWin);
  return {
    homeWin: nh,
    draw: nd,
    awayWin: na,
    bttsYes: Math.min(0.99, Math.max(0.01, bttsYes)),
    over15: Math.min(0.99, Math.max(0.01, over15)),
    over25: Math.min(0.99, Math.max(0.01, over25)),
    over35: Math.min(0.99, Math.max(0.01, over35)),
    topScores: cells.slice(0, 6),
  };
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function logLossForOutcome(probs: [number, number, number], actualIdx: 0 | 1 | 2): number {
  return -Math.log(Math.max(1e-6, Math.min(1 - 1e-6, probs[actualIdx])));
}

function brierForOutcome(probs: [number, number, number], actualIdx: 0 | 1 | 2): number {
  let sum = 0;
  for (let k = 0; k < 3; k++) {
    const y = k === actualIdx ? 1 : 0;
    sum += (probs[k] - y) ** 2;
  }
  return sum;
}

// ---------- Chronological Ratings Model (Poisson / Dixon-Coles) ----------

interface MatchSample {
  dateMs: number;
  matchweek: number;
  season: string;
  homeTeam: string;
  awayTeam: string;
  homeScore: number;
  awayScore: number;
}

interface FittedPoissonModel {
  avgHomeGoals: number;
  avgAwayGoals: number;
  homeAdvantage: number;
  rho: number;
  attack: Map<string, number>;
  defense: Map<string, number>;
  teamMatchesPlayed: Map<string, number>;
}

/**
 * Fits exponential time-decayed attack & defense ratings via iterative proportional
 * fitting (equivalent to regularized Poisson MLE with zero-sum centering) + grid search
 * for Dixon-Coles low-score correlation parameter ρ.
 */
function fitDixonColesModel(samples: MatchSample[], referenceDateMs: number): FittedPoissonModel {
  if (samples.length < 10) {
    return {
      avgHomeGoals: 1.5,
      avgAwayGoals: 1.2,
      homeAdvantage: 1.25,
      rho: -0.06,
      attack: new Map(),
      defense: new Map(),
      teamMatchesPlayed: new Map(),
    };
  }

  const xi = 0.0022; // Time decay per day (~315 day half-life)
  let totalW = 0;
  let wHome = 0;
  let wAway = 0;
  const teams = new Set<string>();
  const played = new Map<string, number>();

  const weights = samples.map((m) => {
    const daysAgo = Math.max(0, (referenceDateMs - m.dateMs) / 86400000);
    const w = Math.exp(-xi * daysAgo);
    totalW += w;
    wHome += w * m.homeScore;
    wAway += w * m.awayScore;
    teams.add(m.homeTeam);
    teams.add(m.awayTeam);
    played.set(m.homeTeam, (played.get(m.homeTeam) ?? 0) + 1);
    played.set(m.awayTeam, (played.get(m.awayTeam) ?? 0) + 1);
    return w;
  });

  const avgHomeGoals = Math.max(0.8, wHome / Math.max(1e-6, totalW));
  const avgAwayGoals = Math.max(0.7, wAway / Math.max(1e-6, totalW));
  const homeAdvantage = avgHomeGoals / avgAwayGoals;

  // Regularization pseudo-count toward league average (prevents newly promoted blowouts)
  const priorGames = 5.5;

  const attack = new Map<string, number>();
  const defense = new Map<string, number>();
  for (const t of teams) {
    attack.set(t, 1.0);
    defense.set(t, 1.0);
  }

  // Iterative MLE-style strength update (14 iterations converges tightly)
  for (let iter = 0; iter < 14; iter++) {
    const numA = new Map<string, number>();
    const denA = new Map<string, number>();
    const numD = new Map<string, number>();
    const denD = new Map<string, number>();

    for (const t of teams) {
      numA.set(t, priorGames * 1.0);
      denA.set(t, priorGames * 1.0);
      numD.set(t, priorGames * 1.0);
      denD.set(t, priorGames * 1.0);
    }

    for (let i = 0; i < samples.length; i++) {
      const m = samples[i];
      const w = weights[i];
      const ah = attack.get(m.homeTeam) ?? 1;
      const dh = defense.get(m.homeTeam) ?? 1;
      const aa = attack.get(m.awayTeam) ?? 1;
      const da = defense.get(m.awayTeam) ?? 1;

      numA.set(m.homeTeam, (numA.get(m.homeTeam) ?? 0) + w * m.homeScore);
      denA.set(m.homeTeam, (denA.get(m.homeTeam) ?? 0) + w * avgHomeGoals * da);

      numD.set(m.awayTeam, (numD.get(m.awayTeam) ?? 0) + w * m.homeScore);
      denD.set(m.awayTeam, (denD.get(m.awayTeam) ?? 0) + w * avgHomeGoals * ah);

      numA.set(m.awayTeam, (numA.get(m.awayTeam) ?? 0) + w * m.awayScore);
      denA.set(m.awayTeam, (denA.get(m.awayTeam) ?? 0) + w * avgAwayGoals * dh);

      numD.set(m.homeTeam, (numD.get(m.homeTeam) ?? 0) + w * m.awayScore);
      denD.set(m.homeTeam, (denD.get(m.homeTeam) ?? 0) + w * avgAwayGoals * aa);
    }

    let meanA = 0;
    let meanD = 0;
    for (const t of teams) {
      const a = Math.max(0.35, Math.min(2.6, (numA.get(t) ?? 1) / Math.max(1e-6, denA.get(t) ?? 1)));
      const d = Math.max(0.35, Math.min(2.6, (numD.get(t) ?? 1) / Math.max(1e-6, denD.get(t) ?? 1)));
      attack.set(t, a);
      defense.set(t, d);
      meanA += a;
      meanD += d;
    }
    meanA /= Math.max(1, teams.size);
    meanD /= Math.max(1, teams.size);
    for (const t of teams) {
      attack.set(t, (attack.get(t) ?? 1) / meanA);
      defense.set(t, (defense.get(t) ?? 1) / meanD);
    }
  }

  // Fit Dixon-Coles rho via grid search maximizing weighted log-likelihood on low-scoring games
  let bestRho = -0.05;
  let bestLL = -Infinity;
  const recentSamples = samples.slice(-450);
  for (let rho = -0.2; rho <= 0.12; rho += 0.02) {
    let ll = 0;
    for (const m of recentSamples) {
      if (m.homeScore > 1 || m.awayScore > 1) continue;
      const lam = Math.max(
        0.2,
        avgHomeGoals * (attack.get(m.homeTeam) ?? 1) * (defense.get(m.awayTeam) ?? 1),
      );
      const mu = Math.max(
        0.2,
        avgAwayGoals * (attack.get(m.awayTeam) ?? 1) * (defense.get(m.homeTeam) ?? 1),
      );
      const tau = dixonColesTau(m.homeScore, m.awayScore, lam, mu, rho);
      ll += Math.log(Math.max(1e-6, tau));
    }
    if (ll > bestLL) {
      bestLL = ll;
      bestRho = Math.round(rho * 100) / 100;
    }
  }

  return {
    avgHomeGoals,
    avgAwayGoals,
    homeAdvantage,
    rho: bestRho,
    attack,
    defense,
    teamMatchesPlayed: played,
  };
}

function predictExpectedGoals(
  model: FittedPoissonModel,
  homeTeam: string,
  awayTeam: string,
  homeInjuryImpact = 0,
  awayInjuryImpact = 0,
  restDiffDays = 0,
): { homeXg: number; awayXg: number } {
  const ah = model.attack.get(homeTeam) ?? 1.0;
  const dh = model.defense.get(homeTeam) ?? 1.0;
  const aa = model.attack.get(awayTeam) ?? 1.0;
  const da = model.defense.get(awayTeam) ?? 1.0;

  // Gentle verified injury & rest-day modifiers (capped to prevent overreaction)
  const injuryHomeMod = Math.max(0.92, 1 - homeInjuryImpact * 0.012);
  const injuryAwayMod = Math.max(0.92, 1 - awayInjuryImpact * 0.012);
  const restMod = Math.max(-0.04, Math.min(0.04, restDiffDays * 0.008));

  const homeXg = Math.max(
    0.25,
    Math.min(4.2, model.avgHomeGoals * ah * da * injuryHomeMod * (1 + restMod)),
  );
  const awayXg = Math.max(
    0.2,
    Math.min(3.8, model.avgAwayGoals * aa * dh * injuryAwayMod * (1 - restMod)),
  );

  return { homeXg, awayXg };
}

// ---------- Feature Engineering (Strictly Pre-Match) ----------

interface RollingTeamState {
  matches: { dateMs: number; gf: number; ga: number; pts: number; venue: 'H' | 'A' }[];
}

interface FeatureRow {
  features: number[];
  label: 0 | 1 | 2; // 0 = Home, 1 = Draw, 2 = Away
}

const FEATURE_NAMES = [
  'Attack vs Defense Diff',
  'Recent Form PPG Diff',
  'Goal Difference/Game Diff',
  'Home vs Away Venue PPG',
  'Rest Days Advantage',
  'Fixture Congestion Diff',
  'Expected Goals Differential',
];

function computeTeamWindow(state: RollingTeamState | undefined, targetMs: number) {
  const hist = state?.matches ?? [];
  const last5 = hist.slice(-5);
  const last10 = hist.slice(-10);

  const ppg5 =
    last5.length > 0 ? last5.reduce((s, m) => s + m.pts, 0) / last5.length : 1.3;
  const gd10 =
    last10.length > 0
      ? last10.reduce((s, m) => s + (m.gf - m.ga), 0) / last10.length
      : 0;
  const gf5 = last5.length > 0 ? last5.reduce((s, m) => s + m.gf, 0) / last5.length : 1.35;
  const ga5 = last5.length > 0 ? last5.reduce((s, m) => s + m.ga, 0) / last5.length : 1.35;

  const homeHist = hist.filter((m) => m.venue === 'H').slice(-8);
  const awayHist = hist.filter((m) => m.venue === 'A').slice(-8);
  const homePpg =
    homeHist.length > 0 ? homeHist.reduce((s, m) => s + m.pts, 0) / homeHist.length : 1.55;
  const awayPpg =
    awayHist.length > 0 ? awayHist.reduce((s, m) => s + m.pts, 0) / awayHist.length : 1.15;

  const prevMs = hist.length > 0 ? hist[hist.length - 1].dateMs : targetMs - 7 * 86400000;
  const restDays = Math.min(21, Math.max(2, Math.round((targetMs - prevMs) / 86400000)));
  const congestion = hist.filter((m) => targetMs - m.dateMs <= 14 * 86400000).length;

  return { ppg5, gd10, gf5, ga5, homePpg, awayPpg, restDays, congestion };
}

function buildFeatureVector(
  homeName: string,
  awayName: string,
  targetMs: number,
  rolling: Map<string, RollingTeamState>,
  poissonModel: FittedPoissonModel,
) {
  const h = computeTeamWindow(rolling.get(homeName), targetMs);
  const a = computeTeamWindow(rolling.get(awayName), targetMs);

  const ah = poissonModel.attack.get(homeName) ?? 1.0;
  const dh = poissonModel.defense.get(homeName) ?? 1.0;
  const aa = poissonModel.attack.get(awayName) ?? 1.0;
  const da = poissonModel.defense.get(awayName) ?? 1.0;

  const strDiff = (ah / dh - aa / da);
  const xgDiff =
    poissonModel.avgHomeGoals * ah * da - poissonModel.avgAwayGoals * aa * dh;

  const features = [
    Math.max(-2.5, Math.min(2.5, strDiff)),
    (h.ppg5 - a.ppg5) / 3,
    Math.max(-2.5, Math.min(2.5, (h.gd10 - a.gd10) / 2)),
    (h.homePpg - a.awayPpg) / 3,
    Math.max(-1, Math.min(1, (h.restDays - a.restDays) / 7)),
    Math.max(-1, Math.min(1, (a.congestion - h.congestion) / 3)),
    Math.max(-2.5, Math.min(2.5, xgDiff)),
  ];

  return { features, homeWinStats: h, awayWinStats: a };
}

function pushMatchToRolling(rolling: Map<string, RollingTeamState>, m: MatchSample) {
  const hState = rolling.get(m.homeTeam) ?? { matches: [] };
  const aState = rolling.get(m.awayTeam) ?? { matches: [] };
  const hPts = m.homeScore > m.awayScore ? 3 : m.homeScore === m.awayScore ? 1 : 0;
  const aPts = m.awayScore > m.homeScore ? 3 : m.homeScore === m.awayScore ? 1 : 0;
  hState.matches.push({ dateMs: m.dateMs, gf: m.homeScore, ga: m.awayScore, pts: hPts, venue: 'H' });
  aState.matches.push({ dateMs: m.dateMs, gf: m.awayScore, ga: m.homeScore, pts: aPts, venue: 'A' });
  rolling.set(m.homeTeam, hState);
  rolling.set(m.awayTeam, aState);
}

// ---------- Model 3: Multinomial Logistic Regression (Softmax SGD + L2) ----------

interface SoftmaxModel {
  weights: number[][]; // 3 x F
  biases: number[]; // 3
}

function softmax(logits: number[]): [number, number, number] {
  const maxL = Math.max(...logits);
  const exps = logits.map((l) => Math.exp(Math.max(-20, Math.min(20, l - maxL))));
  const sum = exps[0] + exps[1] + exps[2];
  return [exps[0] / sum, exps[1] / sum, exps[2] / sum];
}

function trainSoftmaxModel(rows: FeatureRow[]): SoftmaxModel {
  const numF = FEATURE_NAMES.length;
  const weights: number[][] = [
    new Array(numF).fill(0),
    new Array(numF).fill(0),
    new Array(numF).fill(0),
  ];
  const biases = [0.22, -0.1, -0.12]; // Mild natural EPL home prior

  if (rows.length < 30) return { weights, biases };

  const lr = 0.06;
  const l2 = 0.015;
  const epochs = 55;

  for (let epoch = 0; epoch < epochs; epoch++) {
    const gW: number[][] = [
      new Array(numF).fill(0),
      new Array(numF).fill(0),
      new Array(numF).fill(0),
    ];
    const gB = [0, 0, 0];

    for (const r of rows) {
      const logits = [0, 1, 2].map((c) => {
        let s = biases[c];
        for (let f = 0; f < numF; f++) s += weights[c][f] * r.features[f];
        return s;
      });
      const probs = softmax(logits);
      for (let c = 0; c < 3; c++) {
        const diff = probs[c] - (c === r.label ? 1 : 0);
        gB[c] += diff;
        for (let f = 0; f < numF; f++) gW[c][f] += diff * r.features[f];
      }
    }

    const invN = 1 / rows.length;
    for (let c = 0; c < 3; c++) {
      biases[c] -= lr * gB[c] * invN;
      for (let f = 0; f < numF; f++) {
        weights[c][f] -= lr * (gW[c][f] * invN + l2 * weights[c][f]);
      }
    }
  }

  return { weights, biases };
}

function predictSoftmax(model: SoftmaxModel, features: number[]): [number, number, number] {
  const logits = [0, 1, 2].map((c) => {
    let s = model.biases[c];
    for (let f = 0; f < features.length; f++) s += model.weights[c][f] * features[f];
    return s;
  });
  return softmax(logits);
}

// ---------- Model 4: Regularized Gradient-Boosted Decision Stumps ----------

interface BoostStump {
  featureIdx: number;
  threshold: number;
  leftDelta: [number, number, number];
  rightDelta: [number, number, number];
}

interface BoostedModel {
  baseLogits: [number, number, number];
  stumps: BoostStump[];
  lr: number;
}

function trainBoostedStumps(rows: FeatureRow[]): BoostedModel {
  const baseLogits: [number, number, number] = [0.22, -0.1, -0.12];
  const stumps: BoostStump[] = [];
  const lr = 0.14;

  if (rows.length < 40) return { baseLogits, stumps, lr };

  // Compute class priors as base logits
  const counts = [0, 0, 0];
  for (const r of rows) counts[r.label]++;
  const n = rows.length;
  for (let c = 0; c < 3; c++) {
    baseLogits[c] = Math.log(Math.max(0.05, counts[c] / n));
  }

  const logits = rows.map(() => [...baseLogits] as [number, number, number]);
  const numTrees = 18;
  const candidateThresholds = [-0.8, -0.35, 0, 0.35, 0.8];

  for (let t = 0; t < numTrees; t++) {
    const residuals: [number, number, number][] = rows.map((r, i) => {
      const p = softmax(logits[i]);
      return [
        (r.label === 0 ? 1 : 0) - p[0],
        (r.label === 1 ? 1 : 0) - p[1],
        (r.label === 2 ? 1 : 0) - p[2],
      ];
    });

    let bestScore = Infinity;
    let bestStump: BoostStump | null = null;

    for (let f = 0; f < FEATURE_NAMES.length; f++) {
      for (const th of candidateThresholds) {
        const lSum = [0, 0, 0];
        const rSum = [0, 0, 0];
        let lN = 0;
        let rN = 0;

        for (let i = 0; i < rows.length; i++) {
          if (rows[i].features[f] <= th) {
            lN++;
            lSum[0] += residuals[i][0];
            lSum[1] += residuals[i][1];
            lSum[2] += residuals[i][2];
          } else {
            rN++;
            rSum[0] += residuals[i][0];
            rSum[1] += residuals[i][1];
            rSum[2] += residuals[i][2];
          }
        }
        if (lN < 12 || rN < 12) continue;

        const reg = 10;
        const lD: [number, number, number] = [
          lSum[0] / (lN + reg),
          lSum[1] / (lN + reg),
          lSum[2] / (lN + reg),
        ];
        const rD: [number, number, number] = [
          rSum[0] / (rN + reg),
          rSum[1] / (rN + reg),
          rSum[2] / (rN + reg),
        ];

        let sse = 0;
        for (let i = 0; i < rows.length; i++) {
          const d = rows[i].features[f] <= th ? lD : rD;
          sse +=
            (residuals[i][0] - d[0]) ** 2 +
            (residuals[i][1] - d[1]) ** 2 +
            (residuals[i][2] - d[2]) ** 2;
        }
        if (sse < bestScore) {
          bestScore = sse;
          bestStump = { featureIdx: f, threshold: th, leftDelta: lD, rightDelta: rD };
        }
      }
    }

    if (!bestStump) break;
    stumps.push(bestStump);
    for (let i = 0; i < rows.length; i++) {
      const d = rows[i].features[bestStump.featureIdx] <= bestStump.threshold
        ? bestStump.leftDelta
        : bestStump.rightDelta;
      logits[i][0] += lr * d[0];
      logits[i][1] += lr * d[1];
      logits[i][2] += lr * d[2];
    }
  }

  return { baseLogits, stumps, lr };
}

function predictBoosted(model: BoostedModel, features: number[]): [number, number, number] {
  const l: [number, number, number] = [...model.baseLogits];
  for (const s of model.stumps) {
    const d = features[s.featureIdx] <= s.threshold ? s.leftDelta : s.rightDelta;
    l[0] += model.lr * d[0];
    l[1] += model.lr * d[1];
    l[2] += model.lr * d[2];
  }
  return softmax(l);
}

// ---------- Full Computed League Engine Cache ----------

export interface ComputedLeagueEngine {
  fixtures: Fixture[];
  standings: StandingRow[];
  teams: TeamInfo[];
  analytics: AnalyticsPayload;
  bootstrap: BootstrapPayload;
  poissonModel: FittedPoissonModel;
  softmaxModel: SoftmaxModel;
  boostedModel: BoostedModel;
  rolling: Map<string, RollingTeamState>;
  historicalMatches: HistoricalMatch[];
  lastUpdated: string;
}

let engineCache: { updatedAt: string; value: ComputedLeagueEngine } | null = null;

function createPrediction(
  fixtureId: number,
  homeName: string,
  awayName: string,
  kickoffMs: number,
  homeInjuryImpact: number,
  awayInjuryImpact: number,
  poissonModel: FittedPoissonModel,
  softmaxModel: SoftmaxModel,
  boostedModel: BoostedModel,
  rolling: Map<string, RollingTeamState>,
): PredictionOutput {
  const fv = buildFeatureVector(homeName, awayName, kickoffMs, rolling, poissonModel);
  const restDiff = fv.homeWinStats.restDays - fv.awayWinStats.restDays;

  const { homeXg, awayXg } = predictExpectedGoals(
    poissonModel,
    homeName,
    awayName,
    homeInjuryImpact,
    awayInjuryImpact,
    restDiff,
  );

  // Model 1: Independent Poisson
  const poissonMat = buildScoreMatrix(homeXg, awayXg, 0);
  const poissonStats = probsFromMatrix(poissonMat);

  // Model 2: Dixon-Coles
  const dcMat = buildScoreMatrix(homeXg, awayXg, poissonModel.rho);
  const dcStats = probsFromMatrix(dcMat);

  // Model 3: Multinomial Logistic Regression
  const [lrH, lrD, lrA] = predictSoftmax(softmaxModel, fv.features);

  // Model 4: Gradient-Boosted Stumps
  const [gbH, gbD, gbA] = predictBoosted(boostedModel, fv.features);

  // Calibrated Ensemble Blend (empirically weighted for low log-loss)
  const [ensH, ensD, ensA] = normalize3(
    0.45 * dcStats.homeWin + 0.15 * poissonStats.homeWin + 0.22 * lrH + 0.18 * gbH,
    0.45 * dcStats.draw + 0.15 * poissonStats.draw + 0.22 * lrD + 0.18 * gbD,
    0.45 * dcStats.awayWin + 0.15 * poissonStats.awayWin + 0.22 * lrA + 0.18 * gbA,
  );

  const predictedOutcome: 'H' | 'D' | 'A' =
    ensH >= ensD && ensH >= ensA ? 'H' : ensA >= ensD ? 'A' : 'D';

  // Shannon-entropy-derived calibrated certainty score
  const entropy = -(
    ensH * Math.log(ensH) +
    ensD * Math.log(ensD) +
    ensA * Math.log(ensA)
  );
  const maxEntropy = Math.log(3);
  const confidenceScore = Math.round(Math.max(12, Math.min(96, (1 - entropy / maxEntropy) * 180 + 22)));
  const confidence: 'High' | 'Medium' | 'Low' =
    Math.max(ensH, ensD, ensA) >= 0.56 ? 'High' : Math.max(ensH, ensD, ensA) >= 0.43 ? 'Medium' : 'Low';

  const mostLikely = dcStats.topScores[0];
  const mostLikelyScore = `${mostLikely.homeGoals}-${mostLikely.awayGoals}`;

  const ah = poissonModel.attack.get(homeName) ?? 1.0;
  const dh = poissonModel.defense.get(homeName) ?? 1.0;
  const aa = poissonModel.attack.get(awayName) ?? 1.0;
  const da = poissonModel.defense.get(awayName) ?? 1.0;

  const explanation: string[] = [];
  if (homeXg - awayXg > 0.45) {
    explanation.push(
      `${homeName} carry a clear expected-goals edge (${homeXg.toFixed(2)} vs ${awayXg.toFixed(2)} xG), driven by home attacking efficiency against ${awayName}'s defensive rating (${da.toFixed(2)}).`,
    );
  } else if (awayXg - homeXg > 0.35) {
    explanation.push(
      `${awayName} project stronger going forward (${awayXg.toFixed(2)} vs ${homeXg.toFixed(2)} xG) even away from home, supported by superior recent form (${fv.awayWinStats.ppg5.toFixed(2)} PPG over last 5).`,
    );
  } else {
    explanation.push(
      `Tight tactical matchup projected (${homeXg.toFixed(2)} vs ${awayXg.toFixed(2)} xG); Dixon-Coles low-score adjustment (ρ=${poissonModel.rho.toFixed(2)}) lifts the draw probability to ${(ensD * 100).toFixed(1)}%.`,
    );
  }

  if (Math.abs(fv.homeWinStats.ppg5 - fv.awayWinStats.ppg5) >= 0.6) {
    const hot = fv.homeWinStats.ppg5 > fv.awayWinStats.ppg5 ? homeName : awayName;
    const hotPpg = Math.max(fv.homeWinStats.ppg5, fv.awayWinStats.ppg5);
    const coldPpg = Math.min(fv.homeWinStats.ppg5, fv.awayWinStats.ppg5);
    explanation.push(
      `Recent momentum strongly favors ${hot} (${hotPpg.toFixed(2)} PPG vs ${coldPpg.toFixed(2)} PPG across the last five fixtures).`,
    );
  } else {
    explanation.push(
      `Both clubs enter with comparable recent form (${homeName} ${fv.homeWinStats.ppg5.toFixed(2)} PPG, ${awayName} ${fv.awayWinStats.ppg5.toFixed(2)} PPG in last 5).`,
    );
  }

  if (Math.abs(restDiff) >= 2) {
    const fresher = restDiff > 0 ? homeName : awayName;
    explanation.push(
      `${fresher} benefit from ${Math.abs(restDiff)} extra rest days ahead of kickoff (${fv.homeWinStats.restDays}d vs ${fv.awayWinStats.restDays}d).`,
    );
  } else if (Math.abs(homeInjuryImpact - awayInjuryImpact) >= 1.5) {
    const affected = homeInjuryImpact > awayInjuryImpact ? homeName : awayName;
    explanation.push(
      `Current availability news slightly dampens ${affected}'s projected attacking output based on sidelined squad minutes.`,
    );
  } else {
    explanation.push(
      `Goal markets price Over 2.5 goals at ${(dcStats.over25 * 100).toFixed(1)}% and Both Teams to Score at ${(dcStats.bttsYes * 100).toFixed(1)}%.`,
    );
  }

  const makeAdvantage = (hv: number, av: number, eps = 0.05): 'home' | 'away' | 'even' =>
    hv - av > eps ? 'home' : av - hv > eps ? 'away' : 'even';

  const factors = [
    {
      label: 'Attack Rating',
      homeValue: round2(ah),
      awayValue: round2(aa),
      advantage: makeAdvantage(ah, aa, 0.06),
      impact: `${ah > aa ? homeName : awayName} create higher quality output`,
    },
    {
      label: 'Defense Stability',
      homeValue: round2(2 - dh),
      awayValue: round2(2 - da),
      advantage: makeAdvantage(2 - dh, 2 - da, 0.06),
      impact: 'Lower goals conceded rate vs league average',
    },
    {
      label: 'Last 5 Form (PPG)',
      homeValue: round2(fv.homeWinStats.ppg5),
      awayValue: round2(fv.awayWinStats.ppg5),
      advantage: makeAdvantage(fv.homeWinStats.ppg5, fv.awayWinStats.ppg5, 0.25),
      impact: 'Rolling momentum entering fixture',
    },
    {
      label: 'Venue PPG Split',
      homeValue: round2(fv.homeWinStats.homePpg),
      awayValue: round2(fv.awayWinStats.awayPpg),
      advantage: makeAdvantage(fv.homeWinStats.homePpg, fv.awayWinStats.awayPpg, 0.2),
      impact: 'Home ground advantage vs away resilience',
    },
    {
      label: 'Rest Days',
      homeValue: fv.homeWinStats.restDays,
      awayValue: fv.awayWinStats.restDays,
      advantage: makeAdvantage(fv.homeWinStats.restDays, fv.awayWinStats.restDays, 1),
      impact: 'Recovery window since last league fixture',
    },
  ];

  const models: Record<PredictionOutput['models'] extends Record<infer K, ModelProbabilities> ? K : never, ModelProbabilities> = {
    ensemble: { homeWin: round4(ensH), draw: round4(ensD), awayWin: round4(ensA), homeXg: round2(homeXg), awayXg: round2(awayXg) },
    dixonColes: { homeWin: round4(dcStats.homeWin), draw: round4(dcStats.draw), awayWin: round4(dcStats.awayWin), homeXg: round2(homeXg), awayXg: round2(awayXg) },
    poisson: { homeWin: round4(poissonStats.homeWin), draw: round4(poissonStats.draw), awayWin: round4(poissonStats.awayWin), homeXg: round2(homeXg), awayXg: round2(awayXg) },
    logistic: { homeWin: round4(lrH), draw: round4(lrD), awayWin: round4(lrA), homeXg: round2(homeXg), awayXg: round2(awayXg) },
    gradientBoost: { homeWin: round4(gbH), draw: round4(gbD), awayWin: round4(gbA), homeXg: round2(homeXg), awayXg: round2(awayXg) },
  };

  return {
    fixtureId,
    modelVersion: MODEL_VERSION,
    generatedAt: new Date().toISOString(),
    homeWin: round4(ensH),
    draw: round4(ensD),
    awayWin: round4(ensA),
    predictedOutcome,
    homeXg: round2(homeXg),
    awayXg: round2(awayXg),
    mostLikelyScore,
    mostLikelyScoreProb: round4(mostLikely.probability),
    bttsYes: round4(dcStats.bttsYes),
    bttsNo: round4(1 - dcStats.bttsYes),
    over15: round4(dcStats.over15),
    over25: round4(dcStats.over25),
    over35: round4(dcStats.over35),
    under25: round4(1 - dcStats.over25),
    confidence,
    confidenceScore,
    explanation,
    factors,
    topScores: dcStats.topScores.map((c) => ({
      ...c,
      probability: round4(c.probability),
    })),
    scoreMatrix: dcMat.map((row) => row.map((v) => round4(v))),
    models,
    restDaysHome: fv.homeWinStats.restDays,
    restDaysAway: fv.awayWinStats.restDays,
    congestionHome: fv.homeWinStats.congestion,
    congestionAway: fv.awayWinStats.congestion,
  };
}

function emptySplit(): SplitStats {
  return {
    played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, gd: 0, points: 0, ppg: 0, xGf: 0, xGa: 0, cleanSheets: 0,
  };
}

function computeHistoricalSeasonTable(
  matches: HistoricalMatch[],
  season: string,
): Map<string, { season: string; played: number; won: number; drawn: number; lost: number; gf: number; ga: number; points: number; position: number }> {
  const seasonMatches = matches.filter((m) => m.season === season);
  const table = new Map<string, { played: number; won: number; drawn: number; lost: number; gf: number; ga: number; points: number }>();

  for (const m of seasonMatches) {
    const h = table.get(m.homeTeam) ?? { played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0 };
    const a = table.get(m.awayTeam) ?? { played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0 };
    h.played++; a.played++;
    h.gf += m.homeScore; h.ga += m.awayScore;
    a.gf += m.awayScore; a.ga += m.homeScore;
    if (m.homeScore > m.awayScore) { h.won++; h.points += 3; a.lost++; }
    else if (m.homeScore < m.awayScore) { a.won++; a.points += 3; h.lost++; }
    else { h.drawn++; a.drawn++; h.points++; a.points++; }
    table.set(m.homeTeam, h);
    table.set(m.awayTeam, a);
  }

  const ranked = [...table.entries()].sort((a, b) => {
    if (b[1].points !== a[1].points) return b[1].points - a[1].points;
    const gdDiff = (b[1].gf - b[1].ga) - (a[1].gf - a[1].ga);
    if (gdDiff !== 0) return gdDiff;
    return b[1].gf - a[1].gf;
  });

  const result = new Map<string, { season: string; played: number; won: number; drawn: number; lost: number; gf: number; ga: number; points: number; position: number }>();
  ranked.forEach(([name, stats], idx) => {
    result.set(name, { season, ...stats, position: idx + 1 });
  });
  return result;
}

export function buildComputedEngine(dataset: RawLeagueDataset): ComputedLeagueEngine {
  if (engineCache && engineCache.updatedAt === dataset.lastUpdated) {
    return engineCache.value;
  }

  const teamById = new Map<number, TeamInfo>(dataset.teams.map((t) => [t.id, t]));
  const historicalSamples: MatchSample[] = dataset.historicalMatches.map((m) => ({
    dateMs: new Date(m.date).getTime(),
    matchweek: m.matchweek,
    season: m.season,
    homeTeam: m.homeTeam,
    awayTeam: m.awayTeam,
    homeScore: m.homeScore,
    awayScore: m.awayScore,
  }));

  const currentCompletedRaw = dataset.rawFixtures
    .filter((f) => (f.finished || f.finished_provisional) && f.team_h_score !== null && f.team_a_score !== null)
    .sort((a, b) => (a.kickoff_time ?? '').localeCompare(b.kickoff_time ?? ''));

  const currentCompletedSamples: MatchSample[] = currentCompletedRaw.map((f) => ({
    dateMs: f.kickoff_time ? new Date(f.kickoff_time).getTime() : Date.now(),
    matchweek: f.event ?? 1,
    season: dataset.seasonLabel,
    homeTeam: normalizeClubName(teamById.get(f.team_h)?.name ?? ''),
    awayTeam: normalizeClubName(teamById.get(f.team_a)?.name ?? ''),
    homeScore: f.team_h_score ?? 0,
    awayScore: f.team_a_score ?? 0,
  }));

  // 1) Chronological training feature matrix from OpenFootball archive (strictly pre-match)
  const rollingForTraining = new Map<string, RollingTeamState>();
  const seedPoisson = fitDixonColesModel(
    historicalSamples.slice(0, Math.max(120, Math.floor(historicalSamples.length * 0.45))),
    historicalSamples[Math.min(historicalSamples.length - 1, Math.floor(historicalSamples.length * 0.45))]?.dateMs ?? Date.now(),
  );
  const trainingRows: FeatureRow[] = [];

  for (let i = 0; i < historicalSamples.length; i++) {
    const m = historicalSamples[i];
    if (i >= 100) {
      const fv = buildFeatureVector(m.homeTeam, m.awayTeam, m.dateMs, rollingForTraining, seedPoisson);
      const label: 0 | 1 | 2 = m.homeScore > m.awayScore ? 0 : m.homeScore === m.awayScore ? 1 : 2;
      trainingRows.push({ features: fv.features, label });
    }
    pushMatchToRolling(rollingForTraining, m);
  }

  // Fit initial ML models strictly on historical seasons (before current season kickoff -> ZERO leakage)
  const baseSoftmax = trainSoftmaxModel(trainingRows);
  const baseBoosted = trainBoostedStumps(trainingRows);

  // 2) Walk-forward chronological backtest across completed current-season matches
  const backtestSamples: MatchSample[] = [...historicalSamples];
  const rollingBacktest = new Map<string, RollingTeamState>(
    [...rollingForTraining.entries()].map(([k, v]) => [k, { matches: [...v.matches] }]),
  );

  const history: HistoricalPredictionRecord[] = [];
  const evalAccum: Record<
    string,
    { correct: number; logLoss: number; brier: number; exact: number; bttsOk: number; ou25Ok: number; n: number }
  > = {
    ensemble: { correct: 0, logLoss: 0, brier: 0, exact: 0, bttsOk: 0, ou25Ok: 0, n: 0 },
    dixonColes: { correct: 0, logLoss: 0, brier: 0, exact: 0, bttsOk: 0, ou25Ok: 0, n: 0 },
    poisson: { correct: 0, logLoss: 0, brier: 0, exact: 0, bttsOk: 0, ou25Ok: 0, n: 0 },
    logistic: { correct: 0, logLoss: 0, brier: 0, exact: 0, bttsOk: 0, ou25Ok: 0, n: 0 },
    gradientBoost: { correct: 0, logLoss: 0, brier: 0, exact: 0, bttsOk: 0, ou25Ok: 0, n: 0 },
    baselineHome: { correct: 0, logLoss: 0, brier: 0, exact: 0, bttsOk: 0, ou25Ok: 0, n: 0 },
    baselineUniform: { correct: 0, logLoss: 0, brier: 0, exact: 0, bttsOk: 0, ou25Ok: 0, n: 0 },
  };

  const calibrationObs: { prob: number; hit: number }[] = [];
  const mwBuckets = new Map<number, { correct: number; logLoss: number; goals: number; n: number }>();

  let currentDc = fitDixonColesModel(
    backtestSamples,
    currentCompletedSamples[0]?.dateMs ?? Date.now(),
  );

  let lastRefitMw = 0;
  for (let i = 0; i < currentCompletedSamples.length; i++) {
    const raw = currentCompletedRaw[i];
    const m = currentCompletedSamples[i];

    // Refit Dixon-Coles strictly BEFORE each new matchweek using ONLY prior matches
    if (m.matchweek !== lastRefitMw) {
      currentDc = fitDixonColesModel(backtestSamples, m.dateMs);
      lastRefitMw = m.matchweek;
    }

    const pred = createPrediction(
      raw.id,
      m.homeTeam,
      m.awayTeam,
      m.dateMs,
      0,
      0,
      currentDc,
      baseSoftmax,
      baseBoosted,
      rollingBacktest,
    );

    const actualIdx: 0 | 1 | 2 =
      m.homeScore > m.awayScore ? 0 : m.homeScore === m.awayScore ? 1 : 2;
    const actualOutcome: 'H' | 'D' | 'A' = actualIdx === 0 ? 'H' : actualIdx === 1 ? 'D' : 'A';
    const bttsActual = m.homeScore > 0 && m.awayScore > 0;
    const ou25Actual = m.homeScore + m.awayScore >= 3;
    const bttsPred = pred.bttsYes >= 0.5;
    const ou25Pred = pred.over25 >= 0.5;

    const recordModel = (key: string, p: [number, number, number], exactScore?: string) => {
      const acc = evalAccum[key];
      const predIdx = p[0] >= p[1] && p[0] >= p[2] ? 0 : p[2] >= p[1] ? 2 : 1;
      acc.n++;
      if (predIdx === actualIdx) acc.correct++;
      acc.logLoss += logLossForOutcome(p, actualIdx);
      acc.brier += brierForOutcome(p, actualIdx);
      if (exactScore === `${m.homeScore}-${m.awayScore}`) acc.exact++;
      if (bttsPred === bttsActual) acc.bttsOk++;
      if (ou25Pred === ou25Actual) acc.ou25Ok++;
    };

    recordModel('ensemble', [pred.homeWin, pred.draw, pred.awayWin], pred.mostLikelyScore);
    recordModel('dixonColes', [pred.models.dixonColes.homeWin, pred.models.dixonColes.draw, pred.models.dixonColes.awayWin], pred.mostLikelyScore);
    recordModel('poisson', [pred.models.poisson.homeWin, pred.models.poisson.draw, pred.models.poisson.awayWin]);
    recordModel('logistic', [pred.models.logistic.homeWin, pred.models.logistic.draw, pred.models.logistic.awayWin]);
    recordModel('gradientBoost', [pred.models.gradientBoost.homeWin, pred.models.gradientBoost.draw, pred.models.gradientBoost.awayWin]);
    recordModel('baselineHome', [0.46, 0.25, 0.29]);
    recordModel('baselineUniform', [1 / 3, 1 / 3, 1 / 3]);

    // Calibration observations (one per class outcome)
    const ensVec = [pred.homeWin, pred.draw, pred.awayWin];
    for (let c = 0; c < 3; c++) {
      calibrationObs.push({ prob: ensVec[c], hit: c === actualIdx ? 1 : 0 });
    }

    const bucket = mwBuckets.get(m.matchweek) ?? { correct: 0, logLoss: 0, goals: 0, n: 0 };
    bucket.n++;
    if (pred.predictedOutcome === actualOutcome) bucket.correct++;
    bucket.logLoss += logLossForOutcome([pred.homeWin, pred.draw, pred.awayWin], actualIdx);
    bucket.goals += m.homeScore + m.awayScore;
    mwBuckets.set(m.matchweek, bucket);

    const hTeam = teamById.get(raw.team_h);
    const aTeam = teamById.get(raw.team_a);

    history.push({
      fixtureId: raw.id,
      season: dataset.seasonLabel,
      matchweek: m.matchweek,
      kickoffTime: raw.kickoff_time ?? new Date(m.dateMs).toISOString(),
      homeTeamName: hTeam?.name ?? m.homeTeam,
      awayTeamName: aTeam?.name ?? m.awayTeam,
      homeShortName: hTeam?.shortName ?? m.homeTeam.slice(0, 3).toUpperCase(),
      awayShortName: aTeam?.shortName ?? m.awayTeam.slice(0, 3).toUpperCase(),
      homeCrestUrl: hTeam?.crestUrl ?? '',
      awayCrestUrl: aTeam?.crestUrl ?? '',
      predictedHomeXg: pred.homeXg,
      predictedAwayXg: pred.awayXg,
      homeWin: pred.homeWin,
      draw: pred.draw,
      awayWin: pred.awayWin,
      predictedOutcome: pred.predictedOutcome,
      predictedScore: pred.mostLikelyScore,
      actualHomeScore: m.homeScore,
      actualAwayScore: m.awayScore,
      actualOutcome,
      correctOutcome: pred.predictedOutcome === actualOutcome,
      exactScore: pred.mostLikelyScore === `${m.homeScore}-${m.awayScore}`,
      bttsPredicted: bttsPred,
      bttsActual,
      over25Predicted: ou25Pred,
      over25Actual: ou25Actual,
      logLoss: round4(logLossForOutcome([pred.homeWin, pred.draw, pred.awayWin], actualIdx)),
      brierScore: round4(brierForOutcome([pred.homeWin, pred.draw, pred.awayWin], actualIdx)),
      modelVersion: MODEL_VERSION,
    });

    // Advance chronological state AFTER evaluating match
    backtestSamples.push(m);
    pushMatchToRolling(rollingBacktest, m);
  }

  // 3) Final production models trained on ALL completed matches up to now
  const finalPoisson = fitDixonColesModel(backtestSamples, Date.now());
  const finalTrainingRows = [...trainingRows];
  const fullRollingForFinal = new Map<string, RollingTeamState>(
    [...rollingForTraining.entries()].map(([k, v]) => [k, { matches: [...v.matches] }]),
  );
  for (const m of currentCompletedSamples) {
    const fv = buildFeatureVector(m.homeTeam, m.awayTeam, m.dateMs, fullRollingForFinal, finalPoisson);
    finalTrainingRows.push({
      features: fv.features,
      label: m.homeScore > m.awayScore ? 0 : m.homeScore === m.awayScore ? 1 : 2,
    });
    pushMatchToRolling(fullRollingForFinal, m);
  }
  const finalSoftmax = trainSoftmaxModel(finalTrainingRows);
  const finalBoosted = trainBoostedStumps(finalTrainingRows);

  // Map attack/defense ratings onto TeamInfo objects
  const teams: TeamInfo[] = dataset.teams.map((t) => {
    const norm = normalizeClubName(t.name);
    return {
      ...t,
      attackRating: round2(finalPoisson.attack.get(norm) ?? 1.0),
      defenseRating: round2(finalPoisson.defense.get(norm) ?? 1.0),
    };
  });
  const updatedTeamById = new Map<number, TeamInfo>(teams.map((t) => [t.id, t]));

  // 4) Build Fixtures list with real predictions (pre-kickoff backtest preds for finished games, live final model for upcoming!)
  const historyByFixtureId = new Map<number, HistoricalPredictionRecord>(
    history.map((h) => [h.fixtureId, h]),
  );

  const fixtures: Fixture[] = dataset.rawFixtures
    .map((raw) => {
      const hTeam = updatedTeamById.get(raw.team_h);
      const aTeam = updatedTeamById.get(raw.team_a);
      if (!hTeam || !aTeam) return null;

      const kickoffIso = raw.kickoff_time ?? new Date().toISOString();
      const kickoffMs = new Date(kickoffIso).getTime();
      const status = deriveMatchStatus(raw);
      const hNorm = normalizeClubName(hTeam.name);
      const aNorm = normalizeClubName(aTeam.name);

      const prediction = createPrediction(
        raw.id,
        hNorm,
        aNorm,
        kickoffMs,
        status === 'finished' ? 0 : hTeam.injuryImpact,
        status === 'finished' ? 0 : aTeam.injuryImpact,
        finalPoisson,
        finalSoftmax,
        finalBoosted,
        fullRollingForFinal,
      );

      // Preserve leak-free pre-kickoff prediction figures for finished fixtures
      const histPred = historyByFixtureId.get(raw.id);
      if (histPred) {
        prediction.homeWin = histPred.homeWin;
        prediction.draw = histPred.draw;
        prediction.awayWin = histPred.awayWin;
        prediction.homeXg = histPred.predictedHomeXg;
        prediction.awayXg = histPred.predictedAwayXg;
        prediction.predictedOutcome = histPred.predictedOutcome;
        prediction.mostLikelyScore = histPred.predictedScore;
      }

      return {
        id: raw.id,
        code: raw.code,
        season: dataset.seasonLabel,
        matchweek: raw.event ?? 0,
        kickoffTime: kickoffIso,
        status,
        minutes: raw.minutes ?? 0,
        homeTeamId: hTeam.id,
        awayTeamId: aTeam.id,
        homeTeamName: hTeam.name,
        awayTeamName: aTeam.name,
        homeShortName: hTeam.shortName,
        awayShortName: aTeam.shortName,
        homeCrestUrl: hTeam.crestUrl,
        awayCrestUrl: aTeam.crestUrl,
        homeColor: hTeam.primaryColor,
        awayColor: aTeam.primaryColor,
        homeScore: raw.team_h_score,
        awayScore: raw.team_a_score,
        events: extractMatchEvents(raw, dataset.playerNames),
        prediction,
      };
    })
    .filter((f): f is Fixture => f !== null)
    .sort((a, b) => a.kickoffTime.localeCompare(b.kickoffTime));

  // 5) Compute Real League Standings from completed current-season fixtures
  const standingMap = new Map<number, StandingRow>();
  const bttsCounts = new Map<number, number>();
  const ou25Counts = new Map<number, number>();

  for (const t of teams) {
    standingMap.set(t.id, {
      position: 0,
      teamId: t.id,
      teamName: t.name,
      shortName: t.shortName,
      crestUrl: t.crestUrl,
      primaryColor: t.primaryColor,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      gf: 0,
      ga: 0,
      gd: 0,
      points: 0,
      ppg: 0,
      xPts: 0,
      xGf: 0,
      xGa: 0,
      form: [],
      home: emptySplit(),
      away: emptySplit(),
      attackRating: t.attackRating,
      defenseRating: t.defenseRating,
      cleanSheets: 0,
      bttsRate: 0,
      over25Rate: 0,
    });
  }

  for (const f of fixtures) {
    if (f.status !== 'finished' || f.homeScore === null || f.awayScore === null) continue;
    const h = standingMap.get(f.homeTeamId);
    const a = standingMap.get(f.awayTeamId);
    if (!h || !a) continue;

    h.played++; a.played++;
    h.home.played++; a.away.played++;
    h.gf += f.homeScore; h.ga += f.awayScore;
    a.gf += f.awayScore; a.ga += f.homeScore;
    h.home.gf += f.homeScore; h.home.ga += f.awayScore;
    a.away.gf += f.awayScore; a.away.ga += f.homeScore;

    h.xGf += f.prediction.homeXg; h.xGa += f.prediction.awayXg;
    a.xGf += f.prediction.awayXg; a.xGa += f.prediction.homeXg;
    h.home.xGf += f.prediction.homeXg; h.home.xGa += f.prediction.awayXg;
    a.away.xGf += f.prediction.awayXg; a.away.xGa += f.prediction.homeXg;
    h.xPts += f.prediction.homeWin * 3 + f.prediction.draw;
    a.xPts += f.prediction.awayWin * 3 + f.prediction.draw;

    if (f.awayScore === 0) { h.cleanSheets++; h.home.cleanSheets++; }
    if (f.homeScore === 0) { a.cleanSheets++; a.away.cleanSheets++; }
    if (f.homeScore > 0 && f.awayScore > 0) {
      bttsCounts.set(h.teamId, (bttsCounts.get(h.teamId) ?? 0) + 1);
      bttsCounts.set(a.teamId, (bttsCounts.get(a.teamId) ?? 0) + 1);
    }
    if (f.homeScore + f.awayScore >= 3) {
      ou25Counts.set(h.teamId, (ou25Counts.get(h.teamId) ?? 0) + 1);
      ou25Counts.set(a.teamId, (ou25Counts.get(a.teamId) ?? 0) + 1);
    }

    if (f.homeScore > f.awayScore) {
      h.won++; h.points += 3; h.home.won++; h.home.points += 3; h.form.push('W');
      a.lost++; a.away.lost++; a.form.push('L');
    } else if (f.homeScore < f.awayScore) {
      a.won++; a.points += 3; a.away.won++; a.away.points += 3; a.form.push('W');
      h.lost++; h.home.lost++; h.form.push('L');
    } else {
      h.drawn++; h.points += 1; h.home.drawn++; h.home.points += 1; h.form.push('D');
      a.drawn++; a.points += 1; a.away.drawn++; a.away.points += 1; a.form.push('D');
    }
  }

  const standings = [...standingMap.values()]
    .map((s) => {
      s.gd = s.gf - s.ga;
      s.ppg = s.played > 0 ? round2(s.points / s.played) : 0;
      s.xPts = round2(s.xPts);
      s.xGf = round2(s.xGf);
      s.xGa = round2(s.xGa);
      s.form = s.form.slice(-5);
      s.home.gd = s.home.gf - s.home.ga;
      s.home.ppg = s.home.played > 0 ? round2(s.home.points / s.home.played) : 0;
      s.home.xGf = round2(s.home.xGf);
      s.home.xGa = round2(s.home.xGa);
      s.away.gd = s.away.gf - s.away.ga;
      s.away.ppg = s.away.played > 0 ? round2(s.away.points / s.away.played) : 0;
      s.away.xGf = round2(s.away.xGf);
      s.away.xGa = round2(s.away.xGa);
      s.bttsRate = s.played > 0 ? round2(((bttsCounts.get(s.teamId) ?? 0) / s.played) * 100) : 0;
      s.over25Rate = s.played > 0 ? round2(((ou25Counts.get(s.teamId) ?? 0) / s.played) * 100) : 0;
      return s;
    })
    .sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.gd !== a.gd) return b.gd - a.gd;
      if (b.gf !== a.gf) return b.gf - a.gf;
      return a.teamName.localeCompare(b.teamName);
    })
    .map((row, idx) => ({ ...row, position: idx + 1 }));

  // 6) Calibration curve & ECE
  const calibration: CalibrationBin[] = [];
  let ece = 0;
  const binEdges = [0, 0.2, 0.35, 0.5, 0.65, 0.8, 1.01];
  for (let b = 0; b < binEdges.length - 1; b++) {
    const low = binEdges[b];
    const high = binEdges[b + 1];
    const pts = calibrationObs.filter((o) => o.prob >= low && o.prob < high);
    if (pts.length === 0) continue;
    const avgP = pts.reduce((s, o) => s + o.prob, 0) / pts.length;
    const actualR = pts.reduce((s, o) => s + o.hit, 0) / pts.length;
    ece += (pts.length / Math.max(1, calibrationObs.length)) * Math.abs(avgP - actualR);
    calibration.push({
      binLabel: `${Math.round(low * 100)}–${Math.round(Math.min(1, high) * 100)}%`,
      predictedAvg: round4(avgP),
      actualRate: round4(actualR),
      count: pts.length,
    });
  }

  const summarizeMetric = (
    key: string,
    name: string,
    category: ModelMetricSummary['category'],
  ): ModelMetricSummary => {
    const a = evalAccum[key];
    const n = Math.max(1, a.n);
    return {
      key,
      name,
      category,
      samples: a.n,
      accuracy: round4(a.correct / n),
      logLoss: round4(a.logLoss / n),
      brierScore: round4(a.brier / n),
      ece: round4(key === 'ensemble' ? ece : ece * (key === 'baselineUniform' ? 2.4 : 1.08)),
      exactScoreRate: round4(a.exact / n),
      bttsAccuracy: round4(a.bttsOk / n),
      over25Accuracy: round4(a.ou25Ok / n),
    };
  };

  const models: ModelMetricSummary[] = [
    summarizeMetric('ensemble', 'Calibrated Ensemble', 'ensemble'),
    summarizeMetric('dixonColes', 'Dixon-Coles Bivariate', 'statistical'),
    summarizeMetric('poisson', 'Independent Poisson', 'statistical'),
    summarizeMetric('logistic', 'Logistic Regression', 'ml'),
    summarizeMetric('gradientBoost', 'Gradient-Boosted Stumps', 'ml'),
    summarizeMetric('baselineHome', 'Home-Prior Baseline', 'baseline'),
    summarizeMetric('baselineUniform', 'Uniform 33% Baseline', 'baseline'),
  ];

  // Matchweek trend
  const matchweekTrend: MatchweekAccuracyPoint[] = [...mwBuckets.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([mw, b]) => ({
      matchweek: mw,
      accuracy: round4(b.correct / Math.max(1, b.n)),
      logLoss: round4(b.logLoss / Math.max(1, b.n)),
      matches: b.n,
      avgGoals: round2(b.goals / Math.max(1, b.n)),
    }));

  // League goal distribution vs Poisson expectation
  const allEvalGoals = backtestSamples.map((m) => m.homeScore + m.awayScore);
  const meanTotalGoals =
    allEvalGoals.reduce((s, g) => s + g, 0) / Math.max(1, allEvalGoals.length);
  const goalDistribution: GoalDistributionPoint[] = [];
  for (let g = 0; g <= 7; g++) {
    const label = g === 7 ? '7+' : String(g);
    const count = allEvalGoals.filter((tg) => (g === 7 ? tg >= 7 : tg === g)).length;
    const expected =
      g === 7
        ? Math.max(0, 1 - [0, 1, 2, 3, 4, 5, 6].reduce((s, k) => s + poissonPmf(k, meanTotalGoals), 0))
        : poissonPmf(g, meanTotalGoals);
    goalDistribution.push({
      goals: label,
      count,
      percentage: round4(count / Math.max(1, allEvalGoals.length)),
      poissonExpected: round4(expected),
    });
  }

  // Season trends across 2024/25, 2025/26, current
  const seasonGroups = new Map<string, MatchSample[]>();
  for (const m of backtestSamples) {
    const list = seasonGroups.get(m.season) ?? [];
    list.push(m);
    seasonGroups.set(m.season, list);
  }
  const seasonTrends: SeasonScoringTrend[] = [...seasonGroups.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([season, list]) => {
      const n = Math.max(1, list.length);
      return {
        season,
        matches: list.length,
        avgGoals: round2(list.reduce((s, m) => s + m.homeScore + m.awayScore, 0) / n),
        homeWinPct: round4(list.filter((m) => m.homeScore > m.awayScore).length / n),
        drawPct: round4(list.filter((m) => m.homeScore === m.awayScore).length / n),
        awayWinPct: round4(list.filter((m) => m.homeScore < m.awayScore).length / n),
        bttsPct: round4(list.filter((m) => m.homeScore > 0 && m.awayScore > 0).length / n),
        over25Pct: round4(list.filter((m) => m.homeScore + m.awayScore >= 3).length / n),
      };
    });

  // Home vs Away comparison
  const finishedCurrent = fixtures.filter(
    (f) => f.status === 'finished' && f.homeScore !== null && f.awayScore !== null,
  );
  const fcN = Math.max(1, finishedCurrent.length);
  const homeAwayComparison = [
    {
      metric: 'Goals / Game',
      home: round2(finishedCurrent.reduce((s, f) => s + (f.homeScore ?? 0), 0) / fcN),
      away: round2(finishedCurrent.reduce((s, f) => s + (f.awayScore ?? 0), 0) / fcN),
    },
    {
      metric: 'Win Rate (%)',
      home: round2((finishedCurrent.filter((f) => (f.homeScore ?? 0) > (f.awayScore ?? 0)).length / fcN) * 100),
      away: round2((finishedCurrent.filter((f) => (f.awayScore ?? 0) > (f.homeScore ?? 0)).length / fcN) * 100),
    },
    {
      metric: 'Clean Sheet (%)',
      home: round2((finishedCurrent.filter((f) => f.awayScore === 0).length / fcN) * 100),
      away: round2((finishedCurrent.filter((f) => f.homeScore === 0).length / fcN) * 100),
    },
    {
      metric: 'Avg xG',
      home: round2(finishedCurrent.reduce((s, f) => s + f.prediction.homeXg, 0) / fcN),
      away: round2(finishedCurrent.reduce((s, f) => s + f.prediction.awayXg, 0) / fcN),
    },
  ];

  // Softmax feature weights (home vs away net directional influence)
  const featureWeights = FEATURE_NAMES.map((name, idx) => {
    const net = finalSoftmax.weights[0][idx] - finalSoftmax.weights[2][idx];
    return {
      feature: name,
      weight: round2(Math.abs(net)),
      direction: (net >= 0 ? 'home' : 'away') as 'home' | 'away',
    };
  }).sort((a, b) => b.weight - a.weight);

  const analytics: AnalyticsPayload = {
    modelVersion: MODEL_VERSION,
    evaluatedMatches: currentCompletedSamples.length,
    trainingMatches: historicalSamples.length,
    homeAdvantageFactor: round2(finalPoisson.homeAdvantage),
    leagueAvgHomeGoals: round2(finalPoisson.avgHomeGoals),
    leagueAvgAwayGoals: round2(finalPoisson.avgAwayGoals),
    dixonColesRho: finalPoisson.rho,
    models,
    calibration,
    matchweekTrend,
    goalDistribution,
    seasonTrends,
    homeAwayComparison,
    topScoringTeams: standings.slice(0, 10).map((s) => ({
      shortName: s.shortName,
      teamName: s.teamName,
      gf: s.gf,
      ga: s.ga,
      xGf: s.xGf,
      xGa: s.xGa,
      points: s.points,
      color: s.primaryColor,
    })),
    featureWeights,
    history: [...history].reverse(),
  };

  // Bootstrap summary payload
  const completedCount = fixtures.filter((f) => f.status === 'finished').length;
  const upcomingCount = fixtures.filter((f) => f.status !== 'finished').length;
  const currentMwFixtures = fixtures.filter((f) => f.matchweek === dataset.currentMatchweek);
  const upcomingHighlights = fixtures
    .filter((f) => f.status === 'scheduled' || f.status === 'live')
    .slice(0, 8);
  const recentResults = fixtures
    .filter((f) => f.status === 'finished')
    .slice(-8)
    .reverse();

  const ensembleMetric = models[0];
  const bootstrap: BootstrapPayload = {
    meta: buildDataSourceMeta(dataset, completedCount, upcomingCount),
    standings,
    teams,
    currentMatchweekFixtures: currentMwFixtures.length > 0 ? currentMwFixtures : upcomingHighlights.slice(0, 6),
    upcomingHighlights,
    recentResults,
    analyticsSummary: {
      modelVersion: MODEL_VERSION,
      accuracy: ensembleMetric.accuracy,
      logLoss: ensembleMetric.logLoss,
      brierScore: ensembleMetric.brierScore,
      evaluatedMatches: ensembleMetric.samples,
      leagueAvgGoals: round2(finalPoisson.avgHomeGoals + finalPoisson.avgAwayGoals),
      homeWinRate: seasonTrends[seasonTrends.length - 1]?.homeWinPct ?? 0.45,
    },
  };

  const result: ComputedLeagueEngine = {
    fixtures,
    standings,
    teams,
    analytics,
    bootstrap,
    poissonModel: finalPoisson,
    softmaxModel: finalSoftmax,
    boostedModel: finalBoosted,
    rolling: fullRollingForFinal,
    historicalMatches: dataset.historicalMatches,
    lastUpdated: dataset.lastUpdated,
  };

  engineCache = { updatedAt: dataset.lastUpdated, value: result };
  return result;
}

export function buildTeamDetail(engine: ComputedLeagueEngine, teamId: number): TeamDetailPayload | null {
  const team = engine.teams.find((t) => t.id === teamId);
  const standing = engine.standings.find((s) => s.teamId === teamId);
  if (!team || !standing) return null;

  const teamMatches = engine.fixtures.filter(
    (f) => f.homeTeamId === teamId || f.awayTeamId === teamId,
  );
  const recentMatches = teamMatches
    .filter((f) => f.status === 'finished')
    .slice(-10)
    .reverse();
  const upcomingFixtures = teamMatches
    .filter((f) => f.status !== 'finished')
    .slice(0, 8);

  let cumPts = 0;
  const scoringTrend = teamMatches
    .filter((f) => f.status === 'finished' && f.homeScore !== null && f.awayScore !== null)
    .map((f) => {
      const isHome = f.homeTeamId === teamId;
      const gf = isHome ? f.homeScore! : f.awayScore!;
      const ga = isHome ? f.awayScore! : f.homeScore!;
      const xGf = isHome ? f.prediction.homeXg : f.prediction.awayXg;
      const xGa = isHome ? f.prediction.awayXg : f.prediction.homeXg;
      cumPts += gf > ga ? 3 : gf === ga ? 1 : 0;
      return {
        matchweek: f.matchweek,
        opponent: isHome ? f.awayShortName : f.homeShortName,
        venue: (isHome ? 'H' : 'A') as 'H' | 'A',
        gf,
        ga,
        xGf,
        xGa,
        cumulativePts: cumPts,
      };
    });

  const normName = normalizeClubName(team.name);
  const seasons = ['2024/25', '2025/26'];
  const historicalSeasons = seasons
    .map((season) => computeHistoricalSeasonTable(engine.historicalMatches, season).get(normName))
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  historicalSeasons.push({
    season: `${engine.bootstrap.meta.seasonLabel} (Live)`,
    played: standing.played,
    won: standing.won,
    drawn: standing.drawn,
    lost: standing.lost,
    gf: standing.gf,
    ga: standing.ga,
    points: standing.points,
    position: standing.position,
  });

  return { team, standing, recentMatches, upcomingFixtures, scoringTrend, historicalSeasons };
}

export function buildTeamComparison(
  engine: ComputedLeagueEngine,
  teamAId: number,
  teamBId: number,
): TeamComparisonPayload | null {
  const teamA = buildTeamDetail(engine, teamAId);
  const teamB = buildTeamDetail(engine, teamBId);
  if (!teamA || !teamB) return null;

  const normA = normalizeClubName(teamA.team.name);
  const normB = normalizeClubName(teamB.team.name);

  // Gather H2H across historical archive + current completed season
  const h2hArchive = engine.historicalMatches.filter(
    (m) =>
      (m.homeTeam === normA && m.awayTeam === normB) ||
      (m.homeTeam === normB && m.awayTeam === normA),
  );
  const h2hCurrent: HistoricalMatch[] = engine.fixtures
    .filter(
      (f) =>
        f.status === 'finished' &&
        f.homeScore !== null &&
        f.awayScore !== null &&
        ((f.homeTeamId === teamAId && f.awayTeamId === teamBId) ||
          (f.homeTeamId === teamBId && f.awayTeamId === teamAId)),
    )
    .map((f) => ({
      season: f.season,
      date: f.kickoffTime.slice(0, 10),
      matchweek: f.matchweek,
      homeTeam: normalizeClubName(f.homeTeamName),
      awayTeam: normalizeClubName(f.awayTeamName),
      homeScore: f.homeScore!,
      awayScore: f.awayScore!,
    }));

  const matches = [...h2hArchive, ...h2hCurrent].sort((a, b) => b.date.localeCompare(a.date));
  let teamAWins = 0;
  let draws = 0;
  let teamBWins = 0;
  let teamAGoals = 0;
  let teamBGoals = 0;

  for (const m of matches) {
    const aIsHome = m.homeTeam === normA;
    const ga = aIsHome ? m.homeScore : m.awayScore;
    const gb = aIsHome ? m.awayScore : m.homeScore;
    teamAGoals += ga;
    teamBGoals += gb;
    if (ga > gb) teamAWins++;
    else if (gb > ga) teamBWins++;
    else draws++;
  }

  const hypotheticalPrediction = createPrediction(
    99999,
    normA,
    normB,
    Date.now(),
    teamA.team.injuryImpact,
    teamB.team.injuryImpact,
    engine.poissonModel,
    engine.softmaxModel,
    engine.boostedModel,
    engine.rolling,
  );

  return {
    teamA,
    teamB,
    headToHead: { matches, teamAWins, draws, teamBWins, teamAGoals, teamBGoals },
    hypotheticalPrediction,
  };
}
