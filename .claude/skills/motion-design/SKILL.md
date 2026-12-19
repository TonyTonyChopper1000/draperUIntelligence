---
name: motion-design
description: Motion (motion/react) patterns for UI transitions and microinteractions in this console: route transitions, list reordering, panel swaps, vendored Magic UI and Motion Primitives components. Use for any React component animation.
---

# Motion here

## Defaults
- Ease: `[0.16, 1, 0.3, 1]` (expo out), 0.25–0.45 s. Match `--ease-out` in CSS.
- Route change: fade plus 8 px rise in `web/src/pages/console/Layout.tsx` (`AnimatePresence mode="wait"`, keyed by pathname).
- Swapping a panel's content: `AnimatePresence mode="wait"` with a key per item (Top 10 preview, outreach states).
- Reordered table rows: `motion.tr layout`.
- Disable `initial` when `useReducedMotion()` is true.

## Vendored components (`web/src/components/vendor/`)
| Component | Source | Use |
|---|---|---|
| `NumberTicker` | Magic UI | stats that count up once in view |
| `BorderBeam` | Magic UI | a light travelling the border of one focal card, or of the composer while Jarvis works |
| `TextShimmer` | Motion Primitives | an in-progress label ("Searching your database…") |
| `SpotlightCard` | React Bits | stat tiles; cursor-following light |
| `Aurora` | React Bits | the brief's hero background (WebGL2) |

Magic UI and Motion Primitives ship Tailwind classes; the copies here are ported to plain CSS in `vendor.css`. Port the same way: move each utility class into a named class and read colours from tokens.

## Rules
- One authored moment per screen. No identical fade on every section.
- Animate the element that changed, not its neighbours.
- Never animate layout properties in a loop; use transform and opacity, or Motion's `layout`.
