import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  GitCompareArrows,
  Shield,
  Sparkles,
  Target,
  Trophy,
  X,
} from 'lucide-react';
import {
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

interface StarPlayerProfileModalProps {
  player: StarPlayer | null;
  pool: StarPlayer[];
  onClose: () => void;
  onCompare: (player: StarPlayer) => void;
  onAddToTots: (player: StarPlayer) => void;
  onOpenTeam: (teamId: number) => void;
}

function normalize(value: number, maxVal: number): number {
  if (maxVal <= 0) return 0;
  return Math.max(4, Math.min(100, Math.round((value / maxVal) * 100)));
}

function ModalPortrait({ player }: { player: StarPlayer }) {
  const [failed, setFailed] = useState(false);
  const photo = safeExternalUrl(player.photoUrl);

  if (!photo || failed) {
    return (
      <div
        className="flex h-28 w-24 shrink-0 items-center justify-center rounded-xl border border-white/25 font-display text-3xl font-extrabold text-white"
        style={{ background: getClubHeroGradient(player.primaryColor, player.secondaryColor) }}
      >
        {getPlayerInitials(player.name)}
      </div>
    );
  }

  return (
    <div className="h-28 w-24 shrink-0 overflow-hidden rounded-xl border border-white/25 bg-white/95 shadow-md">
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

export function StarPlayerProfileModal({
  player,
  pool,
  onClose,
  onCompare,
  onAddToTots,
  onOpenTeam,
}: StarPlayerProfileModalProps) {
  const accent = player
    ? getClubEnergyAccent(player.primaryColor, player.secondaryColor)
    : '#047857';

  const metrics = useMemo(() => {
    if (!player) return null;
    const mins = Math.max(90, player.minutes);
    const per90 = (v: number) => (v / mins) * 90;

    const qualified = pool.filter((p) => p.minutes >= 360);
    const refPool = qualified.length > 0 ? qualified : pool;
    const maxOf = (fn: (p: StarPlayer) => number) =>
      Math.max(0.01, ...refPool.map(fn));

    const radar =
      player.position === 'GK' || player.position === 'DEF'
        ? [
            { stat: 'Clean Sh.', score: normalize(player.cleanSheets, maxOf((p) => p.cleanSheets)), raw: `${player.cleanSheets} CS` },
            { stat: 'Influence', score: normalize(player.influence, maxOf((p) => p.influence)), raw: player.influence.toFixed(0) },
            { stat: 'BPS', score: normalize(player.bps, maxOf((p) => p.bps)), raw: String(player.bps) },
            { stat: 'Form', score: normalize(player.form, maxOf((p) => p.form)), raw: player.form.toFixed(1) },
            { stat: 'Creativity', score: normalize(player.creativity, maxOf((p) => p.creativity)), raw: player.creativity.toFixed(0) },
            { stat: 'xGI / 90', score: normalize(per90(player.expectedGoals + player.expectedAssists), maxOf((p) => ((p.expectedGoals + p.expectedAssists) / Math.max(90, p.minutes)) * 90)), raw: per90(player.expectedGoals + player.expectedAssists).toFixed(2) },
          ]
        : [
            { stat: 'Goals/90', score: normalize(per90(player.goals), maxOf((p) => (p.goals / Math.max(90, p.minutes)) * 90)), raw: per90(player.goals).toFixed(2) },
            { stat: 'xG/90', score: normalize(per90(player.expectedGoals), maxOf((p) => (p.expectedGoals / Math.max(90, p.minutes)) * 90)), raw: per90(player.expectedGoals).toFixed(2) },
            { stat: 'Assists/90', score: normalize(per90(player.assists), maxOf((p) => (p.assists / Math.max(90, p.minutes)) * 90)), raw: per90(player.assists).toFixed(2) },
            { stat: 'xA/90', score: normalize(per90(player.expectedAssists), maxOf((p) => (p.expectedAssists / Math.max(90, p.minutes)) * 90)), raw: per90(player.expectedAssists).toFixed(2) },
            { stat: 'Threat', score: normalize(player.threat, maxOf((p) => p.threat)), raw: player.threat.toFixed(0) },
            { stat: 'Creativity', score: normalize(player.creativity, maxOf((p) => p.creativity)), raw: player.creativity.toFixed(0) },
          ];

    return {
      radar,
      goals90: per90(player.goals),
      xg90: per90(player.expectedGoals),
      assists90: per90(player.assists),
      xa90: per90(player.expectedAssists),
      gi90: per90(player.goalContributions),
      xgi90: per90(player.expectedGoals + player.expectedAssists),
      xaDelta: player.assists - player.expectedAssists,
    };
  }, [player, pool]);

  return (
    <AnimatePresence>
      {player && metrics && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A1628]/60 p-3 backdrop-blur-[2px] sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={`${player.name} scouting dossier`}
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#CBD5E1] bg-white shadow-2xl"
          >
            {/* Solid Club-Accented Editorial Header */}
            <div className="relative overflow-hidden bg-[#0A1628] p-6 text-white">
              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-1.5"
                style={{ backgroundColor: accent }}
              />
              <button
                type="button"
                onClick={onClose}
                aria-label="Close player profile"
                className="absolute right-4 top-4 rounded-lg border border-white/15 bg-white/10 p-1.5 text-white/80 hover:bg-white/20 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="flex flex-wrap items-center gap-5 pr-8">
                <ModalPortrait player={player} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider">
                    <span
                      className="rounded px-2 py-0.5 text-white"
                      style={{ backgroundColor: accent }}
                    >
                      {player.position}
                    </span>
                    <span className="text-white/75">{player.teamName}</span>
                    <span className="text-white/35">·</span>
                    <span className="text-[#10B981]">{player.minutes}&apos; played</span>
                  </div>

                  <h2 className="mt-1.5 font-display text-4xl font-extrabold leading-none tracking-tight sm:text-5xl">
                    {player.name}
                  </h2>

                  <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenTeam(player.teamId);
                      }}
                      className="inline-flex items-center gap-1.5 font-semibold text-white/90 hover:text-[#10B981]"
                    >
                      <ClubCrest
                        src={player.crestUrl}
                        name={player.teamName}
                        shortName={player.shortName}
                        color={accent}
                        size="xs"
                      />
                      Open Club Dossier →
                    </button>
                    <span className="font-mono text-white/75">
                      {player.totalPoints} pts · {player.pointsPerGame.toFixed(1)} PPG · Form {player.form.toFixed(1)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Body */}
            <div className="space-y-5 p-6">
              {/* Primary Action Row */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onCompare(player);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A1628] px-4 py-2 text-xs font-bold text-white hover:bg-[#132C4A]"
                >
                  <GitCompareArrows className="h-3.5 w-3.5 text-[#10B981]" />
                  Compare Head-to-Head
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onAddToTots(player);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#047857]/30 bg-emerald-50 px-4 py-2 text-xs font-bold text-[#047857] hover:bg-emerald-100"
                >
                  <Trophy className="h-3.5 w-3.5" />
                  Add to Team of the Season XI
                </button>
              </div>

              {/* Radar + KPI Split */}
              <div className="grid gap-5 md:grid-cols-12">
                <div className="rounded-xl border border-[#DCE3EC] bg-[#F4F7FB] p-4 md:col-span-6">
                  <div className="mb-1 flex items-center justify-between">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-600">
                      Percentile Radar vs League Peers
                    </p>
                    <span className="font-mono text-[10px] font-semibold text-[#047857]">
                      0–100 scale
                    </span>
                  </div>
                  <div className="h-60 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart data={metrics.radar} outerRadius="72%">
                        <PolarGrid stroke="#CBD5E1" />
                        <PolarAngleAxis
                          dataKey="stat"
                          tick={{ fill: '#334155', fontSize: 11, fontWeight: 600 }}
                        />
                        <PolarRadiusAxis
                          angle={30}
                          domain={[0, 100]}
                          tick={false}
                          axisLine={false}
                        />
                        <Radar
                          name={player.name}
                          dataKey="score"
                          stroke={accent}
                          fill={accent}
                          fillOpacity={0.28}
                          strokeWidth={2}
                        />
                        <Tooltip
                          formatter={(_val, _name, item) => [
                            `${item.payload.raw} (${item.payload.score}/100)`,
                            item.payload.stat,
                          ]}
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

                <div className="grid grid-cols-2 gap-3 md:col-span-6">
                  <div className="rounded-xl border border-[#DCE3EC] bg-white p-3.5">
                    <p className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase text-slate-500">
                      <Target className="h-3 w-3 text-[#047857]" /> Goals vs xG
                    </p>
                    <p className="mt-1 font-display text-3xl font-extrabold tabular-nums text-[#0A1628]">
                      {player.goals}{' '}
                      <span className="text-base font-semibold text-slate-400">
                        / {player.expectedGoals.toFixed(1)}
                      </span>
                    </p>
                    <p
                      className={cn(
                        'mt-0.5 font-mono text-[11px] font-bold',
                        player.xgDelta >= 0 ? 'text-emerald-700' : 'text-rose-600',
                      )}
                    >
                      {player.xgDelta >= 0 ? '+' : ''}
                      {player.xgDelta.toFixed(2)} G−xG
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#DCE3EC] bg-white p-3.5">
                    <p className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase text-slate-500">
                      <Sparkles className="h-3 w-3 text-sky-600" /> Assists vs xA
                    </p>
                    <p className="mt-1 font-display text-3xl font-extrabold tabular-nums text-[#0A1628]">
                      {player.assists}{' '}
                      <span className="text-base font-semibold text-slate-400">
                        / {player.expectedAssists.toFixed(1)}
                      </span>
                    </p>
                    <p
                      className={cn(
                        'mt-0.5 font-mono text-[11px] font-bold',
                        metrics.xaDelta >= 0 ? 'text-emerald-700' : 'text-rose-600',
                      )}
                    >
                      {metrics.xaDelta >= 0 ? '+' : ''}
                      {metrics.xaDelta.toFixed(2)} A−xA
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#DCE3EC] bg-white p-3.5">
                    <p className="font-mono text-[10px] font-bold uppercase text-slate-500">
                      Output / 90 Mins
                    </p>
                    <p className="mt-1 font-display text-2xl font-extrabold tabular-nums text-[#0A1628]">
                      {metrics.gi90.toFixed(2)} <span className="text-sm font-medium text-slate-500">G+A</span>
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-600">
                      {metrics.goals90.toFixed(2)} G · {metrics.assists90.toFixed(2)} A
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#DCE3EC] bg-white p-3.5">
                    <p className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase text-slate-500">
                      <Shield className="h-3 w-3 text-amber-600" /> Impact &amp; BPS
                    </p>
                    <p className="mt-1 font-display text-2xl font-extrabold tabular-nums text-[#0A1628]">
                      {player.ictIndex.toFixed(1)} <span className="text-sm font-medium text-slate-500">ICT</span>
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-600">
                      {player.bps} BPS · {player.bonus} Bonus · {player.cleanSheets} CS
                    </p>
                  </div>

                  <div className="col-span-2 grid grid-cols-3 gap-2 rounded-xl border border-[#DCE3EC] bg-[#F4F7FB] p-3 text-center">
                    <div>
                      <p className="font-mono text-[10px] uppercase text-slate-500">Influence</p>
                      <p className="font-mono text-sm font-bold tabular-nums text-[#0A1628]">
                        {player.influence.toFixed(0)}
                      </p>
                    </div>
                    <div className="border-x border-[#DCE3EC]">
                      <p className="font-mono text-[10px] uppercase text-slate-500">Creativity</p>
                      <p className="font-mono text-sm font-bold tabular-nums text-[#0A1628]">
                        {player.creativity.toFixed(0)}
                      </p>
                    </div>
                    <div>
                      <p className="font-mono text-[10px] uppercase text-slate-500">Threat</p>
                      <p className="font-mono text-sm font-bold tabular-nums text-[#0A1628]">
                        {player.threat.toFixed(0)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
