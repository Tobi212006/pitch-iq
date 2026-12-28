import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { cn } from '../lib/utils';

type FormationKey = '4-3-3' | '4-2-3-1' | '3-5-2' | '4-4-2';

interface TacticalPitchProps {
  homeShort: string;
  awayShort: string;
  homeColor: string;
  awayColor: string;
  homeAttack: number;
  awayAttack: number;
  defaultFormation?: FormationKey;
  compact?: boolean;
}

const FORMATIONS: Record<FormationKey, { x: number; y: number; role: string }[]> = {
  '4-3-3': [
    { x: 5, y: 50, role: 'GK' },
    { x: 16, y: 16, role: 'LB' },
    { x: 14, y: 38, role: 'CB' },
    { x: 14, y: 62, role: 'CB' },
    { x: 16, y: 84, role: 'RB' },
    { x: 28, y: 50, role: 'DM' },
    { x: 35, y: 28, role: 'CM' },
    { x: 35, y: 72, role: 'CM' },
    { x: 46, y: 19, role: 'LW' },
    { x: 49, y: 50, role: 'ST' },
    { x: 46, y: 81, role: 'RW' },
  ],
  '4-2-3-1': [
    { x: 5, y: 50, role: 'GK' },
    { x: 16, y: 16, role: 'LB' },
    { x: 14, y: 38, role: 'CB' },
    { x: 14, y: 62, role: 'CB' },
    { x: 16, y: 84, role: 'RB' },
    { x: 27, y: 36, role: 'DM' },
    { x: 27, y: 64, role: 'DM' },
    { x: 39, y: 20, role: 'LM' },
    { x: 41, y: 50, role: 'AM' },
    { x: 39, y: 80, role: 'RM' },
    { x: 49, y: 50, role: 'ST' },
  ],
  '3-5-2': [
    { x: 5, y: 50, role: 'GK' },
    { x: 15, y: 26, role: 'CB' },
    { x: 13, y: 50, role: 'CB' },
    { x: 15, y: 74, role: 'CB' },
    { x: 29, y: 12, role: 'LWB' },
    { x: 29, y: 34, role: 'CM' },
    { x: 26, y: 50, role: 'DM' },
    { x: 29, y: 66, role: 'CM' },
    { x: 29, y: 88, role: 'RWB' },
    { x: 47, y: 37, role: 'ST' },
    { x: 47, y: 63, role: 'ST' },
  ],
  '4-4-2': [
    { x: 5, y: 50, role: 'GK' },
    { x: 16, y: 16, role: 'LB' },
    { x: 14, y: 38, role: 'CB' },
    { x: 14, y: 62, role: 'CB' },
    { x: 16, y: 84, role: 'RB' },
    { x: 31, y: 17, role: 'LM' },
    { x: 30, y: 39, role: 'CM' },
    { x: 30, y: 61, role: 'CM' },
    { x: 31, y: 83, role: 'RM' },
    { x: 47, y: 37, role: 'ST' },
    { x: 47, y: 63, role: 'ST' },
  ],
};

