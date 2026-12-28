import { useEffect, useState } from 'react';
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
  ReferenceLine,
  ComposedChart,
} from 'recharts';
import type { AnalyticsPayload, TeamInfo } from '../../shared/types';
import { api } from '../lib/api';
import { formatPct, cn } from '../lib/utils';
import {
  EloRankingsTab,
  MonteCarloTab,
  WeightTunerTab,
  WhatIfLabTab,
} from '../components/ForecastingLabTabs';

type AnalyticsTab = 'evaluation' | 'simulator' | 'elo' | 'tuner' | 'whatif';

const ANALYTICS_TABS: { id: AnalyticsTab; label: string }[] = [
  { id: 'evaluation', label: 'Model Evaluation' },
  { id: 'simulator', label: 'Season Simulator' },
  { id: 'elo', label: 'Elo Rankings' },
  { id: 'tuner', label: 'Weight Tuner' },
  { id: 'whatif', label: 'What-If Lab' },
];

const LIGHT_TOOLTIP = {
  backgroundColor: '#FFFFFF',
  borderColor: '#E2E8F0',
  borderRadius: '12px',
  fontSize: '12px',
  color: '#0F172A',
  boxShadow: '0 8px 24px -8px rgba(15,23,42,0.12)',
};

export function AnalyticsPage({ teams = [] }: { teams?: TeamInfo[] }) {
  const [activeTab, setActiveTab] = useState<AnalyticsTab>('evaluation');
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .getAnalytics()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load analytics.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (error) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-800">
        {error}
      </div>
    );
  }

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <div className="pl-royal-banner h-40 animate-pulse rounded-3xl opacity-80" />
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="surface-card h-72 animate-pulse rounded-2xl" />
          <div className="surface-card h-72 animate-pulse rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Vibrant Royal Plum Header Banner */}
      <div className="pl-royal-banner relative overflow-hidden rounded-3xl p-6 sm:p-8">
        <img
          src="/src/assets/images/tactical_pitch_aerial_1798476193458.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover opacity-22 mix-blend-luminosity"
        />
        <div className="absolute inset-0 bg-[#0A1628]/92" />
        <div className="relative space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#7DD3FC]">
                Quantitative Forecasting Lab
              </p>
              <h1 className="mt-1 font-display text-4xl font-extrabold text-white sm:text-5xl">
                Forecasting Lab &amp; Analytics
              </h1>
              <p className="mt-1 max-w-2xl text-sm text-white/85">
                Walk-forward backtesting on {data.evaluatedMatches} matches ({data.trainingMatches} historical), full-season Monte Carlo simulation, live Elo ratings, weight tuning, and what-if testing.
              </p>
            </div>
            <div className="flex flex-wrap gap-5 rounded-2xl border border-white/20 bg-black/20 px-4 py-2.5 font-mono text-xs tabular-nums backdrop-blur-sm">
              <div>
                <p className="text-white/70">Home Adv.</p>
                <p className="text-lg font-extrabold text-[#00E676]">{data.homeAdvantageFactor.toFixed(2)}x</p>
              </div>
              <div>
                <p className="text-white/70">Dixon-Coles ρ</p>
                <p className="text-lg font-extrabold text-[#7DD3FC]">{data.dixonColesRho.toFixed(2)}</p>
              </div>
              <div>
                <p className="text-white/70">Avg H/A Goals</p>
                <p className="text-lg font-extrabold text-white">
                  {data.leagueAvgHomeGoals.toFixed(2)} / {data.leagueAvgAwayGoals.toFixed(2)}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 overflow-x-auto rounded-xl border border-white/20 bg-black/25 p-1 backdrop-blur-sm">
            {ANALYTICS_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={cn(
                  'rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0',
                  activeTab === t.id
                    ? 'bg-[#00E676] text-[#06101E]'
                    : 'text-white/80 hover:bg-white/10 hover:text-white',
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {activeTab === 'simulator' && <MonteCarloTab />}
      {activeTab === 'elo' && <EloRankingsTab />}
      {activeTab === 'tuner' && <WeightTunerTab />}
      {activeTab === 'whatif' && <WhatIfLabTab teams={teams} />}

      {activeTab === 'evaluation' && (
        <div className="space-y-6">
          <div className="surface-card overflow-x-auto rounded-2xl">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-sm font-bold text-slate-900">Out-of-Sample Model Comparison</h2>
              <p className="text-xs text-slate-500">
                Lower Log Loss and Brier Score indicate better-calibrated probability forecasts.
              </p>
            </div>
            <table className="w-full min-w-[740px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-[#F8FAFC] font-mono text-[11px] uppercase text-slate-600">
                <tr>
                  <th className="px-5 py-3">Model</th>
                  <th className="px-3 py-3">Family</th>
                  <th className="px-3 py-3 text-right">Samples</th>
                  <th className="px-3 py-3 text-right">Accuracy</th>
                  <th className="px-3 py-3 text-right">Log Loss</th>
                  <th className="px-3 py-3 text-right">Brier</th>
                  <th className="px-3 py-3 text-right">ECE</th>
                  <th className="px-5 py-3 text-right">O/U 2.5</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {data.models.map((m, i) => (
                  <tr key={m.key} className={i === 0 ? 'bg-emerald-50/60' : 'hover:bg-slate-50'}>
                    <td className="px-5 py-3 font-sans font-bold text-slate-900">{m.name}</td>
                    <td className="px-3 py-3 font-sans capitalize text-slate-500">{m.category}</td>
                    <td className="px-3 py-3 text-right text-slate-500">{m.samples}</td>
                    <td className="px-3 py-3 text-right font-bold text-emerald-700">{formatPct(m.accuracy)}</td>
                    <td className="px-3 py-3 text-right font-semibold text-sky-700">{m.logLoss.toFixed(4)}</td>
                    <td className="px-3 py-3 text-right text-slate-700">{m.brierScore.toFixed(4)}</td>
                    <td className="px-3 py-3 text-right text-slate-500">{m.ece.toFixed(4)}</td>
                    <td className="px-5 py-3 text-right text-slate-700">{formatPct(m.over25Accuracy)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="surface-card rounded-2xl p-5">
              <h2 className="text-sm font-bold text-slate-900">Probability Calibration Curve</h2>
              <p className="text-xs text-slate-500">
                Predicted ensemble confidence vs realized empirical win frequency
              </p>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={data.calibration.map((c) => ({
                      ...c,
                      predPct: Number((c.predictedAvg * 100).toFixed(1)),
                      actualPct: Number((c.actualRate * 100).toFixed(1)),
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="binLabel" stroke="#64748B" fontSize={11} />
                    <YAxis stroke="#64748B" fontSize={11} unit="%" domain={[0, 100]} />
                    <Tooltip contentStyle={LIGHT_TOOLTIP} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="predPct" name="Predicted Avg (%)" fill="#0284C7" radius={[4, 4, 0, 0]} />
                    <Line type="monotone" dataKey="actualPct" name="Actual Rate (%)" stroke="#00A862" strokeWidth={2.5} dot={{ r: 4 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="surface-card rounded-2xl p-5">
              <h2 className="text-sm font-bold text-slate-900">Accuracy by Matchweek</h2>
              <p className="text-xs text-slate-500">Out-of-sample 1X2 hit rate across completed gameweeks</p>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={data.matchweekTrend.map((pt) => ({
                      ...pt,
                      accPct: Number((pt.accuracy * 100).toFixed(1)),
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="matchweek" stroke="#64748B" fontSize={11} />
                    <YAxis stroke="#64748B" fontSize={11} unit="%" domain={[0, 100]} />
                    <ReferenceLine y={50} stroke="#D97706" strokeDasharray="4 4" />
                    <Tooltip contentStyle={LIGHT_TOOLTIP} />
                    <Line type="monotone" dataKey="accPct" name="Accuracy (%)" stroke="#0A1628" strokeWidth={2.5} dot={{ r: 3, fill: '#0A1628' }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="surface-card rounded-2xl p-5">
              <h2 className="text-sm font-bold text-slate-900">Total Goals Distribution vs Poisson Theory</h2>
              <p className="text-xs text-slate-500">Observed EPL matches compared against fitted Poisson expectation</p>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={data.goalDistribution.map((g) => ({
                      ...g,
                      obsPct: Number((g.percentage * 100).toFixed(1)),
                      expPct: Number((g.poissonExpected * 100).toFixed(1)),
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="goals" stroke="#64748B" fontSize={11} />
                    <YAxis stroke="#64748B" fontSize={11} unit="%" />
                    <Tooltip contentStyle={LIGHT_TOOLTIP} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="obsPct" name="Observed (%)" fill="#00B66A" radius={[4, 4, 0, 0]} />
                    <Line type="monotone" dataKey="expPct" name="Poisson Fit (%)" stroke="#D97706" strokeWidth={2.4} dot={{ r: 3 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="surface-card rounded-2xl p-5">
              <h2 className="text-sm font-bold text-slate-900">Top 10 Clubs: Goals Scored vs Model xGF</h2>
              <p className="text-xs text-slate-500">Actual attacking return compared to expected goals created</p>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.topScoringTeams}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="shortName" stroke="#64748B" fontSize={11} />
                    <YAxis stroke="#64748B" fontSize={11} />
                    <Tooltip contentStyle={LIGHT_TOOLTIP} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="gf" name="Goals For" fill="#0A1628" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="xGf" name="Model xGF" fill="#0284C7" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="surface-card overflow-x-auto rounded-2xl p-5 lg:col-span-7">
              <h2 className="text-sm font-bold text-slate-900">Multi-Season Scoring Trends</h2>
              <table className="mt-3 w-full text-left text-xs">
                <thead className="border-b border-slate-200 font-mono text-[11px] text-slate-500">
                  <tr>
                    <th className="py-2">Season</th>
                    <th className="py-2 text-right">Matches</th>
                    <th className="py-2 text-right">Avg Goals</th>
                    <th className="py-2 text-right">Home %</th>
                    <th className="py-2 text-right">Draw %</th>
                    <th className="py-2 text-right">Away %</th>
                    <th className="py-2 text-right">BTTS %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {data.seasonTrends.map((s) => (
                    <tr key={s.season}>
                      <td className="py-2.5 font-sans font-bold text-slate-900">{s.season}</td>
                      <td className="py-2.5 text-right text-slate-500">{s.matches}</td>
                      <td className="py-2.5 text-right font-bold text-emerald-700">{s.avgGoals.toFixed(2)}</td>
                      <td className="py-2.5 text-right text-slate-700">{formatPct(s.homeWinPct, 1)}</td>
                      <td className="py-2.5 text-right text-amber-600">{formatPct(s.drawPct, 1)}</td>
                      <td className="py-2.5 text-right text-sky-700">{formatPct(s.awayWinPct, 1)}</td>
                      <td className="py-2.5 text-right text-slate-700">{formatPct(s.bttsPct, 1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="surface-card rounded-2xl p-5 lg:col-span-5">
              <h2 className="text-sm font-bold text-slate-900">Logistic Regression Feature Weights</h2>
              <p className="text-xs text-slate-500">Relative absolute influence on 1X2 log-odds</p>
              <div className="mt-3 space-y-2.5">
                {data.featureWeights.map((fw) => {
                  const maxW = Math.max(0.1, ...data.featureWeights.map((x) => x.weight));
                  return (
                    <div key={fw.feature} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700">{fw.feature}</span>
                        <span className="font-mono text-[11px] font-bold tabular-nums text-[#0A1628]">
                          {fw.weight.toFixed(2)}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-[#047857]"
                          style={{ width: `${(fw.weight / maxW) * 100}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
