import { useState } from 'react';
import { Award, Flame, Shield, Sparkles, Target } from 'lucide-react';
import type { StarPlayer, StarPlayersPayload } from '../../shared/types';
import { ClubCrest } from './ClubCrest';
import { getClubEnergyAccent, getClubHeroGradient, getPlayerInitials, safeExternalUrl } from '../lib/utils';

interface StarPlayersStripProps {
  stars: StarPlayersPayload;
  onViewAll: () => void;
  onSelectTeam: (teamId: number) => void;
}

function PlayerPortrait({ player }: { player: StarPlayer }) {
  const [imgFailed, setImgFailed] = useState(false);
  const accent = getClubEnergyAccent(player.primaryColor, player.secondaryColor);
  const photo = safeExternalUrl(player.photoUrl);

  if (!photo || imgFailed) {
    return (
      <div
        className="flex h-16 w-14 shrink-0 items-center justify-center rounded-xl font-display text-xl font-extrabold text-white shadow-inner"
        style={{ background: getClubHeroGradient(player.primaryColor, player.secondaryColor) }}
      >
        {getPlayerInitials(player.name)}
      </div>
    );
  }

  return (
    <div
      className="relative h-16 w-14 shrink-0 overflow-hidden rounded-xl border border-white/25"
      style={{ background: `linear-gradient(160deg, ${accent}22 0%, ${accent}44 100%)` }}
    >
      <img
        src={photo}
        alt={player.name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="h-full w-full object-cover object-top"
      />
    </div>
  );
}

export function StarPlayersStrip({ stars, onViewAll, onSelectTeam }: StarPlayersStripProps) {
  const goldenBoot = stars.topScorers[0];
  const assistKing = stars.topAssists[0];
  const hotForm = stars.topForm[0];
  const cleanSheetWall = stars.topCleanSheets[0];

  const cards = [
    goldenBoot && {
      key: 'boot',
      title: 'Golden Boot',
      icon: Target,
      player: goldenBoot,
      statValue: String(goldenBoot.goals),
      statLabel: `Goals · ${goldenBoot.expectedGoals.toFixed(1)} xG`,
    },
    assistKing && {
      key: 'assist',
      title: 'Assist King',
      icon: Sparkles,
      player: assistKing,
      statValue: String(assistKing.assists),
      statLabel: `Assists · ${assistKing.expectedAssists.toFixed(1)} xA`,
    },
    hotForm && {
      key: 'form',
      title: 'Red-Hot Form',
      icon: Flame,
      player: hotForm,
      statValue: hotForm.form.toFixed(1),
      statLabel: `Form · ${hotForm.totalPoints} pts`,
    },
    cleanSheetWall && {
      key: 'cs',
      title: 'Clean Sheet Wall',
      icon: Shield,
      player: cleanSheetWall,
      statValue: String(cleanSheetWall.cleanSheets),
      statLabel: `Clean Sheets · ${cleanSheetWall.position}`,
    },
  ].filter(Boolean) as {
    key: string;
    title: string;
    icon: typeof Award;
    player: StarPlayer;
    statValue: string;
    statLabel: string;
  }[];

  if (cards.length === 0) return null;

  return (
    <section className="space-y-3.5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0A1628] text-[#00E676]">
            <Award className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-display text-2xl font-bold leading-none text-slate-900 sm:text-3xl">
              Season Star Players
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-600">
              Live {stars.seasonLabel} leaders across {stars.totalPlayersAnalyzed} Premier League players
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onViewAll}
          className="text-xs font-bold text-[#0A1628] hover:text-[#00A862] hover:underline whitespace-nowrap"
        >
          Explore all stars →
        </button>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(({ key, title, icon: Icon, player, statValue, statLabel }) => {
          const accent = getClubEnergyAccent(player.primaryColor, player.secondaryColor);
          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelectTeam(player.teamId)}
              className="surface-card group relative overflow-hidden rounded-2xl p-4 text-left transition-all hover:-translate-y-0.5 hover:shadow-lg"
            >
              {/* Club energy top bar */}
              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-1.5"
                style={{ background: getClubHeroGradient(player.primaryColor, player.secondaryColor) }}
              />
              {/* Faint club color radial corner wash */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full opacity-[0.12] blur-xl"
                style={{ background: accent }}
              />

              <div className="relative flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
                <span className="inline-flex items-center gap-1" style={{ color: accent }}>
                  <Icon className="h-3.5 w-3.5" />
                  {title}
                </span>
                <span className="font-mono text-slate-500">{player.shortName}</span>
              </div>

              <div className="relative mt-3 flex items-center gap-3">
                <PlayerPortrait player={player} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <ClubCrest
                      src={player.crestUrl}
                      name={player.teamName}
                      shortName={player.shortName}
                      color={accent}
                      size="xs"
                    />
                    <p className="truncate font-display text-xl font-bold leading-tight text-slate-900">
                      {player.name}
                    </p>
                  </div>
                  <p className="mt-1 font-display text-3xl font-extrabold leading-none tabular-nums" style={{ color: accent }}>
                    {statValue}
                  </p>
                  <p className="mt-0.5 font-mono text-[10px] text-slate-600">{statLabel}</p>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
