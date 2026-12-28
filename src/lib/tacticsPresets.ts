export type BoardFormat = '4v4' | '5v5' | '7v7' | '9v9' | '11v11';

export type DrawTool = 'select' | 'pass' | 'curve' | 'run' | 'dribble' | 'zone';

export interface BoardToken {
  id: string;
  team: 'home' | 'away';
  label: string;
  name?: string;
  number?: number;
  x: number; // 0..100 pitch X
  y: number; // 0..100 pitch Y
}

export interface BoardDrawing {
  id: string;
  type: 'pass' | 'curve' | 'run' | 'dribble' | 'zone';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  cx?: number;
  cy?: number;
}

export interface BoardPhase {
  id: string;
  name: string;
  notes?: string;
  tokens: BoardToken[];
  ball: { x: number; y: number };
  drawings: BoardDrawing[];
}

export interface FormationTemplate {
  key: string;
  label: string;
  positions: { label: string; x: number; y: number }[];
}

export interface CoachingSession {
  id: string;
  title: string;
  format: BoardFormat;
  focus: string;
  summary: string;
  coachingPoints: string[];
  phases: BoardPhase[];
}

export const FORMAT_FORMATIONS: Record<BoardFormat, FormationTemplate[]> = {
  '4v4': [
    {
      key: 'diamond',
      label: '1-2-1 Diamond',
      positions: [
        { label: 'GK', x: 10, y: 50 },
        { label: 'LW', x: 26, y: 24 },
        { label: 'RW', x: 26, y: 76 },
        { label: 'ST', x: 42, y: 50 },
      ],
    },
    {
      key: 'square',
      label: '2-2 Square',
      positions: [
        { label: 'CB', x: 16, y: 30 },
        { label: 'CB', x: 16, y: 70 },
        { label: 'FW', x: 38, y: 30 },
        { label: 'FW', x: 38, y: 70 },
      ],
    },
  ],
  '5v5': [
    {
      key: '1-2-1',
      label: '1-1-2-1',
      positions: [
        { label: 'GK', x: 6, y: 50 },
        { label: 'CB', x: 18, y: 50 },
        { label: 'LW', x: 30, y: 22 },
        { label: 'RW', x: 30, y: 78 },
        { label: 'ST', x: 43, y: 50 },
      ],
    },
    {
      key: '2-1-1',
      label: '1-2-1-1',
      positions: [
        { label: 'GK', x: 6, y: 50 },
        { label: 'LB', x: 19, y: 30 },
        { label: 'RB', x: 19, y: 70 },
        { label: 'CM', x: 32, y: 50 },
        { label: 'ST', x: 44, y: 50 },
      ],
    },
  ],
  '7v7': [
    {
      key: '2-3-1',
      label: '2-3-1',
      positions: [
        { label: 'GK', x: 6, y: 50 },
        { label: 'LB', x: 18, y: 30 },
        { label: 'RB', x: 18, y: 70 },
        { label: 'LM', x: 31, y: 18 },
        { label: 'CM', x: 30, y: 50 },
        { label: 'RM', x: 31, y: 82 },
        { label: 'ST', x: 44, y: 50 },
      ],
    },
    {
      key: '3-2-1',
      label: '3-2-1',
      positions: [
        { label: 'GK', x: 6, y: 50 },
        { label: 'LB', x: 17, y: 22 },
        { label: 'CB', x: 15, y: 50 },
        { label: 'RB', x: 17, y: 78 },
        { label: 'CM', x: 31, y: 34 },
        { label: 'CM', x: 31, y: 66 },
        { label: 'ST', x: 45, y: 50 },
      ],
    },
  ],
  '9v9': [
    {
      key: '3-2-3',
      label: '3-2-3',
      positions: [
        { label: 'GK', x: 6, y: 50 },
        { label: 'LB', x: 17, y: 20 },
        { label: 'CB', x: 15, y: 50 },
        { label: 'RB', x: 17, y: 80 },
        { label: 'CM', x: 29, y: 34 },
        { label: 'CM', x: 29, y: 66 },
        { label: 'LW', x: 43, y: 18 },
        { label: 'ST', x: 45, y: 50 },
        { label: 'RW', x: 43, y: 82 },
      ],
    },
    {
      key: '3-3-2',
      label: '3-3-2',
      positions: [
        { label: 'GK', x: 6, y: 50 },
        { label: 'LB', x: 17, y: 22 },
        { label: 'CB', x: 15, y: 50 },
        { label: 'RB', x: 17, y: 78 },
        { label: 'LM', x: 30, y: 18 },
        { label: 'CM', x: 28, y: 50 },
        { label: 'RM', x: 30, y: 82 },
        { label: 'ST', x: 44, y: 36 },
        { label: 'ST', x: 44, y: 64 },
      ],
    },
  ],
  '11v11': [
    {
      key: '4-3-3',
      label: '4-3-3',
      positions: [
        { label: 'GK', x: 5, y: 50 },
        { label: 'LB', x: 16, y: 16 },
        { label: 'CB', x: 14, y: 38 },
        { label: 'CB', x: 14, y: 62 },
        { label: 'RB', x: 16, y: 84 },
        { label: 'DM', x: 27, y: 50 },
        { label: 'CM', x: 33, y: 28 },
        { label: 'CM', x: 33, y: 72 },
        { label: 'LW', x: 44, y: 18 },
        { label: 'ST', x: 47, y: 50 },
        { label: 'RW', x: 44, y: 82 },
      ],
    },
    {
      key: '4-2-3-1',
      label: '4-2-3-1',
      positions: [
        { label: 'GK', x: 5, y: 50 },
        { label: 'LB', x: 16, y: 16 },
        { label: 'CB', x: 14, y: 38 },
        { label: 'CB', x: 14, y: 62 },
        { label: 'RB', x: 16, y: 84 },
        { label: 'DM', x: 26, y: 36 },
        { label: 'DM', x: 26, y: 64 },
        { label: 'LW', x: 38, y: 20 },
        { label: 'AM', x: 39, y: 50 },
        { label: 'RW', x: 38, y: 80 },
        { label: 'ST', x: 47, y: 50 },
      ],
    },
    {
      key: '3-5-2',
      label: '3-5-2',
      positions: [
        { label: 'GK', x: 5, y: 50 },
        { label: 'CB', x: 15, y: 26 },
        { label: 'CB', x: 13, y: 50 },
        { label: 'CB', x: 15, y: 74 },
        { label: 'LWB', x: 29, y: 12 },
        { label: 'CM', x: 29, y: 34 },
        { label: 'DM', x: 25, y: 50 },
        { label: 'CM', x: 29, y: 66 },
        { label: 'RWB', x: 29, y: 88 },
        { label: 'ST', x: 46, y: 37 },
        { label: 'ST', x: 46, y: 63 },
      ],
    },
    {
      key: '4-4-2',
      label: '4-4-2',
      positions: [
        { label: 'GK', x: 5, y: 50 },
        { label: 'LB', x: 16, y: 16 },
        { label: 'CB', x: 14, y: 38 },
        { label: 'CB', x: 14, y: 62 },
        { label: 'RB', x: 16, y: 84 },
        { label: 'LM', x: 30, y: 17 },
        { label: 'CM', x: 29, y: 39 },
        { label: 'CM', x: 29, y: 61 },
        { label: 'RM', x: 30, y: 83 },
        { label: 'ST', x: 46, y: 37 },
        { label: 'ST', x: 46, y: 63 },
      ],
    },
  ],
};

