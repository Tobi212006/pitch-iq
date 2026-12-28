# Animation & Motion Engineering System

EPL Predictor uses a cohesive sports-broadcast motion language designed to support comprehension rather than decoration.

## Selected Stack

| Tool | Role | Rationale |
| --- | --- | --- |
| **Framer Motion (`framer-motion`)** | Page transitions, Match Card entrances, modal reveals, tab underlines (`layoutId`), number settles | Native React 19 support, compositor-only (`transform`/`opacity`), declarative `MotionConfig reducedMotion="user"`. |
| **GSAP (`gsap`)** | Cinematic stadium floodlight intro timeline & continuous tactical pitch ball/passing-lane progression | Precise timeline sequencing, automatic cleanup via `gsap.context()`, zero React re-renders during animation loops. |
| **Three.js (`three`)** | Lazy-loaded 3D rotating tactical football hero centerpiece | Direct control over procedural PBR textures, `RoomEnvironment` studio reflections, software-WebGL pacing guard, and deterministic disposal with zero peer-dependency friction on React 19. |
| **Recharts (`recharts`)** | Controlled statistical chart entrance animations | Accessible SVG charts for calibration curves, scoring trends, xG comparisons, and Poisson distributions. |

Libraries omitted intentionally to keep bundle lean and maintainable: Rive/Lottie (no bespoke binary animation assets required), Lenis (native scrolling preserves keyboard/accessibility responsiveness on dense data tables).

## Motion Language (`src/lib/motion.ts`)

- **Primary Easing**: `cubic-bezier(0.16, 1, 0.3, 1)` (fast broadcast attack, smooth deceleration).
- **Duration Scale**: `instant` `140ms`, `fast` `220ms`, `normal` `380ms`, `editorial` `560ms`, `reveal` `720ms`.
- **Compositor-Only**: Animations target `transform`, `opacity`, and SVG `stroke-dashoffset`.
- **Skippable Intro**: Shown once per browser session (`sessionStorage` flag) with instant `Skip intro` control.
- **Accessibility**: Global `<MotionConfig reducedMotion="user">` plus CSS `@media (prefers-reduced-motion: reduce)` overrides and immediate `aria-label` final values on `<AnimatedNumber />`.
- **Software-WebGL Guard**: `StadiumFootball3D` detects headless/software WebGL renderers, caps pixel ratio, paces draws cleanly, and provides a clean SVG fallback if WebGL is unavailable.
