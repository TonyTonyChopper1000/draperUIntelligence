"""CLI.

  python -m pulse sample  --kb data/knowledge_base.json --out data/signals.sample.json
  python -m pulse collect --kb data/knowledge_base.json --out data/signals.json [--manual posts.csv]
  python -m pulse score   --kb data/knowledge_base.json --signals data/signals.json --out ../web/src/data/verdicts.json
"""
from __future__ import annotations

import argparse
import json
import sys
from datetime import date

from . import __version__, sample
from .formula import BLEND, PULSE_WEIGHTS, pulse
from .verdict import judge


def cmd_sample(a):
    kb = json.load(open(a.kb))
    json.dump(sample.generate(kb, date.fromisoformat(a.today)), open(a.out, "w"), indent=1)
    print(f"sample signals for {len(kb['startups'])} startups -> {a.out}")


def cmd_collect(a):
    from .collectors import github, jobs, manual, news, website, youtube
    kb = json.load(open(a.kb))
    today = date.fromisoformat(a.today)
    imported = manual.load_csv(a.manual) if a.manual else {}
    out, log = {}, []
    for s in kb["startups"]:
        rec = {"jobs": [], "posts": list(imported.get(s["id"], [])), "github": None, "product": {}, "website": None,
               "news": [], "funding": {"last_round_date": s.get("last_funding")}, "provenance": "collected"}
        steps = [
            ("website", s.get("website"), lambda v: rec.__setitem__("website", website.collect(v))),
            ("jobs", s.get("jobs_board"), lambda v: rec["jobs"].extend(jobs.collect(v))),
            ("github", s.get("github_org"), lambda v: rec.__setitem__("github", github.collect(v, today))),
            ("news", s.get("news_query"), lambda v: rec["news"].extend(news.collect(v))),
            ("youtube", s.get("youtube_channel"), lambda v: rec["posts"].extend(youtube.collect(v))),
        ]
        for name, arg, fn in steps:
            if not arg:
                continue
            try:
                fn(arg)
                log.append(f"{s['id']}: {name} ok")
            except Exception as e:  # keep going; a missing source lowers confidence instead of failing the run
                log.append(f"{s['id']}: {name} failed: {e}")
        if rec["github"] and any(rec["github"]["weekly_commits"][-2:]):
            rec["product"]["last_update"] = today.isoformat()
        out[s["id"]] = rec
    json.dump({"as_of": today.isoformat(), "provenance": "collected", "startups": out}, open(a.out, "w"), indent=1)
    print("\n".join(log))
    print(f"signals for {len(out)} startups -> {a.out}")


def cmd_score(a):
    kb = json.load(open(a.kb))
    sig = json.load(open(a.signals))
    today = date.fromisoformat(sig["as_of"])
    # engagement cohorts by sector (fallback: everyone)
    eng_by_sector: dict[str, list[float]] = {}
    for s in kb["startups"]:
        posts = sig["startups"].get(s["id"], {}).get("posts") or []
        if posts:
            e = sum(p.get("engagement", 0) for p in posts) / len(posts)
            eng_by_sector.setdefault(s["sector"], []).append(e)
            eng_by_sector.setdefault("*", []).append(e)
    rows = []
    for s in kb["startups"]:
        rec = sig["startups"].get(s["id"], {})
        cohort = eng_by_sector.get(s["sector"]) or []
        if len(cohort) < 3:
            cohort = eng_by_sector.get("*", [])
        p = pulse(rec, today, cohort)
        v = judge(s, p)
        rows.append({
            "id": s["id"], "name": s["name"], "sector": s["sector"], "city": s["city"],
            "fundamentals": s["fundamentals"], "pulse": round(p["pulse"], 1),
            "components": [{"key": c.key, "name": c.name, "score": round(c.score, 1), "has_data": c.has_data, "evidence": c.evidence} for c in p["components"]],
            "integrity": round(p["integrity"], 2), "integrity_evidence": p["integrity_evidence"],
            "freshness": round(p["freshness"], 2), "quiet_days": p["quiet_days"],
            "counts": {"jobs": len(rec.get("jobs") or []), "posts": len(rec.get("posts") or []), "news": len(rec.get("news") or [])},
            "provenance": rec.get("provenance", sig.get("provenance")),
            **v,
        })
    rows.sort(key=lambda r: -r["investability"])
    for i, r in enumerate(rows, 1):
        r["rank"] = i
    out = {
        "engine": f"pulse {__version__}", "as_of": sig["as_of"], "provenance": sig.get("provenance"),
        "formula": {"pulse_weights": PULSE_WEIGHTS, "blend": BLEND,
                    "pulse": "(0.30 H + 0.30 S + 0.25 P + 0.15 M) × C × D", "investability": "0.60 × Fundamentals + 0.40 × Pulse"},
        "verdicts": rows,
    }
    json.dump(out, open(a.out, "w"), indent=1, ensure_ascii=False)
    for r in rows:
        print(f"{r['rank']:>2}. {r['name']:<20} inv {r['investability']:5.1f}  fund {r['fundamentals']:5.1f}  pulse {r['pulse']:5.1f}  conf {r['confidence']:.2f}  {r['label']}")


def main(argv=None):
    ap = argparse.ArgumentParser(prog="pulse", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    for name, fn in (("sample", cmd_sample), ("collect", cmd_collect), ("score", cmd_score)):
        p = sub.add_parser(name)
        p.add_argument("--kb", required=True)
        p.add_argument("--out", required=True)
        p.add_argument("--today", default=date.today().isoformat())
        if name == "collect":
            p.add_argument("--manual", help="CSV of posts from a licensed provider or manual sheet")
        if name == "score":
            p.add_argument("--signals", required=True)
        p.set_defaults(fn=fn)
    a = ap.parse_args(argv)
    a.fn(a)


if __name__ == "__main__":
    sys.exit(main())
