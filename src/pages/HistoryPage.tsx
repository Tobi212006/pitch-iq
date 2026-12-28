import { useEffect, useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { HistoricalPredictionRecord, ModelMetricSummary } from '../../shared/types';
import type { SavedPredictionDoc } from '../lib/firebase';
import { api } from '../lib/api';
import { ClubCrest } from '../components/ClubCrest';
import { cn, formatKickoff, formatPct } from '../lib/utils';

interface HistoryPageProps {
  savedPredictions: SavedPredictionDoc[];
  isSignedIn: boolean;
  onSignIn: () => void;
  onDeleteSaved: (docId: string) => void;
}

export function HistoryPage({
  savedPredictions,
  isSignedIn,
  onSignIn,
  onDeleteSaved,
}: HistoryPageProps) {
  const [tab, setTab] = useState<'ledger' | 'saved'>('ledger');
  const [records, setRecords] = useState<HistoricalPredictionRecord[]>([]);
  const [summary, setSummary] = useState<ModelMetricSummary | null>(null);
  const [filter, setFilter] = useState<'all' | 'correct' | 'incorrect' | 'exact'>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api
      .getHistory()
      .then((res) => {
        if (!active) return;
        setRecords(res.records);
        setSummary(res.summary);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    return records.filter((r) => {
      if (filter === 'correct') return r.correctOutcome;
      if (filter === 'incorrect') return !r.correctOutcome;
      if (filter === 'exact') return r.exactScore;
      return true;
    });
  }, [records, filter]);

  const recentStrip = useMemo(() => records.slice(0, 36).reverse(), [records]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#0A1628]">
            Verified Audit Trail
          </p>
          <h1 className="mt-1 font-display text-4xl font-extrabold text-slate-900 sm:text-5xl">
            Prediction History
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Out-of-sample pre-kickoff forecasts verified against final Premier League scores, plus your cloud-saved picks.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setTab('ledger')}
            className={cn(
              'rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0',
              tab === 'ledger' ? 'bg-[#0A1628] text-white' : 'text-slate-600 hover:text-slate-900',
            )}
          >
            Backtest Ledger ({records.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('saved')}
            className={cn(
              'rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0',
              tab === 'saved' ? 'bg-[#0A1628] text-white' : 'text-slate-600 hover:text-slate-900',
            )}
          >
            Saved Picks ({savedPredictions.length})
          </button>
        </div>
      </div>

      {/* Compact Streak Strip + Mini Summary */}
      {summary && tab === 'ledger' && (
        <div className="surface-card space-y-4 rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-6 font-mono tabular-nums">
              <div>
                <p className="font-sans text-[11px] font-medium text-slate-500">1X2 Accuracy</p>
                <p className="font-display text-3xl font-extrabold text-emerald-700">
                  {formatPct(summary.accuracy)}
                </p>
              </div>
              <div>
                <p className="font-sans text-[11px] font-medium text-slate-500">Exact Score</p>
                <p className="font-display text-3xl font-extrabold text-[#0A1628]">
                  {formatPct(summary.exactScoreRate)}
                </p>
              </div>
              <div>
                <p className="font-sans text-[11px] font-medium text-slate-500">Log Loss</p>
                <p className="font-display text-3xl font-extrabold text-sky-700">
                  {summary.logLoss.toFixed(3)}
                </p>
              </div>
              <div>
                <p className="font-sans text-[11px] font-medium text-slate-500">O/U 2.5 Hit</p>
                <p className="font-display text-3xl font-extrabold text-amber-600">
                  {formatPct(summary.over25Accuracy)}
                </p>
              </div>
            </div>

            <div className="text-[10px] font-mono font-semibold text-slate-500">
              <span className="text-amber-600">Gold = Exact</span> ·{' '}
              <span className="text-emerald-700">Green = Hit</span> ·{' '}
              <span className="text-rose-600">Rose = Miss</span>
            </div>
          </div>

          <div className="flex h-6 w-full items-end gap-1" aria-label="Recent 36 prediction outcomes">
            {recentStrip.map((r) => (
              <div
                key={r.fixtureId}
                title={`MW ${r.matchweek}: ${r.homeShortName} ${r.actualHomeScore}-${r.actualAwayScore} ${r.awayShortName} (Pred ${r.predictedScore})`}
                className={cn(
                  'flex-1 rounded-sm transition-transform hover:scale-y-125',
                  r.exactScore
                    ? 'h-6 bg-amber-400'
                    : r.correctOutcome
                      ? 'h-4.5 bg-[#00C875]'
                      : 'h-3 bg-rose-400',
                )}
              />
            ))}
          </div>
        </div>
      )}

      {tab === 'ledger' ? (
        <div className="space-y-4">
          <div className="flex w-fit flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
            {[
              { id: 'all', label: 'All' },
              { id: 'correct', label: 'Hits' },
              { id: 'incorrect', label: 'Misses' },
              { id: 'exact', label: 'Exact Score' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id as typeof filter)}
                className={cn(
                  'rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0',
                  filter === f.id
                    ? 'bg-[#00C875] text-slate-950'
                    : 'text-slate-600 hover:text-slate-900',
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="surface-card h-72 animate-pulse rounded-2xl" />
          ) : (
            <div className="surface-card overflow-x-auto rounded-2xl">
              <table className="w-full min-w-[820px] text-left text-xs">
                <thead className="border-b border-slate-200 bg-[#F8FAFC] font-mono text-[11px] uppercase text-slate-600">
                  <tr>
                    <th className="px-4 py-3">MW</th>
                    <th className="px-3 py-3">Match</th>
                    <th className="px-3 py-3 text-center">1X2 Prob. Bar</th>
                    <th className="px-3 py-3 text-center">Forecast</th>
                    <th className="px-3 py-3 text-center">Final</th>
                    <th className="px-3 py-3 text-right">Log Loss</th>
                    <th className="px-4 py-3 text-right">Call</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.slice(0, 80).map((r) => (
                    <tr key={r.fixtureId} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono tabular-nums text-slate-500">{r.matchweek}</td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <ClubCrest src={r.homeCrestUrl} name={r.homeTeamName} shortName={r.homeShortName} size="xs" />
                          <span className="font-bold text-slate-900">
                            {r.homeShortName} vs {r.awayShortName}
                          </span>
                          <ClubCrest src={r.awayCrestUrl} name={r.awayTeamName} shortName={r.awayShortName} size="xs" />
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="mx-auto w-36 space-y-1">
                          <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                            <div className="bg-[#00B66A]" style={{ width: `${r.homeWin * 100}%` }} />
                            <div className="bg-[#EAB308]" style={{ width: `${r.draw * 100}%` }} />
                            <div className="bg-[#0284C7]" style={{ width: `${r.awayWin * 100}%` }} />
                          </div>
                          <p className="text-center font-mono text-[10px] tabular-nums text-slate-500">
                            {formatPct(r.homeWin, 0)} / {formatPct(r.draw, 0)} / {formatPct(r.awayWin, 0)}
                          </p>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-center font-mono tabular-nums text-slate-700">
                        {r.predictedScore} <span className="text-slate-400">({r.predictedOutcome})</span>
                      </td>
                      <td className="px-3 py-3 text-center font-mono font-extrabold tabular-nums text-slate-900">
                        {r.actualHomeScore}–{r.actualAwayScore}{' '}
                        <span className="font-normal text-slate-500">({r.actualOutcome})</span>
                      </td>
                      <td
                        className={cn(
                          'px-3 py-3 text-right font-mono font-semibold tabular-nums',
                          r.logLoss < 0.8 ? 'text-emerald-700' : r.logLoss > 1.4 ? 'text-rose-600' : 'text-slate-600',
                        )}
                      >
                        {r.logLoss.toFixed(3)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-[11px] font-bold">
                        {r.exactScore ? (
                          <span className="text-amber-600">EXACT</span>
                        ) : r.correctOutcome ? (
                          <span className="text-emerald-700">HIT</span>
                        ) : (
                          <span className="text-rose-600">MISS</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : !isSignedIn ? (
        <div className="surface-card flex flex-col items-center justify-center rounded-2xl py-16 text-center">
          <h2 className="font-display text-3xl font-bold text-slate-900">Save Pre-Kickoff Picks</h2>
          <p className="mt-1 max-w-sm text-xs text-slate-600">
            Sign in with Google to bookmark match forecasts in your personal PitchIQ cloud ledger.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="mt-5 rounded-xl bg-[#0A1628] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#132C4A]"
          >
            Sign in with Google
          </button>
        </div>
      ) : savedPredictions.length === 0 ? (
        <div className="surface-card rounded-2xl py-14 text-center">
          <p className="text-sm font-bold text-slate-900">No saved predictions yet.</p>
          <p className="mt-1 text-xs text-slate-500">
            Open any fixture from the Match Conveyor or Predictions tab and select Save Pick.
          </p>
        </div>
      ) : (
        <div className="surface-card overflow-x-auto rounded-2xl">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-[#F8FAFC] font-mono text-[11px] uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Match</th>
                <th className="px-3 py-3">Kickoff</th>
                <th className="px-3 py-3 text-center">1X2 Probabilities</th>
                <th className="px-3 py-3 text-center">Saved Pick</th>
                <th className="px-3 py-3">Model</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {savedPredictions.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-bold text-slate-900">
                    {p.homeTeamName} vs {p.awayTeamName}
                  </td>
                  <td className="px-3 py-3 font-mono text-[11px] text-slate-500">
                    {formatKickoff(p.kickoffTime)}
                  </td>
                  <td className="px-3 py-3 text-center font-mono tabular-nums text-slate-700">
                    {formatPct(p.homeWin, 0)} / {formatPct(p.draw, 0)} / {formatPct(p.awayWin, 0)}
                  </td>
                  <td className="px-3 py-3 text-center font-mono font-bold text-emerald-700">
                    {p.predictedScore} ({p.predictedOutcome})
                  </td>
                  <td className="px-3 py-3 font-mono text-[11px] text-slate-500">{p.modelVersion}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onDeleteSaved(p.id)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                      aria-label={`Remove saved prediction for ${p.homeTeamName} vs ${p.awayTeamName}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
