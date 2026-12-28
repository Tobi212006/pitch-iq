import { useScroll, useSpring, motion } from 'framer-motion';

/**
 * Clean Editorial Matchday Paper backdrop:
 * Crisp warm off-white surface with architectural 1px blueprint grid,
 * delicate geometric centre-circle pitch lines, and a sharp emerald scroll rule.
 * Zero blurred neon orbs or purple gradients.
 */
export function AmbientBackdrop() {
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 200,
    damping: 32,
    restDelta: 0.001,
  });

  return (
    <>
      {/* Sharp emerald-to-sky broadcast scroll line */}
      <motion.div
        aria-hidden="true"
        className="fixed inset-x-0 top-0 z-50 h-[3px] origin-left bg-gradient-to-r from-[#10B981] via-[#0284C7] to-[#F59E0B]"
        style={{ scaleX: smoothProgress }}
      />

      {/* Crisp Cool Broadcast Mist canvas */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#EEF2F7]"
      >
        {/* Subtle architectural pitch blueprint grid */}
        <div className="daylight-pitch-grid absolute inset-0 opacity-75" />

        {/* Delicate technical pitch centre-circle line drawing */}
        <svg
          className="absolute left-1/2 top-[52%] h-[920px] w-[920px] -translate-x-1/2 -translate-y-1/2 opacity-[0.055]"
          viewBox="0 0 600 600"
          fill="none"
        >
          <circle cx="300" cy="300" r="245" stroke="#0A1628" strokeWidth="1.25" />
          <line x1="300" y1="0" x2="300" y2="600" stroke="#0284C7" strokeWidth="1.2" />
          <circle cx="300" cy="300" r="8" fill="#10B981" />
          <line x1="0" y1="300" x2="600" y2="300" stroke="#0A1628" strokeWidth="0.6" strokeDasharray="6 8" />
        </svg>
      </div>
    </>
  );
}
