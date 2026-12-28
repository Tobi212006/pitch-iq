import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Pause, Play, Sparkles } from 'lucide-react';
import type { Fixture } from '../../shared/types';
import { ClubCrest } from './ClubCrest';
import { cn, formatKickoff, formatPct, getClubEnergyAccent } from '../lib/utils';

interface MatchConveyorBeltProps {
  fixtures: Fixture[];
  onSelectFixture: (f: Fixture) => void;
}

type FilterMode = 'all' | 'confident' | 'goals' | 'close';

export function MatchConveyorBelt({ fixtures, onSelectFixture }: MatchConveyorBeltProps) {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [playing, setPlaying] = useState(true);
  const [direction, setDirection] = useState<'ltr' | 'rtl'>('ltr');
  const [speed, setSpeed] = useState<'slow' | 'normal' | 'fast'>('normal');
  const [hovered, setHovered] = useState(false);

  const filtered = useMemo(() => {
    const base = fixtures.filter((f) => f.status === 'scheduled' || f.status === 'live');
    const source = base.length > 0 ? base : fixtures;
    if (filter === 'confident') {
      const hi = source.filter(
        (f) => Math.max(f.prediction.homeWin, f.prediction.draw, f.prediction.awayWin) >= 0.52,
      );
      return hi.length >= 4 ? hi : source;
    }
    if (filter === 'goals') {
      const g = source.filter((f) => f.prediction.over25 >= 0.56);
      return g.length >= 4 ? g : source;
    }
    if (filter === 'close') {
      const c = source.filter(
        (f) => Math.abs(f.prediction.homeWin - f.prediction.awayWin) <= 0.16,
      );
      return c.length >= 4 ? c : source;
    }
    return source;
  }, [fixtures, filter]);

  const trackItems = useMemo(() => {
    const cap = filtered.slice(0, 30);
    return [...cap, ...cap];
  }, [filtered]);

  const durationSec = useMemo(() => {
    const count = Math.max(8, filtered.slice(0, 30).length);
    const mult = speed === 'slow' ? 5.2 : speed === 'fast' ? 2.1 : 3.4;
    return Math.round(count * mult);
  }, [filtered, speed]);

  if (fixtures.length === 0) return null;

  return (
    <section className="space-y-3.5">
      {/* Control Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#00C875]/15 text-[#00995A]">
            <Sparkles className="h-3.5 w-3.5" />
          </span>
          <div>
            <h2 className="font-display text-2xl font-bold leading-none text-slate-900 sm:text-3xl">
              Live Match Conveyor
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-600">
              {filtered.length} upcoming fixtures gliding smoothly · hover any card to pause &amp; inspect
            </p>
          </div>
        </div>

        {/* Interactive Filter & Motion Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-0.5 rounded-xl border border-slate-200 bg-white p-0.5 shadow-sm">
            {([
              { id: 'all', label: 'All' },
              { id: 'confident', label: 'High Conf.' },
              { id: 'goals', label: 'O2.5 Goals' },
              { id: 'close', label: 'Close Calls' },
            ] as { id: FilterMode; label: string }[]).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={cn(
                  'rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors whitespace-nowrap shrink-0',
                  filter === tab.id
                    ? 'bg-[#0A1628] text-white'
                    : 'text-slate-600 hover:text-slate-900',
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-0.5 shadow-sm">
            <button
              type="button"
              onClick={() => setDirection('ltr')}
              aria-label="Move matches left to right"
              className={cn(
                'rounded-lg p-1.5 transition-colors',
                direction === 'ltr' ? 'bg-[#0A1628]/10 text-[#0A1628]' : 'text-slate-500 hover:text-slate-900',
              )}
              title="Shift Left → Right"
            >
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setDirection('rtl')}
              aria-label="Move matches right to left"
              className={cn(
                'rounded-lg p-1.5 transition-colors',
                direction === 'rtl' ? 'bg-[#0A1628]/10 text-[#0A1628]' : 'text-slate-500 hover:text-slate-900',
              )}
              title="Shift Right → Left"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setPlaying((v) => !v)}
              aria-label={playing ? 'Pause conveyor' : 'Play conveyor'}
              className="rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-100"
            >
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
            <select
              value={speed}
              onChange={(e) => setSpeed(e.target.value as 'slow' | 'normal' | 'fast')}
              aria-label="Conveyor speed"
              className="rounded bg-transparent px-1.5 py-1 font-mono text-[11px] font-semibold text-slate-700 focus:outline-none"
            >
              <option value="slow">Slow</option>
              <option value="normal">1x</option>
              <option value="fast">Fast</option>
            </select>
          </div>
        </div>
      </div>

      {/* Crisp Daylight Conveyor Stage */}
      <div
        className="conveyor-stage relative overflow-hidden rounded-2xl border border-slate-200/90 bg-gradient-to-b from-[#EDF1F8] to-[#F6F8FC] py-5 shadow-inner"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        {/* Soft left/right studio edge fade masks */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-[#EEF2F7] to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-[#EEF2F7] to-transparent"
        />

        {/* Conveyor Track */}
        <div
          className={cn(
            'flex items-stretch gap-4 px-4',
            direction === 'ltr' ? 'conveyor-track-ltr' : 'conveyor-track-rtl',
            (!playing || hovered) && 'conveyor-paused',
          )}
          style={{ ['--conveyor-duration' as string]: `${durationSec}s` }}
        >
          {trackItems.map((fixture, idx) => {
            const p = fixture.prediction;
            const homeAccent = getClubEnergyAccent(fixture.homeColor);
            const awayAccent = getClubEnergyAccent(fixture.awayColor);
            const favHome = p.predictedOutcome === 'H';
            const favAway = p.predictedOutcome === 'A';
            const favLabel = favHome
              ? `${fixture.homeShortName} ${formatPct(p.homeWin, 0)}`
              : favAway
                ? `${fixture.awayShortName} ${formatPct(p.awayWin, 0)}`
                : `Draw ${formatPct(p.draw, 0)}`;

            return (
              <button
                key={`${fixture.id}-${idx}`}
                type="button"
                onClick={() => onSelectFixture(fixture)}
                className="conveyor-book-card group relative flex w-[258px] shrink-0 flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white p-3.5 text-left shadow-md hover:border-[#0A1628]/50 focus-visible:outline-none"
              >
                {/* Dual-club energy top ribbon */}
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-1.5"
                  style={{
                    background: `linear-gradient(90deg, ${homeAccent} 0%, ${awayAccent} 100%)`,
                  }}
                />

                <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-slate-500">
                  <span className="font-bold text-[#0A1628]">MW {fixture.matchweek}</span>
                  <span className="truncate">{formatKickoff(fixture.kickoffTime)}</span>
                </div>

                {/* Matchup crest + score */}
                <div className="mt-3 flex items-center justify-between gap-2">
                  <div className="flex flex-col items-center gap-1">
                    <ClubCrest
                      src={fixture.homeCrestUrl}
                      name={fixture.homeTeamName}
                      shortName={fixture.homeShortName}
                      color={homeAccent}
                      size="sm"
                    />
                    <span className="font-display text-sm font-bold text-slate-900">
                      {fixture.homeShortName}
                    </span>
                  </div>

                  <div className="flex flex-col items-center">
                    <span className="font-display text-3xl font-extrabold leading-none tabular-nums text-[#0A1628]">
                      {p.mostLikelyScore}
                    </span>
                    <span className="mt-1 font-mono text-[10px] tabular-nums text-slate-500">
                      {p.homeXg.toFixed(1)}–{p.awayXg.toFixed(1)} xG
                    </span>
                  </div>

                  <div className="flex flex-col items-center gap-1">
                    <ClubCrest
                      src={fixture.awayCrestUrl}
                      name={fixture.awayTeamName}
                      shortName={fixture.awayShortName}
                      color={awayAccent}
                      size="sm"
                    />
                    <span className="font-display text-sm font-bold text-slate-900">
                      {fixture.awayShortName}
                    </span>
                  </div>
                </div>

                {/* Compact probability bar */}
                <div className="mt-3 space-y-1.5">
                  <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div className="bg-[#00B66A]" style={{ width: `${p.homeWin * 100}%` }} />
                    <div className="bg-[#EAB308]" style={{ width: `${p.draw * 100}%` }} />
                    <div className="bg-[#0284C7]" style={{ width: `${p.awayWin * 100}%` }} />
                  </div>
                  <div className="flex items-center justify-between font-mono text-[10px] tabular-nums">
                    <span className="font-bold text-slate-900">{favLabel}</span>
                    <span className="text-slate-500">O2.5 {formatPct(p.over25, 0)}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
