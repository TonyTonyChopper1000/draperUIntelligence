# Startup Intelligence console

The operator console for the Startup Investment Intelligence System: the 8 am brief, the weekly top 10 with evidence, Jarvis (chat and voice), outreach approval, the filter pipeline, the model gateway with failover, a 3D architecture view and the cost model. Light and dark themes; the toggle sits in the top bar and defaults to the system setting.

Runs on **sample data** (`src/data/startups.ts`). Facts from the plan (funnel, weights, workflows W0–W6, models, costs, roadmap) live in `src/data/plan.ts`. Scores are computed in code: `Σ(weight × percentile) − red-flag penalties`.

```bash
npm install
npm run dev
```

## Stack

- React 19 + Vite + TypeScript, React Router (routes lazy-loaded)
- Three.js via React Three Fiber, Drei, react-postprocessing: the custom-GLSL particle sieve (Pipeline) and the 7-layer architecture (Architecture)
- Three.js: Jarvis's particle sphere (`src/components/jarvis/JarvisSphere.tsx`), audio-reactive via the Web Audio API while listening; SVG knowledge graph built from existing data (`src/lib/universe.ts`, `src/components/graph/`)
- GSAP (sieve tweening, counters), Motion (page and component transitions), Lenis (smooth scroll)
- Web Speech API for voice input and the spoken brief, where the browser supports it
- Poly Haven "sky" HDRI (CC0) via `@pmndrs/assets` for image-based lighting, with no network fetch
- Magic UI (NumberTicker) in `src/components/vendor/`, with licence
- Lottie (`lottie-react`) for the approval check, Anime.js for the score-history line draw
- Optional Spline and Rive slots (`src/components/MediaSlots.tsx`): set `VITE_SPLINE_SCENE` or `VITE_RIVE_JARVIS` to a scene or `.riv` URL; the built-in visual shows otherwise

Palette: graphite with turquoise and cyan accents, plus a warm-white light theme. Tokens are in `src/index.css`; the system is described in `../DESIGN.md`. Optional `VITE_OPERATOR_NAME` adds a name to the Brief greeting (there is no auth yet). Credits: `src/assets/CREDITS.md`.

3D scenes load only when near the viewport, use fewer particles and no post-processing on phones, and fall back to flat views when WebGL is missing or reduced motion is on.

## Going live

Replace the sample tables with Supabase queries (`startups`, `founders`, `scores`, `posts`, `signals`, `outreach`, `model_log`), point `src/lib/gateway.ts` at the LiteLLM health endpoint, and route Jarvis questions through the gateway instead of `answer()` in `src/lib/jarvis/answers.tsx`.
