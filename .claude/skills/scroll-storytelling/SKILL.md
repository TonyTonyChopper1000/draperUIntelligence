---
name: scroll-storytelling
description: Pinned, scroll-scrubbed storytelling with GSAP ScrollTrigger and Lenis, and when to use a stepper instead. Use when a sequence (stages, a funnel, a timeline) should unfold as the reader scrolls or steps.
---

# Scroll storytelling

This console is an operating tool, so the funnel story is a **stepper with autoplay** (`web/src/components/SievePanel.tsx`), not a scroll-jacked page. Reserve pinned scroll for marketing or explainer pages.

## Choose
- **Operate surfaces (console pages):** stepper buttons + autoplay + `aria-live` caption. Native scroll stays untouched.
- **Persuade or explainer pages:** pinned stage plus scrubbed progress.

## Pinned recipe
```tsx
<section ref={track} style={{ height: '600svh' }}>
  <div style={{ position: 'sticky', top: 0, height: '100svh' }}>{/* canvas + captions */}</div>
</section>
```
```ts
ScrollTrigger.create({ trigger: track.current, start: 'top top', end: 'bottom bottom', scrub: true,
  onUpdate: (s) => { progress.current = s.progress * BEATS; setBeat(Math.floor(s.progress * BEATS)) } })
```
- Use CSS `position: sticky` for the pin (robust with Lenis); use ScrollTrigger only for progress.
- Update React state only when the beat index changes; feed continuous progress through a ref.
- Captions sit on the side the 3D leaves free; one caption per beat, 3 to 6 beats.
- Reduced motion or no WebGL: render the same beats as a static sequence.

## Lenis
`useSmoothScroll(enabled)` in `web/src/lib/smooth.ts`. Mark inner scroll areas with `data-lenis-prevent` (the Jarvis chat log does).
