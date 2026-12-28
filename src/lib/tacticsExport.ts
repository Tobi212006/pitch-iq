import { computeDefaultCurveControl, type BoardDrawing, type BoardPhase, type BoardToken } from './tacticsPresets';

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function drawArrowhead(
  ctx: CanvasRenderingContext2D,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  color: string,
  size: number,
) {
  const angle = Math.atan2(toY - fromY, toX - fromX);
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(toX, toY);
  ctx.lineTo(toX - size * Math.cos(angle - Math.PI / 6), toY - size * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(toX - size * Math.cos(angle + Math.PI / 6), toY - size * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPitchScene(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  w: number,
  h: number,
  tokens: BoardToken[],
  ball: { x: number; y: number },
  drawings: BoardDrawing[],
  homeColor: string,
  awayColor: string,
  overlayLabel?: string,
  overlayNotes?: string,
) {
  const px = (x: number) => ox + (x / 100) * w;
  const py = (y: number) => oy + (y / 100) * h;
  const unit = Math.min(w, h) / 100;

  ctx.save();
  ctx.beginPath();
  ctx.rect(ox, oy, w, h);
  ctx.clip();

  // Turf mowing stripes
  for (let i = 0; i < 10; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#0c271e' : '#092018';
    ctx.fillRect(ox + (i * w) / 10, oy, w / 10 + 1, h);
  }

  // Subtle floodlight vignette
  const grad = ctx.createRadialGradient(ox + w / 2, oy + h / 2, w * 0.12, ox + w / 2, oy + h / 2, w * 0.65);
  grad.addColorStop(0, 'rgba(16,185,129,0.06)');
  grad.addColorStop(1, 'rgba(3,7,14,0.34)');
  ctx.fillStyle = grad;
  ctx.fillRect(ox, oy, w, h);

  // Crisp pitch lines
  ctx.strokeStyle = 'rgba(226,232,240,0.48)';
  ctx.lineWidth = Math.max(1, unit * 0.48);
  ctx.strokeRect(px(2), py(3), (96 / 100) * w, (94 / 100) * h);
  // Halfway line
  ctx.beginPath();
  ctx.moveTo(px(50), py(3));
  ctx.lineTo(px(50), py(97));
  ctx.stroke();
  // Centre circle & spot
  ctx.beginPath();
  ctx.arc(px(50), py(50), (11.5 / 100) * h, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(226,232,240,0.7)';
  ctx.beginPath();
  ctx.arc(px(50), py(50), Math.max(2, unit * 0.7), 0, Math.PI * 2);
  ctx.fill();
  // Penalty areas & 6-yard boxes
  ctx.strokeRect(px(2), py(21), (15 / 100) * w, (58 / 100) * h);
  ctx.strokeRect(px(2), py(35), (5.5 / 100) * w, (30 / 100) * h);
  ctx.strokeRect(px(83), py(21), (15 / 100) * w, (58 / 100) * h);
  ctx.strokeRect(px(92.5), py(35), (5.5 / 100) * w, (30 / 100) * h);
  // Penalty spots
  ctx.beginPath();
  ctx.arc(px(12.2), py(50), Math.max(1.8, unit * 0.6), 0, Math.PI * 2);
  ctx.arc(px(87.8), py(50), Math.max(1.8, unit * 0.6), 0, Math.PI * 2);
  ctx.fill();

  // Drawings (passes, curves, runs, dribbles, zones)
  drawings.forEach((d) => {
    const x1 = px(d.x1);
    const y1 = py(d.y1);
    const x2 = px(d.x2);
    const y2 = py(d.y2);

    if (d.type === 'zone') {
      const rx = (d.x2 - d.x1) * (w / 100);
      const ry = (d.y2 - d.y1) * (h / 100);
      const r = Math.max(unit * 5, Math.hypot(rx, ry));
      ctx.save();
      ctx.fillStyle = 'rgba(244,63,94,0.18)';
      ctx.strokeStyle = 'rgba(244,63,94,0.78)';
      ctx.lineWidth = Math.max(1, unit * 0.45);
      ctx.setLineDash([unit * 1.6, unit * 1.2]);
      ctx.beginPath();
      ctx.arc(x1, y1, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    const color =
      d.type === 'pass'
        ? '#10B981'
        : d.type === 'curve'
          ? '#A78BFA'
          : d.type === 'run'
            ? '#38BDF8'
            : '#F59E0B';

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.4, unit * 0.68);
    ctx.lineCap = 'round';
    if (d.type === 'run') ctx.setLineDash([unit * 2.2, unit * 1.4]);
    if (d.type === 'dribble') ctx.setLineDash([unit * 0.85, unit * 1.1]);

    if (d.type === 'curve') {
      const ctrl =
        typeof d.cx === 'number' && typeof d.cy === 'number'
          ? { cx: d.cx, cy: d.cy }
          : computeDefaultCurveControl(d.x1, d.y1, d.x2, d.y2);
      const cpx = px(ctrl.cx);
      const cpy = py(ctrl.cy);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(cpx, cpy, x2, y2);
      ctx.stroke();
      ctx.setLineDash([]);
      drawArrowhead(ctx, cpx, cpy, x2, y2, color, Math.max(6, unit * 2.6));
    } else {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.setLineDash([]);
      drawArrowhead(ctx, x1, y1, x2, y2, color, Math.max(6, unit * 2.6));
    }
    ctx.restore();
  });

  // Tokens
  const tokRadius = Math.max(8, unit * 3.5);
  tokens.forEach((tok) => {
    const tx = px(tok.x);
    const ty = py(tok.y);

    // Soft drop shadow
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.arc(tx, ty + unit * 0.5, tokRadius, 0, Math.PI * 2);
    ctx.fill();

    // Jersey circle
    ctx.fillStyle = tok.team === 'home' ? homeColor : awayColor;
    ctx.strokeStyle = '#070B14';
    ctx.lineWidth = Math.max(1.2, unit * 0.55);
    ctx.beginPath();
    ctx.arc(tx, ty, tokRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Number or role inside circle
    const inside = tok.number !== undefined ? String(tok.number) : tok.label.slice(0, 3);
    ctx.fillStyle = tok.team === 'home' ? '#FFFFFF' : '#070B14';
    ctx.font = `700 ${Math.round(tokRadius * 0.88)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(inside, tx, ty + 0.5);

    // Optional player name or role caption below token
    const caption = tok.name?.trim() || (tok.number !== undefined ? tok.label : '');
    if (caption && unit >= 3.2) {
      const shortCaption = caption.slice(0, 12);
      ctx.font = `600 ${Math.max(9, Math.round(unit * 2.1))}px "Plus Jakarta Sans", sans-serif`;
      const tw = ctx.measureText(shortCaption).width + 8;
      ctx.fillStyle = 'rgba(7,11,20,0.78)';
      ctx.fillRect(tx - tw / 2, ty + tokRadius + 2, tw, Math.max(12, unit * 2.9));
      ctx.fillStyle = '#E2E8F0';
      ctx.textBaseline = 'top';
      ctx.fillText(shortCaption, tx, ty + tokRadius + 3);
    }
  });

  // Match ball
  const bx = px(ball.x);
  const by = py(ball.y);
  const br = Math.max(5, unit * 1.9);
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = Math.max(1.2, unit * 0.5);
  ctx.beginPath();
  ctx.arc(bx, by, br, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(bx, by, br * 0.36, 0, Math.PI * 2);
  ctx.fill();

  // Optional broadcast phase label overlay
  if (overlayLabel) {
    ctx.font = `600 ${Math.max(12, Math.round(unit * 2.4))}px "JetBrains Mono", monospace`;
    const lw = ctx.measureText(overlayLabel).width + 20;
    ctx.fillStyle = 'rgba(7,11,20,0.85)';
    ctx.fillRect(ox + 16, oy + 14, lw, Math.max(24, unit * 4.4));
    ctx.fillStyle = '#34D399';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(overlayLabel, ox + 26, oy + 14 + Math.max(12, unit * 2.2));
  }

  if (overlayNotes && overlayNotes.trim()) {
    const cleanNote = overlayNotes.trim().slice(0, 120);
    ctx.font = `500 ${Math.max(12, Math.round(unit * 2.25))}px "Plus Jakarta Sans", sans-serif`;
    const nw = Math.min(w - 32, ctx.measureText(cleanNote).width + 24);
    ctx.fillStyle = 'rgba(7,11,20,0.86)';
    ctx.fillRect(ox + 16, oy + h - 42, nw, 28);
    ctx.fillStyle = '#E2E8F0';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(cleanNote, ox + 28, oy + h - 28, w - 56);
  }

  ctx.restore();
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function slugifyTitle(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'tactics-board';
}

export function exportSinglePhasePng(params: {
  title: string;
  format: string;
  phaseName: string;
  notes?: string;
  tokens: BoardToken[];
  ball: { x: number; y: number };
  drawings: BoardDrawing[];
  homeColor: string;
  awayColor: string;
}) {
  const canvas = document.createElement('canvas');
  canvas.width = 1400;
  canvas.height = 960;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is unavailable in this browser.');

  ctx.fillStyle = '#070B14';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Header bar
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 34px "Barlow Condensed", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(params.title, 40, 42);

  ctx.fillStyle = '#34D399';
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`${params.format} · ${params.phaseName}`, 1360, 42);

  drawPitchScene(
    ctx,
    40,
    80,
    1320,
    840,
    params.tokens,
    params.ball,
    params.drawings,
    params.homeColor,
    params.awayColor,
    undefined,
    params.notes,
  );

  canvas.toBlob((blob) => {
    if (blob) downloadBlob(blob, `${slugifyTitle(params.title)}.png`);
  }, 'image/png');
}

export function exportStoryboardSheetPng(params: {
  title: string;
  format: string;
  phases: BoardPhase[];
  homeColor: string;
  awayColor: string;
}) {
  const count = Math.max(1, params.phases.length);
  const cols = count === 1 ? 1 : 2;
  const rows = Math.ceil(count / cols);
  const pad = 36;
  const gap = 28;
  const panelW = cols === 1 ? 1320 : 646;
  const pitchH = Math.round(panelW * (64 / 105));
  const noteAreaH = 74;
  const headerH = 92;

  const canvas = document.createElement('canvas');
  canvas.width = pad * 2 + cols * panelW + (cols - 1) * gap;
  canvas.height = headerH + pad + rows * (pitchH + noteAreaH) + (rows - 1) * gap + 24;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is unavailable in this browser.');

  ctx.fillStyle = '#070B14';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Title header
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 40px "Barlow Condensed", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(params.title, pad, 46);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 14px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(
    `COACHING STORYBOARD · ${params.format} · ${count} PHASE${count === 1 ? '' : 'S'}`,
    canvas.width - pad,
    46,
  );

  ctx.strokeStyle = 'rgba(148,163,184,0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad, headerH - 12);
  ctx.lineTo(canvas.width - pad, headerH - 12);
  ctx.stroke();

  params.phases.forEach((phase, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const ox = pad + col * (panelW + gap);
    const oy = headerH + row * (pitchH + noteAreaH + gap);

    // Card shell
    ctx.fillStyle = '#0D1422';
    ctx.strokeStyle = 'rgba(148,163,184,0.2)';
    ctx.lineWidth = 1.5;
    ctx.fillRect(ox, oy, panelW, pitchH + noteAreaH);
    ctx.strokeRect(ox, oy, panelW, pitchH + noteAreaH);

    drawPitchScene(
      ctx,
      ox + 1,
      oy + 1,
      panelW - 2,
      pitchH - 2,
      phase.tokens,
      phase.ball,
      phase.drawings,
      params.homeColor,
      params.awayColor,
      phase.name,
    );

    // Coaching notes caption under panel
    ctx.fillStyle = '#34D399';
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`PHASE ${idx + 1}: ${phase.name}`, ox + 14, oy + pitchH + 12);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '400 13px "Plus Jakarta Sans", sans-serif';
    const noteText = phase.notes?.trim() || 'No coaching notes recorded for this phase.';
    ctx.fillText(noteText.slice(0, 95), ox + 14, oy + pitchH + 34, panelW - 28);
    if (noteText.length > 95) {
      ctx.fillText(noteText.slice(95, 190), ox + 14, oy + pitchH + 52, panelW - 28);
    }
  });

  canvas.toBlob((blob) => {
    if (blob) downloadBlob(blob, `${slugifyTitle(params.title)}-storyboard.png`);
  }, 'image/png');
}

export async function exportAnimationWebm(params: {
  title: string;
  format: string;
  phases: BoardPhase[];
  homeColor: string;
  awayColor: string;
  speed: number;
}): Promise<void> {
  if (params.phases.length < 2) {
    throw new Error('Capture at least 2 phases before exporting a video.');
  }
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('WebM video export is not supported in this browser.');
  }

  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 820;
  const ctx = canvas.getContext('2d');
  if (!ctx || typeof canvas.captureStream !== 'function') {
    throw new Error('Canvas video capture is not supported in this browser.');
  }

  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : MediaRecorder.isTypeSupported('video/webm')
      ? 'video/webm'
      : '';
  if (!mimeType) {
    throw new Error('WebM codec is not supported in this browser.');
  }

  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 3_000_000 });
  const chunks: BlobPart[] = [];

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const done = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
  });

  recorder.start();

  const fps = 30;
  const framesPerSegment = Math.max(18, Math.round((1.5 / params.speed) * fps));
  const holdFrames = 14;

  for (let seg = 0; seg < params.phases.length - 1; seg += 1) {
    const from = params.phases[seg];
    const to = params.phases[seg + 1];
    const toMap = new Map(to.tokens.map((t) => [t.id, t]));

    for (let f = 0; f <= framesPerSegment + holdFrames; f += 1) {
      const rawT = Math.min(1, f / framesPerSegment);
      const t = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;

      const interpTokens = from.tokens.map((ft) => {
        const tt = toMap.get(ft.id);
        if (!tt) return ft;
        return { ...ft, x: lerp(ft.x, tt.x, t), y: lerp(ft.y, tt.y, t) };
      });
      const interpBall = {
        x: lerp(from.ball.x, to.ball.x, t),
        y: lerp(from.ball.y, to.ball.y, t),
      };

      ctx.fillStyle = '#070B14';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 28px "Barlow Condensed", "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(params.title, 28, 30);

      ctx.fillStyle = '#34D399';
      ctx.font = '600 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`${params.format} · ${from.name} → ${to.name}`, 1252, 30);

      drawPitchScene(
        ctx,
        28,
        56,
        1224,
        742,
        interpTokens,
        interpBall,
        rawT < 0.7 ? from.drawings : to.drawings,
        params.homeColor,
        params.awayColor,
        `${from.name} → ${to.name}`,
        rawT < 0.65 ? from.notes : to.notes,
      );

      await new Promise((r) => setTimeout(r, 1000 / fps));
    }
  }

  recorder.stop();
  const blob = await done;
  stream.getTracks().forEach((tr) => tr.stop());
  downloadBlob(blob, `${slugifyTitle(params.title)}.webm`);
}
