import type { BoardDrawing, BoardFormat, BoardPhase, BoardToken } from './tacticsPresets';

export interface SharedBoardPayload {
  title: string;
  format: BoardFormat;
  homeColor: string;
  awayColor: string;
  phases: BoardPhase[];
}

const VALID_FORMATS: BoardFormat[] = ['4v4', '5v5', '7v7', '9v9', '11v11'];
const VALID_DRAW_TYPES: BoardDrawing['type'][] = ['pass', 'curve', 'run', 'dribble', 'zone'];

function clampCoord(val: unknown, fallback = 50): number {
  const num = typeof val === 'number' && Number.isFinite(val) ? val : fallback;
  return Math.max(0, Math.min(100, Math.round(num * 10) / 10));
}

function safeColor(val: unknown, fallback: string): string {
  return typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val) ? val : fallback;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function encodeSharedBoard(payload: SharedBoardPayload): string {
  const compact = {
    t: payload.title.slice(0, 120),
    f: payload.format,
    hc: payload.homeColor,
    ac: payload.awayColor,
    p: payload.phases.slice(0, 20).map((phase) => ({
      id: phase.id.slice(0, 40),
      n: phase.name.slice(0, 60),
      ...(phase.notes ? { no: phase.notes.slice(0, 400) } : {}),
      b: [clampCoord(phase.ball.x), clampCoord(phase.ball.y)],
      tk: phase.tokens.slice(0, 30).map((tok) => ({
        i: tok.id.slice(0, 30),
        tm: tok.team === 'away' ? 'a' : 'h',
        l: tok.label.slice(0, 10),
        ...(tok.name ? { nm: tok.name.slice(0, 28) } : {}),
        ...(typeof tok.number === 'number' && Number.isFinite(tok.number) ? { nu: Math.round(tok.number) } : {}),
        x: clampCoord(tok.x),
        y: clampCoord(tok.y),
      })),
      dr: phase.drawings.slice(0, 60).map((d) => ({
        i: d.id.slice(0, 30),
        ty: d.type,
        x1: clampCoord(d.x1),
        y1: clampCoord(d.y1),
        x2: clampCoord(d.x2),
        y2: clampCoord(d.y2),
        ...(typeof d.cx === 'number' ? { cx: clampCoord(d.cx) } : {}),
        ...(typeof d.cy === 'number' ? { cy: clampCoord(d.cy) } : {}),
      })),
    })),
  };

  const json = JSON.stringify(compact);
  const bytes = new TextEncoder().encode(json);
  return bytesToBase64Url(bytes);
}

export function decodeSharedBoardFromHash(hash: string): SharedBoardPayload | null {
  if (!hash || !hash.startsWith('#board=')) return null;
  const encoded = hash.slice('#board='.length).trim();
  if (!encoded || encoded.length > 60000) return null;

  try {
    const json = new TextDecoder().decode(base64UrlToBytes(encoded));
    const parsed = JSON.parse(json) as Record<string, unknown>;

    // Support compact format ({ t, f, hc, ac, p })
    if (Array.isArray(parsed.p)) {
      const format = VALID_FORMATS.includes(parsed.f as BoardFormat) ? (parsed.f as BoardFormat) : '11v11';
      const phases: BoardPhase[] = parsed.p
        .slice(0, 20)
        .map((rawPhase, pIdx) => {
          const rp = rawPhase as Record<string, unknown>;
          const rawTokens = Array.isArray(rp.tk) ? rp.tk : [];
          const tokens: BoardToken[] = rawTokens.slice(0, 30).map((rt, idx) => {
            const t = rt as Record<string, unknown>;
            return {
              id: typeof t.i === 'string' ? t.i.slice(0, 30) : `t-${pIdx}-${idx}`,
              team: t.tm === 'a' ? 'away' : 'home',
              label: typeof t.l === 'string' ? t.l.slice(0, 10) : 'P',
              ...(typeof t.nm === 'string' && t.nm.trim() ? { name: t.nm.trim().slice(0, 28) } : {}),
              ...(typeof t.nu === 'number' && Number.isFinite(t.nu)
                ? { number: Math.max(0, Math.min(99, Math.round(t.nu))) }
                : {}),
              x: clampCoord(t.x),
              y: clampCoord(t.y),
            };
          });
          const rawDrawings = Array.isArray(rp.dr) ? rp.dr : [];
          const drawings: BoardDrawing[] = rawDrawings
            .slice(0, 60)
            .filter((rd) => VALID_DRAW_TYPES.includes((rd as Record<string, unknown>).ty as BoardDrawing['type']))
            .map((rd, idx) => {
              const d = rd as Record<string, unknown>;
              return {
                id: typeof d.i === 'string' ? d.i.slice(0, 30) : `d-${pIdx}-${idx}`,
                type: d.ty as BoardDrawing['type'],
                x1: clampCoord(d.x1),
                y1: clampCoord(d.y1),
                x2: clampCoord(d.x2),
                y2: clampCoord(d.y2),
                ...(typeof d.cx === 'number' ? { cx: clampCoord(d.cx) } : {}),
                ...(typeof d.cy === 'number' ? { cy: clampCoord(d.cy) } : {}),
              };
            });
          const ballArr = Array.isArray(rp.b) ? rp.b : [50, 50];
          return {
            id: typeof rp.id === 'string' ? rp.id.slice(0, 40) : `phase-${pIdx + 1}`,
            name: typeof rp.n === 'string' ? rp.n.slice(0, 60) : `Phase ${pIdx + 1}`,
            ...(typeof rp.no === 'string' && rp.no.trim() ? { notes: rp.no.trim().slice(0, 400) } : {}),
            ball: { x: clampCoord(ballArr[0]), y: clampCoord(ballArr[1]) },
            tokens,
            drawings,
          };
        })
        .filter((ph) => ph.tokens.length > 0);

      if (phases.length === 0) return null;
      return {
        title: typeof parsed.t === 'string' && parsed.t.trim() ? parsed.t.trim().slice(0, 120) : 'Shared Tactics Board',
        format,
        homeColor: safeColor(parsed.hc, '#10B981'),
        awayColor: safeColor(parsed.ac, '#38BDF8'),
        phases,
      };
    }

    // Legacy fallback format ({ title, format, phases })
    if (Array.isArray(parsed.phases) && parsed.phases.length > 0) {
      const format = VALID_FORMATS.includes(parsed.format as BoardFormat) ? (parsed.format as BoardFormat) : '11v11';
      return {
        title: typeof parsed.title === 'string' ? parsed.title.slice(0, 120) : 'Shared Tactics Board',
        format,
        homeColor: '#10B981',
        awayColor: '#38BDF8',
        phases: (parsed.phases as BoardPhase[]).slice(0, 20),
      };
    }

    return null;
  } catch {
    return null;
  }
}
