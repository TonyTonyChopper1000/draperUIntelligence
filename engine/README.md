# Pulse engine: activity scoring and investment verdicts

Rates every startup in the knowledge base on what it is visibly doing (hiring, posting, shipping, getting covered) and combines that with the plan's weekly fundamentals score into a verdict (**Invest / Track / Watch / Pass**) with pros, cons and a next step. Pure Python standard library; no installs.

## The formula

```
Pulse         = (0.30 H + 0.30 S + 0.25 P + 0.15 M) × C × D
Investability = 0.60 × Fundamentals + 0.40 × Pulse
```

| Term | From | How |
|---|---|---|
| **H** Hiring | Job postings on public boards (Greenhouse, Lever, Ashby, Workable) | roles opened in 90 days + ½ × still open (stale > 120 days count 15%), saturating at ~6; × (0.8 + 0.4 × product/engineering share) |
| **S** Social | Posts from the last 12 months | 50% substance (1–5, recent-weighted, 90-day half-life) · 20% weeks posted out of last 12 · 15% engagement percentile in sector · 15% originality |
| **P** Shipping | GitHub, product updates | 50% weeks with commits / 12 · 20% releases in 90 days (3 = full) · 30% product-update recency (60-day half-life) |
| **M** Momentum | News RSS, funding | 60% recency-weighted mentions (45-day half-life; tier-1 publishers 1.0, others 0.6) · 40% funding recency (e^(−months/18)) |
| **C** Integrity | Claims in posts vs other sources | 0.7 + 0.3 × (supported + 0.4 × unverified) / claims − 0.1 × contradicted, in [0.5, 1] |
| **D** Freshness | Latest activity on any channel | e^(−max(0, quiet days − 30) / 90) |

Fundamentals is the plan's section-7 score (Σ weight × percentile − red-flag penalties). It carries 60%, so marketing alone cannot top the list.

**Verdict:** Invest ≥ 78 · Track ≥ 68 · Watch ≥ 55 · else Pass. A founder not full-time or a contradicted figure caps it at Track; MCA struck off, dormant or a disqualified director makes it Pass; Invest also needs data from ≥ 60% of activity sources (confidence).

## Sources

| Source | Collector | Cost |
|---|---|---|
| Job postings ("classifieds") | `collectors/jobs.py`: Greenhouse, Lever, Ashby, Workable public JSON | free |
| Code activity | `collectors/github.py`: org or `owner/repo` (`GITHUB_TOKEN` optional) | free |
| News | `collectors/news.py`: Google News RSS + Inc42, Entrackr, YourStory feeds | free |
| Website live / parked / own domain | `collectors/website.py` | free |
| YouTube uploads and engagement | `collectors/youtube.py` (`YOUTUBE_API_KEY`) | free quota |
| LinkedIn, X, Instagram | `collectors/manual.py`: CSV from a licensed provider or a manual sheet | paid or manual |

LinkedIn bans scraping and X needs a paid API tier, so those come in as CSV. Without them, Social uses YouTube and whatever is imported, and confidence drops accordingly. New posts have no substance rating until W2 (Claude Haiku 5.5) rates them; unrated posts count as 3/5.

## Live public scan (real startups)

`discover` builds a knowledge base of real startups from public funding news: Google News searches plus the Inc42 and YourStory feeds, keeping headlines like "X raises ₹10 crore in seed funding". It drops funds, listed companies, foreign companies, order and contract news, and rounds past the plan's thesis (Series C and up, or $100M and more), then merges name variants ("Soket AI" and "SoketAI").

```bash
python3 -m pulse discover --out data/knowledge_base.live.json --days 45 --limit 40
python3 -m pulse collect  --kb data/knowledge_base.live.json --out data/signals.live.json
python3 -m pulse score    --kb data/knowledge_base.live.json --signals data/signals.live.json --out ../web/src/data/verdicts.live.json
```

For discovered startups the collector also looks for a job board by name (accepted only when verifiably theirs) and tries the likely domains for a website (`--no-site-guess` skips this on a restricted network). News coverage of one event counts once.

What it can and cannot see:
- **No fundamentals.** DPIIT recognition, MCA filings and revenue aren't in the news, so these verdicts are screening only and stop at **Track: score fundamentals**.
- **Mostly news.** Early Indian startups rarely use Greenhouse, Lever or Ashby (they hire on Naukri, LinkedIn, Wellfound, Keka), and LinkedIn and X posts need a licensed provider. Confidence is low (about 20%) until those sources are added, and a startup with little coverage gets **Watch: little public signal**, not Pass.
- **Names are extracted automatically.** Check each startup's source headlines; an occasional non-Indian company or a misread name can slip through.

## Fundamentals for the live scan

`fundamentals` fills the plan's eight categories for real startups from public articles (Inc42's WordPress API returns full text) and the funding headlines:

