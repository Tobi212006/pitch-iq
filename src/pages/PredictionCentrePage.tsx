import { useEffect, useMemo, useState } from 'react';
import type { Fixture } from '../../shared/types';
import { api } from '../lib/api';
import { MatchCard } from '../components/MatchCard';
import { cn } from '../lib/utils';

interface PredictionCentrePageProps {
  onSelectFixture: (f: Fixture) => void;
}

type SortKey = 'kickoff' | 'confidence' | 'xg' | 'btts';

export function PredictionCentrePage({ onSelectFixture }: PredictionCentrePageProps) {
  const [fixtures, setFixtures] = useState<Fixture[]>([]);
  const [sortBy, setSortBy] = useState<SortKey>('kickoff');
  const [confidenceFilter, setConfidenceFilter] = useState<'all' | 'High' | 'Medium' | 'Low'>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api
      .getFixtures({ status: 'scheduled' })
      .then((res) => {
        if (active) setFixtures(res.fixtures);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const displayed = useMemo(() => {
    const filtered = fixtures.filter((f) =>
      confidenceFilter === 'all' ? true : f.prediction.confidence === confidenceFilter,
    );
    const copy = [...filtered];
    if (sortBy === 'confidence') {
      copy.sort((a, b) => b.prediction.confidenceScore - a.prediction.confidenceScore);
    } else if (sortBy === 'xg') {
      copy.sort(
        (a, b) =>
          b.prediction.homeXg + b.prediction.awayXg - (a.prediction.homeXg + a.prediction.awayXg),
      );
    } else if (sortBy === 'btts') {
      copy.sort((a, b) => b.prediction.bttsYes - a.prediction.bttsYes);
    } else {
      copy.sort((a, b) => a.kickoffTime.localeCompare(b.kickoffTime));
    }
    return copy.slice(0, 30);
  }, [fixtures, sortBy, confidenceFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#0A1628]">
            Dixon-Coles &amp; ML Ensemble
          </p>
          <h1 className="mt-1 font-display text-4xl font-extrabold text-slate-900 sm:text-5xl">
            Match Prediction Centre
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Calibrated 1X2 probabilities, exact score predictions, BTTS, and Over/Under 2.5 projections for upcoming matches.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
            {(['all', 'High', 'Medium', 'Low'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setConfidenceFilter(c)}
                className={cn(
                  'rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors whitespace-nowrap shrink-0',
                  confidenceFilter === c
                    ? 'bg-[#0A1628] text-white'
                    : 'text-slate-600 hover:text-slate-900',
                )}
              >
                {c === 'all' ? 'All tiers' : c}
              </button>
            ))}
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 shadow-sm"
            aria-label="Sort predictions"
          >
            <option value="kickoff">Sort by kickoff</option>
            <option value="confidence">Sort by confidence</option>
            <option value="xg">Sort by total xG</option>
            <option value="btts">Sort by BTTS likelihood</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="surface-card h-44 animate-pulse rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {displayed.map((f, idx) => (
            <MatchCard key={f.id} fixture={f} index={idx % 12} onSelect={onSelectFixture} />
          ))}
        </div>
      )}
    </div>
  );
}
