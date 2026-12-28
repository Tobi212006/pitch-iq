import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  Flame,
  GitCompareArrows,
  Search,
  Shield,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import type { StarPlayer, StarPlayersPayload, TeamInfo } from '../../shared/types';
import { api } from '../lib/api';
import { ClubCrest } from '../components/ClubCrest';
import { StarPlayerProfileModal } from '../components/StarPlayerProfileModal';
import { PlayerComparisonPanel } from '../components/PlayerComparisonPanel';
import { TeamOfSeasonBuilder } from '../components/TeamOfSeasonBuilder';
import {
  cn,
  getClubEnergyAccent,
  getClubHeroGradient,
  getPlayerInitials,
  safeExternalUrl,
} from '../lib/utils';

interface StarPlayersPageProps {
  teams: TeamInfo[];
  onSelectTeam: (teamId: number) => void;
  onNotify?: (msg: string) => void;
}

type StudioMode = 'leaderboard' | 'compare' | 'tots';
type BoardTab = 'scorers' | 'assists' | 'form' | 'impact' | 'cleanSheets' | 'all';
type XgFilter = 'all' | 'clinical' | 'unlucky' | 'regular';
type SortKey = 'goals' | 'expectedGoals' | 'xgDelta' | 'assists' | 'expectedAssists' | 'cleanSheets' | 'form' | 'ictIndex' | 'totalPoints';

