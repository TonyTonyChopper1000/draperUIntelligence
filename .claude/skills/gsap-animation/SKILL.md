---
name: gsap-animation
description: GSAP and ScrollTrigger usage in this project: tweening 3D progress, number counters, scroll-scrubbed timelines and cleanup. Use when animating values over time, sequencing, or driving anything from scroll.
---

# GSAP here

Import from `web/src/lib/smooth.ts`, which registers ScrollTrigger once and drives Lenis from GSAP's ticker.

## When GSAP, when Motion
- **GSAP:** non-React values (a 3D progress ref, a uniform, a counter's text), timelines, scroll scrubbing.
- **Motion:** React element enter, exit and layout transitions (see `motion-design`).

## Recipes
Tween a ref that a `useFrame` loop reads (as in `web/src/components/SievePanel.tsx`):
```ts
useEffect(() => {
  const t = gsap.to(progress, { current: stage, duration: reduced ? 0 : 1.4, ease: 'power3.inOut' })
  return () => { t.kill() }
}, [stage])
```
Count up without React re-renders:
```ts
const o = { v: from }
gsap.to(o, { v: to, duration: 1.1, ease: 'expo.out', onUpdate: () => { el.textContent = Math.round(o.v).toLocaleString('en-IN') } })
```
Scroll-scrubbed progress with `useGSAP` (auto-cleanup):
```ts
useGSAP(() => {
  ScrollTrigger.create({ trigger: track.current, start: 'top top', end: 'bottom bottom', scrub: true,
    onUpdate: (s) => { progress.current = s.progress * 5 } })
}, { scope: track })
```

## Rules
- Always `kill()` tweens in effect cleanup; prefer `useGSAP` for anything with ScrollTrigger.
- Use exponential ease-out (`expo.out`, `power3.out`) for arrivals; `inOut` only for travel between two states.
- With reduced motion, use duration 0 so the end state still applies.