export function TacticalPitch({
  homeShort,
  awayShort,
  homeColor,
  awayColor,
  homeAttack,
  awayAttack,
  defaultFormation = '4-3-3',
  compact = false,
}: TacticalPitchProps) {
  const [formation, setFormation] = useState<FormationKey>(defaultFormation);
  const svgRef = useRef<SVGSVGElement>(null);

  const homeNodes = FORMATIONS[formation];
  // Mirror away formation cleanly onto right half
  const awayNodes = FORMATIONS[formation === '4-3-3' ? '4-2-3-1' : '4-3-3'].map((p) => ({
    ...p,
    x: 100 - p.x,
    y: 100 - p.y,
  }));

  const homeShare = Math.round((homeAttack / Math.max(0.1, homeAttack + awayAttack)) * 100);
  const awayShare = 100 - homeShare;

  useEffect(() => {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !svgRef.current) return;

    const ctx = gsap.context(() => {
      const ballTl = gsap.timeline({ repeat: -1, defaults: { ease: 'power2.inOut' } });
      ballTl
        .set('.tac-ball', { attr: { cx: 35, cy: 28 } })
        .to('.tac-ball', { attr: { cx: 46, cy: 19 }, duration: 1.4 })
        .to('.tac-ball', { attr: { cx: 49, cy: 50 }, duration: 1.3 })
        .to('.tac-ball', { attr: { cx: 65, cy: 36 }, duration: 1.5 })
        .to('.tac-ball', { attr: { cx: 54, cy: 62 }, duration: 1.4 })
        .to('.tac-ball', { attr: { cx: 35, cy: 72 }, duration: 1.5 })
        .to('.tac-ball', { attr: { cx: 28, cy: 50 }, duration: 1.2 });

      gsap.to('.pass-lane', {
        strokeDashoffset: -24,
        duration: 2.2,
        repeat: -1,
        ease: 'none',
      });
    }, svgRef);

    return () => ctx.revert();
  }, [formation]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
            <span className="h-2.5 w-2.5 rounded-sm ring-1 ring-slate-900/15" style={{ backgroundColor: homeColor }} />
            {homeShort} ({homeShare}% pressure)
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
            <span className="h-2.5 w-2.5 rounded-sm ring-1 ring-slate-900/15" style={{ backgroundColor: awayColor }} />
            {awayShort} ({awayShare}% pressure)
          </span>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-0.5">
          {(['4-3-3', '4-2-3-1', '3-5-2', '4-4-2'] as FormationKey[]).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFormation(f)}
              className={cn(
                'rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0',
                formation === f
                  ? 'bg-[#0A1628] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-white hover:text-[#0A1628]',
              )}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <div
        className={cn(
          'relative overflow-hidden rounded-xl border border-emerald-900/20 bg-[#0D633F] shadow-inner',
          compact ? 'aspect-[16/9]' : 'aspect-[105/68]',
        )}
      >
        <svg
          ref={svgRef}
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="h-full w-full"
          role="img"
          aria-label={`Tactical formation diagram comparing ${homeShort} and ${awayShort}`}
        >
          {/* Turf mowing stripes */}
          {[0, 10, 20, 30, 40, 50, 60, 70, 80, 90].map((x, idx) => (
            <rect
              key={x}
              x={x}
              y={0}
              width={10}
              height={100}
              fill={idx % 2 === 0 ? '#11744A' : '#0D633F'}
            />
          ))}

          {/* Attacking pressure zones derived from model attack ratings */}
          <defs>
            <radialGradient id="homeZone" cx="72%" cy="50%" r="34%">
              <stop offset="0%" stopColor={homeColor} stopOpacity={0.28 * (homeShare / 55)} />
              <stop offset="100%" stopColor={homeColor} stopOpacity="0" />
            </radialGradient>
            <radialGradient id="awayZone" cx="28%" cy="50%" r="34%">
              <stop offset="0%" stopColor={awayColor} stopOpacity={0.26 * (awayShare / 55)} />
              <stop offset="100%" stopColor={awayColor} stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect x="0" y="0" width="100" height="100" fill="url(#homeZone)" />
          <rect x="0" y="0" width="100" height="100" fill="url(#awayZone)" />

          {/* Crisp pitch markings */}
          <g fill="none" stroke="rgba(255,255,255,0.62)" strokeWidth="0.48">
            <rect x="2" y="3" width="96" height="94" />
            <line x1="50" y1="3" x2="50" y2="97" />
            <circle cx="50" cy="50" r="10.5" />
            <circle cx="50" cy="50" r="0.6" fill="rgba(255,255,255,0.85)" />
            {/* Left penalty area */}
            <rect x="2" y="21" width="15" height="58" />
            <rect x="2" y="35" width="5.5" height="30" />
            <circle cx="12" cy="50" r="0.5" fill="rgba(255,255,255,0.85)" />
            {/* Right penalty area */}
            <rect x="83" y="21" width="15" height="58" />
            <rect x="92.5" y="35" width="5.5" height="30" />
            <circle cx="88" cy="50" r="0.5" fill="rgba(255,255,255,0.85)" />
          </g>

          {/* Animated passing lane guides */}
          <g fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="0.5" strokeDasharray="2 2" className="pass-lane">
            <polyline points="28,50 35,28 46,19 49,50" />
            <polyline points="28,50 35,72 46,81 49,50" />
          </g>

          {/* Home players */}
          {homeNodes.map((n, idx) => (
            <g
              key={`h-${idx}`}
              style={{
                transform: `translate(${n.x}px, ${n.y}px)`,
                transition: 'transform 0.45s cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              <circle r="2.7" fill={homeColor} stroke="#070B14" strokeWidth="0.6" />
              <text
                y="0.9"
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize="2.1"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="600"
              >
                {n.role.slice(0, 2)}
              </text>
            </g>
          ))}

          {/* Away players */}
          {awayNodes.map((n, idx) => (
            <g
              key={`a-${idx}`}
              style={{
                transform: `translate(${n.x}px, ${n.y}px)`,
                transition: 'transform 0.45s cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              <circle r="2.7" fill={awayColor} stroke="#070B14" strokeWidth="0.6" />
              <text
                y="0.9"
                textAnchor="middle"
                fill="#070B14"
                fontSize="2.1"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="700"
              >
                {n.role.slice(0, 2)}
              </text>
            </g>
          ))}

          {/* Animated match ball */}
          <circle className="tac-ball" cx="35" cy="28" r="1.45" fill="#F8FAFC" stroke="#0F172A" strokeWidth="0.45" />
        </svg>
      </div>
      <p className="text-[11px] text-slate-500">
        Illustrative formation shape paired with pressure zones weighted by each club&apos;s live model attack rating.
      </p>
    </div>
  );
}
