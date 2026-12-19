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

DEFAULT_WEIGHTS = [{"key": k, "name": n, "weight": w} for k, n, w in (
    ("team", "Team and founder commitment", 20), ("traction", "Traction", 20), ("social", "Social and digital activity", 15),
    ("momentum", "Momentum", 15), ("market", "Market", 10), ("legal", "Legal and compliance health", 10),
    ("product", "Product and IP", 5), ("fit", "Fit for you", 5))]


def cmd_sample(a):
    kb = json.load(open(a.kb))
    json.dump(sample.generate(kb, date.fromisoformat(a.today)), open(a.out, "w"), indent=1)
    print(f"sample signals for {len(kb['startups'])} startups -> {a.out}")


def _auto_jobs(s, rec):
    from .collectors import jobs
    board, found = jobs.find_board(s["name"])
    rec["jobs_board"] = board
    rec["jobs"].extend(found)


def cmd_discover(a):
    from .discover import discover
    kb = discover(days=a.days, limit=a.limit, today=date.fromisoformat(a.today))
    json.dump(kb, open(a.out, "w"), indent=1, ensure_ascii=False)
    print(f"{len(kb['startups'])} startups discovered -> {a.out}")
    for s in kb["startups"]:
        print(f"  {s['last_funding']}  {s['name']:<24} {s['sector']:<16} {s['last_round'] or '':<14} {s['last_amount'] or ''}")


def cmd_fundamentals(a):
    from .discover import usd_millions
    from .fundamentals import score
    kb = json.load(open(a.kb))
    kb = score(kb, mca_path=a.mca, usd_of=usd_millions)
    json.dump(kb, open(a.out, "w"), indent=1, ensure_ascii=False)
    for s in kb["startups"]:
        f = s["fundamentals"]
        print(f"  {s['name']:<26} fundamentals {f if f is not None else '  n/a':>5}  coverage {round(s['fundamentals_coverage'] * 100):>3}%  "
              f"founders {len(s['founders'])}  articles {len(s['articles'])}")


def cmd_ai(a):
    from .ai_verdict import run
    run(a.verdicts, a.kb, only=set(a.only.split(",")) if a.only else None, limit=a.limit)


def cmd_collect(a):
    from .collectors import github, jobs, manual, news, website, youtube
    kb = json.load(open(a.kb))
    today = date.fromisoformat(a.today)
    imported = manual.load_csv(a.manual) if a.manual else {}
    out, log = {}, []
    for s in kb["startups"]:
        rec = {"jobs": [], "posts": list(imported.get(s["id"], [])), "github": None, "product": {}, "website": None,
               "news": [], "funding": {"last_round_date": s.get("last_funding")}, "provenance": "collected"}
        if not s.get("website") and s.get("jobs_board") == "auto" and not a.no_site_guess:
            try:
                s["website"] = website.find_site(s["name"])
                rec["website_found"] = s["website"]
            except Exception:
                pass
        steps = [
            ("website", s.get("website"), lambda v: rec.__setitem__("website", website.collect(v))),
            ("jobs", s.get("jobs_board"), lambda v: rec["jobs"].extend(jobs.collect(v)) if v != "auto" else _auto_jobs(s, rec)),
            ("github", s.get("github_org"), lambda v: rec.__setitem__("github", github.collect(v, today))),
            ("news", s.get("news_query"), lambda v: rec["news"].extend(news.collect(
                v, topic=news.context_words([m["title"] for m in s.get("discovered_from") or []], s["name"]) or None))),
            ("funding news", s.get("discovered_from"), lambda v: rec["news"].extend(
                {**m, "tier": 1, "kind": "funding"} for m in v if m["title"] not in {n["title"] for n in rec["news"]})),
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
            "stage": s.get("last_round") or s.get("stage"), "last_amount": s.get("last_amount"), "last_funding": s.get("last_funding"),
            "sources": (s.get("discovered_from") or [])[:3], "jobs_board": rec.get("jobs_board"),
            "fundamentals_coverage": s.get("fundamentals_coverage"),
            "fundamentals_detail": [{"key": c["key"], "name": c["name"], "weight": c["weight"], "percentile": (s.get("percentiles") or {}).get(c["key"]),
                                     "evidence": (s.get("fundamentals_evidence") or {}).get(c["key"]), "quote": (s.get("fundamentals_quotes") or {}).get(c["key"])}
                                    for c in kb.get("weights") or DEFAULT_WEIGHTS] if s.get("percentiles") else None,
            "articles": s.get("articles") or [], "founders": s.get("founders") or [], "founded": s.get("founded"),
            "lead_investors": s.get("lead_investors") or [], "revenue_cr": s.get("revenue_cr"), "customers": s.get("customers"),
            "news_sample": [{k: n.get(k) for k in ("date", "title", "url", "kind")} for n in sorted(rec.get("news") or [], key=lambda n: n["date"], reverse=True)[:4]] if rec.get("provenance") == "collected" else [],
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
        fund = f"{r['fundamentals']:5.1f}" if r["fundamentals"] is not None else "  n/a"
        print(f"{r['rank']:>2}. {r['name']:<22} inv {r['investability']:5.1f}  fund {fund}  pulse {r['pulse']:5.1f}  conf {r['confidence']:.2f}  {r['label']}")


def main(argv=None):
    ap = argparse.ArgumentParser(prog="pulse", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("discover", help="build a knowledge base of real startups from public funding news")
    p.add_argument("--out", required=True)
    p.add_argument("--days", type=int, default=45)
    p.add_argument("--limit", type=int, default=40)
    p.add_argument("--today", default=date.today().isoformat())
    p.set_defaults(fn=cmd_discover)
    p = sub.add_parser("ai", help="Claude Opus 5.5 reads each startup's evidence and writes the verdict (needs Anthropic credentials)")
    p.add_argument("--kb", required=True)
    p.add_argument("--verdicts", required=True, help="output of `score`; AI verdicts are written into it")
    p.add_argument("--only", help="comma-separated startup ids")
    p.add_argument("--limit", type=int)
    p.set_defaults(fn=cmd_ai)
    p = sub.add_parser("fundamentals", help="score the plan's 8 categories from public articles (+ optional MCA/DPIIT CSV)")
    p.add_argument("--kb", required=True)
    p.add_argument("--out", required=True)
    p.add_argument("--mca", help="CSV: id,cin,status,incorporated,last_filing,filings_on_time,dpiit,gst_active")
    p.set_defaults(fn=cmd_fundamentals)
    for name, fn in (("sample", cmd_sample), ("collect", cmd_collect), ("score", cmd_score)):
        p = sub.add_parser(name)
        p.add_argument("--kb", required=True)
        p.add_argument("--out", required=True)
        p.add_argument("--today", default=date.today().isoformat())
        if name == "collect":
            p.add_argument("--manual", help="CSV of posts from a licensed provider or manual sheet")
            p.add_argument("--no-site-guess", action="store_true", help="skip probing name.com/.in/.ai for startups with no known website")
        if name == "score":
            p.add_argument("--signals", required=True)
        p.set_defaults(fn=fn)
    a = ap.parse_args(argv)
    a.fn(a)


if __name__ == "__main__":
    sys.exit(main())
