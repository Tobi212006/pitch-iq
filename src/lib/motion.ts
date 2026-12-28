import type { Transition, Variants } from 'framer-motion';

/**
 * Centralized broadcast motion language for EPL Predictor.
 * Compositor-only (transform & opacity) with crisp sports-broadcast settling.
 */
export const MOTION_EASE = [0.16, 1, 0.3, 1] as const;

export const MOTION_DURATION = {
  instant: 0.14,
  fast: 0.22,
  normal: 0.38,
  editorial: 0.56,
  reveal: 0.72,
} as const;

export const BROADCAST_SPRING: Transition = {
  type: 'spring',
  stiffness: 360,
  damping: 32,
  mass: 0.85,
};

export const pageTransition: Variants = {
  initial: { opacity: 0, y: 12 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: MOTION_DURATION.normal, ease: MOTION_EASE },
  },
  exit: {
    opacity: 0,
    y: -8,
    transition: { duration: MOTION_DURATION.instant, ease: MOTION_EASE },
  },
};

export const cardEntrance: Variants = {
  hidden: { opacity: 0, y: 16 },
  visible: (idx: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: {
      duration: MOTION_DURATION.normal,
      delay: Math.min(idx * 0.045, 0.32),
      ease: MOTION_EASE,
    },
  }),
};

export const staggerContainer: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.04,
    },
  },
};

export const modalBackdrop: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.2 } },
  exit: { opacity: 0, transition: { duration: 0.16 } },
};

export const modalSurface: Variants = {
  initial: { opacity: 0, y: 20, scale: 0.98 },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: MOTION_DURATION.normal, ease: MOTION_EASE },
  },
  exit: {
    opacity: 0,
    y: 12,
    scale: 0.985,
    transition: { duration: 0.18, ease: MOTION_EASE },
  },
};
