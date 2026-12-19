---
name: performance-optimization
description: Keeping this console at 60 FPS and fast to load: code splitting, lazy 3D, render-loop hygiene, asset budgets and reduced-motion fallbacks. Use when adding heavy libraries, 3D, shaders or animation loops, or when something feels slow.
---

# Performance

## Loading
- Every console route is `React.lazy` in `web/src/App.tsx`; 3D scenes are lazy again inside their route and mount only near the viewport.
- Heavy libraries stay on the route that uses them (lottie-web in Outreach, Three.js in Pipeline and Architecture).
- `vite.config.ts` splits `three`, `r3f` and `gsap` into their own chunks.

## Frames
- Read changing values in `useFrame` from refs; never `setState` per frame.
- Cap DPR (`[1, 1.75]`, `[1, 1.25]` on phones).
- Pause loops off screen and when the tab is hidden.
- Point clouds: one `Points` draw with attributes; instanced meshes for repeated objects.
- Post-processing only on desktop dark theme; none on phones.

## Accessibility = performance fallback
`prefers-reduced-motion` or no WebGL shows the flat version (SVG funnel, layer list) and never loads Three.js.

## Check
- `npm run build` and read chunk sizes; flag any new chunk over 400 KB gzipped on a first-load path.
- Chrome DevTools Performance: sustained 60 FPS while the sieve animates on a mid-range laptop.
- See also the vendored `react-best-practices` and `threejs-performance` skills.
