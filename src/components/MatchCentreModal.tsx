import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bookmark, BookmarkCheck, Check, X } from 'lucide-react';
import type { Fixture, ModelKey, TeamInfo } from '../../shared/types';
import { ClubCrest } from './ClubCrest';
import { AnimatedNumber } from './AnimatedNumber';
import { TacticalPitch } from './TacticalPitch';
import { HeadToHeadLineupBoard } from './HeadToHeadLineupBoard';
import { modalBackdrop, modalSurface } from '../lib/motion';
import { cn, formatKickoff, formatPct } from '../lib/utils';

interface MatchCentreModalProps {
  fixture: Fixture | null;
  homeTeam?: TeamInfo | null;
  awayTeam?: TeamInfo | null;
  isSaved: boolean;
  isSaving: boolean;
  isSignedIn: boolean;
  onSaveToggle: (fixture: Fixture) => void;
  onClose: () => void;
  onOpenTeam?: (teamId: number) => void;
}

const MODEL_LABELS: { key: ModelKey; label: string }[] = [
  { key: 'ensemble', label: 'Ensemble' },
  { key: 'dixonColes', label: 'Dixon-Coles' },
  { key: 'poisson', label: 'Poisson' },
  { key: 'logistic', label: 'Logistic Reg.' },
  { key: 'gradientBoost', label: 'Boosted Trees' },
];

