---
name: responsive-design
description: Breakpoints, layout rules, theme handling and the Playwright check for desktop, tablet and phone in this console. Use when building or changing any layout, or before declaring UI work done.
---

# Responsive design

## Breakpoints (see `web/src/pages/console/console.css`)
- **≥ 1200px:** full layouts with side panels (Top 10 preview, Jarvis side rail).
- **≤ 1100px:** two-column grids stack; Jarvis side rail hides.
- **≤ 980px:** navigation rail becomes an off-canvas drawer behind a menu button.
- **≤ 760px:** 3D switches to `lite` (fewer particles, no post-processing, lower DPR); stat grids go 2×2.

## Rules
- Tables scroll horizontally inside `.table-wrap`; never shrink type below 12px.
- Use `svh` for viewport-height pieces, not `vh`.
- Both themes: every colour goes through tokens in `web/src/index.css` (`:root` dark, `:root[data-theme='light']`). Body and muted text must hold 4.5:1 in both. In light theme, `--accent` is the text blue; `--accent-fill` is the light sky blue for fills and buttons.

## Verify
Screenshot every touched route at 1440×900, 820×1180 and 390×844, in both themes, with Chromium launched with `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader` so WebGL renders headless. Set the theme with `localStorage.setItem('si-theme', 'light' | 'dark')` in an init script. Look at every image before calling the work done.
