import { useEffect, useMemo, useState } from 'react';
import { Shield, Swords, Users } from 'lucide-react';
import type { TeamInfo, TeamTacticalReport } from '../../shared/types';
import { api } from '../lib/api';
import { ClubCrest } from './ClubCrest';
import { getClubEnergyAccent } from '../lib/utils';

interface HeadToHeadLineupBoardProps {
  homeTeam: TeamInfo;
  awayTeam: TeamInfo;
  compact?: boolean;
}

type FormationKey = '4-3-3' | '4-2-3-1' | '3-5-2' | '4-4-2';

// Exact pitch coordinates aligned 1-to-1 with server/playerRoleAtlas.ts slot order:
// GK → Backline (LB, CB, CB, RB) → Midfield → Attack (LW, ST, RW)
const HOME_COORDS: Record<FormationKey, { x: number; y: number }[]> = {
  '4-3-3': [
    { x: 5.5, y: 50 }, // GK
    { x: 16, y: 15 },  // LB
    { x: 14, y: 37 },  // CB
    { x: 14, y: 63 },  // CB
    { x: 16, y: 85 },  // RB
    { x: 26, y: 50 },  // DM
    { x: 31, y: 28 },  // CM
    { x: 31, y: 72 },  // AM
    { x: 42, y: 18 },  // LW
    { x: 45, y: 50 },  // ST
    { x: 42, y: 82 },  // RW
  ],
  '4-2-3-1': [
    { x: 5.5, y: 50 }, // GK
    { x: 15.5, y: 15 }, // LB
    { x: 13.5, y: 37 }, // CB
    { x: 13.5, y: 63 }, // CB
    { x: 15.5, y: 85 }, // RB
    { x: 25, y: 37 },  // DM
    { x: 25, y: 63 },  // CM
    { x: 36, y: 17 },  // LW
    { x: 35, y: 50 },  // AM
    { x: 36, y: 83 },  // RW
    { x: 45, y: 50 },  // ST
  ],
  '3-5-2': [
    { x: 5.5, y: 50 }, // GK
    { x: 14, y: 26 },  // CB
    { x: 12.5, y: 50 }, // CB
    { x: 14, y: 74 },  // CB
    { x: 28, y: 13 },  // LB/LWB
    { x: 28, y: 34 },  // CM
    { x: 25, y: 50 },  // DM
    { x: 28, y: 66 },  // AM
    { x: 28, y: 87 },  // RB/RWB
    { x: 44, y: 38 },  // ST
    { x: 44, y: 62 },  // ST
  ],
  '4-4-2': [
    { x: 5.5, y: 50 }, // GK
    { x: 15.5, y: 15 }, // LB
    { x: 13.5, y: 37 }, // CB
    { x: 13.5, y: 63 }, // CB
    { x: 15.5, y: 85 }, // RB
    { x: 30, y: 15 },  // LW/LM
    { x: 28, y: 38 },  // DM/CM
    { x: 28, y: 62 },  // CM
    { x: 30, y: 85 },  // RW/RM
    { x: 44, y: 38 },  // ST
    { x: 44, y: 62 },  // ST
  ],
};

function shortSurname(name: string): string {
  const parts = name.trim().split(' ');
  const last = parts[parts.length - 1] ?? name;
  return last.length > 10 ? `${last.slice(0, 9)}…` : last;
}

