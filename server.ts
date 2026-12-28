import express, { type Request, type Response, type NextFunction } from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { getRawLeagueDataset } from './server/eplDataService.ts';
import {
  buildComputedEngine,
  buildTeamComparison,
  buildTeamDetail,
} from './server/predictionEngine.ts';
import { buildTeamTacticalReport } from './server/tacticalAnalysis.ts';
import { inferExactSlotRole } from './server/playerRoleAtlas.ts';
import {
  computeEloRatings,
  computeWhatIfScenario,
  evaluateCustomWeights,
  runMonteCarloSimulation,
} from './server/simulationEngine.ts';
import type { StarPlayer, StarPlayersPayload } from './shared/types.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Security headers & JSON limits
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '64kb' }));

app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), camera=(), microphone=()');
  next();
});

// Lightweight in-memory rate limiter for API endpoints
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function apiRateLimit(req: Request, res: Response, next: NextFunction) {
  const key = req.ip || 'unknown';
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + 60_000 });
    return next();
  }
  bucket.count++;
  if (bucket.count > 120) {
    return res.status(429).json({ error: 'Too many requests. Please slow down briefly.' });
  }
  return next();
}

app.use('/api', apiRateLimit);

function parsePositiveInt(val: unknown): number | null {
  if (typeof val !== 'string' || !/^\d+$/.test(val)) return null;
  const n = Number(val);
  return Number.isSafeInteger(n) && n > 0 && n <= 1_000_000 ? n : null;
}

async function getEngine(force = false) {
  const dataset = await getRawLeagueDataset(force);
  return buildComputedEngine(dataset);
}

// ---------- REST API Routes ----------

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'epl-predictor-api', timestamp: new Date().toISOString() });
});

app.get('/api/bootstrap', async (_req: Request, res: Response) => {
  try {
    const engine = await getEngine(false);
    res.json(engine.bootstrap);
  } catch (err) {
    console.error('Failed to load bootstrap dataset:', err);
    res.status(503).json({ error: 'Unable to reach live Premier League data feed right now.' });
  }
});

app.post('/api/sync', async (_req: Request, res: Response) => {
  try {
    const engine = await getEngine(true);
    res.json({ meta: engine.bootstrap.meta, analyticsSummary: engine.bootstrap.analyticsSummary });
  } catch (err) {
    console.error('Sync failed:', err);
    res.status(503).json({ error: 'Live data refresh failed. Please retry shortly.' });
  }
});

app.get('/api/standings', async (_req: Request, res: Response) => {
  try {
    const engine = await getEngine(false);
    res.json({ standings: engine.standings, meta: engine.bootstrap.meta });
  } catch (err) {
    console.error('Standings error:', err);
    res.status(503).json({ error: 'Unable to load league standings.' });
  }
});

app.get('/api/fixtures', async (req: Request, res: Response) => {
  try {
    const engine = await getEngine(false);
    let list = engine.fixtures;

    const mw = parsePositiveInt(req.query.matchweek);
    if (mw !== null) list = list.filter((f) => f.matchweek === mw);

    const teamId = parsePositiveInt(req.query.teamId);
    if (teamId !== null) {
      list = list.filter((f) => f.homeTeamId === teamId || f.awayTeamId === teamId);
    }

    const status = typeof req.query.status === 'string' ? req.query.status : '';
    if (['scheduled', 'live', 'finished', 'postponed'].includes(status)) {
      list = list.filter((f) => f.status === status);
    }

    const dateQuery = typeof req.query.date === 'string' ? req.query.date.trim() : '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateQuery)) {
      list = list.filter((f) => f.kickoffTime.startsWith(dateQuery));
    }

    res.json({ fixtures: list, meta: engine.bootstrap.meta });
  } catch (err) {
    console.error('Fixtures error:', err);
    res.status(503).json({ error: 'Unable to load fixtures schedule.' });
  }
});

app.get('/api/fixtures/:id', async (req: Request, res: Response) => {
  const id = parsePositiveInt(req.params.id);
  if (id === null) return res.status(400).json({ error: 'Invalid fixture ID.' });
  try {
    const engine = await getEngine(false);
    const fixture = engine.fixtures.find((f) => f.id === id);
    if (!fixture) return res.status(404).json({ error: 'Fixture not found.' });
    const homeTeam = engine.teams.find((t) => t.id === fixture.homeTeamId) ?? null;
    const awayTeam = engine.teams.find((t) => t.id === fixture.awayTeamId) ?? null;
    const homeStanding = engine.standings.find((s) => s.teamId === fixture.homeTeamId) ?? null;
    const awayStanding = engine.standings.find((s) => s.teamId === fixture.awayTeamId) ?? null;
    return res.json({ fixture, homeTeam, awayTeam, homeStanding, awayStanding });
  } catch (err) {
    console.error('Fixture detail error:', err);
    return res.status(503).json({ error: 'Unable to load fixture analysis.' });
  }
});

