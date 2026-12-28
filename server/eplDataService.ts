import type {
  ClubMeta,
  DataSourceMeta,
  HistoricalMatch,
  MatchEventItem,
  MatchStatus,
  TeamInfo,
  TeamInjury,
} from '../shared/types.ts';

const FPL_BASE = 'https://fantasy.premierleague.com/api';
const OPENFOOTBALL_BASE = 'https://raw.githubusercontent.com/openfootball/football.json/master';

export const CLUB_METADATA: Record<string, ClubMeta> = {
  Arsenal: { primaryColor: '#EF0107', secondaryColor: '#FFFFFF', stadium: 'Emirates Stadium', city: 'London', founded: 1886, defaultFormation: '4-3-3' },
  'Aston Villa': { primaryColor: '#670E36', secondaryColor: '#95BFE5', stadium: 'Villa Park', city: 'Birmingham', founded: 1874, defaultFormation: '4-2-3-1' },
  Bournemouth: { primaryColor: '#DA291C', secondaryColor: '#000000', stadium: 'Vitality Stadium', city: 'Bournemouth', founded: 1899, defaultFormation: '4-2-3-1' },
  Brentford: { primaryColor: '#E30613', secondaryColor: '#FFFFFF', stadium: 'Gtech Community Stadium', city: 'London', founded: 1889, defaultFormation: '4-3-3' },
  Brighton: { primaryColor: '#0057B8', secondaryColor: '#FFCD00', stadium: 'Amex Stadium', city: 'Brighton', founded: 1901, defaultFormation: '4-2-3-1' },
  Burnley: { primaryColor: '#6C1D45', secondaryColor: '#99D6EA', stadium: 'Turf Moor', city: 'Burnley', founded: 1882, defaultFormation: '4-4-2' },
  Chelsea: { primaryColor: '#034694', secondaryColor: '#FFFFFF', stadium: 'Stamford Bridge', city: 'London', founded: 1905, defaultFormation: '4-2-3-1' },
  'Crystal Palace': { primaryColor: '#1B458F', secondaryColor: '#C4122E', stadium: 'Selhurst Park', city: 'London', founded: 1905, defaultFormation: '3-5-2' },
  Everton: { primaryColor: '#003399', secondaryColor: '#FFFFFF', stadium: 'Hill Dickinson Stadium', city: 'Liverpool', founded: 1878, defaultFormation: '4-4-2' },
  Fulham: { primaryColor: '#E2E8F0', secondaryColor: '#000000', stadium: 'Craven Cottage', city: 'London', founded: 1879, defaultFormation: '4-2-3-1' },
  Ipswich: { primaryColor: '#0044A9', secondaryColor: '#FFFFFF', stadium: 'Portman Road', city: 'Ipswich', founded: 1878, defaultFormation: '4-2-3-1' },
  Leeds: { primaryColor: '#FDE047', secondaryColor: '#1D4ED8', stadium: 'Elland Road', city: 'Leeds', founded: 1919, defaultFormation: '4-2-3-1' },
  Leicester: { primaryColor: '#003090', secondaryColor: '#FDBE11', stadium: 'King Power Stadium', city: 'Leicester', founded: 1884, defaultFormation: '4-2-3-1' },
  Liverpool: { primaryColor: '#C8102E', secondaryColor: '#00B2A9', stadium: 'Anfield', city: 'Liverpool', founded: 1892, defaultFormation: '4-3-3' },
  'Man City': { primaryColor: '#6CABDD', secondaryColor: '#1C2C5B', stadium: 'Etihad Stadium', city: 'Manchester', founded: 1880, defaultFormation: '4-3-3' },
  'Man Utd': { primaryColor: '#DA291C', secondaryColor: '#FBE122', stadium: 'Old Trafford', city: 'Manchester', founded: 1878, defaultFormation: '3-5-2' },
  Newcastle: { primaryColor: '#94A3B8', secondaryColor: '#000000', stadium: "St. James' Park", city: 'Newcastle', founded: 1892, defaultFormation: '4-3-3' },
  "Nott'm Forest": { primaryColor: '#DD0000', secondaryColor: '#FFFFFF', stadium: 'City Ground', city: 'Nottingham', founded: 1865, defaultFormation: '4-2-3-1' },
  Southampton: { primaryColor: '#D71920', secondaryColor: '#FFFFFF', stadium: "St. Mary's Stadium", city: 'Southampton', founded: 1885, defaultFormation: '3-5-2' },
  Spurs: { primaryColor: '#CBD5E1', secondaryColor: '#132257', stadium: 'Tottenham Hotspur Stadium', city: 'London', founded: 1882, defaultFormation: '4-3-3' },
  Sunderland: { primaryColor: '#EB172B', secondaryColor: '#FFFFFF', stadium: 'Stadium of Light', city: 'Sunderland', founded: 1879, defaultFormation: '4-3-3' },
  'West Ham': { primaryColor: '#7A263A', secondaryColor: '#1BB1E7', stadium: 'London Stadium', city: 'London', founded: 1895, defaultFormation: '4-2-3-1' },
  Wolves: { primaryColor: '#FDB913', secondaryColor: '#231F20', stadium: 'Molineux Stadium', city: 'Wolverhampton', founded: 1877, defaultFormation: '3-5-2' },
  'Sheffield Utd': { primaryColor: '#EE2737', secondaryColor: '#FFFFFF', stadium: 'Bramall Lane', city: 'Sheffield', founded: 1889, defaultFormation: '3-5-2' },
  Luton: { primaryColor: '#F78F1E', secondaryColor: '#002D62', stadium: 'Kenilworth Road', city: 'Luton', founded: 1885, defaultFormation: '3-5-2' },
  Coventry: { primaryColor: '#6CABDD', secondaryColor: '#FFFFFF', stadium: 'Coventry Building Society Arena', city: 'Coventry', founded: 1883, defaultFormation: '4-2-3-1' },
  Middlesbrough: { primaryColor: '#E11B22', secondaryColor: '#FFFFFF', stadium: 'Riverside Stadium', city: 'Middlesbrough', founded: 1876, defaultFormation: '4-2-3-1' },
  'Hull City': { primaryColor: '#F5A12D', secondaryColor: '#000000', stadium: 'MKM Stadium', city: 'Hull', founded: 1904, defaultFormation: '4-2-3-1' },
};

