"""The Pulse formula.

Five activity components, each 0-100, computed from dated public signals:

  H  Hiring       job postings ("classifieds") opened in the last 90 days and still open,
                  weighted toward product and engineering roles; stale postings count less.
  S  Social       substance and consistency of posts over 12 months, engagement against the
                  same sector, and originality. Counting posts is not enough.
  P  Shipping     GitHub activity, releases, and how recently the product changed.
  M  Momentum     news events (articles about the same event within 10 days count once, +10% per
                  extra outlet up to +50%) with a 45-day half-life, and how recent the last funding was.
  C  Integrity    multiplier from claims checked against other sources (0.5 to 1.0):
                  0.7 + 0.3 x (supported + 0.4 x unverified) / claims - 0.1 x contradicted.
  D  Freshness    decay once a startup has gone quiet for more than 30 days.

  Pulse        = (0.30 H + 0.30 S + 0.25 P + 0.15 M) x C x D
                 (averaged over the components that have data; coverage is reported as confidence)
  Investability = 0.60 x Fundamentals + 0.40 x Pulse

Fundamentals is the plan's weekly score (section 7: sum of weight x percentile minus
red-flag penalties). Pulse can lift or sink a startup, but fundamentals carry most weight,
so a team that is only good at marketing cannot top the list.
"""
from __future__ import annotations

import math
from dataclasses import dataclass, field
from datetime import date
from statistics import mean

PULSE_WEIGHTS = {"hiring": 0.30, "social": 0.30, "shipping": 0.25, "momentum": 0.15}
BLEND = {"fundamentals": 0.60, "pulse": 0.40}
NEWS_HALF_LIFE_DAYS = 45
POST_HALF_LIFE_DAYS = 90
QUIET_GRACE_DAYS = 30
QUIET_DECAY_DAYS = 90
TECH_DEPARTMENTS = {"engineering", "product", "design", "data", "research", "hardware", "r&d"}


def d(s: str | None) -> date | None:
    return date.fromisoformat(s) if s else None


def days(a: date, b: date) -> int:
    return (a - b).days


def clamp(x: float, lo: float = 0.0, hi: float = 1.0) -> float:
    return max(lo, min(hi, x))


def plural(n: int, word: str) -> str:
    return f"{n} {word}" + ("" if n == 1 else "s")


def saturate(x: float, k: float) -> float:
    """0 at x=0, approaches 1; k is the value that reaches about 63%."""
    return 1 - math.exp(-max(x, 0) / k)


def half_life(age_days: float, h: float) -> float:
    return 0.5 ** (max(age_days, 0) / h)


@dataclass
class Component:
    key: str
    name: str
    score: float  # 0-100
    has_data: bool
    evidence: list[str] = field(default_factory=list)


def hiring(sig: dict, today: date) -> Component:
    jobs = sig.get("jobs") or []
    if not jobs:
        return Component("hiring", "Hiring", 0.0, False, ["No job postings found on careers pages or job boards"])
    open_jobs = [j for j in jobs if not j.get("closed")]
    new90 = [j for j in jobs if days(today, d(j["posted"])) <= 90]
    stale = [j for j in open_jobs if days(today, d(j["posted"])) > 120]
    tech = [j for j in new90 if (j.get("department") or "").lower() in TECH_DEPARTMENTS]
    tech_share = len(tech) / len(new90) if new90 else 0.0
    raw = len(new90) + 0.5 * (len(open_jobs) - len(stale)) + 0.15 * len(stale)
    score = 100 * saturate(raw, 6) * (0.8 + 0.4 * tech_share)
    ev = [f"{plural(len(new90), 'role')} posted in 90 days, {len(open_jobs)} open now"]
    if new90:
        ev.append(f"{round(tech_share * 100)}% product or engineering")
    if stale:
        ev.append(f"{plural(len(stale), 'posting')} open more than 120 days (possible ghost listings)")
    return Component("hiring", "Hiring", clamp(score / 100) * 100, True, ev)