app.get('/api/teams', async (_req: Request, res: Response) => {
  try {
    const engine = await getEngine(false);
    res.json({ teams: engine.teams, standings: engine.standings });
  } catch (err) {
    console.error('Teams error:', err);
    res.status(503).json({ error: 'Unable to load clubs.' });
  }
});

app.get('/api/teams/:id', async (req: Request, res: Response) => {
  const id = parsePositiveInt(req.params.id);
  if (id === null) return res.status(400).json({ error: 'Invalid team ID.' });
  try {
    const engine = await getEngine(false);
    const detail = buildTeamDetail(engine, id);
    if (!detail) return res.status(404).json({ error: 'Club not found.' });
    return res.json(detail);
  } catch (err) {
    console.error('Team detail error:', err);
    return res.status(503).json({ error: 'Unable to load team profile.' });
  }
});

app.get('/api/teams/:id/tactics', async (req: Request, res: Response) => {
  const id = parsePositiveInt(req.params.id);
  if (id === null) return res.status(400).json({ error: 'Invalid team ID.' });
  try {
    const dataset = await getRawLeagueDataset(false);
    const engine = buildComputedEngine(dataset);
    const team = engine.teams.find((t) => t.id === id);
    const standing = engine.standings.find((s) => s.teamId === id);
    if (!team || !standing) return res.status(404).json({ error: 'Club not found.' });
    const rawPlayers = dataset.teamPlayers.get(id) ?? [];
    const report = buildTeamTacticalReport(team, standing, rawPlayers);
    return res.json(report);
  } catch (err) {
    console.error('Team tactics error:', err);
    return res.status(503).json({ error: 'Unable to build tactical analysis report.' });
  }
});

app.get('/api/players/stars', async (_req: Request, res: Response) => {
  try {
    const dataset = await getRawLeagueDataset(false);
    const teamMap = new Map(dataset.teams.map((t) => [t.id, t]));
    const enriched: StarPlayer[] = [];

    for (const [, players] of dataset.teamPlayers.entries()) {
      for (const p of players) {
        const team = teamMap.get(p.teamId);
        if (!team) continue;
        enriched.push({
          id: p.id,
          code: p.code,
          name: p.name,
          teamId: p.teamId,
          teamName: team.name,
          shortName: team.shortName,
          crestUrl: team.crestUrl,
          primaryColor: team.primaryColor,
          secondaryColor: team.secondaryColor,
          photoUrl: p.code > 0
            ? `https://resources.premierleague.com/premierleague/photos/players/110x140/p${p.code}.png`
            : '',
          position: p.position,
          slotRole: inferExactSlotRole(p, team.name),
          starts: p.starts,
          status: p.status,
          minutes: p.minutes,
          goals: p.goals,
          assists: p.assists,
          goalContributions: p.goals + p.assists,
          cleanSheets: p.cleanSheets,
          expectedGoals: Math.round(p.expectedGoals * 100) / 100,
          expectedAssists: Math.round(p.expectedAssists * 100) / 100,
          xgDelta: Math.round((p.goals - p.expectedGoals) * 100) / 100,
          bps: p.bps,
          bonus: p.bonus,
          ictIndex: Math.round(p.ictIndex * 10) / 10,
          form: Math.round(p.form * 10) / 10,
          totalPoints: p.totalPoints,
          pointsPerGame: Math.round(p.pointsPerGame * 10) / 10,
          creativity: Math.round(p.creativity * 10) / 10,
          threat: Math.round(p.threat * 10) / 10,
          influence: Math.round(p.influence * 10) / 10,
        });
      }
    }

    const topScorers = [...enriched]
      .sort((a, b) => b.goals - a.goals || b.expectedGoals - a.expectedGoals || b.minutes - a.minutes)
      .slice(0, 12);
    const topAssists = [...enriched]
      .sort((a, b) => b.assists - a.assists || b.expectedAssists - a.expectedAssists || b.creativity - a.creativity)
      .slice(0, 12);
    const topForm = [...enriched]
      .filter((p) => p.minutes >= 270)
      .sort((a, b) => b.form - a.form || b.totalPoints - a.totalPoints)
      .slice(0, 12);
    const topImpact = [...enriched]
      .sort((a, b) => b.ictIndex - a.ictIndex || b.bps - a.bps)
      .slice(0, 12);
    const topCleanSheets = [...enriched]
      .filter((p) => (p.position === 'GK' || p.position === 'DEF') && p.minutes >= 450)
      .sort((a, b) => b.cleanSheets - a.cleanSheets || b.totalPoints - a.totalPoints)
      .slice(0, 12);
    const allPlayers = [...enriched]
      .sort((a, b) => b.totalPoints - a.totalPoints || b.ictIndex - a.ictIndex)
      .slice(0, 140);

    const payload: StarPlayersPayload = {
      seasonLabel: dataset.seasonLabel,
      currentMatchweek: dataset.currentMatchweek,
      lastUpdated: dataset.lastUpdated,
      totalPlayersAnalyzed: enriched.length,
      topScorers,
      topAssists,
      topForm,
      topImpact,
      topCleanSheets,
      allPlayers,
    };

    return res.json(payload);
  } catch (err) {
    console.error('Star players error:', err);
    return res.status(503).json({ error: 'Unable to load live star players data.' });
  }
});

