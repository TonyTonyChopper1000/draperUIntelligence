---
name: creative-interactions
description: Interactive components and microinteractions for this console, sourced from React Bits, Magic UI, Motion Primitives, Aceternity UI, 21st.dev and Hover.dev, with rules for porting them. Use when adding a hover effect, an interactive background, an animated number or a delightful confirmation.
---

# Creative interactions

## Sourcing
- **React Bits** (github.com/DavidHDev/react-bits, MIT + Commons Clause): copy from `src/ts-default/<Category>/<Name>/`. Plain CSS, no Tailwind. Already used: Aurora, SpotlightCard.
- **Magic UI** (github.com/magicuidesign/magicui, MIT) and **Motion Primitives** (github.com/ibelick/motion-primitives, MIT): Tailwind-based; port classes to CSS. Already used: NumberTicker, BorderBeam, TextShimmer.
- **Aceternity UI, 21st.dev, Hover.dev, UI Layouts:** check each component's licence before copying.
- Put copies in `web/src/components/vendor/`, with a first-line comment naming the source and licence, plus the licence file.

## Fit rules
- The interaction must serve the task: a spotlight on a stat tile invites reading; a border beam marks the one thing in progress.
- Colours come from tokens (`var(--accent-fill)`, `var(--surface)`); override a component's built-in palette through its CSS variables.
- Every vendored effect must honour `prefers-reduced-motion` and stay keyboard-reachable.
- Maximum one ambient effect per screen (the brief has Aurora, so nothing else on that page loops).

## Lottie, Rive, Spline
- **Lottie:** `lottie-react` v3 uses `<Lottie src={json} loop={false} autoplay />`. A hand-authored check lives in `web/src/assets/lottie/approved.json`.
- **Rive and Spline:** optional slots in `web/src/components/MediaSlots.tsx`, enabled by `VITE_RIVE_JARVIS` or `VITE_SPLINE_SCENE`; the fallback renders otherwise.