| Category | Weight | From | Scored as |
|---|---|---|---|
| Team | 20% | named founders and background markers next to them (ex-, former, IIT, IIM, serial founder) | percentile in cohort |
| Traction | 20% | reported revenue (₹ Cr), customer or user counts, growth multiples | percentile |
| Social | 15% | post data (LinkedIn or X via a provider) | percentile, usually not scored |
| Momentum | 15% | latest round size, tier-1 investors, rounds reported | percentile |
| Market | 10% | — | not scored: no defensible public source per startup |
| Legal | 10% | `--mca mca.csv` (MCA status, filings on time, DPIIT) | absolute |
| Product and IP | 5% | product live or launched, patents | percentile |
| Fit | 5% | your thesis: sector, stage, round size | absolute |

Rules, not a model, extract the facts, and each score keeps the sentence it came from. Guards: another company's founder ("Meesho cofounder X") and "the startup" sentences in articles not primarily about this startup are ignored. A category with no evidence is not scored, and thin evidence is pulled toward 50:

```
Fundamentals = 50 + (weighted mean of scored categories − 50) × min(1, coverage / 0.60)
```

Without legal data a startup cannot be Invest: it shows **Track: verify MCA** with the missing categories named. Fill `data/mca.template.csv` (from MCA21, Tofler or by hand) and pass it with `--mca`.

```bash
python3 -m pulse fundamentals --kb data/knowledge_base.live.json --out data/knowledge_base.live.json [--mca data/mca.csv]
```

## AI verdicts (Claude Opus 5.5)

The formula calculates the numbers in code; **Claude Opus 5.5 makes the call.** `python -m pulse ai` gives Claude a dossier per startup: scores and the formula, each category's evidence sentences, activity, claim checks, red flags, sources, your thesis, and `max_allowed`, the highest verdict the hard rules permit. Claude returns:

- `verdict` (invest / track / watch / pass), a one-sentence `headline` and a short `thesis`
- `reasons_for` and `risks`, each with the dossier evidence it rests on
- `questions_for_founders`, aimed at the weakest part of the case
- `missing_data` and its `confidence`

Guardrails, enforced in code: the verdict is clamped to `max_allowed` (no legal data, a founder not full-time, a contradicted figure; an MCA strike-off forces Pass), the answer must match a JSON schema (structured outputs, then Pydantic) or it is retried, and the prompt limits Claude to the dossier. Claude may be more cautious than the formula. Requests use adaptive thinking at `high` effort and the server-side refusal fallback; the system prompt is cached.

```bash
pip install -r requirements.txt
export ANTHROPIC_API_KEY=...            # or: ant auth login
python3 -m pulse ai --kb data/knowledge_base.live.json --verdicts ../web/src/data/verdicts.live.json
python3 -m pulse ai --kb data/knowledge_base.json      --verdicts ../web/src/data/verdicts.json
```

Set `PULSE_LLM_BASE_URL` to your LiteLLM gateway to route through it; the gateway then handles failover to Claude on Amazon Bedrock and to Trinity (plan, section 3). Cost: about $3–5 for 50 startups at high effort. Until it runs, the console marks each verdict "AI verdict pending" and shows the formula's.

## MCA details from the console

When Jarvis shortlists real startups it asks for their MCA details (CIN, status, filings, DPIIT, GST) in the chat, previews the rescore with the same arithmetic as this engine, and exports `mca.csv`. Run `fundamentals --mca mca.csv`, `score`, then `ai` to make it permanent.

## Run

```bash
cd engine
# sample data for the fictional knowledge base (what the console shows now)
python3 -m pulse sample --kb data/knowledge_base.json --out data/signals.sample.json --today 2026-12-19
# real collection: fill website, jobs_board, github_org, news_query, youtube_channel per startup first
python3 -m pulse collect --kb data/knowledge_base.json --out data/signals.json --manual linkedin_export.csv
# score and write the console's data
python3 -m pulse score --kb data/knowledge_base.json --signals data/signals.json --out ../web/src/data/verdicts.json
python3 -m unittest discover -s tests -t .
```

A knowledge-base entry for a real startup:

```json
{ "id": "acme", "name": "Acme", "sector": "Fintech", "fundamentals": 74.2, "percentiles": { "...": 0 },
  "founders": [{ "name": "…", "fullTime": true }], "penalties": [], "flags": [], "risks": [],
  "website": "https://acme.in", "jobs_board": { "provider": "lever", "slug": "acme" },
  "github_org": "acme", "news_query": "Acme", "youtube_channel": "UC…", "last_funding": "2026-08-01" }
```

`web/scripts/export-kb.ts` regenerates `data/knowledge_base.json` from the console's data; in production it comes from Supabase (`startups`, `founders`, `scores`).

A screening aid, not financial advice. Verify MCA status and filings yourself before investing.
