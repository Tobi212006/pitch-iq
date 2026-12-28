import type {
  StandingRow,
  TacticalPlayerProfile,
  TeamInfo,
  TeamTacticalReport,
} from '../shared/types.ts';
import type { RawPlayerSummary } from './eplDataService.ts';
import { buildExpectedStartingXi } from './playerRoleAtlas.ts';

function classifyPlayerRole(p: RawPlayerSummary): { role: string; instruction: string } {
  const per90 = p.minutes > 0 ? 90 / p.minutes : 0;
  const xG90 = p.expectedGoals * per90;
  const xA90 = p.expectedAssists * per90;
  const creat90 = p.creativity * per90;
  const threat90 = p.threat * per90;

  if (p.position === 'GK') {
    const style = p.bps > 240 ? 'Sweeper-Keeper' : 'Shot-Stopper';
    return {
      role: style,
      instruction:
        style === 'Sweeper-Keeper'
          ? 'Operate high outside the 6-yard box to collect direct balls and initiate short build-up through centre-backs.'
          : 'Prioritize goal-line positioning on cutbacks and mix medium-range distribution toward wide outlets under press.',
    };
  }

  if (p.position === 'DEF') {
    if (xA90 >= 0.14 || creat90 >= 18) {
      return {
        role: 'Attacking Full-Back / Wing-Back',
        instruction:
          'Provide high width in possession, deliver early half-space crosses, and recover rapidly into the back line on turnovers.',
      };
    }
    if (threat90 >= 12) {
      return {
        role: 'Ball-Playing Set-Piece Defender',
        instruction:
          'Target back-post set-piece deliveries while stepping into midfield to break the first pressing line.',
      };
    }
    return {
      role: 'Holding Centre-Back',
      instruction:
        'Anchor rest defense, defend central channel duels aggressively, and keep vertical compactness with the defensive midfield pivot.',
    };
  }

  if (p.position === 'MID') {
    if (xG90 >= 0.32 && threat90 >= 26) {
      return {
        role: 'Inside Forward / Goal-Scoring 8',
        instruction:
          'Attack the weak-side half-space and penalty box late on cutbacks; press diagonally to force play wide.',
      };
    }
    if (xA90 >= 0.18 || creat90 >= 28) {
      return {
        role: 'Creative Playmaker (10 / Wide)',
        instruction:
          'Receive between the opponent’s midfield and defensive lines, play progressive through-balls, and dictate corner/free-kick quality.',
      };
    }
    return {
      role: 'Deep Pivot / Ball-Winning 6',
      instruction:
        'Protect central passing lanes ahead of the centre-backs, recycle possession cleanly under pressure, and screen transition counters.',
    };
  }

  // FWD
  if (xG90 >= 0.45) {
    return {
      role: 'Focal Point Striker (9)',
      instruction:
        'Pin both centre-backs, attack near-post and central cutbacks, and initiate the first pressing angle toward the weaker ball-playing CB.',
    };
  }
  return {
    role: 'Mobile Link Forward',
    instruction:
      'Drop briefly into midfield pockets to combine with arriving runners, then sprint behind the defensive line on wide switches.',
  };
}