const TEAM_NAME_ALIASES: Record<string, string> = {
  'Arsenal FC': 'Arsenal',
  'Aston Villa FC': 'Aston Villa',
  'AFC Bournemouth': 'Bournemouth',
  'Brentford FC': 'Brentford',
  'Brighton & Hove Albion FC': 'Brighton',
  'Burnley FC': 'Burnley',
  'Chelsea FC': 'Chelsea',
  'Crystal Palace FC': 'Crystal Palace',
  'Everton FC': 'Everton',
  'Fulham FC': 'Fulham',
  'Ipswich Town FC': 'Ipswich',
  'Leeds United FC': 'Leeds',
  'Leicester City FC': 'Leicester',
  'Liverpool FC': 'Liverpool',
  'Manchester City FC': 'Man City',
  'Manchester United FC': 'Man Utd',
  'Newcastle United FC': 'Newcastle',
  'Nottingham Forest FC': "Nott'm Forest",
  'Southampton FC': 'Southampton',
  'Tottenham Hotspur FC': 'Spurs',
  'Sunderland AFC': 'Sunderland',
  'West Ham United FC': 'West Ham',
  'Wolverhampton Wanderers FC': 'Wolves',
  'Sheffield United FC': 'Sheffield Utd',
  'Luton Town FC': 'Luton',
  'Coventry City FC': 'Coventry',
  'Middlesbrough FC': 'Middlesbrough',
};

export function normalizeClubName(raw: string): string {
  const trimmed = raw.trim();
  if (TEAM_NAME_ALIASES[trimmed]) return TEAM_NAME_ALIASES[trimmed];
  const stripped = trimmed.replace(/\s+(FC|AFC)$/i, '');
  if (CLUB_METADATA[stripped]) return stripped;
  return stripped;
}

interface FplTeamRaw {
  id: number;
  code: number;
  name: string;
  short_name: string;
  strength_overall_home: number | null;
  strength_overall_away: number | null;
  strength_attack_home: number | null;
  strength_attack_away: number | null;
  strength_defence_home: number | null;
  strength_defence_away: number | null;
}

interface FplElementRaw {
  id: number;
  web_name: string;
  team: number;
  element_type: number;
  status: string;
  news: string;
  chance_of_playing_next_round: number | null;
  minutes: number;
  starts?: number;
  goals_scored?: number;
  assists?: number;
  clean_sheets?: number;
  expected_goals?: string;
  expected_assists?: string;
  bps?: number;
  bonus?: number;
  creativity?: string;
  threat?: string;
  influence?: string;
  ict_index?: string;
  form?: string;
  total_points?: number;
  points_per_game?: string;
  code?: number;
}

