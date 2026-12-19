"""Verdicts, pros and cons from the Pulse result and the knowledge-base record."""
from __future__ import annotations

from .formula import investability

VERDICTS = [
    ("invest", "Invest: take the meeting", 78),
    ("track", "Track closely", 68),
    ("watch", "Watch", 55),
    ("pass", "Pass for now", -1),
]
HARD_FLAGS_PASS = ("struck off", "dormant", "director disqualified")
HARD_FLAGS_HOLD = ("full-time somewhere else", "filings contradict", "contradicted")

CATEGORY_LABEL = {
    "team": "team and founder commitment", "traction": "traction", "social": "social and digital activity",
    "momentum": "momentum", "market": "market", "legal": "legal and compliance health",
    "product": "product and IP", "fit": "fit with your thesis",
}


def judge(startup: dict, p: dict) -> dict:
    fundamentals = startup["fundamentals"]
    score = investability(fundamentals, p["pulse"])
    flags = [f.lower() for f in startup.get("flags", [])]
    contradicted = "contradicted" in " ".join(p["integrity_evidence"])
    confidence = p["coverage"]

    key, label = next((k, l) for k, l, t in VERDICTS if score >= t)
    reason = None
    if any(h in f for f in flags for h in HARD_FLAGS_PASS):
        key, label, reason = "pass", "Pass for now", "A hard red flag on MCA status rules it out until resolved."
    elif any(h in f for f in flags for h in HARD_FLAGS_HOLD) or contradicted:
        if key == "invest":
            key, label = "track", "Track closely"
        reason = "A red flag must be resolved before a cheque: " + (startup["flags"][0] if startup.get("flags") else "a claimed figure is contradicted") + "."
    elif fundamentals is None and key in ("invest", "track"):
        key, label, reason = "track", "Track: score fundamentals", "Screened on public activity only. Add DPIIT and MCA data to score fundamentals before any cheque."
    elif startup.get("fundamentals_coverage") is not None and (startup["percentiles"] or {}).get("legal") is None and key in ("invest", "track"):
        missing = [CATEGORY_LABEL[c] for c, v in (startup["percentiles"] or {}).items() if v is None]
        key, label = "track", "Track: verify MCA"
        reason = (f"Fundamentals {round(startup['fundamentals_coverage'] * 100)}% scored from public articles. "
                  f"Not yet scored: {', '.join(missing)}. Add MCA status, filings and DPIIT recognition before any cheque.")
    elif key == "pass" and confidence < 0.4:
        key, label, reason = "watch", "Watch: little public signal", f"Only {round(confidence * 100)}% of activity sources had data; too little to rule it out."
    elif key == "invest" and confidence < 0.6:
        key, label, reason = "track", "Track closely", f"Scores qualify, but only {round(confidence * 100)}% of activity sources have data."

    pros, cons = [], []
    # 1. activity, from this week's public signals
    for c in p["components"]:
        if not c.has_data:
            cons.append(f"No {c.name.lower()} data: {c.evidence[0][0].lower() + c.evidence[0][1:]}")
            continue
        warn = [e for e in c.evidence if "ghost" in e or "only" in e or "promotional" in e]
        if c.score >= 70 and not warn:
            pros.append(f"Strong {c.name.lower()}: {c.evidence[0]}")
        elif c.score < 45:
            cons.append(f"Weak {c.name.lower()}: {'; '.join(c.evidence[:2])}")
        cons.extend(e[0].upper() + e[1:] for e in warn)
    if startup.get("last_funding") and (startup.get("last_amount") or startup.get("last_round")):
        n_src = len(startup.get("discovered_from") or [])
        what = " ".join(x for x in (startup.get("last_amount"), startup.get("last_round") and f"{startup['last_round']} round") if x)
        pros.insert(0, f"Fresh funding: raised {what} on {startup['last_funding']}" + (f", reported by {n_src} outlets" if n_src > 1 else ""))
    if p["integrity"] >= 0.95 and "supported" in p["integrity_evidence"][0] and not p["integrity_evidence"][0].startswith("0 "):
        pros.append("Claims check out: " + p["integrity_evidence"][0])
    elif p["integrity"] < 0.9:
        cons.append("Claims not fully backed: " + p["integrity_evidence"][0])
    if p["quiet_days"] is not None and p["quiet_days"] > 30:
        cons.append(f"Quiet for {p['quiet_days']} days across every channel")
    # 2. fundamentals, from the weekly score
    pct = {k: v for k, v in (startup.get("percentiles") or {}).items() if v is not None}
    fev = startup.get("fundamentals_evidence") or {}
    cohort = "this month's funded startups" if startup.get("fundamentals_coverage") is not None else "same-sector, same-age peers"
    # social and momentum already appear above from fresh activity data; don't repeat them
    covered = {c.key for c in p["components"] if c.has_data} & {"social", "momentum"}
    for k, v in sorted(((k, v) for k, v in pct.items() if k not in covered), key=lambda kv: -kv[1])[:3]:
        if v >= 85:
            pros.append((f"Strong {CATEGORY_LABEL[k]} (score {v})" if k in ("fit", "legal") else f"Strong {CATEGORY_LABEL[k]} against {cohort} (percentile {v})") + (f": {fev[k]}" if fev.get(k) else ""))
    for k, v in sorted(pct.items(), key=lambda kv: kv[1])[:3]:
        if v < 65:
            cons.append((f"Weak {CATEGORY_LABEL[k]} (score {v})" if k in ("fit", "legal") else f"Weak {CATEGORY_LABEL[k]} (percentile {v})") + (f": {fev[k]}" if fev.get(k) else ""))
    full = [f for f in startup["founders"] if f.get("fullTime")]
    if not startup["founders"]:
        cons.append("Founder commitment not checked yet (needs LinkedIn or MCA director data)")
    elif any(f.get("fullTime") is None for f in startup["founders"]):
        cons.append(f"Full-time status of {', '.join(f['name'] for f in startup['founders'])} not verified (needs LinkedIn or MCA director data)")
    elif all(f.get("fullTime") is not None for f in startup["founders"]) and len(full) == len(startup["founders"]):
        pros.append(f"All {len(full)} founders full-time")
    elif any(f.get("fullTime") is False for f in startup["founders"]):
        cons.insert(0, f"Not all founders full-time: {', '.join(f['name'] for f in startup['founders'] if not f.get('fullTime'))}")
    for pen in startup.get("penalties", []):
        cons.append(f"{pen['reason']} (−{pen['points']} points)")
    # every deal has a weakest point: name it if nothing else did
    if fundamentals is None:
        cons.append("Fundamentals not scored: no DPIIT, MCA or revenue data yet")
    if not cons and pct:
        wk = min(pct.items(), key=lambda kv: kv[1])
        wc = min((c for c in p["components"] if c.has_data), key=lambda c: c.score, default=None)
        cons.append(f"Weakest area: {CATEGORY_LABEL[wk[0]]} (percentile {wk[1]})")
        if wc is not None and len(cons) < 2:
            cons.append(f"Softest activity signal: {wc.name.lower()} at {round(wc.score)} ({wc.evidence[0]})")
    if startup.get("risks"):
        cons.extend(startup["risks"])

    # what would change the verdict
    nxt = {
        "invest": "Verify MCA filings and call both founders before committing.",
        "track": "Re-check after the next W3 run; a resolved flag or a funding round would move it up.",
        "watch": "Needs sustained hiring and product activity for two months to reach Track.",
        "pass": "Revisit only if a red flag is cleared or traction shows up in filings.",
    }[key]
    if fundamentals is None or label == "Track: verify MCA":
        nxt = "Pull its MCA master data and filings (status, directors, revenue) and check DPIIT recognition, then rescore."

    return {
        "verdict": key,
        "label": label,
        "reason": reason,
        "investability": round(score, 1),
        "confidence": round(confidence, 2),
        "pros": pros[:7],
        "cons": cons[:7],
        "next_step": nxt,
    }
