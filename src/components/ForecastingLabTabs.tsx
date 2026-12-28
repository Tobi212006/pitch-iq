import { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { RefreshCw, RotateCcw, SlidersHorizontal, Sparkles } from 'lucide-react';
import type {
  EloPayload,
  ModelWeightsInput,
  MonteCarloPayload,
  TeamInfo,
  WeightTuneResult,
  WhatIfResult,
} from '../../shared/types';
import { api } from '../lib/api';
import { ClubCrest } from './ClubCrest';
import { cn, formatPct, getClubEnergyAccent } from '../lib/utils';

const TOOLTIP_STYLE = {
  backgroundColor: '#FFFFFF',
  borderColor: '#E2E8F0',
  borderRadius: '12px',
  fontSize: '12px',
  color: '#0F172A',
  boxShadow: '0 8px 24px -8px rgba(15,23,42,0.12)',
};

const TREND_COLORS = ['#0A1628', '#00A862', '#0284C7', '#D97706', '#E11D48'];

export function MonteCarloTab() {
  const [iterations, setIterations] = useState(2000);
  const [data, setData] = useState<MonteCarloPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const runSim = (count: number) => {
    setLoading(true);
    setError('');
    api
      .getSimulator(count)
      .then((res) => setData(res))
      .catch((err) => setError(err instanceof Error ? err.message : 'Simulation failed.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    runSim(iterations);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const topChartData = useMemo(() => {
    if (!data) return [];
    return data.clubs.slice(0, 8).map((c) => ({
      shortName: c.shortName,
      titlePct: Number(c.titlePct.toFixed(1)),
      top4Pct: Number(c.top4Pct.toFixed(1)),
    }));
  }, [data]);

  return (
    <div className="space-y-6">
      <div className="surface-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-slate-900">
            Full-Season Monte Carlo Table Simulator
          </h2>
          <p className="text-xs text-slate-500">
            {data
              ? `Simulates all ${data.remainingFixtures} remaining fixtures ${data.iterations.toLocaleString()} times from live Dixon-Coles expected goals.`
              : 'Running thousands of full-season outcomes from live match ratings…'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-0.5 rounded-xl border border-slate-200 bg-slate-100 p-0.5">
            {[1000, 2000, 5000].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => {
                  setIterations(n);
                  runSim(n);
                }}
                className={cn(
                  'rounded-lg px-2.5 py-1.5 font-mono text-[11px] font-bold transition-colors whitespace-nowrap',
                  iterations === n ? 'bg-[#0A1628] text-white' : 'text-slate-600 hover:text-slate-900',
                )}
              >
                {n.toLocaleString()} runs
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => runSim(iterations)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#00C875] px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-[#00B066] disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
            {loading ? 'Simulating…' : 'Re-run'}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-800">
          {error}
        </div>
      )}

      {!data || loading ? (
        <div className="surface-card h-96 animate-pulse rounded-2xl" />
      ) : (
        <>
          <div className="surface-card rounded-2xl p-5">
            <h3 className="text-sm font-bold text-slate-900">Title &amp; Top 4 Qualification Odds</h3>
            <p className="text-xs text-slate-500">Leading 8 clubs ranked by projected final points</p>
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="shortName" stroke="#64748B" fontSize={11} />
                  <YAxis stroke="#64748B" fontSize={11} unit="%" domain={[0, 100]} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="titlePct" name="Title %" fill="#0A1628" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="top4Pct" name="Top 4 %" fill="#00B66A" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="surface-card overflow-x-auto rounded-2xl">
            <table className="w-full min-w-[820px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-[#F8FAFC] font-mono text-[11px] uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Proj</th>
                  <th className="px-3 py-3">Club</th>
                  <th className="px-3 py-3 text-right">Now Pts</th>
                  <th className="px-3 py-3 text-right">Avg Pts</th>
                  <th className="px-3 py-3 text-right">10%–90%</th>
                  <th className="px-3 py-3 text-right">Exp Pos</th>
                  <th className="px-3 py-3 text-right">Title %</th>
                  <th className="px-3 py-3 text-right">Top 4 %</th>
                  <th className="px-3 py-3 text-right">Top 5 %</th>
                  <th className="px-4 py-3 text-right">Releg. %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {data.clubs.map((c, idx) => (
                  <tr
                    key={c.teamId}
                    className={cn(
                      'hover:bg-slate-50',
                      idx < 4 && 'bg-emerald-50/40',
                      idx >= 17 && 'bg-rose-50/50',
                    )}
                  >
                    <td className="px-4 py-2.5 text-slate-500">{idx + 1}</td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2.5 font-sans">
                        <ClubCrest
                          src={c.crestUrl}
                          name={c.teamName}
                          shortName={c.shortName}
                          color={getClubEnergyAccent(c.primaryColor)}
                          size="xs"
                        />
                        <span className="font-bold text-slate-900">{c.teamName}</span>
                        <span className="font-mono text-[10px] text-slate-400">#{c.currentPosition}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right text-slate-600">{c.currentPoints}</td>
                    <td className="px-3 py-2.5 text-right font-extrabold text-[#0A1628]">{c.avgPoints.toFixed(1)}</td>
                    <td className="px-3 py-2.5 text-right text-slate-500">
                      {c.p10Points}–{c.p90Points}
                    </td>
                    <td className="px-3 py-2.5 text-right text-slate-600">{c.expectedPosition.toFixed(1)}</td>
                    <td className={cn('px-3 py-2.5 text-right', c.titlePct >= 5 ? 'font-bold text-emerald-700' : 'text-slate-400')}>
                      {c.titlePct.toFixed(1)}%
                    </td>
                    <td className={cn('px-3 py-2.5 text-right', c.top4Pct >= 10 ? 'font-semibold text-sky-700' : 'text-slate-400')}>
                      {c.top4Pct.toFixed(1)}%
                    </td>
                    <td className={cn('px-3 py-2.5 text-right', c.top5Pct >= 10 ? 'text-slate-700' : 'text-slate-400')}>
                      {c.top5Pct.toFixed(1)}%
                    </td>
                    <td className={cn('px-4 py-2.5 text-right', c.relegationPct >= 10 ? 'font-bold text-rose-600' : 'text-slate-400')}>
                      {c.relegationPct.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

export function EloRankingsTab() {
  const [data, setData] = useState<EloPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .getElo()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load Elo ratings.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const trendSeries = useMemo(() => {
    if (!data) return { topClubs: [] as EloPayload['clubs'], rows: [] as Record<string, number>[] };
    const topClubs = data.clubs.slice(0, 5);
    const mwSet = new Set<number>();
    topClubs.forEach((c) => c.trend.forEach((pt) => mwSet.add(pt.matchweek)));
    const matchweeks = Array.from(mwSet).sort((a, b) => a - b);
    const rows = matchweeks.map((mw) => {
      const row: Record<string, number> = { matchweek: mw };
      topClubs.forEach((c) => {
        const pt = c.trend.find((t) => t.matchweek === mw);
        if (pt) row[c.shortName] = Math.round(pt.elo);
      });
      return row;
    });
    return { topClubs, rows };
  }, [data]);

  if (error) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-800">
        {error}
      </div>
    );
  }

  if (loading || !data) {
    return <div className="surface-card h-96 animate-pulse rounded-2xl" />;
  }

  return (
    <div className="space-y-6">
      <div className="surface-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-slate-900">
            Live Elo Ratings &amp; Power Rankings
          </h2>
          <p className="text-xs text-slate-500">
            Computed sequentially across {data.matchesProcessed} historical and live EPL matches (Base {data.baseElo}, Home +{data.homeBonus}, K={data.kFactor}).
          </p>
        </div>
      </div>

      <div className="surface-card rounded-2xl p-5">
        <h3 className="text-sm font-bold text-slate-900">Top 5 Elo Trajectory (Current Season)</h3>
        <p className="text-xs text-slate-500">Matchweek-by-matchweek rating movement</p>
        <div className="mt-4 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trendSeries.rows}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="matchweek" stroke="#64748B" fontSize={11} />
              <YAxis stroke="#64748B" fontSize={11} domain={['dataMin - 15', 'dataMax + 15']} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              {trendSeries.topClubs.map((c, idx) => (
                <Line
                  key={c.teamId}
                  type="monotone"
                  dataKey={c.shortName}
                  name={c.teamName}
                  stroke={TREND_COLORS[idx % TREND_COLORS.length]}
                  strokeWidth={2.5}
                  dot={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="surface-card overflow-x-auto rounded-2xl">
        <table className="w-full min-w-[700px] text-left text-xs">
          <thead className="border-b border-slate-200 bg-[#F8FAFC] font-mono text-[11px] uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3">Rank</th>
              <th className="px-3 py-3">Club</th>
              <th className="px-3 py-3 text-right">Elo</th>
              <th className="px-3 py-3 text-right">Last 5 Δ</th>
              <th className="px-3 py-3 text-right">Season Peak</th>
              <th className="px-3 py-3 text-right">Table Pos</th>
              <th className="px-4 py-3 text-right">Rank Gap</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
            {data.clubs.map((c) => (
              <tr key={c.teamId} className="hover:bg-slate-50">
                <td className="px-4 py-2.5 text-slate-500">{c.rank}</td>
                <td className="px-3 py-2.5">
                  <div className="flex items-center gap-2.5 font-sans">
                    <ClubCrest
                      src={c.crestUrl}
                      name={c.teamName}
                      shortName={c.shortName}
                      color={getClubEnergyAccent(c.primaryColor)}
                      size="xs"
                    />
                    <span className="font-bold text-slate-900">{c.teamName}</span>
                  </div>
                </td>
                <td className="px-3 py-2.5 text-right font-extrabold text-[#0A1628]">{c.elo.toFixed(0)}</td>
                <td
                  className={cn(
                    'px-3 py-2.5 text-right font-semibold',
                    c.delta5 > 0 ? 'text-emerald-700' : c.delta5 < 0 ? 'text-rose-600' : 'text-slate-400',
                  )}
                >
                  {c.delta5 > 0 ? `+${c.delta5.toFixed(1)}` : c.delta5.toFixed(1)}
                </td>
                <td className="px-3 py-2.5 text-right text-slate-600">{c.peakElo.toFixed(0)}</td>
                <td className="px-3 py-2.5 text-right text-slate-600">#{c.currentPosition}</td>
                <td
                  className={cn(
                    'px-4 py-2.5 text-right font-semibold',
                    c.rankGap > 0 ? 'text-sky-700' : c.rankGap < 0 ? 'text-amber-600' : 'text-slate-400',
                  )}
                >
                  {c.rankGap > 0 ? `+${c.rankGap} underrated` : c.rankGap < 0 ? `${c.rankGap} overrated` : 'Match'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const DEFAULT_WEIGHTS: ModelWeightsInput = {
  dixonColes: 45,
  poisson: 15,
  logistic: 22,
  gradientBoost: 18,
};

const WEIGHT_PRESETS: { label: string; weights: ModelWeightsInput }[] = [
  { label: 'Default Ensemble', weights: DEFAULT_WEIGHTS },
  { label: 'Poisson Heavy', weights: { dixonColes: 55, poisson: 35, logistic: 5, gradientBoost: 5 } },
  { label: 'ML Heavy', weights: { dixonColes: 15, poisson: 5, logistic: 45, gradientBoost: 35 } },
  { label: 'Equal Blend', weights: { dixonColes: 25, poisson: 25, logistic: 25, gradientBoost: 25 } },
];

export function WeightTunerTab() {
  const [weights, setWeights] = useState<ModelWeightsInput>(DEFAULT_WEIGHTS);
  const [result, setResult] = useState<WeightTuneResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const evaluate = (w: ModelWeightsInput) => {
    setLoading(true);
    setError('');
    api
      .tuneWeights(w)
      .then(setResult)
      .catch((err) => setError(err instanceof Error ? err.message : 'Backtest recompute failed.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    evaluate(DEFAULT_WEIGHTS);
  }, []);

  const total = weights.dixonColes + weights.poisson + weights.logistic + weights.gradientBoost || 1;

  const sliders: { key: keyof ModelWeightsInput; label: string; desc: string; color: string }[] = [
    { key: 'dixonColes', label: 'Dixon-Coles Bivariate', desc: 'Low-score correlation + time decay', color: 'accent-[#00A862]' },
    { key: 'poisson', label: 'Independent Poisson', desc: 'Attack/defense rate baseline', color: 'accent-[#0284C7]' },
    { key: 'logistic', label: 'Logistic Regression', desc: 'Softmax L2 over form & venue features', color: 'accent-[#0A1628]' },
    { key: 'gradientBoost', label: 'Gradient-Boosted Stumps', desc: 'Non-linear interaction ensemble', color: 'accent-[#D97706]' },
  ];

  const deltaAcc = result ? (result.accuracy - result.baselineAccuracy) * 100 : 0;
  const deltaLogLoss = result ? result.logLoss - result.baselineLogLoss : 0;
  const deltaBrier = result ? result.brierScore - result.baselineBrier : 0;

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="surface-card space-y-5 rounded-2xl p-6 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-display text-2xl font-extrabold text-slate-900">
              <SlidersHorizontal className="h-5 w-5 text-[#0A1628]" />
              Ensemble Weight Tuner
            </h2>
            <p className="text-xs text-slate-500">
              Blend model families and immediately recompute walk-forward backtest metrics with zero leakage.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setWeights(DEFAULT_WEIGHTS);
              evaluate(DEFAULT_WEIGHTS);
            }}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {WEIGHT_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setWeights(preset.weights);
                evaluate(preset.weights);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-[#0A1628] hover:text-[#0A1628]"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="space-y-4">
          {sliders.map((s) => (
            <div key={s.key} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <div>
                  <span className="font-bold text-slate-900">{s.label}</span>
                  <span className="ml-2 text-slate-500">{s.desc}</span>
                </div>
                <span className="font-mono font-bold tabular-nums text-[#0A1628]">
                  {((weights[s.key] / total) * 100).toFixed(1)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={weights[s.key]}
                onChange={(e) =>
                  setWeights((prev) => ({ ...prev, [s.key]: Number(e.target.value) }))
                }
                className={cn('h-2 w-full cursor-pointer rounded-lg bg-slate-200', s.color)}
              />
            </div>
          ))}
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => evaluate(weights)}
          className="inline-flex items-center gap-2 rounded-xl bg-[#0A1628] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#132C4A] disabled:opacity-50"
        >
          <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
          {loading ? 'Recomputing Backtest…' : 'Recompute Backtest'}
        </button>

        {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
      </div>

      <div className="surface-card space-y-5 rounded-2xl p-6 lg:col-span-5">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Live Out-of-Sample Result</h3>
          <p className="text-xs text-slate-500">
            Compared against the default calibrated ensemble ({result?.samples ?? 0} matches)
          </p>
        </div>

        {!result ? (
          <div className="h-48 animate-pulse rounded-xl bg-slate-100" />
        ) : (
          <div className="space-y-4 font-mono tabular-nums">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="font-sans text-xs font-medium text-slate-500">1X2 Accuracy</p>
              <div className="mt-1 flex items-baseline justify-between">
                <span className="font-display text-4xl font-extrabold text-[#0A1628]">
                  {formatPct(result.accuracy, 2)}
                </span>
                <span className={cn('text-xs font-bold', deltaAcc >= 0 ? 'text-emerald-700' : 'text-rose-600')}>
                  {deltaAcc >= 0 ? `+${deltaAcc.toFixed(2)}` : deltaAcc.toFixed(2)} pts
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="font-sans text-xs font-medium text-slate-500">Log Loss (lower is better)</p>
              <div className="mt-1 flex items-baseline justify-between">
                <span className="font-display text-4xl font-extrabold text-sky-700">
                  {result.logLoss.toFixed(4)}
                </span>
                <span className={cn('text-xs font-bold', deltaLogLoss <= 0 ? 'text-emerald-700' : 'text-rose-600')}>
                  {deltaLogLoss > 0 ? `+${deltaLogLoss.toFixed(4)}` : deltaLogLoss.toFixed(4)}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="font-sans text-xs font-medium text-slate-500">Brier Score (lower is better)</p>
              <div className="mt-1 flex items-baseline justify-between">
                <span className="font-display text-4xl font-extrabold text-slate-900">
                  {result.brierScore.toFixed(4)}
                </span>
                <span className={cn('text-xs font-bold', deltaBrier <= 0 ? 'text-emerald-700' : 'text-rose-600')}>
                  {deltaBrier > 0 ? `+${deltaBrier.toFixed(4)}` : deltaBrier.toFixed(4)}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function WhatIfLabTab({ teams }: { teams: TeamInfo[] }) {
  const sorted = useMemo(() => [...teams].sort((a, b) => a.name.localeCompare(b.name)), [teams]);
  const [homeTeamId, setHomeTeamId] = useState<number>(sorted[0]?.id ?? 1);
  const [awayTeamId, setAwayTeamId] = useState<number>(sorted[1]?.id ?? 2);
  const [neutralVenue, setNeutralVenue] = useState(false);
  const [homeAttackMod, setHomeAttackMod] = useState(0);
  const [awayAttackMod, setAwayAttackMod] = useState(0);
  const [homeDefenseMod, setHomeDefenseMod] = useState(0);
  const [awayDefenseMod, setAwayDefenseMod] = useState(0);
  const [homeRestDays, setHomeRestDays] = useState(6);
  const [awayRestDays, setAwayRestDays] = useState(6);
  const [result, setResult] = useState<WhatIfResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const runScenario = () => {
    if (homeTeamId === awayTeamId) {
      setError('Pick two different clubs to simulate a matchup.');
      return;
    }
    setLoading(true);
    setError('');
    api
      .runWhatIf({
        homeTeamId,
        awayTeamId,
        neutralVenue,
        homeAttackMod,
        awayAttackMod,
        homeDefenseMod,
        awayDefenseMod,
        homeRestDays,
        awayRestDays,
      })
      .then(setResult)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to evaluate scenario.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (sorted.length >= 2) runScenario();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sorted.length]);

  const homeTeam = teams.find((t) => t.id === homeTeamId);
  const awayTeam = teams.find((t) => t.id === awayTeamId);

  const fmtSignedPct = (val: number) => `${val >= 0 ? '+' : ''}${val.toFixed(1)} pts`;

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="surface-card space-y-5 rounded-2xl p-6 lg:col-span-5">
        <div>
          <h2 className="flex items-center gap-2 font-display text-2xl font-extrabold text-slate-900">
            <Sparkles className="h-5 w-5 text-[#0A1628]" />
            What-If Scenario Lab
          </h2>
          <p className="text-xs text-slate-500">
            Test injuries, lineup boosts, neutral venues, and fixture congestion against the live baseline forecast.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1 text-xs font-semibold text-slate-600">
            Home Club
            <select
              value={homeTeamId}
              onChange={(e) => setHomeTeamId(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-bold text-slate-900"
            >
              {sorted.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-600">
            Away Club
            <select
              value={awayTeamId}
              onChange={(e) => setAwayTeamId(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-bold text-slate-900"
            >
              {sorted.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700">
          <input
            type="checkbox"
            checked={neutralVenue}
            onChange={(e) => setNeutralVenue(e.target.checked)}
            className="h-4 w-4 accent-[#0A1628]"
          />
          Neutral venue (remove home-ground advantage)
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
            <p className="text-xs font-bold text-emerald-800">{homeTeam?.shortName ?? 'Home'} Modifiers</p>
            <label className="block space-y-1 text-[11px] text-slate-600">
              <div className="flex justify-between">
                <span>Attack</span>
                <span className="font-mono font-bold text-slate-900">{homeAttackMod > 0 ? `+${homeAttackMod}` : homeAttackMod}%</span>
              </div>
              <input type="range" min={-30} max={30} value={homeAttackMod} onChange={(e) => setHomeAttackMod(Number(e.target.value))} className="w-full accent-[#00A862]" />
            </label>
            <label className="block space-y-1 text-[11px] text-slate-600">
              <div className="flex justify-between">
                <span>Defense</span>
                <span className="font-mono font-bold text-slate-900">{homeDefenseMod > 0 ? `+${homeDefenseMod}` : homeDefenseMod}%</span>
              </div>
              <input type="range" min={-30} max={30} value={homeDefenseMod} onChange={(e) => setHomeDefenseMod(Number(e.target.value))} className="w-full accent-[#00A862]" />
            </label>
            <label className="block space-y-1 text-[11px] text-slate-600">
              <div className="flex justify-between">
                <span>Rest Days</span>
                <span className="font-mono font-bold text-slate-900">{homeRestDays}d</span>
              </div>
              <input type="range" min={2} max={14} value={homeRestDays} onChange={(e) => setHomeRestDays(Number(e.target.value))} className="w-full accent-[#00A862]" />
            </label>
          </div>

          <div className="space-y-3 rounded-xl border border-sky-200 bg-sky-50/50 p-3">
            <p className="text-xs font-bold text-sky-800">{awayTeam?.shortName ?? 'Away'} Modifiers</p>
            <label className="block space-y-1 text-[11px] text-slate-600">
              <div className="flex justify-between">
                <span>Attack</span>
                <span className="font-mono font-bold text-slate-900">{awayAttackMod > 0 ? `+${awayAttackMod}` : awayAttackMod}%</span>
              </div>
              <input type="range" min={-30} max={30} value={awayAttackMod} onChange={(e) => setAwayAttackMod(Number(e.target.value))} className="w-full accent-[#0284C7]" />
            </label>
            <label className="block space-y-1 text-[11px] text-slate-600">
              <div className="flex justify-between">
                <span>Defense</span>
                <span className="font-mono font-bold text-slate-900">{awayDefenseMod > 0 ? `+${awayDefenseMod}` : awayDefenseMod}%</span>
              </div>
              <input type="range" min={-30} max={30} value={awayDefenseMod} onChange={(e) => setAwayDefenseMod(Number(e.target.value))} className="w-full accent-[#0284C7]" />
            </label>
            <label className="block space-y-1 text-[11px] text-slate-600">
              <div className="flex justify-between">
                <span>Rest Days</span>
                <span className="font-mono font-bold text-slate-900">{awayRestDays}d</span>
              </div>
              <input type="range" min={2} max={14} value={awayRestDays} onChange={(e) => setAwayRestDays(Number(e.target.value))} className="w-full accent-[#0284C7]" />
            </label>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={runScenario}
            className="flex-1 rounded-xl bg-[#0A1628] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#132C4A] disabled:opacity-50"
          >
            {loading ? 'Running…' : 'Simulate Scenario'}
          </button>
          <button
            type="button"
            onClick={() => {
              setNeutralVenue(false);
              setHomeAttackMod(0);
              setAwayAttackMod(0);
              setHomeDefenseMod(0);
              setAwayDefenseMod(0);
              setHomeRestDays(6);
              setAwayRestDays(6);
            }}
            className="rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
          >
            Reset
          </button>
        </div>

        {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
      </div>

      <div className="surface-card space-y-6 rounded-2xl p-6 lg:col-span-7">
        {!result ? (
          <div className="h-64 animate-pulse rounded-xl bg-slate-100" />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                {homeTeam && (
                  <ClubCrest src={homeTeam.crestUrl} name={homeTeam.name} shortName={homeTeam.shortName} color={getClubEnergyAccent(homeTeam.primaryColor)} size="md" />
                )}
                <div>
                  <p className="font-display text-2xl font-extrabold text-slate-900">
                    {homeTeam?.shortName} vs {awayTeam?.shortName}
                  </p>
                  <p className="font-mono text-[11px] text-slate-500">
                    {neutralVenue ? 'Neutral Venue' : `${homeTeam?.stadium ?? 'Home Ground'}`} · Most likely {result.adjusted.mostLikelyScore}
                  </p>
                </div>
              </div>
              {awayTeam && (
                <ClubCrest src={awayTeam.crestUrl} name={awayTeam.name} shortName={awayTeam.shortName} color={getClubEnergyAccent(awayTeam.primaryColor)} size="md" />
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              {[
                { label: `${homeTeam?.shortName ?? 'Home'} Win`, base: result.baseline.homeWin, adj: result.adjusted.homeWin, delta: result.deltaHomeWin, color: 'text-emerald-700' },
                { label: 'Draw', base: result.baseline.draw, adj: result.adjusted.draw, delta: result.deltaDraw, color: 'text-amber-600' },
                { label: `${awayTeam?.shortName ?? 'Away'} Win`, base: result.baseline.awayWin, adj: result.adjusted.awayWin, delta: result.deltaAwayWin, color: 'text-sky-700' },
              ].map((m) => (
                <div key={m.label} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-medium text-slate-500">{m.label}</p>
                  <p className={cn('mt-1 font-display text-4xl font-extrabold tabular-nums', m.color)}>
                    {formatPct(m.adj, 1)}
                  </p>
                  <p className="mt-1 font-mono text-[11px] tabular-nums text-slate-500">
                    Base {formatPct(m.base, 1)} ·{' '}
                    <span className={m.delta >= 0 ? 'font-bold text-emerald-700' : 'font-bold text-rose-600'}>
                      {fmtSignedPct(m.delta)}
                    </span>
                  </p>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-700">Adjusted Outcome Distribution</p>
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-200">
                <div className="h-full bg-[#00B66A] transition-all duration-300" style={{ width: `${result.adjusted.homeWin * 100}%` }} />
                <div className="h-full bg-[#EAB308] transition-all duration-300" style={{ width: `${result.adjusted.draw * 100}%` }} />
                <div className="h-full bg-[#0284C7] transition-all duration-300" style={{ width: `${result.adjusted.awayWin * 100}%` }} />
              </div>
              <p className="text-xs font-medium text-slate-500">Baseline</p>
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-200 opacity-70">
                <div className="h-full bg-[#00B66A]" style={{ width: `${result.baseline.homeWin * 100}%` }} />
                <div className="h-full bg-[#EAB308]" style={{ width: `${result.baseline.draw * 100}%` }} />
                <div className="h-full bg-[#0284C7]" style={{ width: `${result.baseline.awayWin * 100}%` }} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 font-mono text-xs tabular-nums sm:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="font-sans text-[11px] text-slate-500">Home xG</p>
                <p className="mt-1 text-lg font-extrabold text-slate-900">{result.adjusted.homeXg.toFixed(2)}</p>
                <p className="text-[10px] text-slate-500">{result.deltaHomeXg >= 0 ? `+${result.deltaHomeXg.toFixed(2)}` : result.deltaHomeXg.toFixed(2)}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="font-sans text-[11px] text-slate-500">Away xG</p>
                <p className="mt-1 text-lg font-extrabold text-slate-900">{result.adjusted.awayXg.toFixed(2)}</p>
                <p className="text-[10px] text-slate-500">{result.deltaAwayXg >= 0 ? `+${result.deltaAwayXg.toFixed(2)}` : result.deltaAwayXg.toFixed(2)}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="font-sans text-[11px] text-slate-500">BTTS Yes</p>
                <p className="mt-1 text-lg font-extrabold text-emerald-700">{formatPct(result.adjusted.bttsYes, 1)}</p>
                <p className="text-[10px] text-slate-500">Base {formatPct(result.baseline.bttsYes, 1)}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="font-sans text-[11px] text-slate-500">Over 2.5</p>
                <p className="mt-1 text-lg font-extrabold text-sky-700">{formatPct(result.adjusted.over25, 1)}</p>
                <p className="text-[10px] text-slate-500">Base {formatPct(result.baseline.over25, 1)}</p>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