interface FplEventRaw {
  id: number;
  name: string;
  deadline_time: string;
  is_current: boolean;
  is_next: boolean;
  finished: boolean;
}

interface FplBootstrapRaw {
  events: FplEventRaw[];
  teams: FplTeamRaw[];
  elements: FplElementRaw[];
}

interface FplFixtureStatEntry {
  value: number;
  element: number;
}

interface FplFixtureStatBlock {
  identifier: string;
  a: FplFixtureStatEntry[];
  h: FplFixtureStatEntry[];
}

export interface FplFixtureRaw {
  id: number;
  code: number;
  event: number | null;
  finished: boolean;
  finished_provisional: boolean;
  started: boolean;
  minutes: number;
  kickoff_time: string | null;
  team_h: number;
  team_a: number;
  team_h_score: number | null;
  team_a_score: number | null;
  stats: FplFixtureStatBlock[];
}

export interface RawPlayerSummary {
  id: number;
  code: number;
  name: string;
  teamId: number;
  position: 'GK' | 'DEF' | 'MID' | 'FWD';
  minutes: number;
  starts: number;
  status: string;
  chanceOfPlaying: number | null;
  goals: number;
  assists: number;
  cleanSheets: number;
  expectedGoals: number;
  expectedAssists: number;
  bps: number;
  bonus: number;
  creativity: number;
  threat: number;
  influence: number;
  ictIndex: number;
  form: number;
  totalPoints: number;
  pointsPerGame: number;
}

export interface RawLeagueDataset {
  seasonLabel: string;
  currentMatchweek: number;
  teams: TeamInfo[];
  rawFixtures: FplFixtureRaw[];
  historicalMatches: HistoricalMatch[];
  playerNames: Map<number, string>;
  teamPlayers: Map<number, RawPlayerSummary[]>;
  lastUpdated: string;
  syncStatus: 'fresh' | 'cached' | 'degraded';
  errorMessage?: string;
}

const POSITION_MAP: Record<number, string> = {
  1: 'GK',
  2: 'DEF',
  3: 'MID',
  4: 'FWD',
};

const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const HIST_CACHE_TTL_MS = 60 * 60 * 1000; // 60 minutes

let datasetCache: { data: RawLeagueDataset; expiresAt: number } | null = null;
let historicalCache: { data: HistoricalMatch[]; expiresAt: number } | null = null;

async function fetchJsonWithRetry<T>(url: string, retries = 2, timeoutMs = 9000): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'EPL-Predictor-Analytics/1.0',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (response.status === 429 && attempt < retries) {
        const waitMs = 600 * Math.pow(2, attempt);
        await new Promise((r) => setTimeout(r, waitMs));
        continue;
      }
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} from ${url}`);
      }
      return (await response.json()) as T;
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 400 * Math.pow(2, attempt)));
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

function detectSeasonLabel(fixtures: FplFixtureRaw[]): string {
  const dated = fixtures.find((f) => f.event === 1 && f.kickoff_time)?.kickoff_time;
  if (!dated) {
    const now = new Date();
    const yr = now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
    return `${yr}/${String((yr + 1) % 100).padStart(2, '0')}`;
  }
  const startYear = new Date(dated).getUTCFullYear();
  return `${startYear}/${String((startYear + 1) % 100).padStart(2, '0')}`;
}

export function extractMatchEvents(
  rawFixture: FplFixtureRaw,
  playerNames: Map<number, string>,
): MatchEventItem[] {
  const allowed = new Set<MatchEventItem['type']>([
    'goals_scored' as unknown as MatchEventItem['type'],
  ]);
  void allowed;

  const idMap: Record<string, MatchEventItem['type']> = {
    goals_scored: 'goal',
    assists: 'assist',
    yellow_cards: 'yellow_card',
    red_cards: 'red_card',
    own_goals: 'own_goal',
    penalties_saved: 'penalty_saved',
    penalties_missed: 'penalty_missed',
    saves: 'save',
  };

  const events: MatchEventItem[] = [];
  for (const stat of rawFixture.stats || []) {
    const mapped = idMap[stat.identifier];
    if (!mapped) continue;
    for (const h of stat.h || []) {
      if (h.value <= 0) continue;
      if (mapped === 'save' && h.value < 3) continue;
      events.push({
        type: mapped,
        side: 'home',
        player: playerNames.get(h.element) ?? `Player #${h.element}`,
        value: h.value,
      });
    }
    for (const a of stat.a || []) {
      if (a.value <= 0) continue;
      if (mapped === 'save' && a.value < 3) continue;
      events.push({
        type: mapped,
        side: 'away',
        player: playerNames.get(a.element) ?? `Player #${a.element}`,
        value: a.value,
      });
    }
  }

  const order: Record<MatchEventItem['type'], number> = {
    goal: 1,
    own_goal: 2,
    penalty_missed: 3,
    penalty_saved: 4,
    red_card: 5,
    assist: 6,
    yellow_card: 7,
    save: 8,
  };

  return events.sort((a, b) => order[a.type] - order[b.type]).slice(0, 28);
}

