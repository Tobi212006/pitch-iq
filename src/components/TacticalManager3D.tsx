import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Eye,
  Move,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type { TeamInfo, TeamTacticalReport } from '../../shared/types';
import { api } from '../lib/api';
import { getManagerProfile } from '../lib/managerProfiles';
import { FORMAT_FORMATIONS } from '../lib/tacticsPresets';
import { ClubCrest } from './ClubCrest';
import { cn, getClubEnergyAccent, getClubHeroGradient } from '../lib/utils';

type TacticalPhase = 'buildup' | 'progression' | 'attack' | 'defense' | 'transition';
type CameraPreset = 'iso' | 'touchline' | 'top' | 'goal';

const CAMERA_PRESETS: Record<CameraPreset, { label: string; tilt: number; rotate: number; zoom: number }> = {
  top: { label: 'Straight Tactical', tilt: 0, rotate: 0, zoom: 1.0 },
  iso: { label: '3D Broadcast', tilt: 42, rotate: -6, zoom: 0.98 },
  touchline: { label: 'Low Touchline', tilt: 60, rotate: 0, zoom: 1.04 },
  goal: { label: 'Behind Goal', tilt: 50, rotate: -88, zoom: 0.92 },
};

const PHASE_LABELS: { id: TacticalPhase; label: string; accent: string }[] = [
  { id: 'buildup', label: 'Build-Up', accent: '#00E676' },
  { id: 'progression', label: 'Progression', accent: '#00D4FF' },
  { id: 'attack', label: 'Final Attack', accent: '#F5C518' },
  { id: 'defense', label: 'Defensive Block', accent: '#FF4D6D' },
  { id: 'transition', label: 'Transition', accent: '#A78BFA' },
];

interface TacticalNode {
  id: number;
  role: string;
  name: string;
  number: number;
  x: number;
  y: number;
  instruction: string;
  metric: string;
}

function phaseOffsetPosition(
  baseX: number,
  baseY: number,
  idx: number,
  phase: TacticalPhase,
): { x: number; y: number } {
  const isGk = idx === 0;
  if (isGk) {
    if (phase === 'buildup') return { x: 8, y: 50 };
    if (phase === 'attack') return { x: 22, y: 50 };
    if (phase === 'defense') return { x: 6, y: 50 };
    return { x: 14, y: 50 };
  }
  const isDef = idx >= 1 && idx <= 4;
  const isMid = idx >= 5 && idx <= 7;
  if (phase === 'buildup') {
    return {
      x: Math.max(10, Math.min(88, baseX * 0.85 + 2)),
      y: baseY < 50 ? Math.max(10, baseY - 3) : Math.min(90, baseY + 3),
    };
  }
  if (phase === 'progression') {
    return {
      x: Math.min(86, baseX + (isDef ? 16 : isMid ? 18 : 12)),
      y: isDef && idx === 1 ? 36 : baseY, // inverted full-back visual cue
    };
  }
  if (phase === 'attack') {
    return {
      x: Math.min(93, baseX + (isDef ? 28 : isMid ? 30 : 28)),
      y: idx >= 8 ? (baseY < 50 ? Math.min(42, baseY + 12) : Math.max(58, baseY - 12)) : baseY,
    };
  }
  if (phase === 'defense') {
    return {
      x: Math.max(12, Math.min(62, baseX * 0.7 + 10)),
      y: 50 + (baseY - 50) * 0.78,
    };
  }
  // transition
  return {
    x: Math.min(91, baseX + (isDef ? 18 : isMid ? 26 : 30)),
    y: 50 + (baseY - 50) * 0.88,
  };
}

interface TacticalManager3DProps {
  teams: TeamInfo[];
  initialClubId?: number | null;
}

