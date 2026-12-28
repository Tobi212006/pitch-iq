import type { TeamTacticalReport } from '../../shared/types';
import { cn } from '../lib/utils';

interface TacticalReportPanelProps {
  report: TeamTacticalReport;
  onLoadOntoBoard?: () => void;
}

export function TacticalReportPanel({ report, onLoadOntoBoard }: TacticalReportPanelProps) {
  return (
    <div className="space-y-6">
      <div className="surface-card rounded-2xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#0A1628]">
              Scouting &amp; Tactical Assessment · Base {report.defaultFormation}
            </p>
            <h3 className="mt-1 font-display text-3xl font-extrabold text-slate-900">
              {report.teamName} Strategic Profile
            </h3>
          </div>
          {onLoadOntoBoard && (
            <button
              type="button"
              onClick={onLoadOntoBoard}
              className="whitespace-nowrap shrink-0 rounded-xl bg-[#0A1628] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#132C4A]"
            >
              Open on Tactics Board
            </button>
          )}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 border-y border-slate-200 py-4 sm:grid-cols-5">
          {[
            { label: 'Goals / Gm', value: report.teamMetrics.goalsPerGame.toFixed(2), tone: 'text-emerald-700' },
            { label: 'Model xG / Gm', value: report.teamMetrics.xGPerGame.toFixed(2), tone: 'text-[#0A1628]' },
            { label: 'Conceded / Gm', value: report.teamMetrics.concededPerGame.toFixed(2), tone: 'text-sky-700' },
            { label: 'Clean Sheets', value: `${report.teamMetrics.cleanSheetPct}%`, tone: 'text-slate-900' },
            { label: 'Home / Away PPG', value: `${report.teamMetrics.homePpg.toFixed(2)} / ${report.teamMetrics.awayPpg.toFixed(2)}`, tone: 'text-slate-800' },
          ].map((m) => (
            <div key={m.label}>
              <p className="text-[11px] font-medium text-slate-500">{m.label}</p>
              <p className={cn('mt-0.5 font-mono text-base font-extrabold tabular-nums', m.tone)}>
                {m.value}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-3">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
            <h4 className="text-xs font-bold text-emerald-800">Offensive Behavior</h4>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-700">{report.offensiveSummary}</p>
          </div>
          <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-4">
            <h4 className="text-xs font-bold text-sky-800">Defensive Organization</h4>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-700">{report.defensiveSummary}</p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
            <h4 className="text-xs font-bold text-amber-800">Formation &amp; Adaptations</h4>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-700">{report.formationAssessment}</p>
          </div>
        </div>

        <div className="mt-5 border-t border-slate-200 pt-4">
          <h4 className="text-xs font-bold text-slate-900">Recent Match Key Observations</h4>
          <ul className="mt-2 grid gap-2 text-xs text-slate-700 md:grid-cols-2">
            {report.keyAdaptations.map((line, i) => (
              <li key={i} className="leading-relaxed">
                <span className="mr-1.5 font-mono font-bold text-[#0A1628]">0{i + 1}.</span>
                {line}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="surface-card overflow-x-auto rounded-2xl">
        <div className="border-b border-slate-200 px-5 py-4">
          <h4 className="text-sm font-bold text-slate-900">
            Starting Core — Individual Roles, Metrics &amp; Instructions
          </h4>
          <p className="text-xs text-slate-500">
            Role classifications derived from actual Premier League minutes, xG, xA, creativity, threat, and BPS output.
          </p>
        </div>
        <table className="w-full min-w-[820px] text-left text-xs">
          <thead className="border-b border-slate-200 bg-[#F8FAFC] font-mono text-[11px] uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3">Player</th>
              <th className="px-2 py-3">Pos</th>
              <th className="px-3 py-3">Tactical Role</th>
              <th className="px-2 py-3 text-right">Mins</th>
              <th className="px-2 py-3 text-right">G / A</th>
              <th className="px-2 py-3 text-right">xG / xA</th>
              <th className="px-4 py-3">Specific Coaching Instruction</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {report.playerProfiles.map((p) => (
              <tr key={p.id} className="align-top hover:bg-slate-50">
                <td className="whitespace-nowrap px-4 py-3 font-bold text-slate-900">{p.name}</td>
                <td className="px-2 py-3 font-mono text-[11px] font-semibold text-slate-500">{p.position}</td>
                <td className="whitespace-nowrap px-3 py-3 font-semibold text-[#0A1628]">{p.tacticalRole}</td>
                <td className="px-2 py-3 text-right font-mono tabular-nums text-slate-600">{p.minutes}</td>
                <td className="px-2 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                  {p.goals} / {p.assists}
                </td>
                <td className="px-2 py-3 text-right font-mono font-semibold tabular-nums text-sky-700">
                  {p.expectedGoals.toFixed(1)} / {p.expectedAssists.toFixed(1)}
                </td>
                <td className="max-w-sm px-4 py-3 leading-relaxed text-slate-600">
                  {p.instruction}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
