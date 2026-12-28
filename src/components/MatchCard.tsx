import { motion } from 'framer-motion';
import { ChevronRight } from 'lucide-react';
import type { Fixture } from '../../shared/types';
import { ClubCrest } from './ClubCrest';
import { cardEntrance } from '../lib/motion';
import { cn, formatKickoff, formatPct, formatRelativeCountdown, getClubEnergyAccent } from '../lib/utils';

interface MatchCardProps {
  fixture: Fixture;
  index?: number;
  onSelect: (fixture: Fixture) => void;
  compact?: boolean;
}

export function MatchCard({ fixture, index = 0, onSelect, compact = false }: MatchCardProps) {
  const { prediction, status } = fixture;
  const isFinished = status === 'finished';
  const isLive = status === 'live';

  const homeAccent = getClubEnergyAccent(fixture.homeColor);
  const awayAccent = getClubEnergyAccent(fixture.awayColor);

  const statusText = isLive
    ? `Live · ${fixture.minutes}'`
    : isFinished
      ? 'Full Time'
      : formatRelativeCountdown(fixture.kickoffTime);

  return (
    <motion.button
      type="button"
      custom={index}
      variants={cardEntrance}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: '-40px' }}
      whileHover={{ y: -3 }}
      transition={{ duration: 0.18 }}
      onClick={() => onSelect(fixture)}
      className={cn(
        'surface-card group relative flex w-full flex-col overflow-hidden rounded-2xl text-left transition-all hover:border-[#0A1628]/35 hover:shadow-xl focus-visible:ring-2 focus-visible:ring-[#0A1628]/50',
        compact ? 'p-4.5' : 'p-6',
      )}
    >
      {/* Dual-club energy top ribbon */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-1.5"
        style={{
          background: `linear-gradient(90deg, ${homeAccent} 0%, ${awayAccent} 100%)`,
        }}
      />

      {/* Subtle dual-club corner blush */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1.5 h-16 opacity-[0.06]"
        style={{
          background: `linear-gradient(90deg, ${homeAccent} 0%, transparent 45%, transparent 55%, ${awayAccent} 100%)`,
        }}
      />

      {/* Top metadata row */}
      <div className="relative flex items-center justify-between gap-2 text-xs text-slate-500">
        <div className="flex items-center gap-2 truncate">
          <span className="font-mono font-bold tabular-nums text-[#0A1628]">MW {fixture.matchweek}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{formatKickoff(fixture.kickoffTime)}</span>
        </div>
        <span
          className={cn(
            'shrink-0 font-mono text-[11px] font-bold whitespace-nowrap',
            isLive ? 'text-emerald-600' : isFinished ? 'text-slate-500' : 'text-sky-600',
          )}
        >
          {statusText}
        </span>
      </div>

      {/* Matchup row */}
      <div className="relative mt-4 flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <ClubCrest
            src={fixture.homeCrestUrl}
            name={fixture.homeTeamName}
            shortName={fixture.homeShortName}
            color={homeAccent}
            size={compact ? 'sm' : 'md'}
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-900 group-hover:text-[#0A1628]">
              {fixture.homeTeamName}
            </p>
            <p className="font-mono text-[11px] tabular-nums text-slate-500">
              {prediction.homeXg.toFixed(2)} xG
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-center px-2">
          {isFinished || isLive ? (
            <span className="font-display text-3xl font-extrabold leading-none tabular-nums text-slate-900">
              {fixture.homeScore ?? 0} – {fixture.awayScore ?? 0}
            </span>
          ) : (
            <span className="font-display text-3xl font-extrabold leading-none tabular-nums text-[#0A1628]">
              {prediction.mostLikelyScore}
            </span>
          )}
          <span className="mt-1 font-mono text-[10px] text-slate-500">
            {isFinished ? `Pred ${prediction.mostLikelyScore}` : 'Model pick'}
          </span>
        </div>

        <div className="flex min-w-0 flex-1 items-center justify-end gap-3 text-right">
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-900 group-hover:text-[#0A1628]">
              {fixture.awayTeamName}
            </p>
            <p className="font-mono text-[11px] tabular-nums text-slate-500">
              {prediction.awayXg.toFixed(2)} xG
            </p>
          </div>
          <ClubCrest
            src={fixture.awayCrestUrl}
            name={fixture.awayTeamName}
            shortName={fixture.awayShortName}
            color={awayAccent}
            size={compact ? 'sm' : 'md'}
          />
        </div>
      </div>

      {/* 1X2 Probability Bar */}
      <div className="relative mt-4 space-y-1.5">
        <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
          <div
            className="h-full bg-[#00B66A] transition-all duration-500"
            style={{ width: `${prediction.homeWin * 100}%` }}
          />
          <div
            className="h-full bg-[#EAB308] transition-all duration-500"
            style={{ width: `${prediction.draw * 100}%` }}
          />
          <div
            className="h-full bg-[#0284C7] transition-all duration-500"
            style={{ width: `${prediction.awayWin * 100}%` }}
          />
        </div>
        <div className="flex items-center justify-between font-mono text-[11px] tabular-nums text-slate-600">
          <span className={prediction.predictedOutcome === 'H' ? 'font-bold text-emerald-700' : ''}>
            H {formatPct(prediction.homeWin, 0)}
          </span>
          <span className={prediction.predictedOutcome === 'D' ? 'font-bold text-amber-700' : ''}>
            D {formatPct(prediction.draw, 0)}
          </span>
          <span className={prediction.predictedOutcome === 'A' ? 'font-bold text-sky-700' : ''}>
            A {formatPct(prediction.awayWin, 0)}
          </span>
        </div>
      </div>

      {/* Footer hairline */}
      <div className="relative mt-3.5 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-600">
        <div className="flex items-center gap-2 font-mono tabular-nums">
          <span>BTTS {formatPct(prediction.bttsYes, 0)}</span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span>O2.5 {formatPct(prediction.over25, 0)}</span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span className="font-semibold text-amber-700">{prediction.confidence}</span>
        </div>
        <span className="inline-flex items-center gap-1 font-bold text-[#0A1628] group-hover:text-emerald-700">
          Analyze
          <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>
    </motion.button>
  );
}