export function deriveMatchStatus(raw: FplFixtureRaw): MatchStatus {
  if (raw.finished || raw.finished_provisional) return 'finished';
  if (raw.started && !raw.finished) return 'live';
  if (!raw.kickoff_time || raw.event === null) return 'postponed';
  return 'scheduled';
}

async function fetchHistoricalArchive(): Promise<HistoricalMatch[]> {
  if (historicalCache && Date.now() < historicalCache.expiresAt) {
    return historicalCache.data;
  }

  const seasons = ['2024-25', '2025-26'];
  const collected: HistoricalMatch[] = [];

  for (const season of seasons) {
    try {
      const json = await fetchJsonWithRetry<{
        name: string;
        matches: {
          round: string;
          date: string;
          team1: string;
          team2: string;
          score?: { ft?: [number, number]; ht?: [number, number] };
        }[];
      }>(`${OPENFOOTBALL_BASE}/${season}/en.1.json`, 1, 8000);

      for (const m of json.matches || []) {
        if (!m.score?.ft || m.score.ft.length !== 2) continue;
        const mwMatch = m.round?.match(/\d+/);
        collected.push({
          season: season.replace('-', '/'),
          date: m.date,
          matchweek: mwMatch ? Number(mwMatch[0]) : 1,
          homeTeam: normalizeClubName(m.team1),
          awayTeam: normalizeClubName(m.team2),
          homeScore: Number(m.score.ft[0]),
          awayScore: Number(m.score.ft[1]),
          htHomeScore: m.score.ht?.[0] ?? null,
          htAwayScore: m.score.ht?.[1] ?? null,
        });
      }
    } catch (err) {
      console.warn(`Unable to fetch OpenFootball archive for ${season}:`, err);
    }
  }

  collected.sort((a, b) => a.date.localeCompare(b.date));
  historicalCache = { data: collected, expiresAt: Date.now() + HIST_CACHE_TTL_MS };
  return collected;
}

