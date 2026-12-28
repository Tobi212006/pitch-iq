import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, RefreshCw, Sparkles, UserCheck } from 'lucide-react';
import type { BootstrapPayload, Fixture, StarPlayersPayload } from '../../shared/types';
import { api } from '../lib/api';
import { MatchCard } from '../components/MatchCard';
import { MatchConveyorBelt } from '../components/MatchConveyorBelt';
import { StarPlayersStrip } from '../components/StarPlayersStrip';
import { ClubCrest } from '../components/ClubCrest';
import { getManagerProfile } from '../lib/managerProfiles';
import { MOTION_EASE } from '../lib/motion';
import { cn, formatPct, getClubEnergyAccent } from '../lib/utils';

const StadiumFootball3D = lazy(() => import('../components/StadiumFootball3D'));

interface DashboardPageProps {
  data: BootstrapPayload;
  isSyncing: boolean;
  onSync: () => void;
  onSelectFixture: (f: Fixture) => void;
  onSelectTeam: (teamId: number) => void;
  onNavigate: (view: string) => void;
}

type HighlightFilter = 'all' | 'confident' | 'goals' | 'close';

export function DashboardPage({
  data,
  isSyncing,
  onSync,
  onSelectFixture,
  onSelectTeam,
  onNavigate,
}: DashboardPageProps) {
  const [highlightFilter, setHighlightFilter] = useState<HighlightFilter>('all');
  const [stars, setStars] = useState<StarPlayersPayload | null>(null);

  useEffect(() => {
    api.getStarPlayers().then(setStars).catch(() => {});
  }, []);

  const { meta, standings, upcomingHighlights, recentResults } = data;
  const featured = upcomingHighlights[0] ?? data.currentMatchweekFixtures[0];
  const topSix = standings.slice(0, 6);

  const filteredHighlights = useMemo(() => {
    const src = upcomingHighlights;
    if (highlightFilter === 'confident') {
      const f = src.filter((m) => Math.max(m.prediction.homeWin, m.prediction.draw, m.prediction.awayWin) >= 0.52);
      return (f.length > 0 ? f : src).slice(0, 4);
    }
    if (highlightFilter === 'goals') {
      const f = src.filter((m) => m.prediction.over25 >= 0.55);
      return (f.length > 0 ? f : src).slice(0, 4);
    }
    if (highlightFilter === 'close') {
      const f = src.filter((m) => Math.abs(m.prediction.homeWin - m.prediction.awayWin) <= 0.16);
      return (f.length > 0 ? f : src).slice(0, 4);
    }
    return src.slice(0, 4);
  }, [upcomingHighlights, highlightFilter]);

  const managerSpotlight = useMemo(() => {
    return standings.slice(0, 6).map((row) => ({
      team: row,
      manager: getManagerProfile(row.teamName),
    }));
  }, [standings]);

  return (
    <div className="space-y-8">
      {/* Vibrant Stadium Midnight Navy-to-Teal Broadcast Hero */}
      <section className="pl-royal-banner relative overflow-hidden rounded-3xl">
        <img
          src="/src/assets/images/hero_stadium_night_1798476191246.jpg"
          alt="Illuminated Premier League stadium"
          className="absolute inset-0 h-full w-full object-cover opacity-32 mix-blend-luminosity"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#091526]/95 via-[#0E2942]/84 to-[#0B4A41]/80"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-[#10B981] via-[#0284C7] to-[#F59E0B]"
        />

        <div className="relative grid items-center gap-8 px-6 py-10 sm:px-10 lg:grid-cols-12 lg:py-12">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: MOTION_EASE }}
            className="space-y-4 lg:col-span-7"
          >
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[#7DD3FC]">
              <span className="font-bold text-[#10B981]">PitchIQ Matchday Live</span>
              <span aria-hidden="true">·</span>
              <span>Season {meta.seasonLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="text-white/90">MW {meta.currentMatchweek}</span>
            </div>

            <h1 className="font-display text-5xl font-extrabold leading-[0.95] tracking-tight text-white sm:text-6xl lg:text-7xl">
              Every Rivalry. <span className="text-[#10B981]">Decoded.</span>
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-white/85 sm:text-base">
              True expected XIs from live minutes and starts, razor-sharp match odds, Golden Boot trackers, and head-to-head tactical battles across all 20 Premier League clubs.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('tactics')}
                className="inline-flex items-center gap-2 rounded-xl bg-[#10B981] px-5 py-3 text-xs font-extrabold text-[#06101E] shadow-lg transition-transform hover:scale-[1.02] hover:bg-[#34D399] whitespace-nowrap shrink-0"
              >
                <Sparkles className="h-3.5 w-3.5" />
                3D Manager Board
              </button>
              <button
                type="button"
                onClick={() => onNavigate('players')}
                className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/12 px-4 py-3 text-xs font-bold text-white backdrop-blur-sm transition-colors hover:bg-white/20 whitespace-nowrap shrink-0"
              >
                Star Players
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={isSyncing}
                onClick={onSync}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-white/90 transition-colors hover:text-white disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <RefreshCw className={cn('h-3.5 w-3.5', isSyncing && 'animate-spin')} />
                {isSyncing ? 'Syncing…' : 'Refresh'}
              </button>
            </div>
          </motion.div>

          {/* 3D Football + Crisp White Featured Match Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.65, delay: 0.08, ease: MOTION_EASE }}
            className="flex flex-col gap-3 lg:col-span-5"
          >
            <div className="hidden h-48 w-full lg:block lg:h-52">
              <Suspense
                fallback={
                  <div className="flex h-full items-center justify-center font-mono text-xs text-white/70">
                    Loading 3D arena…
                  </div>
                }
              >
                <StadiumFootball3D />
              </Suspense>
            </div>

            {featured && (
              <button
                type="button"
                onClick={() => onSelectFixture(featured)}
                className="relative w-full overflow-hidden rounded-2xl bg-white p-4 text-left shadow-xl transition-transform hover:scale-[1.015]"
              >
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-1.5"
                  style={{
                    background: `linear-gradient(90deg, ${getClubEnergyAccent(featured.homeColor)} 0%, ${getClubEnergyAccent(featured.awayColor)} 100%)`,
                  }}
                />
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <span className="font-bold text-[#0A1628]">Headline Forecast</span>
                  <span className="font-semibold text-amber-600">MW {featured.matchweek}</span>
                </div>
                <div className="mt-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <ClubCrest
                      src={featured.homeCrestUrl}
                      name={featured.homeTeamName}
                      shortName={featured.homeShortName}
                      color={getClubEnergyAccent(featured.homeColor)}
                      size="sm"
                    />
                    <span className="font-display text-2xl font-bold text-slate-900">
                      {featured.homeShortName}
                    </span>
                  </div>
                  <span className="font-display text-4xl font-extrabold leading-none tabular-nums text-[#0A1628]">
                    {featured.prediction.mostLikelyScore}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-2xl font-bold text-slate-900">
                      {featured.awayShortName}
                    </span>
                    <ClubCrest
                      src={featured.awayCrestUrl}
                      name={featured.awayTeamName}
                      shortName={featured.awayShortName}
                      color={getClubEnergyAccent(featured.awayColor)}
                      size="sm"
                    />
                  </div>
                </div>
                <div className="mt-2.5 flex h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div className="bg-[#00B66A]" style={{ width: `${featured.prediction.homeWin * 100}%` }} />
                  <div className="bg-[#EAB308]" style={{ width: `${featured.prediction.draw * 100}%` }} />
                  <div className="bg-[#0284C7]" style={{ width: `${featured.prediction.awayWin * 100}%` }} />
                </div>
              </button>
            )}
          </motion.div>
        </div>
      </section>

      {/* Rotating Upcoming Match Conveyor */}
      <MatchConveyorBelt
        fixtures={upcomingHighlights.length >= 6 ? upcomingHighlights : data.currentMatchweekFixtures}
        onSelectFixture={onSelectFixture}
      />

      {/* Live Star Players Spotlight Strip */}
      {stars && (
        <StarPlayersStrip
          stars={stars}
          onViewAll={() => onNavigate('players')}
          onSelectTeam={onSelectTeam}
        />
      )}

      {/* Compact Highlights + Table Pulse & Manager Dugout */}
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
              Quick Match Highlights
            </h2>

            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
              {([
                { id: 'all', label: 'Top Picks' },
                { id: 'confident', label: 'Bankers' },
                { id: 'goals', label: 'Goals O2.5' },
                { id: 'close', label: 'Tight' },
              ] as { id: HighlightFilter; label: string }[]).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setHighlightFilter(t.id)}
                  className={cn(
                    'rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors whitespace-nowrap shrink-0',
                    highlightFilter === t.id
                      ? 'bg-[#0A1628] text-white'
                      : 'text-slate-600 hover:text-slate-900',
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3.5 md:grid-cols-2">
            {filteredHighlights.map((fixture, idx) => (
              <MatchCard
                key={fixture.id}
                fixture={fixture}
                index={idx}
                onSelect={onSelectFixture}
                compact
              />
            ))}
          </div>

          {/* Vibrant Action Launcher Cards */}
          <div className="grid gap-3.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => onNavigate('tactics')}
              className="group relative overflow-hidden rounded-2xl p-5 text-left text-white shadow-lg transition-transform hover:-translate-y-0.5"
              style={{ background: 'linear-gradient(135deg, #065F46 0%, #0B4A41 55%, #115E59 100%)' }}
            >
              <img
                src="/src/assets/images/tactical_pitch_aerial_1798476193458.jpg"
                alt=""
                aria-hidden="true"
                className="absolute inset-0 h-full w-full object-cover opacity-35 transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#064E3B]/90 via-[#064E3B]/45 to-transparent" />
              <div className="relative">
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#6EE7B7]">
                  3D Tactics &amp; Studio
                </p>
                <p className="mt-1 font-display text-2xl font-extrabold text-white">
                  Build-Up, Press &amp; Pass Lab
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="group relative overflow-hidden rounded-2xl p-5 text-left text-white shadow-lg transition-transform hover:-translate-y-0.5"
              style={{ background: 'linear-gradient(135deg, #0A1628 0%, #312E81 55%, #0369A1 100%)' }}
            >
              <img
                src="/src/assets/images/match_centre_pitch_1798476192718.jpg"
                alt=""
                aria-hidden="true"
                className="absolute inset-0 h-full w-full object-cover opacity-30 transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#1E1B4B]/90 via-[#1E1B4B]/45 to-transparent" />
              <div className="relative">
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#7DD3FC]">
                  Lab &amp; Elo Engine
                </p>
                <p className="mt-1 font-display text-2xl font-extrabold text-white">
                  Monte Carlo, Elo &amp; What-If
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* Crisp White Table Pulse + Manager Dugout */}
        <aside className="space-y-4 xl:col-span-4">
          <div className="flex items-end justify-between gap-4">
            <h2 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
              Table Pulse
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('standings')}
              className="text-xs font-bold text-[#0A1628] hover:text-emerald-700 hover:underline whitespace-nowrap"
            >
              Full table
            </button>
          </div>

          <div className="surface-card overflow-hidden rounded-2xl">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-[#F8FAFC] font-mono text-[10px] uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">#</th>
                  <th className="px-2 py-2.5">Club</th>
                  <th className="px-2 py-2.5 text-right">GD</th>
                  <th className="px-2 py-2.5 text-right">xPts</th>
                  <th className="px-3 py-2.5 text-right">Pts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {topSix.map((row) => (
                  <tr
                    key={row.teamId}
                    onClick={() => onSelectTeam(row.teamId)}
                    className="cursor-pointer transition-colors hover:bg-slate-50"
                  >
                    <td
                      className={cn(
                        'px-3 py-2.5 font-mono font-bold tabular-nums',
                        row.position <= 4 ? 'text-emerald-700' : 'text-sky-700',
                      )}
                    >
                      {row.position}
                    </td>
                    <td className="px-2 py-2.5">
                      <div className="flex items-center gap-2">
                        <ClubCrest
                          src={row.crestUrl}
                          name={row.teamName}
                          shortName={row.shortName}
                          color={getClubEnergyAccent(row.primaryColor)}
                          size="xs"
                        />
                        <span className="font-bold text-slate-900">{row.teamName}</span>
                      </div>
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono tabular-nums text-slate-600">
                      {row.gd > 0 ? `+${row.gd}` : row.gd}
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono font-semibold tabular-nums text-sky-700">
                      {row.xPts.toFixed(1)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-sm font-extrabold tabular-nums text-slate-900">
                      {row.points}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Manager Tactical Snapshot */}
          <div className="surface-card rounded-2xl p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <UserCheck className="h-4 w-4 text-[#0A1628]" />
                <h3 className="text-sm font-bold text-slate-900">Manager Dugout</h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('teams')}
                className="text-[11px] font-bold text-[#0A1628] hover:text-emerald-700 hover:underline"
              >
                All 20
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {managerSpotlight.slice(0, 4).map(({ team, manager }) => (
                <button
                  key={team.teamId}
                  type="button"
                  onClick={() => onSelectTeam(team.teamId)}
                  className="flex w-full items-center justify-between gap-2 py-2.5 text-left transition-colors hover:text-[#0A1628]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <ClubCrest
                      src={team.crestUrl}
                      name={team.teamName}
                      shortName={team.shortName}
                      color={getClubEnergyAccent(team.primaryColor)}
                      size="xs"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900">{manager.managerName}</p>
                      <p className="truncate text-[10px] text-slate-500">{manager.styleTag}</p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-md bg-[#0A1628]/8 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#0A1628]">
                    {manager.baseFormation}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>

      {/* Compact Recent Results Strip */}
      <section className="space-y-3">
        <div className="flex items-end justify-between">
          <h2 className="font-display text-2xl font-bold text-slate-900">
            Latest Full-Time Results
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="text-xs font-bold text-[#0A1628] hover:text-emerald-700 hover:underline"
          >
            Prediction ledger
          </button>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {recentResults.slice(0, 4).map((f) => {
            const hit =
              (f.homeScore ?? 0) > (f.awayScore ?? 0)
                ? f.prediction.predictedOutcome === 'H'
                : (f.homeScore ?? 0) < (f.awayScore ?? 0)
                  ? f.prediction.predictedOutcome === 'A'
                  : f.prediction.predictedOutcome === 'D';
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => onSelectFixture(f)}
                className="surface-card relative flex flex-col justify-between overflow-hidden rounded-xl p-3.5 text-left transition-all hover:border-[#0A1628]/35 hover:shadow-md"
              >
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-1"
                  style={{
                    background: `linear-gradient(90deg, ${getClubEnergyAccent(f.homeColor)} 0%, ${getClubEnergyAccent(f.awayColor)} 100%)`,
                  }}
                />
                <div className="flex items-center justify-between font-mono text-[10px]">
                  <span className="text-slate-500">MW {f.matchweek}</span>
                  <span className={hit ? 'font-bold text-emerald-700' : 'font-bold text-rose-600'}>
                    {hit ? 'CALL HIT' : 'UPSET'}
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <ClubCrest
                      src={f.homeCrestUrl}
                      name={f.homeTeamName}
                      shortName={f.homeShortName}
                      color={getClubEnergyAccent(f.homeColor)}
                      size="xs"
                    />
                    <span className="font-display text-base font-bold text-slate-900">
                      {f.homeShortName}
                    </span>
                  </div>
                  <span className="font-display text-2xl font-extrabold tabular-nums text-slate-900">
                    {f.homeScore}–{f.awayScore}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-display text-base font-bold text-slate-900">
                      {f.awayShortName}
                    </span>
                    <ClubCrest
                      src={f.awayCrestUrl}
                      name={f.awayTeamName}
                      shortName={f.awayShortName}
                      color={getClubEnergyAccent(f.awayColor)}
                      size="xs"
                    />
                  </div>
                </div>
                <p className="mt-1.5 font-mono text-[10px] text-slate-500">
                  Pre-match pick: {f.prediction.mostLikelyScore} (
                  {formatPct(
                    Math.max(f.prediction.homeWin, f.prediction.draw, f.prediction.awayWin),
                    0,
                  )}
                  )
                </p>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
