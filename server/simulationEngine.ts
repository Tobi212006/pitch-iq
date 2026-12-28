import type {
  EloClubRow,
  EloPayload,
  ModelWeightsInput,
  MonteCarloClubRow,
  MonteCarloPayload,
  PredictionOutput,
  WeightTuneResult,
  WhatIfInput,
  WhatIfResult,
} from '../shared/types.ts';
import { normalizeClubName } from './eplDataService.ts';
import type { ComputedLeagueEngine } from './predictionEngine.ts';

function samplePoisson(lambda: number): number {
  const L = Math.exp(-Math.max(0.05, Math.min(8, lambda)));
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= Math.random();
  } while (p > L && k < 15);
  return k - 1;
}

/**
 * Runs a fast full-season Monte Carlo simulation over all remaining unplayed fixtures
 * using each fixture's real Dixon-Coles expected goal rates (homeXg, awayXg).
 */
export function runMonteCarloSimulation(
  engine: ComputedLeagueEngine,
  requestedIterations = 2000,
): MonteCarloPayload {
  const iterations = Math.max(500, Math.min(5000, Math.round(requestedIterations)));
  const remaining = engine.fixtures.filter(
    (f) => f.status === 'scheduled' || f.status === 'postponed' || f.status === 'live',
  );

  const nTeams = engine.standings.length;
  const idxByTeamId = new Map<number, number>();
  engine.standings.forEach((s, idx) => idxByTeamId.set(s.teamId, idx));

  const basePts = engine.standings.map((s) => s.points);
  const baseGd = engine.standings.map((s) => s.gd);
  const baseGf = engine.standings.map((s) => s.gf);

  const simMatches = remaining.map((f) => ({
    hIdx: idxByTeamId.get(f.homeTeamId) ?? 0,
    aIdx: idxByTeamId.get(f.awayTeamId) ?? 0,
    hXg: f.prediction.homeXg,
    aXg: f.prediction.awayXg,
  }));

  const titleCount = new Array<number>(nTeams).fill(0);
  const top4Count = new Array<number>(nTeams).fill(0);
  const top5Count = new Array<number>(nTeams).fill(0);
  const relCount = new Array<number>(nTeams).fill(0);
  const sumPos = new Array<number>(nTeams).fill(0);
  const ptsSamples: number[][] = Array.from({ length: nTeams }, () => new Array<number>(iterations));

  const order = Array.from({ length: nTeams }, (_, i) => i);

  for (let iter = 0; iter < iterations; iter++) {
    const pts = basePts.slice();
    const gd = baseGd.slice();
    const gf = baseGf.slice();

    for (let m = 0; m < simMatches.length; m++) {
      const sm = simMatches[m];
      const hg = samplePoisson(sm.hXg);
      const ag = samplePoisson(sm.aXg);
      gf[sm.hIdx] += hg;
      gf[sm.aIdx] += ag;
      gd[sm.hIdx] += hg - ag;
      gd[sm.aIdx] += ag - hg;
      if (hg > ag) pts[sm.hIdx] += 3;
      else if (ag > hg) pts[sm.aIdx] += 3;
      else {
        pts[sm.hIdx] += 1;
        pts[sm.aIdx] += 1;
      }
    }

    order.sort((a, b) => {
      if (pts[b] !== pts[a]) return pts[b] - pts[a];
      if (gd[b] !== gd[a]) return gd[b] - gd[a];
      return gf[b] - gf[a];
    });

    for (let rank = 0; rank < nTeams; rank++) {
      const teamIdx = order[rank];
      sumPos[teamIdx] += rank + 1;
      ptsSamples[teamIdx][iter] = pts[teamIdx];
      if (rank === 0) titleCount[teamIdx]++;
      if (rank < 4) top4Count[teamIdx]++;
      if (rank < 5) top5Count[teamIdx]++;
      if (rank >= nTeams - 3) relCount[teamIdx]++;
    }
  }

  const clubs: MonteCarloClubRow[] = engine.standings.map((s, idx) => {
    const sortedPts = ptsSamples[idx].sort((a, b) => a - b);
    const avgPts = sortedPts.reduce((acc, v) => acc + v, 0) / iterations;
    const p10 = sortedPts[Math.floor(iterations * 0.1)];
    const p90 = sortedPts[Math.floor(iterations * 0.9)];
    const remCount = remaining.filter(
      (f) => f.homeTeamId === s.teamId || f.awayTeamId === s.teamId,
    ).length;

    return {
      teamId: s.teamId,
      teamName: s.teamName,
      shortName: s.shortName,
      crestUrl: s.crestUrl,
      primaryColor: s.primaryColor,
      currentPosition: s.position,
      currentPoints: s.points,
      played: s.played,
      remaining: remCount,
      avgPoints: Math.round(avgPts * 10) / 10,
      p10Points: p10,
      p90Points: p90,
      expectedPosition: Math.round((sumPos[idx] / iterations) * 10) / 10,
      titlePct: Math.round((titleCount[idx] / iterations) * 1000) / 10,
      top4Pct: Math.round((top4Count[idx] / iterations) * 1000) / 10,
      top5Pct: Math.round((top5Count[idx] / iterations) * 1000) / 10,
      relegationPct: Math.round((relCount[idx] / iterations) * 1000) / 10,
    };
  });

  clubs.sort((a, b) => b.avgPoints - a.avgPoints || a.expectedPosition - b.expectedPosition);

  return {
    iterations,
    remainingFixtures: remaining.length,
    seasonLabel: engine.bootstrap.meta.seasonLabel,
    generatedAt: new Date().toISOString(),
    clubs,
  };
}