app.get('/api/compare', async (req: Request, res: Response) => {
  const teamA = parsePositiveInt(req.query.teamA);
  const teamB = parsePositiveInt(req.query.teamB);
  if (teamA === null || teamB === null) {
    return res.status(400).json({ error: 'Provide valid numeric teamA and teamB query parameters.' });
  }
  if (teamA === teamB) {
    return res.status(400).json({ error: 'Select two distinct clubs to compare.' });
  }
  try {
    const engine = await getEngine(false);
    const comparison = buildTeamComparison(engine, teamA, teamB);
    if (!comparison) return res.status(404).json({ error: 'One or both clubs were not found.' });
    return res.json(comparison);
  } catch (err) {
    console.error('Comparison error:', err);
    return res.status(503).json({ error: 'Unable to compute head-to-head comparison.' });
  }
});

app.get('/api/analytics', async (_req: Request, res: Response) => {
  try {
    const engine = await getEngine(false);
    res.json(engine.analytics);
  } catch (err) {
    console.error('Analytics error:', err);
    res.status(503).json({ error: 'Unable to compute model analytics.' });
  }
});

app.get('/api/history', async (_req: Request, res: Response) => {
  try {
    const engine = await getEngine(false);
    res.json({
      modelVersion: engine.analytics.modelVersion,
      records: engine.analytics.history,
      summary: engine.analytics.models[0],
    });
  } catch (err) {
    console.error('History error:', err);
    res.status(503).json({ error: 'Unable to load prediction history.' });
  }
});

app.get('/api/simulator', async (req: Request, res: Response) => {
  const itersRaw = typeof req.query.iterations === 'string' ? Number(req.query.iterations) : 2000;
  const iterations = Number.isFinite(itersRaw) ? Math.max(500, Math.min(5000, itersRaw)) : 2000;
  try {
    const engine = await getEngine(false);
    res.json(runMonteCarloSimulation(engine, iterations));
  } catch (err) {
    console.error('Simulator error:', err);
    res.status(503).json({ error: 'Unable to run season simulation.' });
  }
});

app.get('/api/elo', async (_req: Request, res: Response) => {
  try {
    const engine = await getEngine(false);
    res.json(computeEloRatings(engine));
  } catch (err) {
    console.error('Elo error:', err);
    res.status(503).json({ error: 'Unable to compute Elo power rankings.' });
  }
});

app.post('/api/analytics/tune', async (req: Request, res: Response) => {
  try {
    const body = req.body ?? {};
    const num = (v: unknown, def: number) =>
      typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : def;
    const engine = await getEngine(false);
    const result = evaluateCustomWeights(engine, {
      dixonColes: num(body.dixonColes, 45),
      poisson: num(body.poisson, 15),
      logistic: num(body.logistic, 22),
      gradientBoost: num(body.gradientBoost, 18),
    });
    res.json(result);
  } catch (err) {
    console.error('Weight tune error:', err);
    res.status(503).json({ error: 'Unable to evaluate custom model weights.' });
  }
});

app.post('/api/predict/what-if', async (req: Request, res: Response) => {
  try {
    const body = req.body ?? {};
    const homeTeamId = Number(body.homeTeamId);
    const awayTeamId = Number(body.awayTeamId);
    if (!Number.isInteger(homeTeamId) || !Number.isInteger(awayTeamId) || homeTeamId <= 0 || awayTeamId <= 0) {
      return res.status(400).json({ error: 'Valid homeTeamId and awayTeamId are required.' });
    }
    const clampMod = (v: unknown) =>
      typeof v === 'number' && Number.isFinite(v) ? Math.max(-30, Math.min(30, v)) : 0;
    const clampRest = (v: unknown) =>
      typeof v === 'number' && Number.isFinite(v) ? Math.max(2, Math.min(14, Math.round(v))) : 6;
    const engine = await getEngine(false);
    const result = computeWhatIfScenario(engine, {
      homeTeamId,
      awayTeamId,
      neutralVenue: Boolean(body.neutralVenue),
      homeAttackMod: clampMod(body.homeAttackMod),
      awayAttackMod: clampMod(body.awayAttackMod),
      homeDefenseMod: clampMod(body.homeDefenseMod),
      awayDefenseMod: clampMod(body.awayDefenseMod),
      homeRestDays: clampRest(body.homeRestDays),
      awayRestDays: clampRest(body.awayRestDays),
    });
    if (!result) return res.status(404).json({ error: 'Clubs not found or identical.' });
    return res.json(result);
  } catch (err) {
    console.error('What-if error:', err);
    return res.status(503).json({ error: 'Unable to calculate scenario forecast.' });
  }
});

// Unknown API routes return clean 404 JSON
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EPL Predictor server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