def social(sig: dict, today: date, cohort_engagement: list[float]) -> Component:
    posts = [p for p in (sig.get("posts") or []) if days(today, d(p["date"])) <= 365]
    if not posts:
        return Component("social", "Social", 0.0, False, ["No posts in the last 12 months"])
    w = [half_life(days(today, d(p["date"])), POST_HALF_LIFE_DAYS) for p in posts]
    q = sum(wi * (p.get("substance") or 3) for wi, p in zip(w, posts)) / sum(w)  # unrated posts count as 3
    quality = (q - 1) / 4
    weeks = {days(today, d(p["date"])) // 7 for p in posts if days(today, d(p["date"])) < 84}
    consistency = len(weeks) / 12
    eng = mean(p.get("engagement", 0) for p in posts)
    pct = sum(1 for e in cohort_engagement if e <= eng) / len(cohort_engagement) if cohort_engagement else 0.5
    originality = sum(1 for p in posts if p.get("original", True)) / len(posts)
    score = 100 * (0.50 * quality + 0.20 * consistency + 0.15 * pct + 0.15 * originality)
    ev = [
        f"{plural(len(posts), 'post')} in 12 months, average substance {q:.1f}/5 (recent weighted)",
        f"posted in {len(weeks)} of the last 12 weeks",
        f"engagement {eng:.1f}%, higher than {round(pct * 100)}% of the sector cohort",
    ]
    if q < 3:
        ev.append(f"posts are mostly promotional (average substance {q:.1f}/5)")
    if originality < 0.7:
        ev.append(f"only {round(originality * 100)}% of posts are original")
    return Component("social", "Social", score, True, ev)


def shipping(sig: dict, today: date) -> Component:
    gh = sig.get("github")
    prod = sig.get("product") or {}
    last = d(prod.get("last_update"))
    recency = half_life(days(today, last), 60) if last else 0.0
    ev = []
    if gh:
        active = sum(1 for c in gh.get("weekly_commits", [])[-12:] if c > 0) / 12
        rel = clamp(gh.get("releases_90d", 0) / 3)
        score = 100 * (0.5 * active + 0.2 * rel + 0.3 * recency)
        ev.append(f"code pushed in {round(active * 12)} of the last 12 weeks, {plural(gh.get('releases_90d', 0), 'release')} in 90 days")
    else:
        score = 100 * recency
    if last:
        ev.append(f"last product update {days(today, last)} days ago")
    has = bool(gh) or bool(last)
    return Component("shipping", "Shipping", score if has else 0.0, has, ev or ["No product or code activity found"])


def news_events(news: list[dict]) -> list[list[dict]]:
    """Group articles about the same event: same kind, published within 10 days of each other."""
    events: list[list[dict]] = []
    for n in sorted(news, key=lambda n: n["date"]):
        for ev in events:
            if ev[0].get("kind") == n.get("kind") and n.get("kind") != "other" and days(d(n["date"]), d(ev[-1]["date"])) <= 10:
                ev.append(n)
                break
        else:
            events.append([n])
    return events


def momentum(sig: dict, today: date) -> Component:
    news = [n for n in (sig.get("news") or []) if n.get("kind") != "negative"]
    events = news_events(news)
    # one event counts once: its best source's tier, recency of its latest article, +10% per extra outlet (max +50%)
    weight = sum(
        half_life(days(today, max(d(a["date"]) for a in ev)), NEWS_HALF_LIFE_DAYS)
        * max(1.0 if a.get("tier", 2) == 1 else 0.6 for a in ev)
        * (1 + 0.1 * min(len(ev) - 1, 5))
        for ev in events)
    fund = d((sig.get("funding") or {}).get("last_round_date"))
    months = days(today, fund) / 30.4 if fund else None
    f = math.exp(-months / 18) if months is not None else 0.0
    score = 100 * (0.6 * saturate(weight, 2) + 0.4 * f)
    ev = [f"{plural(len(events), 'news event')} from {plural(len(news), 'article')}, recency-weighted {weight:.1f}"]
    if months is not None:
        ev.append("last funding this month" if round(months) == 0 else f"last funding {plural(round(months), 'month')} ago")
    has = bool(news) or fund is not None
    return Component("momentum", "Momentum", score, has, ev)


def integrity(sig: dict) -> tuple[float, list[str]]:
    claims = [p["claim"] for p in (sig.get("posts") or []) if p.get("claim")]
    if not claims:
        return 0.95, ["no checkable figures stated"]
    sup = sum(1 for c in claims if c["status"] == "supported")
    unv = sum(1 for c in claims if c["status"] == "unverified")
    con = sum(1 for c in claims if c["status"] == "contradicted")
    # unverified counts as 40% of supported; each contradiction costs 0.1
    c = clamp(0.7 + 0.3 * (sup + 0.4 * unv) / len(claims) - 0.1 * con, 0.5, 1.0)
    return c, [f"{sup} of {plural(len(claims), 'claimed figure')} supported by another source" + (f", {con} contradicted" if con else "")]


def freshness(sig: dict, today: date) -> tuple[float, int | None]:
    dates = [d(p["date"]) for p in sig.get("posts") or []] + [d(j["posted"]) for j in sig.get("jobs") or []]
    dates += [d(n["date"]) for n in sig.get("news") or []]
    if (sig.get("product") or {}).get("last_update"):
        dates.append(d(sig["product"]["last_update"]))
    gh = sig.get("github")
    if gh and any(gh.get("weekly_commits", [])[-1:]):
        dates.append(today)
    if not dates:
        return 0.3, None
    quiet = days(today, max(dates))
    return math.exp(-max(0, quiet - QUIET_GRACE_DAYS) / QUIET_DECAY_DAYS), quiet


COVERAGE_WEIGHTS = {"hiring": 0.25, "social": 0.30, "shipping": 0.25, "momentum": 0.20}


def pulse(sig: dict, today: date, cohort_engagement: list[float]) -> dict:
    comps = [hiring(sig, today), social(sig, today, cohort_engagement), shipping(sig, today), momentum(sig, today)]
    # average only the sources that returned data; missing sources lower confidence instead of counting as zero
    have = [c for c in comps if c.has_data]
    base = sum(PULSE_WEIGHTS[c.key] * c.score for c in have) / sum(PULSE_WEIGHTS[c.key] for c in have) if have else 0.0
    c_mult, c_ev = integrity(sig)
    fresh, quiet = freshness(sig, today)
    value = base * c_mult * fresh
    coverage = sum(COVERAGE_WEIGHTS[c.key] for c in comps if c.has_data)
    return {
        "components": comps,
        "base": base,
        "integrity": c_mult,
        "integrity_evidence": c_ev,
        "freshness": fresh,
        "quiet_days": quiet,
        "pulse": value,
        "coverage": coverage,
    }


def investability(fundamentals: float | None, pulse_value: float) -> float:
    """Without a fundamentals score (no DPIIT/MCA data yet), the screen rests on Pulse alone."""
    if fundamentals is None:
        return pulse_value
    return BLEND["fundamentals"] * fundamentals + BLEND["pulse"] * pulse_value