/**
 * Chronological Elo power rating engine across OpenFootball history + live season.
 * Includes goal-difference margin multiplier and +65 home ground advantage.
 */
export function computeEloRatings(engine: ComputedLeagueEngine): EloPayload {
  const BASE_ELO = 1500;
  const HOME_BONUS = 65;
  const K_FACTOR = 22;

  const elo = new Map<string, number>();
  const peak = new Map<string, number>();
  const recentDeltas = new Map<string, number[]>();
  const currentSeasonTrend = new Map<string, { matchweek: number; elo: number }[]>();

  const allMatches = [
    ...engine.historicalMatches.map((m) => ({
      date: m.date,
      season: m.season,
      matchweek: m.matchweek,
      home: m.homeTeam,
      away: m.awayTeam,
      hs: m.homeScore,
      as: m.awayScore,
      isCurrent: false,
    })),
    ...engine.fixtures
      .filter((f) => f.status === 'finished' && f.homeScore !== null && f.awayScore !== null)
      .map((f) => ({
        date: f.kickoffTime.slice(0, 10),
        season: f.season,
        matchweek: f.matchweek,
        home: normalizeClubName(f.homeTeamName),
        away: normalizeClubName(f.awayTeamName),
        hs: f.homeScore!,
        as: f.awayScore!,
        isCurrent: true,
      })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  let prevSeason = '';
  for (const m of allMatches) {
    // Gentle 20% regression to mean at the start of each new season
    if (prevSeason && m.season !== prevSeason) {
      for (const [team, rating] of elo.entries()) {
        elo.set(team, BASE_ELO + (rating - BASE_ELO) * 0.8);
      }
    }
    prevSeason = m.season;

    const rH = elo.get(m.home) ?? BASE_ELO;
    const rA = elo.get(m.away) ?? BASE_ELO;
    const expH = 1 / (1 + Math.pow(10, -(rH + HOME_BONUS - rA) / 400));
    const actH = m.hs > m.as ? 1 : m.hs === m.as ? 0.5 : 0;
    const diff = Math.abs(m.hs - m.as);
    const marginMult = diff <= 1 ? 1 : diff === 2 ? 1.5 : 1.75 + (diff - 3) * 0.125;
    const delta = K_FACTOR * marginMult * (actH - expH);

    const newH = rH + delta;
    const newA = rA - delta;
    elo.set(m.home, newH);
    elo.set(m.away, newA);
    peak.set(m.home, Math.max(peak.get(m.home) ?? BASE_ELO, newH));
    peak.set(m.away, Math.max(peak.get(m.away) ?? BASE_ELO, newA));

    const dH = recentDeltas.get(m.home) ?? [];
    dH.push(delta);
    if (dH.length > 5) dH.shift();
    recentDeltas.set(m.home, dH);

    const dA = recentDeltas.get(m.away) ?? [];
    dA.push(-delta);
    if (dA.length > 5) dA.shift();
    recentDeltas.set(m.away, dA);

    if (m.isCurrent) {
      const tH = currentSeasonTrend.get(m.home) ?? [];
      tH.push({ matchweek: m.matchweek, elo: Math.round(newH) });
      currentSeasonTrend.set(m.home, tH);

      const tA = currentSeasonTrend.get(m.away) ?? [];
      tA.push({ matchweek: m.matchweek, elo: Math.round(newA) });
      currentSeasonTrend.set(m.away, tA);
    }
  }

  const rows: EloClubRow[] = engine.standings
    .map((s) => {
      const norm = normalizeClubName(s.teamName);
      const currElo = Math.round(elo.get(norm) ?? BASE_ELO);
      const pk = Math.round(peak.get(norm) ?? currElo);
      const d5 = Math.round((recentDeltas.get(norm) ?? []).reduce((a, b) => a + b, 0));
      return {
        rank: 0,
        teamId: s.teamId,
        teamName: s.teamName,
        shortName: s.shortName,
        crestUrl: s.crestUrl,
        primaryColor: s.primaryColor,
        elo: currElo,
        delta5: d5,
        peakElo: pk,
        currentPosition: s.position,
        rankGap: 0,
        trend: currentSeasonTrend.get(norm) ?? [],
      };
    })
    .sort((a, b) => b.elo - a.elo)
    .map((row, idx) => ({
      ...row,
      rank: idx + 1,
      rankGap: row.currentPosition - (idx + 1),
    }));

  return {
    matchesProcessed: allMatches.length,
    baseElo: BASE_ELO,
    homeBonus: HOME_BONUS,
    kFactor: K_FACTOR,
    clubs: rows,
  };
}

/**
 * Re-evaluates custom user ensemble weights instantaneously across completed out-of-sample fixtures.
 */
export function evaluateCustomWeights(
  engine: ComputedLeagueEngine,
  weights: ModelWeightsInput,
): WeightTuneResult {
  const dc = Math.max(0, weights.dixonColes);
  const po = Math.max(0, weights.poisson);
  const lr = Math.max(0, weights.logistic);
  const gb = Math.max(0, weights.gradientBoost);
  const sum = dc + po + lr + gb || 1;

  const norm: ModelWeightsInput = {
    dixonColes: Math.round((dc / sum) * 1000) / 1000,
    poisson: Math.round((po / sum) * 1000) / 1000,
    logistic: Math.round((lr / sum) * 1000) / 1000,
    gradientBoost: Math.round((gb / sum) * 1000) / 1000,
  };

  const finished = engine.fixtures.filter(
    (f) => f.status === 'finished' && f.homeScore !== null && f.awayScore !== null,
  );
  const n = Math.max(1, finished.length);

  let correct = 0;
  let logLoss = 0;
  let brier = 0;
  let exact = 0;

  for (const f of finished) {
    const m = f.prediction.models;
    let ph =
      norm.dixonColes * m.dixonColes.homeWin +
      norm.poisson * m.poisson.homeWin +
      norm.logistic * m.logistic.homeWin +
      norm.gradientBoost * m.gradientBoost.homeWin;
    let pd =
      norm.dixonColes * m.dixonColes.draw +
      norm.poisson * m.poisson.draw +
      norm.logistic * m.logistic.draw +
      norm.gradientBoost * m.gradientBoost.draw;
    let pa =
      norm.dixonColes * m.dixonColes.awayWin +
      norm.poisson * m.poisson.awayWin +
      norm.logistic * m.logistic.awayWin +
      norm.gradientBoost * m.gradientBoost.awayWin;
    const ps = Math.max(1e-6, ph + pd + pa);
    ph /= ps;
    pd /= ps;
    pa /= ps;

    const actualIdx =
      f.homeScore! > f.awayScore! ? 0 : f.homeScore! === f.awayScore! ? 1 : 2;
    const predIdx = ph >= pd && ph >= pa ? 0 : pa >= pd ? 2 : 1;
    if (predIdx === actualIdx) correct++;
    if (f.prediction.mostLikelyScore === `${f.homeScore}-${f.awayScore}`) exact++;

    const vec = [ph, pd, pa];
    logLoss += -Math.log(Math.max(1e-6, Math.min(1 - 1e-6, vec[actualIdx])));
    for (let k = 0; k < 3; k++) {
      brier += (vec[k] - (k === actualIdx ? 1 : 0)) ** 2;
    }
  }

  const base = engine.analytics.models[0];
  return {
    normalizedWeights: norm,
    accuracy: Math.round((correct / n) * 10000) / 10000,
    logLoss: Math.round((logLoss / n) * 10000) / 10000,
    brierScore: Math.round((brier / n) * 10000) / 10000,
    exactScoreRate: Math.round((exact / n) * 10000) / 10000,
    baselineAccuracy: base.accuracy,
    baselineLogLoss: base.logLoss,
    baselineBrier: base.brierScore,
    samples: finished.length,
  };
}

function factorial(n: number): number {
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}

function poissonPmf(k: number, lam: number): number {
  return (Math.pow(Math.max(0.05, lam), k) * Math.exp(-Math.max(0.05, lam))) / factorial(k);
}

/**
 * Computes baseline vs scenario-adjusted match probabilities when tweaking venue,
 * attacking/defensive strength shifts (e.g. lineup injuries or tactical changes), and rest days.
 */
export function computeWhatIfScenario(
  engine: ComputedLeagueEngine,
  input: WhatIfInput,
): WhatIfResult | null {
  const homeTeam = engine.teams.find((t) => t.id === input.homeTeamId);
  const awayTeam = engine.teams.find((t) => t.id === input.awayTeamId);
  if (!homeTeam || !awayTeam || homeTeam.id === awayTeam.id) return null;

  const hNorm = normalizeClubName(homeTeam.name);
  const aNorm = normalizeClubName(awayTeam.name);
  const pm = engine.poissonModel;

  const ah = pm.attack.get(hNorm) ?? 1.0;
  const dh = pm.defense.get(hNorm) ?? 1.0;
  const aa = pm.attack.get(aNorm) ?? 1.0;
  const da = pm.defense.get(aNorm) ?? 1.0;

  const buildPred = (hXg: number, aXg: number): PredictionOutput => {
    const matrix: number[][] = [];
    let sum = 0;
    let hw = 0;
    let dr = 0;
    let aw = 0;
    let btts = 0;
    let o15 = 0;
    let o25 = 0;
    let o35 = 0;
    const cells: { homeGoals: number; awayGoals: number; probability: number }[] = [];
    for (let i = 0; i <= 6; i++) {
      const row: number[] = [];
      for (let j = 0; j <= 6; j++) {
        const p = poissonPmf(i, hXg) * poissonPmf(j, aXg);
        row.push(p);
        sum += p;
      }
      matrix.push(row);
    }
    for (let i = 0; i <= 6; i++) {
      for (let j = 0; j <= 6; j++) {
        matrix[i][j] /= sum;
        const p = matrix[i][j];
        if (i > j) hw += p;
        else if (i === j) dr += p;
        else aw += p;
        if (i > 0 && j > 0) btts += p;
        if (i + j >= 2) o15 += p;
        if (i + j >= 3) o25 += p;
        if (i + j >= 4) o35 += p;
        cells.push({ homeGoals: i, awayGoals: j, probability: Math.round(p * 10000) / 10000 });
      }
    }
    cells.sort((a, b) => b.probability - a.probability);
    const outcome: 'H' | 'D' | 'A' = hw >= dr && hw >= aw ? 'H' : aw >= dr ? 'A' : 'D';
    const maxP = Math.max(hw, dr, aw);
    return {
      fixtureId: 0,
      modelVersion: 'scenario-dixon-coles-v1',
      generatedAt: new Date().toISOString(),
      homeWin: Math.round(hw * 10000) / 10000,
      draw: Math.round(dr * 10000) / 10000,
      awayWin: Math.round(aw * 10000) / 10000,
      predictedOutcome: outcome,
      homeXg: Math.round(hXg * 100) / 100,
      awayXg: Math.round(aXg * 100) / 100,
      mostLikelyScore: `${cells[0].homeGoals}-${cells[0].awayGoals}`,
      mostLikelyScoreProb: cells[0].probability,
      bttsYes: Math.round(btts * 10000) / 10000,
      bttsNo: Math.round((1 - btts) * 10000) / 10000,
      over15: Math.round(o15 * 10000) / 10000,
      over25: Math.round(o25 * 10000) / 10000,
      over35: Math.round(o35 * 10000) / 10000,
      under25: Math.round((1 - o25) * 10000) / 10000,
      confidence: maxP >= 0.56 ? 'High' : maxP >= 0.43 ? 'Medium' : 'Low',
      confidenceScore: Math.round(maxP * 100),
      explanation: [],
      factors: [],
      topScores: cells.slice(0, 6),
      scoreMatrix: matrix.map((r) => r.map((v) => Math.round(v * 10000) / 10000)),
      models: {
        ensemble: { homeWin: hw, draw: dr, awayWin: aw, homeXg: hXg, awayXg: aXg },
        dixonColes: { homeWin: hw, draw: dr, awayWin: aw, homeXg: hXg, awayXg: aXg },
        poisson: { homeWin: hw, draw: dr, awayWin: aw, homeXg: hXg, awayXg: aXg },
        logistic: { homeWin: hw, draw: dr, awayWin: aw, homeXg: hXg, awayXg: aXg },
        gradientBoost: { homeWin: hw, draw: dr, awayWin: aw, homeXg: hXg, awayXg: aXg },
      },
      restDaysHome: input.homeRestDays ?? 6,
      restDaysAway: input.awayRestDays ?? 6,
      congestionHome: 2,
      congestionAway: 2,
    };
  };

  const baseH = pm.avgHomeGoals * ah * da;
  const baseA = pm.avgAwayGoals * aa * dh;
  const baseline = buildPred(baseH, baseA);

  const avgNeutral = (pm.avgHomeGoals + pm.avgAwayGoals) / 2;
  const hBase = input.neutralVenue ? avgNeutral : pm.avgHomeGoals;
  const aBase = input.neutralVenue ? avgNeutral : pm.avgAwayGoals;

  const hAtt = 1 + Math.max(-0.3, Math.min(0.3, (input.homeAttackMod ?? 0) / 100));
  const aAtt = 1 + Math.max(-0.3, Math.min(0.3, (input.awayAttackMod ?? 0) / 100));
  const hDef = 1 - Math.max(-0.3, Math.min(0.3, (input.homeDefenseMod ?? 0) / 100)); // +20% defense = 0.8x conceded
  const aDef = 1 - Math.max(-0.3, Math.min(0.3, (input.awayDefenseMod ?? 0) / 100));
  const restDiff = Math.max(-5, Math.min(5, (input.homeRestDays ?? 6) - (input.awayRestDays ?? 6)));
  const restMult = 1 + restDiff * 0.014;

  const adjH = Math.max(0.2, Math.min(4.5, hBase * ah * hAtt * da * aDef * restMult));
  const adjA = Math.max(0.2, Math.min(4.5, aBase * aa * aAtt * dh * hDef / restMult));
  const adjusted = buildPred(adjH, adjA);

  return {
    baseline,
    adjusted,
    deltaHomeWin: Math.round((adjusted.homeWin - baseline.homeWin) * 1000) / 10,
    deltaDraw: Math.round((adjusted.draw - baseline.draw) * 1000) / 10,
    deltaAwayWin: Math.round((adjusted.awayWin - baseline.awayWin) * 1000) / 10,
    deltaHomeXg: Math.round((adjusted.homeXg - baseline.homeXg) * 100) / 100,
    deltaAwayXg: Math.round((adjusted.awayXg - baseline.awayXg) * 100) / 100,
  };
}