function StarPortrait({
  player,
  size = 'md',
}: {
  player: StarPlayer;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [failed, setFailed] = useState(false);
  const photo = safeExternalUrl(player.photoUrl);
  const dims =
    size === 'lg' ? 'h-24 w-20 text-2xl' : size === 'sm' ? 'h-10 w-9 text-xs' : 'h-16 w-14 text-lg';

  if (!photo || failed) {
    return (
      <div
        className={cn(
          'flex shrink-0 items-center justify-center rounded-xl font-display font-extrabold text-white shadow-inner',
          dims,
        )}
        style={{ background: getClubHeroGradient(player.primaryColor, player.secondaryColor) }}
      >
        {getPlayerInitials(player.name)}
      </div>
    );
  }

  return (
    <div
      className={cn(
        'shrink-0 overflow-hidden rounded-xl border border-slate-200/80 bg-white/95',
        dims,
      )}
    >
      <img
        src={photo}
        alt={player.name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover object-top"
      />
    </div>
  );
}

export function StarPlayersPage({ teams, onSelectTeam, onNotify }: StarPlayersPageProps) {
  const [data, setData] = useState<StarPlayersPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [mode, setMode] = useState<StudioMode>('leaderboard');
  const [tab, setTab] = useState<BoardTab>('scorers');
  const [posFilter, setPosFilter] = useState<'ALL' | 'GK' | 'DEF' | 'MID' | 'FWD'>('ALL');
  const [teamFilter, setTeamFilter] = useState<number>(0);
  const [xgFilter, setXgFilter] = useState<XgFilter>('all');
  const [per90, setPer90] = useState(false);
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');

  // Interactive modals & cross-tab wiring
  const [activePlayer, setActivePlayer] = useState<StarPlayer | null>(null);
  const [compareAId, setCompareAId] = useState<number | undefined>(undefined);
  const [compareBId, setCompareBId] = useState<number | undefined>(undefined);
  const [queuedTotsPlayer, setQueuedTotsPlayer] = useState<StarPlayer | null>(null);

  useEffect(() => {
    setLoading(true);
    api
      .getStarPlayers()
      .then((res) => {
        setData(res);
        setError('');
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Unable to load star players.');
      })
      .finally(() => setLoading(false));
  }, []);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const per90Val = (p: StarPlayer, raw: number) =>
    per90 ? (raw / Math.max(90, p.minutes)) * 90 : raw;

  const activeList = useMemo(() => {
    if (!data) return [];
    let list: StarPlayer[];
    if (tab === 'scorers') list = [...data.topScorers];
    else if (tab === 'assists') list = [...data.topAssists];
    else if (tab === 'form') list = [...data.topForm];
    else if (tab === 'impact') list = [...data.topImpact];
    else if (tab === 'cleanSheets') list = [...data.topCleanSheets];
    else list = [...data.allPlayers];

    if (posFilter !== 'ALL') list = list.filter((p) => p.position === posFilter);
    if (teamFilter > 0) list = list.filter((p) => p.teamId === teamFilter);
    if (xgFilter === 'clinical') list = list.filter((p) => p.xgDelta >= 0.5 && p.minutes >= 270);
    else if (xgFilter === 'unlucky') list = list.filter((p) => p.xgDelta <= -0.5 && p.minutes >= 270);
    else if (xgFilter === 'regular') list = list.filter((p) => p.minutes >= 450);

    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter(
        (p) => p.name.toLowerCase().includes(q) || p.teamName.toLowerCase().includes(q),
      );
    }

    if (sortKey) {
      list.sort((a, b) => {
        const isRateable =
          sortKey === 'goals' ||
          sortKey === 'expectedGoals' ||
          sortKey === 'assists' ||
          sortKey === 'expectedAssists' ||
          sortKey === 'totalPoints';
        const va = isRateable ? per90Val(a, a[sortKey]) : a[sortKey];
        const vb = isRateable ? per90Val(b, b[sortKey]) : b[sortKey];
        return sortDir === 'desc' ? vb - va : va - vb;
      });
    } else if (per90 && tab === 'scorers') {
      list.sort((a, b) => per90Val(b, b.goals) - per90Val(a, a.goals));
    } else if (per90 && tab === 'assists') {
      list.sort((a, b) => per90Val(b, b.assists) - per90Val(a, a.assists));
    }

    return list;
  }, [data, tab, posFilter, teamFilter, xgFilter, query, sortKey, sortDir, per90]);

  const handleSendToCompare = (player: StarPlayer) => {
    setCompareAId(player.id);
    if (data && compareBId === player.id) {
      setCompareBId(data.allPlayers.find((p) => p.id !== player.id)?.id);
    }
    setMode('compare');
  };

  const handleAddToTots = (player: StarPlayer) => {
    setQueuedTotsPlayer(player);
    setMode('tots');
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="pl-royal-banner h-44 animate-pulse rounded-2xl opacity-80" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="surface-card h-36 animate-pulse rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="surface-card rounded-2xl p-10 text-center">
        <h1 className="font-display text-3xl font-bold text-slate-900">Star Players Unavailable</h1>
        <p className="mt-2 text-sm text-slate-600">{error || 'Live player feed could not be reached.'}</p>
      </div>
    );
  }

  const spotlight = [
    {
      label: 'Golden Boot Race',
      player: data.topScorers[0],
      primary: `${data.topScorers[0]?.goals ?? 0}`,
      sub: `Goals · ${(data.topScorers[0]?.expectedGoals ?? 0).toFixed(1)} xG`,
      icon: Target,
    },
    {
      label: 'Playmaker Leader',
      player: data.topAssists[0],
      primary: `${data.topAssists[0]?.assists ?? 0}`,
      sub: `Assists · ${(data.topAssists[0]?.expectedAssists ?? 0).toFixed(1)} xA`,
      icon: Sparkles,
    },
    {
      label: 'Hottest Form',
      player: data.topForm[0],
      primary: `${(data.topForm[0]?.form ?? 0).toFixed(1)}`,
      sub: `Form · ${data.topForm[0]?.totalPoints ?? 0} total pts`,
      icon: Flame,
    },
    {
      label: 'Clean Sheet Wall',
      player: data.topCleanSheets[0],
      primary: `${data.topCleanSheets[0]?.cleanSheets ?? 0}`,
      sub: `Clean Sheets · ${data.topCleanSheets[0]?.minutes ?? 0}'`,
      icon: Shield,
    },
  ].filter((c) => Boolean(c.player));

  const tabs: { id: BoardTab; label: string; icon: typeof Award }[] = [
    { id: 'scorers', label: 'Top Scorers', icon: Target },
    { id: 'assists', label: 'Playmakers', icon: Sparkles },
    { id: 'form', label: 'Red-Hot Form', icon: Flame },
    { id: 'impact', label: 'ICT Impact', icon: TrendingUp },
    { id: 'cleanSheets', label: 'Clean Sheets', icon: Shield },
    { id: 'all', label: 'All Stars', icon: Award },
  ];

  const SortHeader = ({ label, k }: { label: string; k: SortKey }) => {
    const active = sortKey === k;
    return (
      <th className="px-2 py-3 text-right">
        <button
          type="button"
          onClick={() => toggleSort(k)}
          className={cn(
            'inline-flex items-center gap-0.5 font-mono text-[10px] font-bold uppercase tracking-wider transition-colors hover:text-[#0A1628]',
            active ? 'text-[#047857]' : 'text-slate-600',
          )}
        >
          {label}
          {active && (sortDir === 'desc' ? <ArrowDown className="h-3 w-3" /> : <ArrowUp className="h-3 w-3" />)}
        </button>
      </th>
    );
  };

  return (
    <div className="space-y-6">
      {/* Crisp Pitch Obsidian Editorial Header — zero purple/neon blobs */}
      <section className="pl-royal-banner relative overflow-hidden rounded-2xl border-l-4 border-l-[#10B981] px-6 py-7 sm:px-8">
        <div className="relative flex flex-wrap items-end justify-between gap-5">
          <div className="space-y-1.5">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#10B981]">
              Premier League {data.seasonLabel} · GW {data.currentMatchweek} Scouting Desk
            </p>
            <h1 className="font-display text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
              Who Rules the Pitch This Season?
            </h1>
            <p className="max-w-2xl text-sm text-white/80">
              Golden Boot killers, midfield generals, and the walls keeping clean sheets. Inspect percentile radars, duel any two stars, or lock in your true-role {data.seasonLabel} Best XI.
            </p>
          </div>

          {/* Primary Studio Mode Switcher */}
          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-white/15 bg-white/10 p-1">
            {[
              { id: 'leaderboard' as StudioMode, label: 'Leaderboard', icon: Award },
              { id: 'compare' as StudioMode, label: 'Compare Players', icon: GitCompareArrows },
              { id: 'tots' as StudioMode, label: 'Team of the Season XI', icon: Trophy },
            ].map((m) => {
              const Icon = m.icon;
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0',
                    active ? 'bg-[#10B981] text-[#06101E]' : 'text-white/85 hover:bg-white/10 hover:text-white',
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {mode === 'compare' && (
        <PlayerComparisonPanel
          players={data.allPlayers}
          initialAId={compareAId}
          initialBId={compareBId}
          onInspect={(p) => setActivePlayer(p)}
        />
      )}

      {mode === 'tots' && (
        <TeamOfSeasonBuilder
          players={data.allPlayers}
          seasonLabel={data.seasonLabel}
          queuedPlayer={queuedTotsPlayer}
          onConsumeQueuedPlayer={() => setQueuedTotsPlayer(null)}
          onNotify={onNotify}
        />
      )}

      {mode === 'leaderboard' && (
        <>
          {/* Top 4 Clickable Club-Color Leader Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {spotlight.map(({ label, player, primary, sub, icon: Icon }) => (
              <button
                key={label}
                type="button"
                onClick={() => setActivePlayer(player)}
                className="group relative flex flex-col justify-between overflow-hidden rounded-2xl p-5 text-left text-white shadow-md transition-transform hover:-translate-y-0.5"
                style={{ background: getClubHeroGradient(player.primaryColor, player.secondaryColor) }}
              >
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-white/90">
                  <span className="inline-flex items-center gap-1.5">
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </span>
                  <span className="rounded bg-black/25 px-1.5 py-0.5 font-mono text-[10px]">
                    {player.position}
                  </span>
                </div>

                <div className="mt-4 flex items-center gap-3.5">
                  <StarPortrait player={player} size="lg" />
                  <div className="min-w-0">
                    <p className="truncate font-display text-2xl font-extrabold leading-tight text-white">
                      {player.name}
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-white/85">{player.teamName}</p>
                    <div className="mt-2 flex items-baseline gap-2">
                      <span className="font-display text-4xl font-extrabold leading-none tabular-nums text-white">
                        {primary}
                      </span>
                      <span className="font-mono text-[11px] text-white/85">{sub}</span>
                    </div>
                  </div>
                </div>
                <p className="mt-3 font-mono text-[10px] font-semibold uppercase tracking-wider text-white/75 group-hover:text-white">
                  View Radar Dossier →
                </p>
              </button>
            ))}
          </div>

          {/* Category Tabs + Per-90 + xG Overperformance Filters */}
          <div className="surface-card space-y-4 rounded-2xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {tabs.map((t) => {
                  const Icon = t.icon;
                  const active = tab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setTab(t.id);
                        setSortKey(null);
                      }}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0',
                        active
                          ? 'bg-[#0A1628] text-white'
                          : 'bg-[#EEF2F7] text-slate-700 hover:bg-[#E2E8F0]',
                      )}
                    >
                      <Icon className={cn('h-3.5 w-3.5', active && 'text-[#10B981]')} />
                      {t.label}
                    </button>
                  );
                })}
              </div>

              {/* Per-90 Toggle */}
              <div className="inline-flex rounded-lg border border-slate-200 bg-[#EEF2F7] p-0.5 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setPer90(false)}
                  className={cn(
                    'rounded-md px-3 py-1 transition-colors',
                    !per90 ? 'bg-white text-[#0A1628] shadow-sm' : 'text-slate-500 hover:text-[#0A1628]',
                  )}
                >
                  Totals
                </button>
                <button
                  type="button"
                  onClick={() => setPer90(true)}
                  className={cn(
                    'rounded-md px-3 py-1 transition-colors',
                    per90 ? 'bg-[#047857] text-white shadow-sm' : 'text-slate-500 hover:text-[#0A1628]',
                  )}
                >
                  Per 90
                </button>
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-12">
              <div className="relative md:col-span-4">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search player or club…"
                  className="w-full rounded-lg border border-slate-200 bg-[#F4F7FB] py-2 pl-9 pr-3 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#047857] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1 md:col-span-3">
                {(['ALL', 'FWD', 'MID', 'DEF', 'GK'] as const).map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => setPosFilter(pos)}
                    className={cn(
                      'flex-1 rounded-lg py-2 text-xs font-bold transition-colors',
                      posFilter === pos
                        ? 'bg-[#047857] text-white'
                        : 'bg-[#EEF2F7] text-slate-600 hover:bg-[#E2E8F0]',
                    )}
                  >
                    {pos}
                  </button>
                ))}
              </div>

              <div className="md:col-span-3">
                <select
                  value={xgFilter}
                  onChange={(e) => setXgFilter(e.target.value as XgFilter)}
                  aria-label="Filter by finishing performance"
                  className="w-full rounded-lg border border-slate-200 bg-[#F4F7FB] px-3 py-2 text-xs font-semibold text-slate-900 focus:border-[#047857] focus:outline-none"
                >
                  <option value="all">Finishing: All Players</option>
                  <option value="clinical">Clinical (G−xG ≥ +0.5)</option>
                  <option value="unlucky">Due Goals (G−xG ≤ −0.5)</option>
                  <option value="regular">Regular Starters (450+ min)</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <select
                  value={teamFilter}
                  onChange={(e) => setTeamFilter(Number(e.target.value))}
                  aria-label="Filter by club"
                  className="w-full rounded-lg border border-slate-200 bg-[#F4F7FB] px-3 py-2 text-xs font-semibold text-slate-900 focus:border-[#047857] focus:outline-none"
                >
                  <option value={0}>All Clubs</option>
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Crisp Editorial Leaderboard Table */}
          <div className="surface-card overflow-hidden rounded-2xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#DCE3EC] bg-[#F4F7FB] font-mono text-[10px] uppercase tracking-wider text-slate-600">
                  <tr>
                    <th className="px-4 py-3">#</th>
                    <th className="px-3 py-3">Player (click for radar)</th>
                    <th className="px-2 py-3">Pos</th>
                    <th className="px-2 py-3 text-right">Min</th>
                    <SortHeader label={per90 ? 'G/90' : 'G'} k="goals" />
                    <SortHeader label={per90 ? 'xG/90' : 'xG'} k="expectedGoals" />
                    <SortHeader label="G−xG" k="xgDelta" />
                    <SortHeader label={per90 ? 'A/90' : 'A'} k="assists" />
                    <SortHeader label={per90 ? 'xA/90' : 'xA'} k="expectedAssists" />
                    <SortHeader label="CS" k="cleanSheets" />
                    <SortHeader label="Form" k="form" />
                    <SortHeader label="ICT" k="ictIndex" />
                    <SortHeader label={per90 ? 'Pts/90' : 'Pts'} k="totalPoints" />
                    <th className="px-3 py-3 text-right">Duel</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeList.length === 0 ? (
                    <tr>
                      <td colSpan={14} className="px-4 py-10 text-center text-sm text-slate-500">
                        No players match your current filters.
                      </td>
                    </tr>
                  ) : (
                    activeList.map((p, idx) => {
                      const accent = getClubEnergyAccent(p.primaryColor, p.secondaryColor);
                      return (
                        <tr
                          key={p.id}
                          onClick={() => setActivePlayer(p)}
                          className="cursor-pointer transition-colors hover:bg-[#EEF2F7]/80"
                        >
                          <td className="px-4 py-3 font-mono font-bold tabular-nums text-slate-500">
                            <span
                              className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[11px] font-bold"
                              style={
                                idx < 3
                                  ? { backgroundColor: `${accent}18`, color: accent }
                                  : undefined
                              }
                            >
                              {idx + 1}
                            </span>
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex items-center gap-3">
                              <StarPortrait player={p} size="sm" />
                              <div className="min-w-0">
                                <p className="font-bold text-[#0A1628]">{p.name}</p>
                                <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                                  <ClubCrest
                                    src={p.crestUrl}
                                    name={p.teamName}
                                    shortName={p.shortName}
                                    color={accent}
                                    size="xs"
                                  />
                                  <span>{p.teamName}</span>
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-2 py-3">
                            <span
                              className="rounded px-1.5 py-0.5 font-mono text-[10px] font-bold"
                              style={{ backgroundColor: `${accent}16`, color: accent }}
                            >
                              {p.position}
                            </span>
                          </td>
                          <td className="px-2 py-3 text-right font-mono tabular-nums text-slate-600">
                            {p.minutes}
                          </td>
                          <td className="px-2 py-3 text-right font-mono font-bold tabular-nums text-[#0A1628]">
                            {per90 ? per90Val(p, p.goals).toFixed(2) : p.goals}
                          </td>
                          <td className="px-2 py-3 text-right font-mono tabular-nums text-slate-500">
                            {per90 ? per90Val(p, p.expectedGoals).toFixed(2) : p.expectedGoals.toFixed(1)}
                          </td>
                          <td
                            className={cn(
                              'px-2 py-3 text-right font-mono font-semibold tabular-nums',
                              p.xgDelta >= 0.4
                                ? 'text-emerald-700'
                                : p.xgDelta <= -0.4
                                  ? 'text-rose-600'
                                  : 'text-slate-500',
                            )}
                          >
                            {p.xgDelta > 0 ? `+${p.xgDelta.toFixed(1)}` : p.xgDelta.toFixed(1)}
                          </td>
                          <td className="px-2 py-3 text-right font-mono font-bold tabular-nums text-[#0A1628]">
                            {per90 ? per90Val(p, p.assists).toFixed(2) : p.assists}
                          </td>
                          <td className="px-2 py-3 text-right font-mono tabular-nums text-slate-500">
                            {per90 ? per90Val(p, p.expectedAssists).toFixed(2) : p.expectedAssists.toFixed(1)}
                          </td>
                          <td className="px-2 py-3 text-right font-mono tabular-nums text-slate-700">
                            {p.cleanSheets}
                          </td>
                          <td className="px-2 py-3 text-right font-mono font-bold tabular-nums text-[#047857]">
                            {p.form.toFixed(1)}
                          </td>
                          <td className="px-2 py-3 text-right font-mono tabular-nums text-sky-700">
                            {p.ictIndex.toFixed(1)}
                          </td>
                          <td className="px-2 py-3 text-right font-mono text-sm font-extrabold tabular-nums text-[#0A1628]">
                            {per90 ? per90Val(p, p.totalPoints).toFixed(1) : p.totalPoints}
                          </td>
                          <td className="px-3 py-3 text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSendToCompare(p);
                              }}
                              title={`Compare ${p.name}`}
                              className="rounded-md border border-slate-200 bg-white px-2 py-1 font-mono text-[10px] font-bold text-slate-600 hover:border-[#047857] hover:bg-emerald-50 hover:text-[#047857]"
                            >
                              VS
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Clickable Player Scouting Dossier Modal */}
      <StarPlayerProfileModal
        player={activePlayer}
        pool={data.allPlayers}
        onClose={() => setActivePlayer(null)}
        onCompare={handleSendToCompare}
        onAddToTots={handleAddToTots}
        onOpenTeam={onSelectTeam}
      />
    </div>
  );
}
