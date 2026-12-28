import type {
  AnalyticsPayload,
  BootstrapPayload,
  EloPayload,
  Fixture,
  HistoricalPredictionRecord,
  ModelMetricSummary,
  ModelWeightsInput,
  MonteCarloPayload,
  StandingRow,
  StarPlayersPayload,
  TeamComparisonPayload,
  TeamDetailPayload,
  TeamInfo,
  TeamTacticalReport,
  WeightTuneResult,
  WhatIfInput,
  WhatIfResult,
} from '../../shared/types';

async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(path, { headers: { Accept: 'application/json' } });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.error) message = body.error;
    } catch {
      // Ignore JSON parse errors on non-JSON responses
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

async function apiPost<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const payload = await res.json();
      if (payload?.error) message = payload.error;
    } catch {
      // Ignore JSON parse errors
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getBootstrap: () => apiGet<BootstrapPayload>('/api/bootstrap'),
  syncLiveFeed: () => apiPost('/api/sync'),
  getStandings: () => apiGet<{ standings: StandingRow[]; meta: BootstrapPayload['meta'] }>('/api/standings'),
  getFixtures: (params?: { matchweek?: number; teamId?: number; status?: string; date?: string }) => {
    const qs = new URLSearchParams();
    if (params?.matchweek) qs.set('matchweek', String(params.matchweek));
    if (params?.teamId) qs.set('teamId', String(params.teamId));
    if (params?.status && params.status !== 'all') qs.set('status', params.status);
    if (params?.date) qs.set('date', params.date);
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return apiGet<{ fixtures: Fixture[]; meta: BootstrapPayload['meta'] }>(`/api/fixtures${query}`);
  },
  getFixtureDetail: (id: number) =>
    apiGet<{
      fixture: Fixture;
      homeTeam: TeamInfo | null;
      awayTeam: TeamInfo | null;
      homeStanding: StandingRow | null;
      awayStanding: StandingRow | null;
    }>(`/api/fixtures/${id}`),
  getTeams: () => apiGet<{ teams: TeamInfo[]; standings: StandingRow[] }>('/api/teams'),
  getTeamDetail: (id: number) => apiGet<TeamDetailPayload>(`/api/teams/${id}`),
  getTeamTactics: (id: number) => apiGet<TeamTacticalReport>(`/api/teams/${id}/tactics`),
  getComparison: (teamA: number, teamB: number) =>
    apiGet<TeamComparisonPayload>(`/api/compare?teamA=${teamA}&teamB=${teamB}`),
  getAnalytics: () => apiGet<AnalyticsPayload>('/api/analytics'),
  getHistory: () =>
    apiGet<{ modelVersion: string; records: HistoricalPredictionRecord[]; summary: ModelMetricSummary }>('/api/history'),
  getSimulator: (iterations = 2000) =>
    apiGet<MonteCarloPayload>(`/api/simulator?iterations=${encodeURIComponent(iterations)}`),
  getElo: () => apiGet<EloPayload>('/api/elo'),
  getStarPlayers: () => apiGet<StarPlayersPayload>('/api/players/stars'),
  tuneWeights: (weights: ModelWeightsInput) =>
    apiPost<WeightTuneResult>('/api/analytics/tune', weights),
  runWhatIf: (input: WhatIfInput) =>
    apiPost<WhatIfResult>('/api/predict/what-if', input),
};
