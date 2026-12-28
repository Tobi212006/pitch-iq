import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ArrowRight } from 'lucide-react';

interface CinematicIntroProps {
  seasonLabel: string;
  currentMatchweek: number;
  onComplete: () => void;
}

export function CinematicIntro({ seasonLabel, currentMatchweek, onComplete }: CinematicIntroProps) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      onComplete();
      return;
    }

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        onComplete: () => {
          onComplete();
        },
      });

      tl.fromTo(
        '.intro-kicker',
        { opacity: 0, y: 12 },
        { opacity: 1, y: 0, duration: 0.36, ease: 'power3.out' },
      )
        .fromTo(
          '.intro-title',
          { opacity: 0, y: 18 },
          { opacity: 1, y: 0, duration: 0.45, ease: 'expo.out' },
          '-=0.22',
        )
        .fromTo(
          '.intro-line',
          { scaleX: 0 },
          { scaleX: 1, duration: 0.4, ease: 'power2.out', transformOrigin: 'left' },
          '-=0.22',
        )
        .fromTo(
          '.intro-sub',
          { opacity: 0, y: 8 },
          { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' },
          '-=0.18',
        )
        .to(rootRef.current, { opacity: 0, duration: 0.38, ease: 'power2.inOut', delay: 0.55 });
    }, rootRef);

    return () => ctx.revert();
  }, [onComplete]);

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden px-6 text-center"
      style={{
        background: 'linear-gradient(125deg, #091526 0%, #0E2942 54%, #0B4A41 100%)',
      }}
      role="dialog"
      aria-label="PitchIQ introduction"
    >
      {/* Clean diagonal stadium blueprint lines */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'repeating-linear-gradient(-45deg, rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 1px, transparent 1px, transparent 36px)',
        }}
      />

      {/* Minimal geometric pitch centre ring */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-15">
        <div className="h-72 w-72 rounded-full border border-[#10B981]" />
      </div>

      <div className="intro-kicker relative mb-5 h-20 w-20 overflow-hidden rounded-2xl border border-[#10B981]/35 bg-[#091526] shadow-2xl">
        <img
          src="/src/assets/images/pitchiq_logo_mark_1798480637426.jpg"
          alt="PitchIQ emblem"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
        />
      </div>

      <p className="intro-kicker relative font-mono text-xs font-semibold uppercase tracking-[0.26em] text-[#10B981]">
        Premier League {seasonLabel} · Matchweek {currentMatchweek}
      </p>
      <h1 className="intro-title relative mt-3 font-display text-6xl font-extrabold tracking-tight text-white sm:text-8xl">
        Pitch<span className="text-[#10B981]">IQ</span>
      </h1>
      <div className="intro-line relative mt-4 h-[3px] w-44 bg-[#10B981]" />
      <p className="intro-sub relative mt-4 max-w-md text-sm text-white/80">
        Editorial football intelligence, Star Player dossiers, Team of the Season XI, 3D tactics, and live match forecasting.
      </p>

      <button
        type="button"
        onClick={onComplete}
        className="relative mt-10 inline-flex items-center gap-2 rounded-lg bg-[#10B981] px-5 py-2.5 text-xs font-bold text-[#06101E] transition-colors hover:bg-[#34D399] whitespace-nowrap shrink-0"
      >
        Enter PitchIQ
        <ArrowRight className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