export function buildTeamTacticalReport(
  team: TeamInfo,
  standing: StandingRow,
  rawPlayers: RawPlayerSummary[],
): TeamTacticalReport {
  const played = Math.max(1, standing.played);
  const gfPerGame = Math.round((standing.gf / played) * 100) / 100;
  const gaPerGame = Math.round((standing.ga / played) * 100) / 100;
  const xGPerGame = Math.round((standing.xGf / played) * 100) / 100;
  const xGaPerGame = Math.round((standing.xGa / played) * 100) / 100;
  const cleanSheetPct = Math.round((standing.cleanSheets / played) * 100);

  // Build TRUE Expected Starting XI mapped strictly to exact tactical slots (GK, LB, CB, RB, DM, CM, AM, LW, RW, ST)
  const expectedSlots = buildExpectedStartingXi(team.defaultFormation, rawPlayers, team.name);

  const playerProfiles: TacticalPlayerProfile[] = expectedSlots.map(({ slotRole, player: p }) => {
    const { role, instruction } = classifyPlayerRole(p);
    return {
      id: p.id,
      name: p.name,
      position: p.position,
      minutes: p.minutes,
      starts: p.starts,
      status: p.status,
      slotRole,
      goals: p.goals,
      assists: p.assists,
      expectedGoals: Math.round(p.expectedGoals * 100) / 100,
      expectedAssists: Math.round(p.expectedAssists * 100) / 100,
      cleanSheets: p.cleanSheets,
      bps: p.bps,
      creativity: Math.round(p.creativity),
      threat: Math.round(p.threat),
      influence: Math.round(p.influence),
      tacticalRole: role,
      instruction,
    };
  });

  const finishingDelta = gfPerGame - xGPerGame;
  const offensiveSummary =
    finishingDelta >= 0.2
      ? `${team.name} average ${gfPerGame.toFixed(2)} goals/game against ${xGPerGame.toFixed(2)} model xG (+${finishingDelta.toFixed(2)} finishing overperformance), leaning on clinical transition finishing and high-value box entries.`
      : finishingDelta <= -0.2
        ? `${team.name} generate ${xGPerGame.toFixed(2)} xG/game while scoring ${gfPerGame.toFixed(2)} goals/game (${finishingDelta.toFixed(2)} differential), indicating healthy chance creation with room for sharper final-third execution.`
        : `${team.name} track closely to underlying chance quality (${gfPerGame.toFixed(2)} goals vs ${xGPerGame.toFixed(2)} xG/game), sustaining balanced attacking output through repeatable positional structure.`;

  const defDelta = gaPerGame - xGaPerGame;
  const defensiveSummary =
    cleanSheetPct >= 35
      ? `Defensively compact with ${standing.cleanSheets} clean sheets (${cleanSheetPct}% of matches) and ${gaPerGame.toFixed(2)} goals conceded/game (${xGaPerGame.toFixed(2)} xGA). Rest-defense discipline effectively limits counter-attacking volume.`
      : defDelta > 0.25
        ? `Conceding ${gaPerGame.toFixed(2)} goals/game versus ${xGaPerGame.toFixed(2)} expected (${cleanSheetPct}% clean sheets). Tightening back-post marking and transitional spacing around the pivot should lower variance.`
        : `Allowing ${gaPerGame.toFixed(2)} goals/game (${xGaPerGame.toFixed(2)} xGA) across ${standing.played} fixtures with a ${cleanSheetPct}% clean-sheet rate. Structural balance improves noticeably in lower-block phases.`;

  const venueGap = standing.home.ppg - standing.away.ppg;
  const formationAssessment = `Primary base shape: ${team.defaultFormation} (attack rating ${team.attackRating.toFixed(2)}, defense rating ${team.defenseRating.toFixed(2)}). ${
    venueGap >= 0.55
      ? `Strong home bias (${standing.home.ppg.toFixed(2)} home PPG vs ${standing.away.ppg.toFixed(2)} away PPG) suggests higher-tempo pressing at ${team.stadium} paired with more conservative away blocks.`
      : venueGap <= -0.25
        ? `Notably effective away from home (${standing.away.ppg.toFixed(2)} away PPG vs ${standing.home.ppg.toFixed(2)} home PPG), thriving when vertical counter-attacking space opens against proactive opponents.`
        : `Consistent tactical identity across venues (${standing.home.ppg.toFixed(2)} home PPG vs ${standing.away.ppg.toFixed(2)} away PPG), sustaining structural repeatability regardless of ground.`
  }`;

  const topScorer = [...rawPlayers].sort((a, b) => b.expectedGoals - a.expectedGoals)[0];
  const topCreator = [...rawPlayers].sort((a, b) => b.expectedAssists - a.expectedAssists)[0];
  const keyAdaptations: string[] = [
    topScorer
      ? `Primary box finisher: ${topScorer.name} leads expected output (${topScorer.expectedGoals.toFixed(2)} xG, ${topScorer.goals} goals in ${topScorer.minutes} mins).`
      : `Balanced attacking distribution across forward and midfield runners.`,
    topCreator
      ? `Primary progression & chance hub: ${topCreator.name} (${topCreator.expectedAssists.toFixed(2)} xA, ${topCreator.assists} assists, creativity ${Math.round(topCreator.creativity)}).`
      : `Width and set-piece rotations share creative responsibility.`,
    `Over 2.5 goals occurs in ${standing.over25Rate.toFixed(0)}% of matches (BTTS ${standing.bttsRate.toFixed(0)}%), informing game-state substitutions after 60 minutes.`,
    team.injuries.length > 0
      ? `Squad rotation note: ${team.injuries.length} active availability flag${team.injuries.length > 1 ? 's' : ''} (${team.injuries.slice(0, 2).map((i) => i.name).join(', ')}) requiring tactical cover.`
      : `Full core rotation available with zero active availability flags reported.`,
  ];

  return {
    teamId: team.id,
    teamName: team.name,
    shortName: team.shortName,
    defaultFormation: team.defaultFormation,
    generatedAt: new Date().toISOString(),
    offensiveSummary,
    defensiveSummary,
    formationAssessment,
    keyAdaptations,
    teamMetrics: {
      goalsPerGame: gfPerGame,
      concededPerGame: gaPerGame,
      xGPerGame,
      xGaPerGame,
      homePpg: standing.home.ppg,
      awayPpg: standing.away.ppg,
      cleanSheetPct,
      bttsPct: standing.bttsRate,
      over25Pct: standing.over25Rate,
    },
    playerProfiles,
  };
}