export function HeadToHeadLineupBoard({
  homeTeam,
  awayTeam,
  compact = false,
}: HeadToHeadLineupBoardProps) {
  const [homeReport, setHomeReport] = useState<TeamTacticalReport | null>(null);
  const [awayReport, setAwayReport] = useState<TeamTacticalReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedInfo, setSelectedInfo] = useState<{
    team: string;
    name: string;
    role: string;
    stats: string;
    accent: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setSelectedInfo(null);
    Promise.all([api.getTeamTactics(homeTeam.id), api.getTeamTactics(awayTeam.id)])
      .then(([hr, ar]) => {
        if (active) {
          setHomeReport(hr);
          setAwayReport(ar);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [homeTeam.id, awayTeam.id]);

  const homeAccent = getClubEnergyAccent(homeTeam.primaryColor, homeTeam.secondaryColor);
  let awayAccent = getClubEnergyAccent(awayTeam.primaryColor, awayTeam.secondaryColor);
  if (homeAccent.toLowerCase() === awayAccent.toLowerCase()) awayAccent = '#0284C7';

  const homeCoords = HOME_COORDS[homeReport?.defaultFormation ?? homeTeam.defaultFormation] ?? HOME_COORDS['4-3-3'];
  const awayCoords = useMemo(() => {
    const base = HOME_COORDS[awayReport?.defaultFormation ?? awayTeam.defaultFormation] ?? HOME_COORDS['4-3-3'];
    // Mirror horizontally and vertically so Away's LB faces Home's RW on the exact same flank!
    return base.map((c) => ({ x: 100 - c.x, y: 100 - c.y }));
  }, [awayReport?.defaultFormation, awayTeam.defaultFormation]);

  const totals = useMemo(() => {
    const sum = (rep: TeamTacticalReport | null) => {
      if (!rep) return { mins: 0, goals: 0, xg: 0, assists: 0, cs: 0 };
      return rep.playerProfiles.reduce(
        (acc, p) => ({
          mins: acc.mins + p.minutes,
          goals: acc.goals + p.goals,
          xg: acc.xg + p.expectedGoals,
          assists: acc.assists + p.assists,
          cs: acc.cs + p.cleanSheets,
        }),
        { mins: 0, goals: 0, xg: 0, assists: 0, cs: 0 },
      );
    };
    return { home: sum(homeReport), away: sum(awayReport) };
  }, [homeReport, awayReport]);

  const battles = useMemo(() => {
    if (!homeReport || !awayReport) return [];
    const findRole = (rep: TeamTacticalReport, roles: string[]) =>
      roles.map((r) => rep.playerProfiles.find((p) => p.slotRole === r)).find(Boolean) ??
      rep.playerProfiles[0];

    const homeRw = findRole(homeReport, ['RW', 'AM', 'LW']);
    const awayLb = findRole(awayReport, ['LB', 'CB']);
    const homeSt = findRole(homeReport, ['ST', 'LW']);
    const awayCb = findRole(awayReport, ['CB']);
    const awaySt = findRole(awayReport, ['ST', 'RW']);
    const homeCb = findRole(homeReport, ['CB']);
    const homeMid = findRole(homeReport, ['AM', 'CM', 'DM']);
    const awayMid = findRole(awayReport, ['DM', 'CM', 'AM']);

    return [
      { label: `${homeTeam.shortName} Flank vs ${awayTeam.shortName}`, a: homeRw, b: awayLb },
      { label: 'Box Duel (ST vs CB)', a: homeSt, b: awayCb },
      { label: 'Counter Threat (CB vs ST)', a: homeCb, b: awaySt },
      { label: 'Midfield Engine', a: homeMid, b: awayMid },
    ].filter((x) => x.a && x.b);
  }, [homeReport, awayReport, homeTeam.shortName, awayTeam.shortName]);

  if (loading || !homeReport || !awayReport) {
    return (
      <div className="surface-card flex h-72 items-center justify-center rounded-2xl text-xs font-semibold text-slate-500">
        Loading expected starting XIs for {homeTeam.name} vs {awayTeam.name}…
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <span className="inline-flex items-center gap-2 font-bold text-slate-900">
            <ClubCrest src={homeTeam.crestUrl} name={homeTeam.name} shortName={homeTeam.shortName} color={homeAccent} size="xs" />
            {homeTeam.name} ({homeReport.defaultFormation})
          </span>
          <span className="font-mono text-[11px] font-bold text-slate-400">VS</span>
          <span className="inline-flex items-center gap-2 font-bold text-slate-900">
            <ClubCrest src={awayTeam.crestUrl} name={awayTeam.name} shortName={awayTeam.shortName} color={awayAccent} size="xs" />
            {awayTeam.name} ({awayReport.defaultFormation})
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-[10px] font-bold uppercase text-slate-600">
          <Users className="h-3 w-3 text-emerald-700" />
          Expected XI by Season Minutes &amp; Fit Roles
        </span>
      </div>

      {/* Straight Crisp 11v11 Matchup Pitch */}
      <div className="relative overflow-hidden rounded-2xl border-2 border-white bg-[#0C5E3C] shadow-xl ring-1 ring-slate-300">
        <div className={compact ? 'relative aspect-[16/9] w-full' : 'relative aspect-[105/64] w-full min-h-[340px]'}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full">
            {[0, 10, 20, 30, 40, 50, 60, 70, 80, 90].map((x, idx) => (
              <rect key={x} x={x} y={0} width={10} height={100} fill={idx % 2 === 0 ? '#11744A' : '#0D633F'} />
            ))}
            <g fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="0.46">
              <rect x="2" y="3" width="96" height="94" />
              <line x1="50" y1="3" x2="50" y2="97" />
              <circle cx="50" cy="50" r="10.5" />
              <circle cx="50" cy="50" r="0.6" fill="rgba(255,255,255,0.85)" />
              <rect x="2" y="21" width="14" height="58" />
              <rect x="2" y="35" width="5" height="30" />
              <rect x="84" y="21" width="14" height="58" />
              <rect x="93" y="35" width="5" height="30" />
            </g>
          </svg>

          {/* Home Expected XI */}
          {homeReport.playerProfiles.map((p, idx) => {
            const pt = homeCoords[idx] ?? { x: 25, y: 50 };
            return (
              <button
                key={`h-${p.id}`}
                type="button"
                onClick={() =>
                  setSelectedInfo({
                    team: homeTeam.name,
                    name: p.name,
                    role: `${p.slotRole} · ${p.tacticalRole}`,
                    stats: `${p.minutes}' · ${p.starts} starts · ${p.goals}G ${p.assists}A · ${p.expectedGoals.toFixed(1)} xG`,
                    accent: homeAccent,
                  })
                }
                className="group absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center transition-transform hover:z-20 hover:scale-110"
                style={{ left: `${pt.x}%`, top: `${pt.y}%` }}
                title={`${homeTeam.name} ${p.slotRole}: ${p.name} (${p.minutes}')`}
              >
                <span
                  className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white font-mono text-[8px] font-extrabold text-white shadow-md sm:h-7 sm:w-7 sm:text-[9px]"
                  style={{ backgroundColor: homeAccent }}
                >
                  {p.slotRole}
                </span>
                <span className="mt-0.5 rounded bg-[#0A1628]/90 px-1 py-[1px] font-sans text-[8px] font-bold text-white whitespace-nowrap shadow sm:text-[9px]">
                  {shortSurname(p.name)}
                </span>
              </button>
            );
          })}

          {/* Away Expected XI */}
          {awayReport.playerProfiles.map((p, idx) => {
            const pt = awayCoords[idx] ?? { x: 75, y: 50 };
            return (
              <button
                key={`a-${p.id}`}
                type="button"
                onClick={() =>
                  setSelectedInfo({
                    team: awayTeam.name,
                    name: p.name,
                    role: `${p.slotRole} · ${p.tacticalRole}`,
                    stats: `${p.minutes}' · ${p.starts} starts · ${p.goals}G ${p.assists}A · ${p.expectedGoals.toFixed(1)} xG`,
                    accent: awayAccent,
                  })
                }
                className="group absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center transition-transform hover:z-20 hover:scale-110"
                style={{ left: `${pt.x}%`, top: `${pt.y}%` }}
                title={`${awayTeam.name} ${p.slotRole}: ${p.name} (${p.minutes}')`}
              >
                <span
                  className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white font-mono text-[8px] font-extrabold text-white shadow-md sm:h-7 sm:w-7 sm:text-[9px]"
                  style={{ backgroundColor: awayAccent }}
                >
                  {p.slotRole}
                </span>
                <span className="mt-0.5 rounded bg-[#0A1628]/90 px-1 py-[1px] font-sans text-[8px] font-bold text-white whitespace-nowrap shadow sm:text-[9px]">
                  {shortSurname(p.name)}
                </span>
              </button>
            );
          })}
        </div>

        {/* Interactive Player Inspector Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0A1628] px-4 py-2 text-[11px] text-white/85">
          {selectedInfo ? (
            <>
              <span className="inline-flex items-center gap-2 font-bold text-white">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: selectedInfo.accent }} />
                {selectedInfo.name} ({selectedInfo.team}) · {selectedInfo.role}
              </span>
              <span className="font-mono text-[#10B981]">{selectedInfo.stats}</span>
            </>
          ) : (
            <span className="text-white/75">
              Tap any player on the pitch to inspect their season starts, minutes, role, and xG output.
            </span>
          )}
        </div>
      </div>

      {/* Combined XI Firepower & Continuity Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'XI Minutes Played', a: totals.home.mins.toLocaleString(), b: totals.away.mins.toLocaleString() },
          { label: 'XI Season Goals', a: String(totals.home.goals), b: String(totals.away.goals) },
          { label: 'XI Expected Goals', a: totals.home.xg.toFixed(1), b: totals.away.xg.toFixed(1) },
          { label: 'XI Season Assists', a: String(totals.home.assists), b: String(totals.away.assists) },
        ].map((m) => (
          <div key={m.label} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
            <p className="text-center font-mono text-[10px] font-bold uppercase text-slate-500">{m.label}</p>
            <div className="mt-1 flex items-center justify-between font-mono text-sm font-extrabold tabular-nums">
              <span style={{ color: homeAccent }}>{m.a}</span>
              <span className="text-[10px] font-normal text-slate-400">vs</span>
              <span style={{ color: awayAccent }}>{m.b}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Key Head-to-Head Pitch Battles */}
      {!compact && battles.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {battles.map((b) => (
            <div key={b.label} className="rounded-xl border border-slate-200 bg-white p-3">
              <p className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase text-slate-500">
                <Swords className="h-3 w-3 text-amber-600" /> {b.label}
              </p>
              <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-bold text-slate-900">{b.a?.name}</p>
                  <p className="font-mono text-[10px]" style={{ color: homeAccent }}>
                    {b.a?.slotRole} · {b.a?.goals}G {b.a?.assists}A
                  </p>
                </div>
                <Shield className="h-3.5 w-3.5 shrink-0 text-slate-300" />
                <div className="min-w-0 text-right">
                  <p className="truncate font-bold text-slate-900">{b.b?.name}</p>
                  <p className="font-mono text-[10px]" style={{ color: awayAccent }}>
                    {b.b?.slotRole} · {b.b?.goals}G {b.b?.assists}A
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