export function MatchCentreModal({
  fixture,
  homeTeam,
  awayTeam,
  isSaved,
  isSaving,
  isSignedIn,
  onSaveToggle,
  onClose,
  onOpenTeam,
}: MatchCentreModalProps) {
  const [tab, setTab] = useState<'forecast' | 'tactics' | 'events'>('forecast');
  const [selectedModel, setSelectedModel] = useState<ModelKey>('ensemble');

  useEffect(() => {
    if (!fixture) return;
    setTab('forecast');
    setSelectedModel('ensemble');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fixture, onClose]);

  return (
    <AnimatePresence>
      {fixture && (
        <motion.div
          variants={modalBackdrop}
          initial="initial"
          animate="animate"
          exit="exit"
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 backdrop-blur-sm sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={`${fixture.homeTeamName} vs ${fixture.awayTeamName} match centre`}
        >
          <motion.div
            variants={modalSurface}
            initial="initial"
            animate="animate"
            exit="exit"
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
          >
            {/* Vibrant Stadium Broadcast Header (shrink-0 prevents flexbox clipping of team names!) */}
            <div className="pl-royal-banner relative shrink-0 overflow-hidden px-6 pb-5 pt-5">
              <img
                src="/src/assets/images/match_centre_pitch_1798476192718.jpg"
                alt=""
                aria-hidden="true"
                className="absolute inset-0 h-full w-full object-cover opacity-20 mix-blend-luminosity"
              />
              <div className="absolute inset-0 bg-[#0A1628]/80" />

              <div className="relative flex items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2 text-xs text-white/85">
                  <span className="font-mono font-bold text-[#00E676]">Matchweek {fixture.matchweek}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatKickoff(fixture.kickoffTime)}</span>
                  {homeTeam?.stadium && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{homeTeam.stadium}</span>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => onSaveToggle(fixture)}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0',
                      isSaved
                        ? 'border-[#00E676] bg-[#00E676] text-[#06101E]'
                        : 'border-white/25 bg-white/10 text-white hover:bg-white/20',
                    )}
                    title={isSignedIn ? 'Save prediction snapshot to your account' : 'Sign in to save predictions'}
                  >
                    {isSaved ? (
                      <>
                        <BookmarkCheck className="h-3.5 w-3.5" />
                        Saved
                      </>
                    ) : (
                      <>
                        <Bookmark className="h-3.5 w-3.5" />
                        {isSignedIn ? 'Save Pick' : 'Sign in to Save'}
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close match centre"
                    className="rounded-xl border border-white/25 bg-white/10 p-1.5 text-white transition-colors hover:bg-white/20"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Crest & Score / Prediction Hero */}
              <div className="relative mt-6 grid grid-cols-3 items-center gap-4">
                <button
                  type="button"
                  onClick={() => onOpenTeam?.(fixture.homeTeamId)}
                  className="flex flex-col items-center gap-2 text-center transition-opacity hover:opacity-85 sm:flex-row sm:text-left"
                >
                  <ClubCrest
                    src={fixture.homeCrestUrl}
                    name={fixture.homeTeamName}
                    shortName={fixture.homeShortName}
                    color={fixture.homeColor}
                    size="xl"
                  />
                  <div>
                    <p className="font-display text-2xl font-bold leading-tight text-white sm:text-3xl">
                      {fixture.homeTeamName}
                    </p>
                    <p className="font-mono text-xs tabular-nums text-emerald-300">
                      <AnimatedNumber value={fixture.prediction.models[selectedModel].homeXg} decimals={2} /> xG
                    </p>
                  </div>
                </button>

                <div className="flex flex-col items-center text-center">
                  {fixture.status === 'finished' || fixture.status === 'live' ? (
                    <>
                      <span className="font-mono text-[11px] text-slate-400">
                        {fixture.status === 'live' ? `Live · ${fixture.minutes}'` : 'Final Score'}
                      </span>
                      <p className="mt-1 font-display text-5xl font-bold leading-none tabular-nums text-white sm:text-6xl">
                        {fixture.homeScore ?? 0} – {fixture.awayScore ?? 0}
                      </p>
                      <p className="mt-1 font-mono text-xs text-slate-400">
                        Model forecast: {fixture.prediction.mostLikelyScore}
                      </p>
                    </>
                  ) : (
                    <>
                      <span className="font-mono text-[11px] text-emerald-400">Most Likely Score</span>
                      <p className="mt-1 font-display text-5xl font-bold leading-none tabular-nums text-white sm:text-6xl">
                        {fixture.prediction.mostLikelyScore}
                      </p>
                      <p className="mt-1 font-mono text-xs text-slate-400">
                        {formatPct(fixture.prediction.mostLikelyScoreProb)} · {fixture.prediction.confidence} confidence
                      </p>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onOpenTeam?.(fixture.awayTeamId)}
                  className="flex flex-col-reverse items-center gap-2 text-center transition-opacity hover:opacity-85 sm:flex-row sm:justify-end sm:text-right"
                >
                  <div>
                    <p className="font-display text-2xl font-bold leading-tight text-white sm:text-3xl">
                      {fixture.awayTeamName}
                    </p>
                    <p className="font-mono text-xs tabular-nums text-sky-300">
                      <AnimatedNumber value={fixture.prediction.models[selectedModel].awayXg} decimals={2} /> xG
                    </p>
                  </div>
                  <ClubCrest
                    src={fixture.awayCrestUrl}
                    name={fixture.awayTeamName}
                    shortName={fixture.awayShortName}
                    color={fixture.awayColor}
                    size="xl"
                  />
                </button>
              </div>

              {/* Section Tabs */}
              <div className="relative mt-6 flex items-center gap-1 border-b border-white/20 pb-0">
                {[
                  { id: 'forecast', label: 'Prediction & Markets' },
                  { id: 'tactics', label: 'Tactical Pitch' },
                  { id: 'events', label: fixture.events.length > 0 ? `Match Events (${fixture.events.length})` : 'Availability & News' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id as typeof tab)}
                    className={cn(
                      'relative px-4 py-2.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0',
                      tab === t.id ? 'text-[#00E676]' : 'text-white/75 hover:text-white',
                    )}
                  >
                    {t.label}
                    {tab === t.id && (
                      <motion.span
                        layoutId="match-modal-tab"
                        className="absolute inset-x-2 bottom-0 h-0.5 bg-[#00E676]"
                      />
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Scrollable Light Content */}
            <div className="min-h-0 flex-1 overflow-y-auto bg-[#EEF2F7] px-6 py-6 text-slate-900">
              {tab === 'forecast' && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">Outcome Probabilities (1X2)</h3>
                      <p className="text-xs text-slate-500">
                        Compare the calibrated ensemble against each underlying model.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white p-0.5 shadow-sm">
                      {MODEL_LABELS.map((m) => (
                        <button
                          key={m.key}
                          type="button"
                          onClick={() => setSelectedModel(m.key)}
                          className={cn(
                            'rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors whitespace-nowrap shrink-0',
                            selectedModel === m.key
                              ? 'bg-[#0A1628] text-white'
                              : 'text-slate-600 hover:text-slate-900',
                          )}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {(() => {
                    const active = fixture.prediction.models[selectedModel];
                    return (
                      <div className="space-y-3">
                        <div className="grid grid-cols-3 gap-3">
                          <div className="rounded-xl border border-emerald-200 bg-white p-4 shadow-sm">
                            <p className="text-xs font-medium text-slate-500">Home Win ({fixture.homeShortName})</p>
                            <p className="mt-1 font-display text-3xl font-extrabold tabular-nums text-emerald-700">
                              <AnimatedNumber value={active.homeWin * 100} decimals={1} suffix="%" />
                            </p>
                          </div>
                          <div className="rounded-xl border border-amber-200 bg-white p-4 shadow-sm">
                            <p className="text-xs font-medium text-slate-500">Draw</p>
                            <p className="mt-1 font-display text-3xl font-extrabold tabular-nums text-amber-600">
                              <AnimatedNumber value={active.draw * 100} decimals={1} suffix="%" />
                            </p>
                          </div>
                          <div className="rounded-xl border border-sky-200 bg-white p-4 shadow-sm">
                            <p className="text-xs font-medium text-slate-500">Away Win ({fixture.awayShortName})</p>
                            <p className="mt-1 font-display text-3xl font-extrabold tabular-nums text-sky-700">
                              <AnimatedNumber value={active.awayWin * 100} decimals={1} suffix="%" />
                            </p>
                          </div>
                        </div>
                        <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${active.homeWin * 100}%` }}
                            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                            className="h-full bg-[#00B66A]"
                          />
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${active.draw * 100}%` }}
                            transition={{ duration: 0.5, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
                            className="h-full bg-[#EAB308]"
                          />
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${active.awayWin * 100}%` }}
                            transition={{ duration: 0.5, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
                            className="h-full bg-[#0284C7]"
                          />
                        </div>
                      </div>
                    );
                  })()}

                  <div className="grid gap-6 lg:grid-cols-2">
                    <div className="space-y-4">
                      <h4 className="text-sm font-bold text-slate-900">Goal Markets</h4>
                      <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white px-4 shadow-sm">
                        {[
                          { label: 'Both Teams to Score (Yes)', val: fixture.prediction.bttsYes },
                          { label: 'Both Teams to Score (No)', val: fixture.prediction.bttsNo },
                          { label: 'Over 1.5 Total Goals', val: fixture.prediction.over15 },
                          { label: 'Over 2.5 Total Goals', val: fixture.prediction.over25 },
                          { label: 'Under 2.5 Total Goals', val: fixture.prediction.under25 },
                          { label: 'Over 3.5 Total Goals', val: fixture.prediction.over35 },
                        ].map((row) => (
                          <div key={row.label} className="flex items-center justify-between py-2.5 text-xs">
                            <span className="font-medium text-slate-700">{row.label}</span>
                            <div className="flex items-center gap-3">
                              <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-200">
                                <div
                                  className="h-full rounded-full bg-[#00B66A]"
                                  style={{ width: `${row.val * 100}%` }}
                                />
                              </div>
                              <span className="w-12 text-right font-mono font-bold tabular-nums text-slate-900">
                                {formatPct(row.val)}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="space-y-2.5">
                        <h4 className="text-sm font-bold text-slate-900">Analytical Summary</h4>
                        <ul className="space-y-2 text-xs leading-relaxed text-slate-700">
                          {fixture.prediction.explanation.map((line, i) => (
                            <li key={i} className="flex gap-2">
                              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                              <span>{line}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-bold text-slate-900">Exact Scoreline Matrix</h4>
                        <span className="text-[11px] font-medium text-slate-500">
                          Rows: {fixture.homeShortName} · Cols: {fixture.awayShortName}
                        </span>
                      </div>
                      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                        <table className="w-full border-collapse text-center font-mono text-[11px] tabular-nums">
                          <thead>
                            <tr>
                              <th className="p-1 text-slate-400">H \ A</th>
                              {[0, 1, 2, 3, 4].map((a) => (
                                <th key={a} className="p-1 font-bold text-sky-700">{a}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {[0, 1, 2, 3, 4].map((h) => (
                              <tr key={h}>
                                <td className="p-1 font-bold text-emerald-700">{h}</td>
                                {[0, 1, 2, 3, 4].map((a) => {
                                  const p = fixture.prediction.scoreMatrix[h]?.[a] ?? 0;
                                  const intensity = Math.min(0.85, p * 5.2);
                                  const isTop = fixture.prediction.mostLikelyScore === `${h}-${a}`;
                                  return (
                                    <td
                                      key={a}
                                      className={cn(
                                        'rounded p-2 font-semibold',
                                        intensity > 0.45 ? 'text-white' : 'text-slate-800',
                                        isTop && 'ring-2 ring-[#0A1628]',
                                      )}
                                      style={{
                                        backgroundColor: `rgba(0, 182, 106, ${intensity.toFixed(2)})`,
                                      }}
                                    >
                                      {(p * 100).toFixed(1)}%
                                    </td>
                                  );
                                })}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="space-y-1.5 pt-1">
                        <h4 className="text-xs font-bold text-slate-700">Feature Edge Breakdown</h4>
                        <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white px-3 shadow-sm">
                          {fixture.prediction.factors.map((f) => (
                            <div key={f.label} className="grid grid-cols-3 items-center py-2 text-[11px]">
                              <span
                                className={cn(
                                  'font-mono tabular-nums',
                                  f.advantage === 'home' ? 'font-bold text-emerald-700' : 'text-slate-600',
                                )}
                              >
                                {f.homeValue}
                              </span>
                              <span className="text-center font-medium text-slate-500">{f.label}</span>
                              <span
                                className={cn(
                                  'text-right font-mono tabular-nums',
                                  f.advantage === 'away' ? 'font-bold text-sky-700' : 'text-slate-600',
                                )}
                              >
                                {f.awayValue}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {tab === 'tactics' &&
                (homeTeam && awayTeam ? (
                  <HeadToHeadLineupBoard homeTeam={homeTeam} awayTeam={awayTeam} />
                ) : (
                  <TacticalPitch
                    homeShort={fixture.homeShortName}
                    awayShort={fixture.awayShortName}
                    homeColor={fixture.homeColor}
                    awayColor={fixture.awayColor}
                    homeAttack={homeTeam?.attackRating ?? 1}
                    awayAttack={awayTeam?.attackRating ?? 1}
                    defaultFormation={homeTeam?.defaultFormation ?? '4-3-3'}
                  />
                ))}

              {tab === 'events' && (
                <div className="space-y-6">
                  {fixture.events.length > 0 ? (
                    <div className="space-y-2">
                      <h4 className="text-sm font-bold text-slate-900">Recorded Match Events</h4>
                      <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white px-4 shadow-sm">
                        {fixture.events.map((ev, i) => (
                          <div key={i} className="flex items-center justify-between py-2.5 text-xs">
                            <span
                              className={cn(
                                'font-bold',
                                ev.side === 'home' ? 'text-emerald-700' : 'text-sky-700',
                              )}
                            >
                              {ev.side === 'home' ? fixture.homeShortName : fixture.awayShortName} · {ev.player}
                            </span>
                            <span className="font-mono text-slate-600">
                              {ev.type.replace('_', ' ')} ({ev.value})
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="grid gap-4 sm:grid-cols-2">
                      {[
                        { team: fixture.homeTeamName, injuries: homeTeam?.injuries ?? [] },
                        { team: fixture.awayTeamName, injuries: awayTeam?.injuries ?? [] },
                      ].map((group) => (
                        <div key={group.team} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                          <h4 className="text-sm font-bold text-slate-900">{group.team} Availability</h4>
                          {group.injuries.length === 0 ? (
                            <p className="mt-2 text-xs text-slate-500">No active injury flags reported.</p>
                          ) : (
                            <ul className="mt-3 divide-y divide-slate-100 text-xs">
                              {group.injuries.map((inj, idx) => (
                                <li key={idx} className="py-2">
                                  <div className="flex items-center justify-between">
                                    <span className="font-bold text-slate-900">{inj.name}</span>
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
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
