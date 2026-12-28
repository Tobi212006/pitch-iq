import { useEffect, useMemo, useState } from 'react';
import { Calendar, Search, RotateCcw } from 'lucide-react';
import type { Fixture, TeamInfo } from '../../shared/types';
import { api } from '../lib/api';
import { MatchCard } from '../components/MatchCard';
import { cn } from '../lib/utils';

interface FixturesPageProps {
  teams: TeamInfo[];
  currentMatchweek: number;
  onSelectFixture: (f: Fixture) => void;
}

export function FixturesPage({ teams, currentMatchweek, onSelectFixture }: FixturesPageProps) {
  const [fixtures, setFixtures] = useState<Fixture[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [matchweek, setMatchweek] = useState<number | 'all'>(currentMatchweek);
  const [status, setStatus] = useState<'all' | 'scheduled' | 'live' | 'finished'>('all');
  const [teamId, setTeamId] = useState<number | 'all'>('all');
  const [dateFilter, setDateFilter] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api
      .getFixtures()
      .then((res) => {
        if (active) setFixtures(res.fixtures);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load fixtures.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const matchweeks = useMemo(() => {
    const unique = new Set<number>();
    fixtures.forEach((f) => {
      if (f.matchweek > 0) unique.add(f.matchweek);
    });
    return [...unique].sort((a, b) => a - b);
  }, [fixtures]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return fixtures.filter((f) => {
      if (matchweek !== 'all' && f.matchweek !== matchweek) return false;
      if (status !== 'all' && f.status !== status) return false;
      if (teamId !== 'all' && f.homeTeamId !== teamId && f.awayTeamId !== teamId) return false;
      if (dateFilter && !f.kickoffTime.startsWith(dateFilter)) return false;
      if (
        q &&
        !f.homeTeamName.toLowerCase().includes(q) &&
        !f.awayTeamName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [fixtures, matchweek, status, teamId, dateFilter, search]);

  const resetFilters = () => {
    setMatchweek('all');
    setStatus('all');
    setTeamId('all');
    setDateFilter('');
    setSearch('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#0A1628]">
            Full Season Schedule
          </p>
          <h1 className="mt-1 font-display text-4xl font-extrabold text-slate-900 sm:text-5xl">
            Fixtures &amp; Forecasts
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Complete season schedule with matchweek, status, club, and date filters.
          </p>
        </div>
        <p className="font-mono text-xs font-semibold text-slate-500 tabular-nums">
          Showing {filtered.length} of {fixtures.length} matches
        </p>
      </div>

      {/* Filter Bar */}
      <div className="surface-card grid gap-3 rounded-2xl p-4 lg:grid-cols-12">
        <div className="relative lg:col-span-3">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search club…"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#0A1628] focus:bg-white"
          />
        </div>

        <select
          value={matchweek}
          onChange={(e) => setMatchweek(e.target.value === 'all' ? 'all' : Number(e.target.value))}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 lg:col-span-2"
          aria-label="Filter by matchweek"
        >
          <option value="all">All Matchweeks</option>
          {matchweeks.map((mw) => (
            <option key={mw} value={mw}>
              Matchweek {mw}
            </option>
          ))}
        </select>

        <select
          value={teamId}
          onChange={(e) => setTeamId(e.target.value === 'all' ? 'all' : Number(e.target.value))}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 lg:col-span-2"
          aria-label="Filter by team"
        >
          <option value="all">All Clubs</option>
          {[...teams]
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
        </select>

        <div className="relative lg:col-span-2">
          <Calendar className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            aria-label="Filter by date"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-2 text-xs font-semibold text-slate-900"
          />
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-0.5 lg:col-span-3">
          {[
            { key: 'all', label: 'All' },
            { key: 'scheduled', label: 'Upcoming' },
            { key: 'live', label: 'Live' },
            { key: 'finished', label: 'Done' },
          ].map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => setStatus(s.key as typeof status)}
              className={cn(
                'flex-1 rounded-lg px-2 py-1.5 text-[11px] font-bold transition-colors whitespace-nowrap shrink-0',
                status === s.key
                  ? 'bg-[#0A1628] text-white'
                  : 'text-slate-600 hover:text-slate-900',
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="surface-card h-44 animate-pulse rounded-2xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="surface-card flex flex-col items-center justify-center rounded-2xl py-16 text-center">
          <p className="text-sm font-bold text-slate-900">No fixtures match your current filters.</p>
          <p className="mt-1 text-xs text-slate-500">Try clearing the date, club, or matchweek selector.</p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#0A1628] px-4 py-2 text-xs font-bold text-white hover:bg-[#132C4A]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((fixture, idx) => (
            <MatchCard
              key={fixture.id}
              fixture={fixture}
              index={idx % 12}
              onSelect={onSelectFixture}
            />
          ))}
        </div>
      )}
    </div>
  );
}