export async function getRawLeagueDataset(forceRefresh = false): Promise<RawLeagueDataset> {
  if (!forceRefresh && datasetCache && Date.now() < datasetCache.expiresAt) {
    return { ...datasetCache.data, syncStatus: 'cached' };
  }

  try {
    const [bootstrap, rawFixtures, historicalMatches] = await Promise.all([
      fetchJsonWithRetry<FplBootstrapRaw>(`${FPL_BASE}/bootstrap-static/`),
      fetchJsonWithRetry<FplFixtureRaw[]>(`${FPL_BASE}/fixtures/`),
      fetchHistoricalArchive(),
    ]);

    const playerNames = new Map<number, string>();
    const teamInjuries = new Map<number, TeamInjury[]>();
    const teamInjuryImpact = new Map<number, number>();
    const teamPlayers = new Map<number, RawPlayerSummary[]>();

    for (const el of bootstrap.elements) {
      playerNames.set(el.id, el.web_name);
      const posLabel = (POSITION_MAP[el.element_type] ?? 'MID') as 'GK' | 'DEF' | 'MID' | 'FWD';
      if (el.minutes > 0) {
        const list = teamPlayers.get(el.team) ?? [];
        list.push({
          id: el.id,
          code: Number(el.code ?? 0),
          name: el.web_name,
          teamId: el.team,
          position: posLabel,
          minutes: el.minutes,
          starts: Number(el.starts ?? 0),
          status: el.status || 'a',
          chanceOfPlaying: el.chance_of_playing_next_round ?? null,
          goals: Number(el.goals_scored ?? 0),
          assists: Number(el.assists ?? 0),
          cleanSheets: Number(el.clean_sheets ?? 0),
          expectedGoals: Number(el.expected_goals ?? 0),
          expectedAssists: Number(el.expected_assists ?? 0),
          bps: Number(el.bps ?? 0),
          bonus: Number(el.bonus ?? 0),
          creativity: Number(el.creativity ?? 0),
          threat: Number(el.threat ?? 0),
          influence: Number(el.influence ?? 0),
          ictIndex: Number(el.ict_index ?? 0),
          form: Number(el.form ?? 0),
          totalPoints: Number(el.total_points ?? 0),
          pointsPerGame: Number(el.points_per_game ?? 0),
        });
        teamPlayers.set(el.team, list);
      }
      // Only include injury/doubtful/suspension (skip transfers marked 'u')
      if ((el.status === 'i' || el.status === 'd' || el.status === 's') && el.news) {
        const list = teamInjuries.get(el.team) ?? [];
        const weight = el.minutes > 450 ? 1.0 : el.minutes > 120 ? 0.55 : 0.25;
        const severity = el.status === 'i' || el.status === 's' ? 1.0 : 0.45;
        teamInjuryImpact.set(
          el.team,
          (teamInjuryImpact.get(el.team) ?? 0) + weight * severity,
        );
        list.push({
          name: el.web_name,
          position: POSITION_MAP[el.element_type] ?? 'MID',
          status:
            el.status === 'i' ? 'injured' : el.status === 's' ? 'suspended' : 'doubtful',
          news: el.news,
          chanceOfPlaying: el.chance_of_playing_next_round,
        });
        teamInjuries.set(el.team, list);
      }
    }

    const teams: TeamInfo[] = bootstrap.teams.map((t) => {
      const normalized = normalizeClubName(t.name);
      const meta = CLUB_METADATA[normalized] ?? CLUB_METADATA[t.name] ?? {
        primaryColor: '#38BDF8',
        secondaryColor: '#0F172A',
        stadium: `${t.name} Stadium`,
        city: 'England',
        founded: 1900,
        defaultFormation: '4-3-3' as const,
      };
      const injuries = (teamInjuries.get(t.id) ?? []).slice(0, 8);
      const homeBase = t.strength_overall_home && t.strength_overall_home > 10 ? t.strength_overall_home : 1000;
      const awayBase = t.strength_overall_away && t.strength_overall_away > 10 ? t.strength_overall_away : 1000;
      return {
        id: t.id,
        code: t.code,
        name: t.name,
        shortName: t.short_name,
        crestUrl: `https://resources.premierleague.com/premierleague/badges/70/t${t.code}.png`,
        primaryColor: meta.primaryColor,
        secondaryColor: meta.secondaryColor,
        stadium: meta.stadium,
        city: meta.city,
        founded: meta.founded,
        defaultFormation: meta.defaultFormation,
        attackRating: 1.0,
        defenseRating: 1.0,
        homeStrength: homeBase,
        awayStrength: awayBase,
        overallStrength: (homeBase + awayBase) / 2,
        injuries,
        injuryImpact: Math.round((teamInjuryImpact.get(t.id) ?? 0) * 100) / 100,
      };
    });

    const currentEvent =
      bootstrap.events.find((e) => e.is_current) ||
      bootstrap.events.find((e) => e.is_next) ||
      bootstrap.events[0];

    const data: RawLeagueDataset = {
      seasonLabel: detectSeasonLabel(rawFixtures),
      currentMatchweek: currentEvent?.id ?? 1,
      teams,
      rawFixtures,
      historicalMatches,
      playerNames,
      teamPlayers,
      lastUpdated: new Date().toISOString(),
      syncStatus: 'fresh',
    };

    datasetCache = { data, expiresAt: Date.now() + CACHE_TTL_MS };
    return data;
  } catch (err) {
    if (datasetCache) {
      return {
        ...datasetCache.data,
        syncStatus: 'degraded',
        errorMessage: 'Using cached season snapshot while refreshing live feed.',
      };
    }
    throw err;
  }
}

export function buildDataSourceMeta(
  dataset: RawLeagueDataset,
  completedCount: number,
  upcomingCount: number,
): DataSourceMeta {
  return {
    primaryProvider: 'Premier League Official Feed (Live)',
    historicalProvider: 'OpenFootball Archive (2024/25–2025/26)',
    optionalProviderConfigured: Boolean(process.env.FOOTBALL_DATA_API_KEY),
    seasonLabel: dataset.seasonLabel,
    currentMatchweek: dataset.currentMatchweek,
    lastUpdated: dataset.lastUpdated,
    totalFixtures: dataset.rawFixtures.length,
    completedFixtures: completedCount,
    upcomingFixtures: upcomingCount,
    historicalMatchesLoaded: dataset.historicalMatches.length,
    cacheTtlSeconds: CACHE_TTL_MS / 1000,
    syncStatus: dataset.syncStatus,
    errorMessage: dataset.errorMessage,
  };
}
