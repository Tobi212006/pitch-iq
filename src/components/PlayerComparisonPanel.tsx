import { useMemo, useState } from 'react';
import { ArrowLeftRight, Trophy } from 'lucide-react';
import {
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import type { StarPlayer } from '../../shared/types';
import { ClubCrest } from './ClubCrest';
import {
  cn,
  getClubEnergyAccent,
  getClubHeroGradient,
  getPlayerInitials,
  safeExternalUrl,
} from '../lib/utils';

interface PlayerComparisonPanelProps {
  players: StarPlayer[];
  initialAId?: number;
  initialBId?: number;
  onInspect: (player: StarPlayer) => void;
}

function ComparePortrait({ player }: { player: StarPlayer }) {
  const [failed, setFailed] = useState(false);
  const photo = safeExternalUrl(player.photoUrl);
  if (!photo || failed) {
    return (
      <div
        className="flex h-16 w-14 shrink-0 items-center justify-center rounded-xl font-display text-lg font-extrabold text-white"
        style={{ background: getClubHeroGradient(player.primaryColor, player.secondaryColor) }}
      >
        {getPlayerInitials(player.name)}
      </div>
    );
  }
  return (
    <div className="h-16 w-14 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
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

function norm(val: number, maxVal: number): number {
  if (maxVal <= 0) return 0;
  return Math.max(5, Math.min(100, Math.round((val / maxVal) * 100)));
}

export function PlayerComparisonPanel({
  players,
  initialAId,
  initialBId,
  onInspect,
}: PlayerComparisonPanelProps) {
  const sorted = useMemo(
    () => [...players].sort((a, b) => b.totalPoints - a.totalPoints),
    [players],
  );

  const [idA, setIdA] = useState<number>(initialAId ?? sorted[0]?.id ?? 0);
  const [idB, setIdB] = useState<number>(
    initialBId && initialBId !== initialAId
      ? initialBId
      : sorted.find((p) => p.id !== (initialAId ?? sorted[0]?.id))?.id ?? sorted[1]?.id ?? 0,
  );
  const [per90, setPer90] = useState(false);

  const playerA = sorted.find((p) => p.id === idA) ?? sorted[0];
  const playerB = sorted.find((p) => p.id === idB) ?? sorted[1] ?? sorted[0];

  if (!playerA || !playerB) return null;

  const accentA = getClubEnergyAccent(playerA.primaryColor, playerA.secondaryColor);
  let accentB = getClubEnergyAccent(playerB.primaryColor, playerB.secondaryColor);
  if (accentA.toLowerCase() === accentB.toLowerCase()) accentB = '#0369A1';

  const calc = (p: StarPlayer, v: number) =>
    per90 ? (v / Math.max(90, p.minutes)) * 90 : v;

  const maxOf = (fn: (p: StarPlayer) => number) =>
    Math.max(0.01, ...sorted.filter((p) => p.minutes >= 270).map(fn));

  const radarData = [
    {
      metric: per90 ? 'G/90' : 'Goals',
      A: norm(calc(playerA, playerA.goals), maxOf((p) => calc(p, p.goals))),
      B: norm(calc(playerB, playerB.goals), maxOf((p) => calc(p, p.goals))),
    },
    {
      metric: per90 ? 'xG/90' : 'xG',
      A: norm(calc(playerA, playerA.expectedGoals), maxOf((p) => calc(p, p.expectedGoals))),
      B: norm(calc(playerB, playerB.expectedGoals), maxOf((p) => calc(p, p.expectedGoals))),
    },
    {
      metric: per90 ? 'A/90' : 'Assists',
      A: norm(calc(playerA, playerA.assists), maxOf((p) => calc(p, p.assists))),
      B: norm(calc(playerB, playerB.assists), maxOf((p) => calc(p, p.assists))),
    },
    {
      metric: per90 ? 'xA/90' : 'xA',
      A: norm(calc(playerA, playerA.expectedAssists), maxOf((p) => calc(p, p.expectedAssists))),
      B: norm(calc(playerB, playerB.expectedAssists), maxOf((p) => calc(p, p.expectedAssists))),
    },
    {
      metric: 'ICT',
      A: norm(playerA.ictIndex, maxOf((p) => p.ictIndex)),
      B: norm(playerB.ictIndex, maxOf((p) => p.ictIndex)),
    },
    {
      metric: 'Form',
      A: norm(playerA.form, maxOf((p) => p.form)),
      B: norm(playerB.form, maxOf((p) => p.form)),
    },
  ];

  const duelRows: { label: string; a: number; b: number; decimals?: number; signed?: boolean }[] = [
    { label: per90 ? 'Goals / 90' : 'Goals', a: calc(playerA, playerA.goals), b: calc(playerB, playerB.goals), decimals: per90 ? 2 : 0 },
    { label: per90 ? 'Expected Goals / 90' : 'Expected Goals (xG)', a: calc(playerA, playerA.expectedGoals), b: calc(playerB, playerB.expectedGoals), decimals: 2 },
    { label: 'G − xG Finishing', a: playerA.xgDelta, b: playerB.xgDelta, decimals: 2, signed: true },
    { label: per90 ? 'Assists / 90' : 'Assists', a: calc(playerA, playerA.assists), b: calc(playerB, playerB.assists), decimals: per90 ? 2 : 0 },
    { label: per90 ? 'Expected Assists / 90' : 'Expected Assists (xA)', a: calc(playerA, playerA.expectedAssists), b: calc(playerB, playerB.expectedAssists), decimals: 2 },
    { label: per90 ? 'Goal Inv. / 90' : 'Goal Contributions', a: calc(playerA, playerA.goalContributions), b: calc(playerB, playerB.goalContributions), decimals: per90 ? 2 : 0 },
    { label: 'Clean Sheets', a: playerA.cleanSheets, b: playerB.cleanSheets, decimals: 0 },
    { label: 'ICT Index', a: playerA.ictIndex, b: playerB.ictIndex, decimals: 1 },
    { label: 'BPS', a: playerA.bps, b: playerB.bps, decimals: 0 },
    { label: 'Current Form', a: playerA.form, b: playerB.form, decimals: 1 },
    { label: per90 ? 'Points / 90' : 'Total Points', a: calc(playerA, playerA.totalPoints), b: calc(playerB, playerB.totalPoints), decimals: per90 ? 2 : 0 },
  ];

  const winsA = duelRows.filter((r) => r.a > r.b + 0.001).length;
  const winsB = duelRows.filter((r) => r.b > r.a + 0.001).length;

  const fmt = (val: number, dec = 0, signed = false) =>
    `${signed && val > 0 ? '+' : ''}${val.toFixed(dec)}`;

  return (
    <div className="space-y-5">
      {/* Dual Picker Bar */}
      <div className="surface-card overflow-hidden rounded-2xl">
        <div
          className="h-1.5 w-full"
          style={{ background: `linear-gradient(90deg, ${accentA} 0%, ${accentA} 50%, ${accentB} 50%, ${accentB} 100%)` }}
        />
        <div className="grid items-center gap-4 p-5 md:grid-cols-11">
          {/* Player A */}
          <div className="flex items-center gap-3 md:col-span-5">
            <button type="button" onClick={() => onInspect(playerA)} className="shrink-0">
              <ComparePortrait player={playerA} />
            </button>
            <div className="min-w-0 flex-1 space-y-1.5">
              <select
                value={playerA.id}
                onChange={(e) => setIdA(Number(e.target.value))}
                aria-label="Select first player"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-[#0A1628] focus:border-[#047857] focus:outline-none"
              >
                {sorted.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.shortName} · {p.position})
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-2 text-[11px] text-slate-600">
                <ClubCrest src={playerA.crestUrl} name={playerA.teamName} shortName={playerA.shortName} color={accentA} size="xs" />
                <span>{playerA.teamName}</span>
                <span className="font-mono text-slate-400">· {playerA.minutes}&apos;</span>
              </div>
            </div>
          </div>

          {/* Swap + Mode */}
          <div className="flex flex-col items-center gap-2 md:col-span-1">
            <button
              type="button"
              onClick={() => {
                setIdA(playerB.id);
                setIdB(playerA.id);
              }}
              title="Swap players"
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0A1628] text-white transition-transform hover:scale-105"
            >
              <ArrowLeftRight className="h-4 w-4 text-[#10B981]" />
            </button>
          </div>

          {/* Player B */}
          <div className="flex flex-row-reverse items-center gap-3 md:col-span-5">
            <button type="button" onClick={() => onInspect(playerB)} className="shrink-0">
              <ComparePortrait player={playerB} />
            </button>
            <div className="min-w-0 flex-1 space-y-1.5">
              <select
                value={playerB.id}
                onChange={(e) => setIdB(Number(e.target.value))}
                aria-label="Select second player"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-[#0A1628] focus:border-[#047857] focus:outline-none"
              >
                {sorted.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.shortName} · {p.position})
                  </option>
                ))}
              </select>
              <div className="flex items-center justify-end gap-2 text-[11px] text-slate-600">
                <span className="font-mono text-slate-400">{playerB.minutes}&apos; ·</span>
                <span>{playerB.teamName}</span>
                <ClubCrest src={playerB.crestUrl} name={playerB.teamName} shortName={playerB.shortName} color={accentB} size="xs" />
              </div>
            </div>
          </div>
        </div>

        {/* Mode Toggle & Scoreboard */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DCE3EC] bg-[#F4F7FB] px-5 py-3">
          <div className="flex items-center gap-2 text-xs font-bold">
            <Trophy className="h-3.5 w-3.5 text-amber-600" />
            <span style={{ color: accentA }}>{playerA.name}</span>
            <span className="rounded bg-[#0A1628] px-2 py-0.5 font-mono text-[11px] text-white">
              {winsA} – {winsB}
            </span>
            <span style={{ color: accentB }}>{playerB.name}</span>
            <span className="font-normal text-slate-500">categories won</span>
          </div>

          <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setPer90(false)}
              className={cn(
                'rounded-md px-3 py-1 transition-colors',
                !per90 ? 'bg-[#0A1628] text-white' : 'text-slate-600 hover:text-[#0A1628]',
              )}
            >
              Season Totals
            </button>
            <button
              type="button"
              onClick={() => setPer90(true)}
              className={cn(
                'rounded-md px-3 py-1 transition-colors',
                per90 ? 'bg-[#047857] text-white' : 'text-slate-600 hover:text-[#0A1628]',
              )}
            >
              Per 90 Mins
            </button>
          </div>
        </div>
      </div>

      {/* Radar + Side-by-Side Stat Bars */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="surface-card rounded-2xl p-5 lg:col-span-5">
          <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Attribute Radar ({per90 ? 'Per 90 Normalized' : 'Season Normalized'})
          </p>
          <div className="mt-2 h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData} outerRadius="72%">
                <PolarGrid stroke="#CBD5E1" />
                <PolarAngleAxis dataKey="metric" tick={{ fill: '#334155', fontSize: 11, fontWeight: 700 }} />
                <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                <Radar name={playerA.name} dataKey="A" stroke={accentA} fill={accentA} fillOpacity={0.22} strokeWidth={2.5} />
                <Radar name={playerB.name} dataKey="B" stroke={accentB} fill={accentB} fillOpacity={0.22} strokeWidth={2.5} />
                <Legend wrapperStyle={{ fontSize: '12px', fontWeight: 600 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0A1628',
                    border: 'none',
                    borderRadius: '8px',
                    color: '#FFFFFF',
                    fontSize: '11px',
                  }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface-card space-y-3 rounded-2xl p-5 lg:col-span-7">
          <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Stat-by-Stat Duel
          </p>
          <div className="space-y-3">
            {duelRows.map((row) => {
              const absA = Math.max(0, row.signed ? row.a + 6 : row.a);
              const absB = Math.max(0, row.signed ? row.b + 6 : row.b);
              const total = Math.max(0.01, absA + absB);
              const pctA = Math.round((absA / total) * 100);
              const aLeads = row.a > row.b + 0.001;
              const bLeads = row.b > row.a + 0.001;
              return (
                <div key={row.label} className="space-y-1">
                  <div className="grid grid-cols-3 items-center text-xs">
                    <span
                      className={cn(
                        'font-mono tabular-nums',
                        aLeads ? 'font-extrabold text-[#0A1628]' : 'font-medium text-slate-500',
                      )}
                    >
                      {fmt(row.a, row.decimals, row.signed)}
                    </span>
                    <span className="text-center font-semibold text-slate-600">{row.label}</span>
                    <span
                      className={cn(
                        'text-right font-mono tabular-nums',
                        bLeads ? 'font-extrabold text-[#0A1628]' : 'font-medium text-slate-500',
                      )}
                    >
                      {fmt(row.b, row.decimals, row.signed)}
                    </span>
                  </div>
                  <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${pctA}%`,
                        backgroundColor: aLeads ? accentA : `${accentA}55`,
                      }}
                    />
                    <div className="w-[2px] shrink-0 bg-white" />
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${100 - pctA}%`,
                        backgroundColor: bLeads ? accentB : `${accentB}55`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
