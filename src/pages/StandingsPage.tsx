import { useMemo, useState } from 'react';
import type { StandingRow } from '../../shared/types';
import { ClubCrest } from '../components/ClubCrest';
import { getManagerProfile } from '../lib/managerProfiles';
import { cn, getClubEnergyAccent } from '../lib/utils';

interface StandingsPageProps {
  standings: StandingRow[];
  seasonLabel: string;
  onSelectTeam: (teamId: number) => void;
}

type SplitMode = 'overall' | 'home' | 'away' | 'expected';

export function StandingsPage({ standings, seasonLabel, onSelectTeam }: StandingsPageProps) {
  const [split, setSplit] = useState<SplitMode>('overall');

  const rows = useMemo(() => {
    const mapped = standings.map((s) => {
      if (split === 'home' || split === 'away') {
        const sp = split === 'home' ? s.home : s.away;
        return {
          ...s,
          viewPlayed: sp.played,
          viewWon: sp.won,
          viewDrawn: sp.drawn,
          viewLost: sp.lost,
          viewGf: sp.gf,
          viewGa: sp.ga,
          viewGd: sp.gd,
          viewPts: sp.points,
          viewXgf: sp.xGf,
          viewXga: sp.xGa,
          viewPpg: sp.ppg,
          viewXpts: s.xPts * (sp.played / Math.max(1, s.played)),
          xDiff: sp.points - s.xPts * (sp.played / Math.max(1, s.played)),
        };
      }
      return {
        ...s,
        viewPlayed: s.played,
        viewWon: s.won,
        viewDrawn: s.drawn,
        viewLost: s.lost,
        viewGf: s.gf,
        viewGa: s.ga,
        viewGd: s.gd,
        viewPts: split === 'expected' ? Number(s.xPts.toFixed(1)) : s.points,
        viewXgf: s.xGf,
        viewXga: s.xGa,
        viewPpg: s.ppg,
        viewXpts: s.xPts,
        xDiff: s.points - s.xPts,
      };
    });

    if (split === 'expected') {
      mapped.sort((a, b) => b.xPts - a.xPts || b.xGf - b.xGa - (a.xGf - a.xGa));
    } else if (split !== 'overall') {
      mapped.sort((a, b) => b.viewPts - a.viewPts || b.viewGd - a.viewGd || b.viewGf - a.viewGf);
    }

    return mapped.map((r, i) => ({ ...r, viewPos: i + 1, manager: getManagerProfile(r.teamName) }));
  }, [standings, split]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#0A1628]">
            Live Table Intelligence · {seasonLabel}
          </p>
          <h1 className="mt-1 font-display text-4xl font-extrabold text-slate-900 sm:text-5xl">
            Premier League Standings
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Compare actual points, expected-points (xPts) over/underperformance, home/away splits, and each club’s verified manager.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          {([
            { id: 'overall', label: 'Overall' },
            { id: 'expected', label: 'Expected (xPts)' },
            { id: 'home', label: 'Home' },
            { id: 'away', label: 'Away' },
          ] as { id: SplitMode; label: string }[]).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setSplit(m.id)}
              className={cn(
                'rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0',
                split === m.id
                  ? 'bg-[#0A1628] text-white'
                  : 'text-slate-600 hover:text-slate-900',
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="surface-card overflow-x-auto rounded-2xl">
        <table className="w-full min-w-[900px] text-left text-xs">
          <thead className="border-b border-slate-200 bg-[#F8FAFC] font-mono text-[11px] uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3.5">Pos</th>
              <th className="px-3 py-3.5">Club &amp; Manager</th>
              <th className="px-2 py-3.5 text-right">P</th>
              <th className="px-2 py-3.5 text-right">W</th>
              <th className="px-2 py-3.5 text-right">D</th>
              <th className="px-2 py-3.5 text-right">L</th>
              <th className="px-2 py-3.5 text-right">GF:GA</th>
              <th className="px-2 py-3.5 text-right">GD</th>
              <th className="px-3 py-3.5 text-right text-[#0A1628]">
                {split === 'expected' ? 'xPts' : 'Pts'}
              </th>
              <th className="px-2.5 py-3.5 text-right">xPts Δ</th>
              <th className="px-2.5 py-3.5 text-right">PPG</th>
              <th className="px-2.5 py-3.5 text-right">xGF</th>
              <th className="px-4 py-3.5 text-right">Last 5</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row) => {
              const barColor =
                split === 'overall' || split === 'expected'
                  ? row.viewPos <= 4
                    ? 'bg-[#00C875]'
                    : row.viewPos === 5
                      ? 'bg-[#0284C7]'
                      : row.viewPos >= 18
                        ? 'bg-[#E11D48]'
                        : 'bg-transparent'
                  : 'bg-transparent';
              const accent = getClubEnergyAccent(row.primaryColor);

              return (
                <tr
                  key={row.teamId}
                  onClick={() => onSelectTeam(row.teamId)}
                  className="group cursor-pointer transition-colors hover:bg-slate-50"
                >
                  <td className="relative px-4 py-3 font-mono font-bold tabular-nums text-slate-700">
                    <span className={cn('absolute inset-y-1.5 left-0 w-[3.5px] rounded-r', barColor)} />
                    {row.viewPos}
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-3">
                      <ClubCrest
                        src={row.crestUrl}
                        name={row.teamName}
                        shortName={row.shortName}
                        color={accent}
                        size="sm"
                      />
                      <div>
                        <p className="font-bold text-slate-900 group-hover:text-[#0A1628]">
                          {row.teamName}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {row.manager.managerName} · {row.manager.baseFormation}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-2 py-3 text-right font-mono tabular-nums text-slate-700">{row.viewPlayed}</td>
                  <td className="px-2 py-3 text-right font-mono tabular-nums text-slate-700">{row.viewWon}</td>
                  <td className="px-2 py-3 text-right font-mono tabular-nums text-slate-500">{row.viewDrawn}</td>
                  <td className="px-2 py-3 text-right font-mono tabular-nums text-slate-500">{row.viewLost}</td>
                  <td className="px-2 py-3 text-right font-mono tabular-nums text-slate-600">
                    {row.viewGf}:{row.viewGa}
                  </td>
                  <td
                    className={cn(
                      'px-2 py-3 text-right font-mono font-bold tabular-nums',
                      row.viewGd > 0 ? 'text-emerald-700' : row.viewGd < 0 ? 'text-rose-600' : 'text-slate-500',
                    )}
                  >
                    {row.viewGd > 0 ? `+${row.viewGd}` : row.viewGd}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-sm font-extrabold tabular-nums text-[#0A1628]">
                    {row.viewPts}
                  </td>
                  <td
                    className={cn(
                      'px-2.5 py-3 text-right font-mono text-[11px] font-bold tabular-nums',
                      row.xDiff >= 2
                        ? 'text-emerald-700'
                        : row.xDiff <= -2
                          ? 'text-rose-600'
                          : 'text-slate-500',
                    )}
                    title="Actual points minus expected points"
                  >
                    {row.xDiff > 0 ? `+${row.xDiff.toFixed(1)}` : row.xDiff.toFixed(1)}
                  </td>
                  <td className="px-2.5 py-3 text-right font-mono tabular-nums text-slate-700">
                    {row.viewPpg.toFixed(2)}
                  </td>
                  <td className="px-2.5 py-3 text-right font-mono font-semibold tabular-nums text-sky-700">
                    {row.viewXgf.toFixed(1)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      {row.form.map((res, idx) => (
                        <span
                          key={idx}
                          className={cn(
                            'flex h-5 w-5 items-center justify-center rounded-full font-mono text-[10px] font-extrabold',
                            res === 'W'
                              ? 'bg-emerald-100 text-emerald-800'
                              : res === 'D'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800',
                          )}
                        >
                          {res}
                        </span>
                      ))}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-5 text-[11px] font-semibold text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#00C875]" /> Champions League (1–4)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#0284C7]" /> Europa League (5)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#E11D48]" /> Relegation Zone (18–20)
        </span>
      </div>
    </div>
  );
}
