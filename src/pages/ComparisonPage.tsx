import { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { ArrowLeftRight } from 'lucide-react';
import type { StandingRow, TeamComparisonPayload, TeamInfo } from '../../shared/types';
import { api } from '../lib/api';
import { ClubCrest } from '../components/ClubCrest';
import { HeadToHeadLineupBoard } from '../components/HeadToHeadLineupBoard';
import { formatPct, getClubEnergyAccent } from '../lib/utils';

interface ComparisonPageProps {
  teams: TeamInfo[];
  standings: StandingRow[];
}

const LIGHT_TOOLTIP_STYLE = {
  backgroundColor: '#FFFFFF',
  borderColor: '#E2E8F0',
  borderRadius: '12px',
  fontSize: '12px',
  color: '#0F172A',
  boxShadow: '0 8px 24px -8px rgba(15,23,42,0.12)',
};

export function ComparisonPage({ teams, standings }: ComparisonPageProps) {
  const defaultA = standings[0]?.teamId ?? teams[0]?.id ?? 1;
  const defaultB = standings[1]?.teamId ?? teams[1]?.id ?? 2;
  const [teamAId, setTeamAId] = useState<number>(defaultA);
  const [teamBId, setTeamBId] = useState<number>(defaultB);
  const [data, setData] = useState<TeamComparisonPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (teamAId === teamBId) return;
    let active = true;
    setLoading(true);
    setError('');
    api
      .getComparison(teamAId, teamBId)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to compare clubs.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [teamAId, teamBId]);

  const swapTeams = () => {
    setTeamAId(teamBId);
    setTeamBId(teamAId);
  };

  const sortedTeams = [...teams].sort((a, b) => a.name.localeCompare(b.name));

  const accentA = data ? getClubEnergyAccent(data.teamA.team.primaryColor, data.teamA.team.secondaryColor) : '#00A862';
  const accentB = data ? getClubEnergyAccent(data.teamB.team.primaryColor, data.teamB.team.secondaryColor) : '#0284C7';

  const chartData = data
    ? [
        { metric: 'Points/Game', A: data.teamA.standing.ppg, B: data.teamB.standing.ppg },
        {
          metric: 'Goals/Game',
          A: Number((data.teamA.standing.gf / Math.max(1, data.teamA.standing.played)).toFixed(2)),
          B: Number((data.teamB.standing.gf / Math.max(1, data.teamB.standing.played)).toFixed(2)),
        },
        {
          metric: 'Conceded/Gm',
          A: Number((data.teamA.standing.ga / Math.max(1, data.teamA.standing.played)).toFixed(2)),
          B: Number((data.teamB.standing.ga / Math.max(1, data.teamB.standing.played)).toFixed(2)),
        },
        {
          metric: 'xGF/Game',
          A: Number((data.teamA.standing.xGf / Math.max(1, data.teamA.standing.played)).toFixed(2)),
          B: Number((data.teamB.standing.xGf / Math.max(1, data.teamB.standing.played)).toFixed(2)),
        },
        { metric: 'Attack Rtg', A: data.teamA.team.attackRating, B: data.teamB.team.attackRating },
        {
          metric: 'Defense Stab.',
          A: Number((2 - data.teamA.team.defenseRating).toFixed(2)),
          B: Number((2 - data.teamB.team.defenseRating).toFixed(2)),
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="pl-royal-banner relative overflow-hidden rounded-2xl border-l-4 border-l-[#0284C7] px-6 py-7 sm:px-8">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#7DD3FC]">
          Direct Matchup Engine · Expected Starting XI vs XI
        </p>
        <h1 className="mt-1 font-display text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
          Every Rivalry. Settled on the Pitch.
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-white/80">
          Pit both clubs&apos; real expected lineups head-to-head on a straight tactical board — flank duels, midfield engines, xG output, and historical meetings side by side.
        </p>
      </div>

      {/* Selector Bar */}
      <div className="surface-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
        <div className="flex min-w-[220px] flex-1 items-center gap-3">
          <label className="whitespace-nowrap text-xs font-bold text-slate-600" htmlFor="team-a">
            Home Club
          </label>
          <select
            id="team-a"
            value={teamAId}
            onChange={(e) => setTeamAId(Number(e.target.value))}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-900"
          >
            {sortedTeams.map((t) => (
              <option key={t.id} value={t.id} disabled={t.id === teamBId}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={swapTeams}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0A1628] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#132C4A]"
        >
          <ArrowLeftRight className="h-3.5 w-3.5" />
          Swap venue
        </button>

        <div className="flex min-w-[220px] flex-1 items-center gap-3">
          <label className="whitespace-nowrap text-xs font-bold text-slate-600" htmlFor="team-b">
            Away Club
          </label>
          <select
            id="team-b"
            value={teamBId}
            onChange={(e) => setTeamBId(Number(e.target.value))}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-900"
          >
            {sortedTeams.map((t) => (
              <option key={t.id} value={t.id} disabled={t.id === teamAId}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-800">
          {error}
        </div>
      )}

      {loading || !data ? (
        <div className="surface-card h-80 animate-pulse rounded-2xl" />
      ) : (
        <div className="space-y-6">
          {/* Hypothetical Fixture Model Output */}
          <div className="surface-card relative overflow-hidden rounded-2xl p-6">
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-1.5"
              style={{ background: `linear-gradient(90deg, ${accentA} 0%, ${accentB} 100%)` }}
            />
            <div className="grid items-center gap-6 md:grid-cols-3">
              <div className="flex items-center gap-3">
                <ClubCrest
                  src={data.teamA.team.crestUrl}
                  name={data.teamA.team.name}
                  shortName={data.teamA.team.shortName}
                  color={accentA}
                  size="lg"
                />
                <div>
                  <p className="font-display text-2xl font-extrabold text-slate-900">{data.teamA.team.name}</p>
                  <p className="font-mono text-xs font-bold" style={{ color: accentA }}>
                    #{data.teamA.standing.position} · {data.teamA.standing.points} pts · {data.hypotheticalPrediction.homeXg.toFixed(2)} xG
                  </p>
                </div>
              </div>

              <div className="text-center">
                <p className="font-mono text-[11px] font-semibold text-slate-500">
                  Projected Meeting ({data.teamA.team.shortName} Home)
                </p>
                <p className="mt-1 font-display text-5xl font-extrabold tabular-nums text-[#0A1628]">
                  {data.hypotheticalPrediction.mostLikelyScore}
                </p>
                <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-slate-200">
                  <div className="h-full bg-[#00B66A]" style={{ width: `${data.hypotheticalPrediction.homeWin * 100}%` }} />
                  <div className="h-full bg-[#EAB308]" style={{ width: `${data.hypotheticalPrediction.draw * 100}%` }} />
                  <div className="h-full bg-[#0284C7]" style={{ width: `${data.hypotheticalPrediction.awayWin * 100}%` }} />
                </div>
                <div className="mt-1.5 flex justify-between font-mono text-[11px] font-bold tabular-nums">
                  <span className="text-emerald-700">{formatPct(data.hypotheticalPrediction.homeWin)}</span>
                  <span className="text-amber-600">{formatPct(data.hypotheticalPrediction.draw)}</span>
                  <span className="text-sky-700">{formatPct(data.hypotheticalPrediction.awayWin)}</span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 text-right">
                <div>
                  <p className="font-display text-2xl font-extrabold text-slate-900">{data.teamB.team.name}</p>
                  <p className="font-mono text-xs font-bold" style={{ color: accentB }}>
                    #{data.teamB.standing.position} · {data.teamB.standing.points} pts · {data.hypotheticalPrediction.awayXg.toFixed(2)} xG
                  </p>
                </div>
                <ClubCrest
                  src={data.teamB.team.crestUrl}
                  name={data.teamB.team.name}
                  shortName={data.teamB.team.shortName}
                  color={accentB}
                  size="lg"
                />
              </div>
            </div>
          </div>

          {/* Chart + H2H Ledger */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="surface-card rounded-2xl p-5 lg:col-span-7">
              <h2 className="text-sm font-bold text-slate-900">Performance &amp; Model Rating Comparison</h2>
              <p className="text-xs text-slate-500">Per-game output and Dixon-Coles strength coefficients</p>
              <div className="mt-4 h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} barGap={6}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="metric" stroke="#64748B" fontSize={11} />
                    <YAxis stroke="#64748B" fontSize={11} />
                    <Tooltip contentStyle={LIGHT_TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="A" name={data.teamA.team.shortName} fill={accentA} radius={[4, 4, 0, 0]} />
                    <Bar dataKey="B" name={data.teamB.team.shortName} fill={accentB} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="surface-card rounded-2xl p-5 lg:col-span-5">
              <h2 className="text-sm font-bold text-slate-900">Recent Head-to-Head Meetings</h2>
              <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center font-mono text-xs tabular-nums">
                <div>
                  <p className="text-xl font-extrabold text-emerald-700">{data.headToHead.teamAWins}</p>
                  <p className="text-[11px] font-medium text-slate-500">{data.teamA.team.shortName} wins</p>
                </div>
                <div>
                  <p className="text-xl font-extrabold text-amber-600">{data.headToHead.draws}</p>
                  <p className="text-[11px] font-medium text-slate-500">Draws</p>
                </div>
                <div>
                  <p className="text-xl font-extrabold text-sky-700">{data.headToHead.teamBWins}</p>
                  <p className="text-[11px] font-medium text-slate-500">{data.teamB.team.shortName} wins</p>
                </div>
              </div>

              {data.headToHead.matches.length === 0 ? (
                <p className="mt-4 text-xs text-slate-500">
                  No league meetings found between these clubs in the 2024–2027 archive.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-100 text-xs">
                  {data.headToHead.matches.slice(0, 8).map((m, idx) => (
                    <li key={idx} className="flex items-center justify-between py-2.5">
                      <span className="font-mono text-[11px] text-slate-400">{m.date}</span>
                      <span className="font-semibold text-slate-700">
                        {m.homeTeam} vs {m.awayTeam}
                      </span>
                      <span className="font-mono font-bold tabular-nums text-slate-900">
                        {m.homeScore}–{m.awayScore}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="surface-card rounded-2xl p-5">
            <div className="mb-4">
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                11v11 Tactical Matchup Board
              </p>
              <h2 className="font-display text-2xl font-extrabold text-slate-900">
                Expected Starting XI vs Expected Starting XI
              </h2>
              <p className="text-xs text-slate-500">
                Built from real season minutes, starts, availability, and true tactical roles (LB/CB/RB, DM/CM/AM, LW/ST/RW).
              </p>
            </div>
            <HeadToHeadLineupBoard homeTeam={data.teamA.team} awayTeam={data.teamB.team} />
          </div>

          <div className="surface-card rounded-2xl p-5">
            <h2 className="mb-3 text-sm font-bold text-slate-900">Key Season Metrics</h2>
            <div className="divide-y divide-slate-100 text-xs">
              {[
                { label: 'League Points', a: data.teamA.standing.points, b: data.teamB.standing.points },
                { label: 'Expected Points (xPts)', a: data.teamA.standing.xPts.toFixed(1), b: data.teamB.standing.xPts.toFixed(1) },
                { label: 'Home PPG', a: data.teamA.standing.home.ppg.toFixed(2), b: data.teamB.standing.home.ppg.toFixed(2) },
                { label: 'Away PPG', a: data.teamA.standing.away.ppg.toFixed(2), b: data.teamB.standing.away.ppg.toFixed(2) },
                { label: 'Clean Sheets', a: data.teamA.standing.cleanSheets, b: data.teamB.standing.cleanSheets },
                { label: 'BTTS Match Rate', a: `${data.teamA.standing.bttsRate.toFixed(0)}%`, b: `${data.teamB.standing.bttsRate.toFixed(0)}%` },
                { label: 'Over 2.5 Goals Rate', a: `${data.teamA.standing.over25Rate.toFixed(0)}%`, b: `${data.teamB.standing.over25Rate.toFixed(0)}%` },
              ].map((row) => (
                <div key={row.label} className="grid grid-cols-3 items-center py-2.5">
                  <span className="font-mono font-bold tabular-nums" style={{ color: accentA }}>{row.a}</span>
                  <span className="text-center font-medium text-slate-500">{row.label}</span>
                  <span className="text-right font-mono font-bold tabular-nums" style={{ color: accentB }}>{row.b}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