export function TacticalManager3D({ teams, initialClubId }: TacticalManager3DProps) {
  const [clubId, setClubId] = useState<number>(initialClubId ?? teams[0]?.id ?? 1);
  const [phase, setPhase] = useState<TacticalPhase>('buildup');
  const [camera, setCamera] = useState<CameraPreset>('top');
  const [tilt, setTilt] = useState(0);
  const [rotate, setRotate] = useState(0);
  const [showPassNet, setShowPassNet] = useState(true);
  const [showLanes, setShowLanes] = useState(true);
  const [showZones, setShowZones] = useState(true);
  const [playing, setPlaying] = useState(true);
  const [stepIdx, setStepIdx] = useState(0);
  const [selectedNodeId, setSelectedNodeId] = useState<number | null>(null);
  const [report, setReport] = useState<TeamTacticalReport | null>(null);
  const [draggingId, setDraggingId] = useState<number | null>(null);
  const [customPositions, setCustomPositions] = useState<Record<string, { x: number; y: number }>>({});
  const stageRef = useRef<HTMLDivElement>(null);
  const pitchRef = useRef<HTMLDivElement>(null);

  const club = useMemo(() => teams.find((t) => t.id === clubId) ?? teams[0], [teams, clubId]);
  const manager = useMemo(() => getManagerProfile(club?.name ?? ''), [club?.name]);

  useEffect(() => {
    if (!club) return;
    let active = true;
    api
      .getTeamTactics(club.id)
      .then((res) => {
        if (active) setReport(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [club]);

  // Animate active ball step through the manager's pass sequence
  const activeSequence = useMemo(() => {
    if (phase === 'defense') return manager.passSequence.defense;
    if (phase === 'attack' || phase === 'transition') return manager.passSequence.attack;
    return manager.passSequence.buildup;
  }, [manager, phase]);

  useEffect(() => {
    if (!playing || activeSequence.length === 0) return;
    const timer = window.setInterval(() => {
      setStepIdx((prev) => (prev + 1) % activeSequence.length);
    }, 1800);
    return () => window.clearInterval(timer);
  }, [playing, activeSequence.length]);

  // Build 11 player nodes positioned dynamically by tactical phase
  const nodes: TacticalNode[] = useMemo(() => {
    const formationKey = club?.defaultFormation ?? manager.baseFormation;
    const tpl =
      FORMAT_FORMATIONS['11v11'].find((t) => t.key === formationKey) ??
      FORMAT_FORMATIONS['11v11'][0];

    return tpl.positions.map((pos, idx) => {
      const shifted = phaseOffsetPosition(pos.x, pos.y, idx, phase);
      const override = customPositions[`${phase}:${idx}`];
      const prof = report?.playerProfiles[idx];
      return {
        id: idx,
        role: prof?.slotRole ?? pos.label,
        name: prof?.name ?? pos.label,
        number: idx + 1,
        x: override ? override.x : shifted.x,
        y: override ? override.y : shifted.y,
        instruction:
          prof?.instruction ??
          (phase === 'defense'
            ? 'Hold compact horizontal spacing and press on wide trigger.'
            : 'Offer crisp passing angle inside the active vertical lane.'),
        metric: prof
          ? `${prof.goals}G · ${prof.assists}A · ${prof.expectedGoals.toFixed(1)} xG`
          : `Role ${pos.label}`,
      };
    });
  }, [club?.defaultFormation, manager.baseFormation, phase, report, customPositions]);

  // Exact closed-form inverse projection from viewport pointer to 3D tilted pitch % coordinates
  const projectPointerToPitch = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const stage = stageRef.current;
    const pitch = pitchRef.current;
    if (!stage || !pitch) return null;

    const sRect = stage.getBoundingClientRect();
    const w = pitch.offsetWidth || 1;
    const h = pitch.offsetHeight || 1;
    const P = 1150;
    const zoom = CAMERA_PRESETS[camera].zoom;
    const tRad = (tilt * Math.PI) / 180;
    const rRad = (rotate * Math.PI) / 180;
    const cosT = Math.cos(tRad);
    const sinT = Math.sin(tRad);
    const cosR = Math.cos(rRad);
    const sinR = Math.sin(rRad);

    const dx = clientX - (sRect.left + sRect.width / 2);
    const dy = clientY - (sRect.top + sRect.height / 2);

    const denom = cosT + (dy / P) * sinT;
    if (Math.abs(denom) < 0.05) return null;
    const y1 = dy / denom;
    const z2 = y1 * sinT;
    const x1 = (dx * (P - z2)) / P;

    const u = (x1 * cosR + y1 * sinR) / zoom;
    const v = (-x1 * sinR + y1 * cosR) / zoom;

    const xPct = Math.max(4, Math.min(96, (u / w + 0.5) * 100));
    const yPct = Math.max(6, Math.min(94, (v / h + 0.5) * 100));
    return { x: Math.round(xPct * 10) / 10, y: Math.round(yPct * 10) / 10 };
  };

  const hasCustomInPhase = useMemo(
    () => Object.keys(customPositions).some((k) => k.startsWith(`${phase}:`)),
    [customPositions, phase],
  );

  const resetPhasePositions = () => {
    setCustomPositions((prev) => {
      const next: Record<string, { x: number; y: number }> = {};
      for (const [k, v] of Object.entries(prev)) {
        if (!k.startsWith(`${phase}:`)) next[k] = v;
      }
      return next;
    });
  };

  const activeStep = activeSequence[stepIdx % Math.max(1, activeSequence.length)];
  const ballPos = useMemo(() => {
    if (!activeStep) return { x: 50, y: 50 };
    const target = nodes[activeStep.to] ?? nodes[0];
    return target ? { x: target.x, y: target.y } : { x: 50, y: 50 };
  }, [activeStep, nodes]);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) ?? nodes[activeStep?.to ?? 0] ?? nodes[0];
  const phaseMeta = PHASE_LABELS.find((p) => p.id === phase) ?? PHASE_LABELS[0];

  const applyCamera = (preset: CameraPreset) => {
    setCamera(preset);
    setTilt(CAMERA_PRESETS[preset].tilt);
    setRotate(CAMERA_PRESETS[preset].rotate);
  };

  return (
    <div className="space-y-5">
      {/* Club-Energy Manager Intelligence Header Card */}
      <div className="surface-card relative overflow-hidden rounded-2xl">
        <div
          aria-hidden="true"
          className="h-2 w-full"
          style={{ background: club ? getClubHeroGradient(club.primaryColor, club.secondaryColor) : 'linear-gradient(90deg, #0A1628, #00C875)' }}
        />
        <div className="relative p-5">
          <div className="relative flex flex-wrap items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              {club && (
                <ClubCrest
                  src={club.crestUrl}
                  name={club.name}
                  shortName={club.shortName}
                  color={getClubEnergyAccent(club.primaryColor, club.secondaryColor)}
                  size="lg"
                />
              )}
              <div>
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] font-bold">
                  <UserCheck className="h-3.5 w-3.5 text-[#0A1628]" />
                  <span className="text-[#0A1628]">{manager.managerName}</span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="text-slate-500">{manager.nationality}</span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="text-emerald-700">{manager.styleTag}</span>
                </div>
                <h2 className="mt-1 font-display text-3xl font-extrabold text-slate-900">
                  {club?.name} — 3D Technical Manager Board
                </h2>
                <p className="mt-0.5 text-xs text-slate-600">
                  Buildup: <strong className="text-slate-900">{manager.buildupShape}</strong> · Out of possession:{' '}
                  <strong className="text-slate-900">{manager.defensiveBlock}</strong>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <select
                value={clubId}
                onChange={(e) => {
                  setClubId(Number(e.target.value));
                  setSelectedNodeId(null);
                  setCustomPositions({});
                  setStepIdx(0);
                }}
                aria-label="Choose club for 3D manager board"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-900 focus:border-[#0A1628]"
              >
                {[...teams]
                  .sort((a, b) => a.name.localeCompare(b.name))
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({getManagerProfile(t.name).managerName})
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="relative mt-4 grid grid-cols-2 gap-4 border-t border-slate-200 pt-4 sm:grid-cols-4">
            {[
              { label: 'Press Intensity', val: manager.pressingIntensity, color: '#00A862' },
              { label: 'Directness', val: manager.directness, color: '#0284C7' },
              { label: 'Possession Target', val: manager.possessionTarget, color: '#0A1628' },
              { label: 'Transition Speed', val: manager.transitionSpeed, color: '#E11D48' },
            ].map((stat) => (
              <div key={stat.label} className="space-y-1">
                <div className="flex justify-between font-mono text-[11px]">
                  <span className="text-slate-500">{stat.label}</span>
                  <span className="font-bold text-slate-900">{stat.val}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${stat.val}%`, backgroundColor: stat.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Controls Bar: Phase Toggles + Camera Angles + Layers */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          {PHASE_LABELS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setPhase(p.id);
                setStepIdx(0);
              }}
              className={cn(
                'rounded-lg px-3 py-1.5 text-xs font-bold transition-all whitespace-nowrap shrink-0',
                phase === p.id
                  ? 'text-slate-950 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900',
              )}
              style={phase === p.id ? { backgroundColor: p.accent } : undefined}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-0.5 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
            {(Object.keys(CAMERA_PRESETS) as CameraPreset[]).map((cam) => (
              <button
                key={cam}
                type="button"
                onClick={() => applyCamera(cam)}
                className={cn(
                  'inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0',
                  camera === cam
                    ? 'bg-[#0A1628]/10 text-[#0A1628]'
                    : 'text-slate-500 hover:text-slate-900',
                )}
              >
                <Camera className="h-3 w-3" />
                {CAMERA_PRESETS[cam].label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setPlaying((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0A1628] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#132C4A]"
          >
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {playing ? 'Pause' : 'Play'}
          </button>
        </div>
      </div>

      {/* Main 3D Pitch Viewport + Live Tactical Inspector */}
      <div className="grid gap-5 xl:grid-cols-12">
        <div className="surface-card relative overflow-hidden rounded-2xl p-4 sm:p-6 xl:col-span-8">
          {/* Active sequence HUD */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-mono">
              <Sparkles className="h-3.5 w-3.5 text-[#0A1628]" />
              <span className="font-bold text-slate-900">{phaseMeta.label} Sequence:</span>
              <span className="font-bold text-[#0A1628]">
                {activeStep ? `${stepIdx + 1}/${activeSequence.length} · ${activeStep.label}` : 'Ready'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#EEF2F7] px-2 py-1 font-mono font-semibold text-slate-600">
                <Move className="h-3 w-3 text-[#047857]" /> Drag players directly on 3D pitch
              </span>
              {hasCustomInPhase && (
                <button
                  type="button"
                  onClick={resetPhasePositions}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 font-mono font-bold text-amber-800 hover:bg-amber-100"
                >
                  <RotateCcw className="h-3 w-3" /> Reset Pins
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowPassNet((v) => !v)}
                className={cn(
                  'inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono font-bold transition-colors',
                  showPassNet ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : 'border-slate-200 text-slate-500',
                )}
              >
                <Eye className="h-3 w-3" /> Passes
              </button>
              <button
                type="button"
                onClick={() => setShowLanes((v) => !v)}
                className={cn(
                  'inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono font-bold transition-colors',
                  showLanes ? 'border-sky-300 bg-sky-50 text-sky-700' : 'border-slate-200 text-slate-500',
                )}
              >
                <Eye className="h-3 w-3" /> Channels
              </button>
              <button
                type="button"
                onClick={() => setShowZones((v) => !v)}
                className={cn(
                  'inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono font-bold transition-colors',
                  showZones ? 'border-amber-300 bg-amber-50 text-amber-700' : 'border-slate-200 text-slate-500',
                )}
              >
                <Eye className="h-3 w-3" /> Zones
              </button>
            </div>
          </div>

          {/* 3D Perspective Stage (Vibrant Emerald Stadium Turf inside Editorial Frame) */}
          <div
            ref={stageRef}
            onPointerMove={(e) => {
              if (draggingId === null) return;
              const projected = projectPointerToPitch(e.clientX, e.clientY);
              if (projected) {
                setCustomPositions((prev) => ({
                  ...prev,
                  [`${phase}:${draggingId}`]: projected,
                }));
              }
            }}
            onPointerUp={() => setDraggingId(null)}
            onPointerCancel={() => setDraggingId(null)}
            onPointerLeave={() => setDraggingId(null)}
            className={cn(
              'relative flex min-h-[340px] w-full touch-none select-none items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-b from-[#0E3F31] via-[#0B3327] to-[#08241C] py-6 shadow-inner sm:min-h-[430px]',
              draggingId !== null && 'cursor-grabbing',
            )}
            style={{ perspective: '1150px' }}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-white/10 to-transparent"
            />

            <div
              ref={pitchRef}
              className={cn(
                'relative aspect-[105/68] w-[92%] max-w-[780px] ease-out',
                draggingId === null ? 'transition-transform duration-700' : '',
              )}
              style={{
                transformStyle: 'preserve-3d',
                transform: `rotateX(${tilt}deg) rotateZ(${rotate}deg) scale(${CAMERA_PRESETS[camera].zoom})`,
                boxShadow: '0 40px 80px rgba(0,0,0,0.75), 0 0 0 2px rgba(16,185,129,0.28)',
                borderRadius: '12px',
              }}
            >
              {/* Pitch SVG Floor */}
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="h-full w-full overflow-visible rounded-xl"
              >
                <defs>
                  <linearGradient id="mgr-lane-glow" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="rgba(0,230,118,0.02)" />
                    <stop offset="50%" stopColor="rgba(0,212,255,0.12)" />
                    <stop offset="100%" stopColor="rgba(245,197,24,0.16)" />
                  </linearGradient>
                  <marker id="mgr-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="3.5" markerHeight="3.5" orient="auto-start-reverse">
                    <path d="M 0 0 L 10 5 L 0 10 z" fill={phaseMeta.accent} />
                  </marker>
                </defs>

                {/* Alternating illuminated turf stripes */}
                {[0, 10, 20, 30, 40, 50, 60, 70, 80, 90].map((x, idx) => (
                  <rect
                    key={x}
                    x={x}
                    y={0}
                    width={10}
                    height={100}
                    fill={idx % 2 === 0 ? '#0E3325' : '#0B2A1E'}
                  />
                ))}

                {/* 5 vertical tactical channels */}
                {showLanes && (
                  <g pointerEvents="none" opacity={0.55}>
                    {[20, 36, 64, 80].map((y) => (
                      <line
                        key={y}
                        x1="2"
                        y1={y}
                        x2="98"
                        y2={y}
                        stroke="rgba(0,212,255,0.38)"
                        strokeWidth="0.35"
                        strokeDasharray="2 2"
                      />
                    ))}
                    <rect x="2" y="20" width="96" height="16" fill="url(#mgr-lane-glow)" opacity="0.4" />
                    <rect x="2" y="64" width="96" height="16" fill="url(#mgr-lane-glow)" opacity="0.4" />
                  </g>
                )}

                {/* Highlight active tactical zone */}
                {showZones && (
                  <rect
                    x={phase === 'buildup' ? 4 : phase === 'defense' ? 14 : phase === 'attack' ? 66 : 36}
                    y={phase === 'defense' ? 18 : 12}
                    width={phase === 'attack' ? 30 : 34}
                    height={phase === 'defense' ? 64 : 76}
                    rx="3"
                    fill={phaseMeta.accent}
                    fillOpacity="0.11"
                    stroke={phaseMeta.accent}
                    strokeWidth="0.5"
                    strokeDasharray="2.5 1.8"
                  />
                )}

                {/* Pitch Lines */}
                <g fill="none" stroke="rgba(248,250,252,0.6)" strokeWidth="0.5">
                  <rect x="2" y="3" width="96" height="94" />
                  <line x1="50" y1="3" x2="50" y2="97" />
                  <circle cx="50" cy="50" r="10.5" />
                  <rect x="2" y="21" width="15" height="58" />
                  <rect x="2" y="35" width="5.5" height="30" />
                  <rect x="83" y="21" width="15" height="58" />
                  <rect x="92.5" y="35" width="5.5" height="30" />
                </g>

                {/* Animated Pass Network Arrows */}
                {showPassNet &&
                  activeSequence.map((step, sIdx) => {
                    const from = nodes[step.from];
                    const to = nodes[step.to];
                    if (!from || !to) return null;
                    const isActive = sIdx === stepIdx % activeSequence.length;
                    const mx = (from.x + to.x) / 2;
                    const my = (from.y + to.y) / 2 - (from.y < 50 ? 6 : -6);
                    return (
                      <path
                        key={`${step.label}-${sIdx}`}
                        d={`M ${from.x} ${from.y} Q ${mx} ${my} ${to.x} ${to.y}`}
                        fill="none"
                        stroke={isActive ? phaseMeta.accent : 'rgba(248,250,252,0.34)'}
                        strokeWidth={isActive ? '1.1' : '0.55'}
                        strokeDasharray={isActive ? undefined : '1.6 1.2'}
                        markerEnd={isActive ? 'url(#mgr-arrow)' : undefined}
                        className="transition-all duration-500"
                      />
                    );
                  })}

                {/* Glowing Animated Match Ball */}
                <g
                  style={{
                    transform: `translate(${ballPos.x}px, ${ballPos.y}px)`,
                    transition: 'transform 1.1s cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                >
                  <circle r="3.4" fill={phaseMeta.accent} opacity="0.28" />
                  <circle r="1.75" fill="#FFFFFF" stroke="#050810" strokeWidth="0.5" />
                </g>
              </svg>

              {/* Floating Elevated 3D Draggable Player Tokens (counter-rotated for perfect readability!) */}
              {nodes.map((node) => {
                const isSelected = selectedNode?.id === node.id;
                const isDragging = draggingId === node.id;
                const isPassTarget = activeStep?.from === node.id || activeStep?.to === node.id;
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => setSelectedNodeId(node.id)}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setSelectedNodeId(node.id);
                      setDraggingId(node.id);
                    }}
                    className={cn(
                      'group absolute flex touch-none flex-col items-center focus:outline-none',
                      isDragging ? 'z-30 cursor-grabbing' : 'cursor-grab hover:z-20',
                    )}
                    style={{
                      left: `${node.x}%`,
                      top: `${node.y}%`,
                      transform: `translate(-50%, -50%) translateZ(${isDragging ? 46 : isSelected ? 34 : isPassTarget ? 22 : 14}px) rotateZ(${-rotate}deg) rotateX(${-tilt * 0.72}deg)`,
                      transition: isDragging ? 'none' : 'all 0.55s cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                    title={`Drag ${node.name} (${node.role}) anywhere on the 3D pitch`}
                  >
                    <span
                      className={cn(
                        'flex h-8 w-8 items-center justify-center rounded-full border-2 font-mono text-xs font-extrabold text-white shadow-xl sm:h-9 sm:w-9',
                        isDragging
                          ? 'scale-125 border-[#10B981] ring-4 ring-[#10B981]/50'
                          : isSelected
                            ? 'scale-115 border-[#10B981] ring-4 ring-[#10B981]/35'
                            : isPassTarget
                              ? 'border-[#F5C518]'
                              : 'border-white/85',
                      )}
                      style={{ backgroundColor: club?.primaryColor ?? '#10B981' }}
                    >
                      {node.number}
                    </span>
                    <span className="mt-0.5 rounded bg-[#050810]/90 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-white whitespace-nowrap shadow">
                      {node.name.split(' ').slice(-1)[0].slice(0, 10)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Interactive 3D Camera Sliders */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
            <label className="flex min-w-[160px] flex-1 items-center gap-2.5">
              <span className="font-mono text-[11px] font-semibold text-slate-600">Tilt {tilt}°</span>
              <input
                type="range"
                min={0}
                max={68}
                value={tilt}
                onChange={(e) => setTilt(Number(e.target.value))}
                className="flex-1 accent-[#00A862]"
              />
            </label>
            <label className="flex min-w-[160px] flex-1 items-center gap-2.5">
              <span className="font-mono text-[11px] font-semibold text-slate-600">Orbit {rotate}°</span>
              <input
                type="range"
                min={-90}
                max={90}
                value={rotate}
                onChange={(e) => setRotate(Number(e.target.value))}
                className="flex-1 accent-[#0A1628]"
              />
            </label>
            <button
              type="button"
              onClick={() => applyCamera('top')}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:text-slate-900"
            >
              <RotateCcw className="h-3 w-3" /> Straight View
            </button>
          </div>
        </div>

        {/* Right Side Tactical Breakdown Panel */}
        <div className="space-y-4 xl:col-span-4">
          {selectedNode && (
            <div className="surface-card relative overflow-hidden rounded-2xl p-5">
              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-1.5"
                style={{ background: club ? getClubHeroGradient(club.primaryColor, club.secondaryColor) : '#00C875' }}
              />
              <div className="flex items-center justify-between">
                <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                  Active Player Briefing
                </p>
                <span className="rounded bg-[#0A1628]/10 px-1.5 py-0.5 font-mono text-xs font-bold text-[#0A1628]">
                  {selectedNode.role}
                </span>
              </div>
              <h3 className="mt-1 font-display text-3xl font-extrabold text-slate-900">
                #{selectedNode.number} {selectedNode.name}
              </h3>
              <p className="mt-1 font-mono text-[11px] font-semibold text-amber-700">{selectedNode.metric}</p>
              <p className="mt-3 text-xs leading-relaxed text-slate-600">{selectedNode.instruction}</p>
            </div>
          )}

          <div className="surface-card space-y-4 rounded-2xl p-5">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-[#0A1628]" />
              <h3 className="font-display text-2xl font-extrabold text-slate-900">
                Manager Playbook
              </h3>
            </div>

            <div className="space-y-3 text-xs">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                  How They Attack
                </p>
                <p className="mt-1 leading-relaxed text-slate-700">{manager.attackPattern}</p>
              </div>
              <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-3">
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-sky-700">
                  How They Defend
                </p>
                <p className="mt-1 leading-relaxed text-slate-700">{manager.defensivePattern}</p>
              </div>
              <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3">
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-rose-700">
                  Exploitable Weakness
                </p>
                <p className="mt-1 leading-relaxed text-slate-700">{manager.vulnerability}</p>
              </div>
            </div>

            <div className="border-t border-slate-200 pt-3">
              <p className="mb-2 font-mono text-[10px] font-bold uppercase tracking-wider text-[#0A1628]">
                Core Coaching Principles
              </p>
              <ul className="space-y-1.5 text-xs text-slate-700">
                {manager.keyPrinciples.map((kp, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-0.5 font-mono font-bold text-emerald-700">0{i + 1}</span>
                    <span>{kp}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