export function computeDefaultCurveControl(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  flip = false,
): { cx: number; cy: number } {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.max(1, Math.hypot(dx, dy));
  const offset = Math.min(18, len * 0.28) * (flip ? -1 : 1);
  return {
    cx: Math.round((mx - (dy / len) * offset) * 10) / 10,
    cy: Math.round((my + (dx / len) * offset) * 10) / 10,
  };
}

export function createInitialTokens(format: BoardFormat, formationKey: string): BoardToken[] {
  const templates = FORMAT_FORMATIONS[format];
  const tpl = templates.find((t) => t.key === formationKey) ?? templates[0];
  const home = tpl.positions.map((p, idx) => ({
    id: `h-${idx}`,
    team: 'home' as const,
    label: p.label,
    number: idx + 1,
    x: p.x,
    y: p.y,
  }));
  const away = tpl.positions.map((p, idx) => ({
    id: `a-${idx}`,
    team: 'away' as const,
    label: p.label,
    number: idx + 1,
    x: 100 - p.x,
    y: 100 - p.y,
  }));
  return [...home, ...away];
}

export const COACHING_SESSIONS: CoachingSession[] = [
  {
    id: 'high-press-433',
    title: 'High Press Trigger vs Back Four',
    format: '11v11',
    focus: 'Out of Possession · Pressing Trap',
    summary:
      'Use the striker’s curved pressing run to force the opponent’s centre-back toward the full-back, then lock the touchline with the winger and near-side 8.',
    coachingPoints: [
      'Striker curves run to screen the pivot (6) passing lane.',
      'Near-side winger jumps on the pass trigger toward the full-back.',
      'Weak-side winger tucks narrow inside the half-space to stop switches.',
    ],
    phases: [
      {
        id: 'p1',
        name: '1. Setup Shape',
        notes: 'Hold a compact 4-3-3 mid-block; striker angles body to cut off the switch to the far centre-back.',
        tokens: createInitialTokens('11v11', '4-3-3'),
        ball: { x: 86, y: 38 },
        drawings: [
          { id: 'd1', type: 'run', x1: 47, y1: 50, x2: 74, y2: 36 },
          { id: 'd2', type: 'curve', x1: 86, y1: 38, x2: 84, y2: 18, cx: 88, cy: 28 },
        ],
      },
      {
        id: 'p2',
        name: '2. Press Trigger',
        notes: 'As the ball travels wide, LW sprints on the out-to-in arc while LCM locks onto the near pivot.',
        tokens: createInitialTokens('11v11', '4-3-3').map((t) => {
          if (t.id === 'h-9') return { ...t, x: 75, y: 36 };
          if (t.id === 'h-8') return { ...t, x: 74, y: 18 };
          if (t.id === 'h-6') return { ...t, x: 60, y: 26 };
          if (t.id === 'h-5') return { ...t, x: 52, y: 46 };
          if (t.id === 'h-10') return { ...t, x: 58, y: 66 };
          return t;
        }),
        ball: { x: 84, y: 18 },
        drawings: [
          { id: 'd3', type: 'zone', x1: 78, y1: 18, x2: 86, y2: 26 },
          { id: 'd4', type: 'run', x1: 60, y1: 26, x2: 71, y2: 22 },
        ],
      },
      {
        id: 'p3',
        name: '3. Win & Attack',
        notes: 'Immediate vertical ball to the #9 or whipped far-post switch to the arriving RW.',
        tokens: createInitialTokens('11v11', '4-3-3').map((t) => {
          if (t.id === 'h-9') return { ...t, x: 82, y: 48 };
          if (t.id === 'h-8') return { ...t, x: 78, y: 21 };
          if (t.id === 'h-6') return { ...t, x: 68, y: 30 };
          if (t.id === 'h-5') return { ...t, x: 56, y: 46 };
          if (t.id === 'h-10') return { ...t, x: 76, y: 74 };
          return t;
        }),
        ball: { x: 78, y: 21 },
        drawings: [
          { id: 'd5', type: 'pass', x1: 78, y1: 21, x2: 82, y2: 48 },
          { id: 'd6', type: 'curve', x1: 78, y1: 21, x2: 88, y2: 64, cx: 88, cy: 36 },
        ],
      },
    ],
  },
  {
    id: 'third-man-7v7',
    title: 'Third-Man Run Wide Triangle',
    format: '7v7',
    focus: 'In Possession · Progression',
    summary:
      'Break a mid-block by playing vertically into the striker’s feet, bouncing back to the arriving midfielder, and slipping the overlapping wide player into space.',
    coachingPoints: [
      'Firm pass into striker triggers the layoff angle immediately.',
      'Wide player delays the run until the striker receives facing goal-back.',
      'Protect the centre with a resting full-back behind the ball.',
    ],
    phases: [
      {
        id: 'tp1',
        name: '1. Entry Pass',
        notes: 'CM punches a crisp pass into the striker while LM holds width ready to accelerate.',
        tokens: createInitialTokens('7v7', '2-3-1'),
        ball: { x: 30, y: 50 },
        drawings: [
          { id: 'td1', type: 'pass', x1: 30, y1: 50, x2: 48, y2: 50 },
          { id: 'td2', type: 'run', x1: 31, y1: 18, x2: 64, y2: 20 },
        ],
      },
      {
        id: 'tp2',
        name: '2. Bounce & Overlap',
        notes: 'One-touch layoff sets up the third-man forward ball while LM runs blindside.',
        tokens: createInitialTokens('7v7', '2-3-1').map((t) => {
          if (t.id === 'h-6') return { ...t, x: 54, y: 48 };
          if (t.id === 'h-4') return { ...t, x: 42, y: 38 };
          if (t.id === 'h-3') return { ...t, x: 56, y: 18 };
          if (t.id === 'h-5') return { ...t, x: 52, y: 78 };
          return t;
        }),
        ball: { x: 54, y: 48 },
        drawings: [
          { id: 'td3', type: 'pass', x1: 54, y1: 48, x2: 42, y2: 38 },
          { id: 'td4', type: 'run', x1: 56, y1: 18, x2: 76, y2: 20 },
        ],
      },
      {
        id: 'tp3',
        name: '3. Release Behind',
        notes: 'Wrap the curved through-ball into the wide channel and cut back to the striker.',
        tokens: createInitialTokens('7v7', '2-3-1').map((t) => {
          if (t.id === 'h-6') return { ...t, x: 76, y: 52 };
          if (t.id === 'h-4') return { ...t, x: 52, y: 38 };
          if (t.id === 'h-3') return { ...t, x: 76, y: 20 };
          if (t.id === 'h-5') return { ...t, x: 72, y: 76 };
          return t;
        }),
        ball: { x: 76, y: 20 },
        drawings: [
          { id: 'td5', type: 'curve', x1: 52, y1: 38, x2: 76, y2: 20, cx: 61, cy: 22 },
          { id: 'td6', type: 'pass', x1: 76, y1: 20, x2: 78, y2: 50 },
        ],
      },
    ],
  },
  {
    id: 'diamond-switch-5v5',
    title: 'Quick Diamond Switch (5v5)',
    format: '5v5',
    focus: 'Small-Sided · Creating 2v1',
    summary:
      'Draw the opponent press onto one touchline, circulate through the pivot defender, and release the weak-side winger into an isolated 1v1.',
    coachingPoints: [
      'Body shape open to see both wings on every touch.',
      'Pivot defender adjusts depth to create a clear back-pass angle.',
      'Weak-side winger stays wide until the ball leaves the strong side.',
    ],
    phases: [
      {
        id: 'dp1',
        name: '1. Overload Left',
        notes: 'Bait the defenders left, then drop back quickly to the pivot with body open.',
        tokens: createInitialTokens('5v5', '1-2-1'),
        ball: { x: 30, y: 22 },
        drawings: [
          { id: 'dd1', type: 'pass', x1: 30, y1: 22, x2: 18, y2: 50 },
        ],
      },
      {
        id: 'dp2',
        name: '2. Pivot Switch',
        notes: 'Curved switch splits the press and isolates the weak-side winger 1v1.',
        tokens: createInitialTokens('5v5', '1-2-1').map((t) => {
          if (t.id === 'h-1') return { ...t, x: 24, y: 50 };
          if (t.id === 'h-2') return { ...t, x: 42, y: 20 };
          if (t.id === 'h-3') return { ...t, x: 48, y: 80 };
          if (t.id === 'h-4') return { ...t, x: 64, y: 46 };
          return t;
        }),
        ball: { x: 24, y: 50 },
        drawings: [
          { id: 'dd2', type: 'curve', x1: 24, y1: 50, x2: 48, y2: 80, cx: 40, cy: 58 },
          { id: 'dd3', type: 'run', x1: 64, y1: 46, x2: 78, y2: 56 },
        ],
      },
      {
        id: 'dp3',
        name: '3. Attack Far Side',
        notes: 'Drive at the recovering defender and slip the pass into the central finish.',
        tokens: createInitialTokens('5v5', '1-2-1').map((t) => {
          if (t.id === 'h-1') return { ...t, x: 32, y: 52 };
          if (t.id === 'h-2') return { ...t, x: 58, y: 34 };
          if (t.id === 'h-3') return { ...t, x: 70, y: 76 };
          if (t.id === 'h-4') return { ...t, x: 78, y: 54 };
          return t;
        }),
        ball: { x: 70, y: 76 },
        drawings: [
          { id: 'dd4', type: 'pass', x1: 70, y1: 76, x2: 78, y2: 54 },
        ],
      },
    ],
  },
];
