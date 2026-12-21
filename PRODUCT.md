# Product

**Startup Intelligence** is a private research console for one early-stage investor in India. It loads every DPIIT-recognised startup, filters and scores them weekly (Pulse activity + fundamentals → investability), writes AI verdicts and memos, drafts founder outreach that is only ever sent on approval, and briefs the investor every morning on Telegram. Jarvis is the conversational and voice layer over all of it.

## Users and scene
One investor (and possibly an analyst), at a desk in the early morning with the 8 am brief, and on a phone between meetings. Long sessions of reading evidence; short sessions of approving drafts.

## Jobs
1. Learn what changed overnight and what needs a decision today.
2. Find which startups deserve a meeting, and see the evidence and risks behind every score.
3. Ask Jarvis anything about the startup universe, by voice or text.
4. Approve, edit or discard outreach; follow threads to meetings.
5. Check that the pipeline, model gateway and costs are healthy.

## Product truths (never change in the UI)
- Scores, ranks, verdicts and formulas are computed by the engine; the UI only shows them.
- Nothing is sent without explicit approval; every outreach email keeps its opt-out line.
- Sample data (knowledge base, brief, outreach) must be labelled as sample; the live news scan is real public data and must be labelled as such.
- Jarvis answers say which model answered and which sources they used.
- No fabricated relationships, scores, investors, people, activity or AI output.

## Brand commitments (from the redesign brief, 21 Dec 2026)
- Calm, precise, minimal; an "intelligence environment" rather than a dashboard.
- Neutral dark ground (#08090B) with selective turquoise (#4DE8D2) and cyan (#89E8FF) accents; ~85% neutral. A warm-white light theme with darker teal accents.
- Jarvis (a 3D particle sphere with voice states) and the startup knowledge graph are the centre of the experience.
- Avoid: generic SaaS card grids, KPI tiles, blue gradient banners, purple gradients, glassmorphism, HUD decoration, fake telemetry.

## Assumptions (explicit-brief, not confirmed)
- No authentication exists yet, so no user name is known; the greeting omits the name unless `VITE_OPERATOR_NAME` is set.
