import { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
} from 'recharts';
import type {
  Fixture,
  StandingRow,
  TeamDetailPayload,
  TeamInfo,
  TeamTacticalReport,
} from '../../shared/types';
import { api } from '../lib/api';
import { ClubCrest } from '../components/ClubCrest';
import { MatchCard } from '../components/MatchCard';
import { TacticalReportPanel } from '../components/TacticalReportPanel';
import { getManagerProfile } from '../lib/managerProfiles';
import { cn, getClubEnergyAccent, getClubHeroGradient } from '../lib/utils';

interface TeamsPageProps {
  teams: TeamInfo[];
  standings: StandingRow[];
  selectedTeamId: number | null;
  onSelectTeam: (teamId: number) => void;
  onSelectFixture: (f: Fixture) => void;
  onOpenTacticsBoard?: (teamId: number) => void;
}

const LIGHT_TOOLTIP_STYLE = {
  backgroundColor: '#FFFFFF',
  borderColor: '#E2E8F0',
  borderRadius: '12px',
  fontSize: '12px',
  color: '#0F172A',
  boxShadow: '0 8px 24px -8px rgba(15,23,42,0.12)',
};

export function TeamsPage({
  teams,
  standings,
  selectedTeamId,
  onSelectTeam,
  onSelectFixture,
  onOpenTacticsBoard,
}: TeamsPageProps) {
  const activeId = selectedTeamId ?? standings[0]?.teamId ?? teams[0]?.id ?? 1;
  const [detail, setDetail] = useState<TeamDetailPayload | null>(null);
  const [tacticsReport, setTacticsReport] = useState<TeamTacticalReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    Promise.all([api.getTeamDetail(activeId), api.getTeamTactics(activeId)])
      .then(([res, rep]) => {
        if (active) {
          setDetail(res);
          setTacticsReport(rep);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load club profile.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeId]);

  const clubAccent = detail ? getClubEnergyAccent(detail.team.primaryColor, detail.team.secondaryColor) : '#0A1628';

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#0A1628]">
          Club Energy &amp; Tactical Dossiers
        </p>
        <h1 className="mt-1 font-display text-4xl font-extrabold text-slate-900 sm:text-5xl">
          Club Profiles
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Every club dressed in its authentic colors with verified managers, tactical blueprints, xG output, and injury reports.
        </p>
      </div>

      {/* Horizontal Club Selector */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {standings.map((s) => {
          const acc = getClubEnergyAccent(s.primaryColor);
          const isActive = s.teamId === activeId;
          return (
            <button
              key={s.teamId}
              type="button"
              onClick={() => onSelectTeam(s.teamId)}
              style={isActive ? { borderColor: acc, backgroundColor: `${acc}12` } : undefined}
              className={cn(
                'flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition-all whitespace-nowrap',
                isActive
                  ? 'text-slate-900 shadow-sm'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900',
              )}
            >
              <ClubCrest src={s.crestUrl} name={s.teamName} shortName={s.shortName} color={acc} size="xs" />
              <span>{s.shortName}</span>
              <span className="font-mono text-[10px] text-slate-400">#{s.position}</span>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-800">
          {error}
        </div>
      )}

      {loading || !detail ? (
        <div className="surface-card h-80 animate-pulse rounded-2xl" />
      ) : (
        <div className="space-y-6">
          {/* Dynamic Club-Color Energy Hero */}
          <div
            className="relative overflow-hidden rounded-3xl p-6 text-white shadow-xl sm:p-8"
            style={{ background: getClubHeroGradient(detail.team.primaryColor, detail.team.secondaryColor) }}
          >
            <div className="flex flex-wrap items-center justify-between gap-6">
              <div className="flex items-center gap-4">
                <div className="rounded-2xl bg-white/95 p-2 shadow-lg">
                  <ClubCrest
                    src={detail.team.crestUrl}
                    name={detail.team.name}
                    shortName={detail.team.shortName}
                    color={clubAccent}
                    size="xl"
                  />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-white/85">
                    <span>{detail.team.stadium}</span>
                    <span aria-hidden="true">·</span>
                    <span>{detail.team.city}</span>
                    <span aria-hidden="true">·</span>
                    <span>Est. {detail.team.founded}</span>
                  </div>
                  <h2 className="mt-1 font-display text-4xl font-extrabold text-white sm:text-5xl">
                    {detail.team.name}
                  </h2>
                  <div className="mt-2 flex items-center gap-1.5">
                    {detail.standing.form.map((r, i) => (
                      <span
                        key={i}
                        className={cn(
                          'flex h-5 w-5 items-center justify-center rounded font-mono text-[10px] font-bold',
                          r === 'W'
                            ? 'bg-emerald-400 text-slate-950'
                            : r === 'D'
                              ? 'bg-amber-300 text-slate-950'
                              : 'bg-rose-400 text-white',
                        )}
                      >
                        {r}
                      </span>
                    ))}
                    <span className="ml-2 font-mono text-[11px] text-white/90">
                      Formation {detail.team.defaultFormation}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-5 rounded-2xl border border-white/20 bg-black/20 px-5 py-3 text-right backdrop-blur-sm">
                <div>
                  <p className="text-[11px] text-white/80">Position</p>
                  <p className="font-display text-3xl font-extrabold tabular-nums text-white">
                    #{detail.standing.position}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-white/80">Points</p>
                  <p className="font-display text-3xl font-extrabold tabular-nums text-[#00E676]">
                    {detail.standing.points}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-white/80">Attack</p>
                  <p className="font-display text-3xl font-extrabold tabular-nums text-white">
                    {detail.team.attackRating.toFixed(2)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-white/80">Defense</p>
                  <p className="font-display text-3xl font-extrabold tabular-nums text-sky-200">
                    {detail.team.defenseRating.toFixed(2)}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 grid gap-4 border-t border-white/20 pt-5 sm:grid-cols-3">
              {[
                { label: 'Overall Record', s: detail.standing },
                { label: 'Home Form', s: detail.standing.home },
                { label: 'Away Form', s: detail.standing.away },
              ].map((col) => (
                <div key={col.label} className="space-y-1">
                  <p className="text-xs font-bold text-white/90">{col.label}</p>
                  <p className="font-mono text-sm font-bold tabular-nums text-white">
                    {col.s.won}W – {col.s.drawn}D – {col.s.lost}L ({col.s.points} pts)
                  </p>
                  <p className="font-mono text-[11px] tabular-nums text-white/80">
                    GF {col.s.gf} · GA {col.s.ga} · xGF {col.s.xGf.toFixed(1)} · xGA {col.s.xGa.toFixed(1)}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Manager & Tactical Philosophy Dossier */}
          {(() => {
            const mgr = getManagerProfile(detail.team.name);
            return (
              <div className="surface-card relative overflow-hidden rounded-2xl p-6">
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-1.5"
                  style={{ background: getClubHeroGradient(detail.team.primaryColor, detail.team.secondaryColor) }}
                />
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="font-mono text-[11px] font-bold uppercase tracking-wider" style={{ color: clubAccent }}>
                      Manager &amp; Tactical Philosophy · {mgr.nationality}
                    </p>
                    <h3 className="mt-1 font-display text-3xl font-extrabold text-slate-900">
                      {mgr.managerName} <span className="text-[#0A1628]">· {mgr.styleTag}</span>
                    </h3>
                    <p className="mt-1 text-xs text-slate-600">
                      Buildup: <strong className="text-slate-900">{mgr.buildupShape}</strong> · Out of possession:{' '}
                      <strong className="text-slate-900">{mgr.defensiveBlock}</strong>
                    </p>
                  </div>
                  {onOpenTacticsBoard && (
                    <button
                      type="button"
                      onClick={() => onOpenTacticsBoard(detail.team.id)}
                      className="rounded-xl px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-transform hover:scale-[1.02] whitespace-nowrap"
                      style={{ backgroundColor: clubAccent }}
                    >
                      Open 3D Manager Board
                    </button>
                  )}
                </div>

                <div className="mt-4 grid gap-4 text-xs md:grid-cols-3">
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                    <p className="font-mono text-[10px] font-bold uppercase text-emerald-700">Attacking Pattern</p>
                    <p className="mt-1.5 leading-relaxed text-slate-700">{mgr.attackPattern}</p>
                  </div>
                  <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-4">
                    <p className="font-mono text-[10px] font-bold uppercase text-sky-700">Defensive Structure</p>
                    <p className="mt-1.5 leading-relaxed text-slate-700">{mgr.defensivePattern}</p>
                  </div>
                  <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-4">
                    <p className="font-mono text-[10px] font-bold uppercase text-rose-700">Tactical Vulnerability</p>
                    <p className="mt-1.5 leading-relaxed text-slate-700">{mgr.vulnerability}</p>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Charts */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="surface-card rounded-2xl p-5">
              <h3 className="text-sm font-bold text-slate-900">Cumulative Points Trajectory</h3>
              <p className="text-xs text-slate-500">Current season progression by matchweek</p>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={detail.scoringTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="matchweek" stroke="#64748B" fontSize={11} />
                    <YAxis stroke="#64748B" fontSize={11} />
                    <Tooltip contentStyle={LIGHT_TOOLTIP_STYLE} />
                    <Line
                      type="monotone"
                      dataKey="cumulativePts"
                      name="Points"
                      stroke={clubAccent}
                      strokeWidth={2.8}
                      dot={{ r: 3.5, fill: clubAccent }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="surface-card rounded-2xl p-5">
              <h3 className="text-sm font-bold text-slate-900">Goals Scored vs Model xG</h3>
              <p className="text-xs text-slate-500">Recent matchweek attacking output</p>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={detail.scoringTrend.slice(-10)}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="opponent" stroke="#64748B" fontSize={11} />
                    <YAxis stroke="#64748B" fontSize={11} />
                    <Tooltip contentStyle={LIGHT_TOOLTIP_STYLE} />
                    <Bar dataKey="gf" name="Goals" fill={clubAccent} radius={[4, 4, 0, 0]} />
                    <Bar dataKey="xGf" name="xG" fill="#0284C7" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Historical Performance + Squad Injuries */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="surface-card overflow-x-auto rounded-2xl p-5 lg:col-span-7">
              <h3 className="text-sm font-bold text-slate-900">Historical Season Comparison</h3>
              <table className="mt-3 w-full text-left text-xs">
                <thead className="border-b border-slate-200 font-mono text-[11px] text-slate-500">
                  <tr>
                    <th className="py-2">Season</th>
                    <th className="py-2 text-right">Pos</th>
                    <th className="py-2 text-right">P</th>
                    <th className="py-2 text-right">W-D-L</th>
                    <th className="py-2 text-right">GF:GA</th>
                    <th className="py-2 text-right">Pts</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {detail.historicalSeasons.map((hs) => (
                    <tr key={hs.season}>
                      <td className="py-2.5 font-sans font-bold text-slate-900">{hs.season}</td>
                      <td className="py-2.5 text-right text-slate-700">#{hs.position}</td>
                      <td className="py-2.5 text-right text-slate-500">{hs.played}</td>
                      <td className="py-2.5 text-right text-slate-700">
                        {hs.won}-{hs.drawn}-{hs.lost}
                      </td>
                      <td className="py-2.5 text-right text-slate-500">
                        {hs.gf}:{hs.ga}
                      </td>
                      <td className="py-2.5 text-right font-bold text-emerald-700">{hs.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="surface-card rounded-2xl p-5 lg:col-span-5">
              <h3 className="text-sm font-bold text-slate-900">Active Availability Report</h3>
              <p className="text-xs text-slate-500">Reported injury and suspension status</p>
              {detail.team.injuries.length === 0 ? (
                <p className="mt-4 text-xs text-slate-500">No active injury flags reported for this club.</p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-100 text-xs">
                  {detail.team.injuries.slice(0, 6).map((inj, i) => (
                    <li key={i} className="py-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900">
                          {inj.name} <span className="font-mono text-[10px] font-medium text-slate-400">{inj.position}</span>
                        </span>
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-800">
                          {inj.status}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-600">{inj.news}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {tacticsReport && (
            <TacticalReportPanel
              report={tacticsReport}
              onLoadOntoBoard={
                onOpenTacticsBoard ? () => onOpenTacticsBoard(detail.team.id) : undefined
              }
            />
          )}

          <div className="space-y-3">
            <h3 className="font-display text-2xl font-bold text-slate-900">Upcoming Fixtures</h3>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {detail.upcomingFixtures.slice(0, 6).map((f, idx) => (
                <MatchCard key={f.id} fixture={f} index={idx} onSelect={onSelectFixture} compact />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
