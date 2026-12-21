---
name: Startup Intelligence
description: A graphite room with one living light in it — Jarvis and the startup knowledge graph.
colors:
  graphite-ground: "#08090b"
  graphite-recess: "#101215"
  graphite-surface: "#14171b"
  graphite-elevated: "#181b20"
  graphite-raised: "#20242a"
  hairline: "#252a30"
  hairline-strong: "#323840"
  ink: "#f2f4f5"
  ink-soft: "#c9d0d6"
  ink-muted: "#98a2ad"
  ink-faint: "#7c8692"
  jarvis-turquoise: "#4de8d2"
  relation-cyan: "#89e8ff"
  signal-positive: "#62d6a4"
  signal-warning: "#f5bd68"
  signal-critical: "#ff7474"
  paper-ground: "#f7f6f3"
  paper-ink: "#1b1e22"
  paper-teal: "#0b7468"
  paper-cyan: "#0a6a86"
typography:
  title:
    fontFamily: "Geist Variable, system-ui, sans-serif"
    fontSize: "34px"
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: "-0.03em"
  page-title:
    fontFamily: "Geist Variable, system-ui, sans-serif"
    fontSize: "30px"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.03em"
  section:
    fontFamily: "Geist Variable, system-ui, sans-serif"
    fontSize: "18px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Geist Variable, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Geist Variable, system-ui, sans-serif"
    fontSize: "12.5px"
    fontWeight: 600
    lineHeight: 1.3
  data:
    fontFamily: "Geist Mono Variable, ui-monospace, monospace"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: "-0.01em"
    fontFeature: "tnum"
rounded:
  xs: "4px"
  sm: "6px"
  md: "10px"
  lg: "14px"
spacing:
  s1: "4px"
  s2: "8px"
  s3: "12px"
  s4: "16px"
  s6: "24px"
  s8: "32px"
  s12: "48px"
components:
  button-primary:
    backgroundColor: "{colors.jarvis-turquoise}"
    textColor: "#04201c"
    rounded: "{rounded.sm}"
    height: "36px"
    padding: "0 14px"
  button-secondary:
    backgroundColor: "{colors.graphite-elevated}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    height: "36px"
  composer:
    backgroundColor: "{colors.graphite-elevated}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    height: "52px"
  tag:
    backgroundColor: "{colors.graphite-raised}"
    textColor: "{colors.ink-soft}"
    rounded: "{rounded.xs}"
    height: "22px"
---

# Design System: Startup Intelligence

## Overview

**The Living Light.** The console is a graphite room. Almost everything is neutral; the only light comes from Jarvis — a particle sphere at the centre of the Morning Brief — and from the relationships it reveals. Structure is made of hairline rules and whitespace, not cards. Colour is information: if something glows, it is Jarvis, the current focus, or an intelligence state.

Key characteristics:
- One central object (the sphere) with the knowledge graph radiating from it; decisions happen in a quiet side panel.
- Hairline-ruled sections instead of boxed panels; boxes only for genuinely separate objects (composer, answer card, mail client, 3D stages).
- Tabular monospace for scores, counts, money and timestamps only.
- Motion conveys state: voice phases, focus changes, panel arrival. Nothing loops for decoration.

## Colors

### Primary
- **Jarvis turquoise** (`jarvis-turquoise`): Jarvis itself, focus rings, selection, the primary action, active navigation icon. Light theme uses `paper-teal`.

### Secondary
- **Relation cyan** (`relation-cyan`): graph edges in focus, investors and funding nodes, the "Track"/primary-model tag. Light theme uses `paper-cyan`.

### Tertiary — intelligence states
- `signal-positive`, `signal-warning`, `signal-critical`: Invest/Watch/Pass verdicts, deltas, risk signals, gateway health. Never decorative.

### Neutral
- Dark: `graphite-ground` → `graphite-raised` for depth; `hairline` / `hairline-strong` for rules; `ink` → `ink-faint` for text (faint still passes 4.5:1 on the ground).
- Light: warm white `paper-ground`, white surfaces, soft graphite `paper-ink`.

### Named Rules
**The 85% Rule.** At least 85% of any screen is neutral. If a new element wants colour, it must be Jarvis, focus, a relationship, or a state.

**The Atmosphere Rule.** Atmospheric light (soft radial glow) exists only behind the Jarvis sphere and its graph stage.

## Typography

Geist for everything readable; Geist Mono only for data (scores, counts, currency, dates, tool calls).

### Hierarchy
- `title` 34px — the Brief greeting only.
- `page-title` 30px — one per page.
- `section` 18–22px — section headings, entity names in the panel (26px).
- `body` 14–16px — memos and answers 14–15.5px at 1.55–1.7 line height.
- `label` 12–12.5px semibold, muted — group headings ("Requires attention"); never placed above a page or section title.
- Graph labels keep 12–13.5px on screen at any zoom-out (counter-scaled), and secondary labels truncate at 26 characters with the full text in the panel.

## Layout

- Shell: 60px icon rail (228px expanded, ⌘\\), 52px top bar with the ⌘K trigger, theme toggle and a dashed "Sample data" chip.
- Morning Brief: full-height workspace + 380px context panel (340px under 1280px). Under 900px it becomes a vertical flow: header → graph canvas → scope → composer → feed, with a bottom sheet for details.
- Content pages: max 1440px, 32–48px gutters, 4px spacing grid; sections separated by a top hairline and 32px.

## Elevation & Depth

Flat by default. Depth is reserved for things that float over the work: the composer, the command palette, popovers and the bottom sheet use `--shadow-2` (offset, soft). No glows, no glass.

## Shapes

Moderate radii: 4px tags, 6px buttons/inputs, 10px segmented controls and list items, 14px composer, answer card and stages. Graph nodes carry category by **shape + icon + label**: circle (startup, founder, location), rounded square (industry, outreach, meeting), hexagon (investor), diamond (funding, news), triangle (risk). Live-scan startups have a dashed ring.

## Components

- **Composer**: mic (turquoise, filled while listening), text input, mute toggle, send/stop/cancel in one slot, a live status line, contextual suggestions.
- **Jarvis sphere**: Three.js points + neighbour lines + three orbital rings; phases idle / listening / thinking / speaking / error; CSS ring fallback without WebGL; one static frame with reduced motion.
- **Voice ribbons**: 2D canvas lens ribbons wider than the sphere; mic analyser while listening, word boundaries while speaking.
- **Knowledge graph**: SVG over the sphere; stable incremental layout; hover highlights neighbours and names each edge; toolbar with find, filter, zoom, fit, reset and list view.
- **Context panel**: Jarvis answer card (question, answer, entity chips, model tag, sources) above either the entity dossier or the Today feed.
- **Feed item**: icon by meaning, entity name (focuses the graph), one sentence, one descriptive action ("Review evidence", "Review drafts", "View conversation", "Investigate").

## Do's and Don'ts

- Do keep sample-data and live-scan labels visible wherever those datasets appear.
- Do name actions by what they do; never a bare "Open".
- Do derive every node and edge from a field in existing data, and show that field as the edge's evidence.
- Don't add KPI tile grids, gradient banners, purple gradients, glassmorphism or glowing borders.
- Don't place a kicker or eyebrow label above a heading.
- Don't use monospace for prose, or colour as the only carrier of meaning.
