"""SAMPLE activity signals for the fictional knowledge base, so the console can be used end to end.

Each profile mirrors that startup's story in the knowledge base (hiring pace, posting
habits, GitHub, news). Deterministic: the same seed always produces the same data.
Real runs use `python -m pulse collect` instead.
"""
from __future__ import annotations

import random
from datetime import date, timedelta

DEPTS = ["Engineering", "Product", "Sales", "Operations", "Design", "Data", "Customer Success", "Finance"]
ROLES = {
    "Engineering": ["Backend Engineer", "Android Engineer", "Firmware Engineer", "SRE"],
    "Product": ["Product Manager", "Associate PM"], "Design": ["Product Designer"], "Data": ["Data Scientist", "Analytics Engineer"],
    "Sales": ["Account Executive", "Field Sales Lead"], "Operations": ["Field Operations Associate", "Ops Manager"],
    "Customer Success": ["Customer Success Manager"], "Finance": ["Finance Associate"],
}

# hires_90d, tech_share, stale_open, posts_per_month, substance_mean, engagement, original_share,
# github (None or (active_weeks, releases_90d)), product_update_days_ago, news list [(days_ago, tier, kind)], funding_days_ago
PROFILES = {
    "kisanledger": (7, 0.55, 0, 4, 4.1, 4.2, 0.95, (11, 2), 6, [(5, 1, "launch"), (40, 1, "other"), (125, 1, "funding")], 125),
    "nabzhealth": (9, 0.5, 0, 5, 4.4, 7.8, 1.0, None, 3, [(4, 1, "funding"), (21, 1, "launch"), (60, 2, "other")], 4),
    "sutradhar": (4, 0.75, 1, 2, 4.8, 5.1, 1.0, (12, 3), 10, [(70, 2, "other")], 400),
    "ghatflow": (3, 0.67, 2, 3, 3.2, 1.6, 0.9, (10, 1), 18, [(18, 2, "launch")], 640),
    "vahanaev": (8, 0.4, 0, 5, 4.2, 5.0, 0.95, None, 9, [(6, 2, "other"), (50, 1, "other")], 300),
    "pathshalaos": (5, 0.4, 3, 6, 2.6, 2.6, 0.8, (8, 2), 14, [(95, 2, "other")], 520),
    "orbitkrishi": (2, 1.0, 0, 3, 3.9, 3.4, 1.0, (9, 1), 12, [(9, 1, "launch"), (30, 2, "other")], None),
    "dhaagalabs": (2, 0.0, 0, 12, 3.0, 6.3, 0.9, None, 25, [(35, 2, "other")], 260),
    "medisetu": (3, 0.33, 1, 2, 3.1, 2.0, 0.85, (6, 0), 40, [], 700),
    "koshpay": (2, 0.0, 2, 4, 1.9, 0.9, 0.45, (5, 0), 33, [(80, 2, "other")], 410),
}

CLAIMS = {
    "kisanledger": [("142 FPOs", "supported"), ("₹1.9 Cr FY25 revenue", "supported")],
    "nabzhealth": [("CDSCO Class B licence", "supported"), ("Seed extension", "supported")],
    "sutradhar": [("1,240 looms", "supported")],
    "ghatflow": [("38 M litres/day saved", "unverified")],
    "vahanaev": [("700 packs in a quarter", "supported")],
    "koshpay": [("₹38 Cr loan book", "unverified")],
    "medisetu": [("₹14 Cr GMV", "unverified")],
}


def generate(kb: dict, today: date, seed: int = 51) -> dict:
    out = {}
    for s in kb["startups"]:
        rnd = random.Random(f"{seed}-{s['id']}")
        hires, tech, stale, ppm, sub, eng, orig, gh, prod_days, news, fund_days = PROFILES[s["id"]]
        jobs = []
        for i in range(hires):
            dept = rnd.choice([x for x in DEPTS if x in ("Engineering", "Product", "Design", "Data")] if rnd.random() < tech else
                              [x for x in DEPTS if x not in ("Engineering", "Product", "Design", "Data")])
            posted = today - timedelta(days=rnd.randint(3, 88))
            jobs.append({"title": rnd.choice(ROLES[dept]), "department": dept, "posted": posted.isoformat(),
                         "closed": None if rnd.random() < 0.7 else (posted + timedelta(days=rnd.randint(10, 40))).isoformat(), "source": "sample"})
        for i in range(stale):
            jobs.append({"title": "Business Development Executive", "department": "Sales",
                         "posted": (today - timedelta(days=rnd.randint(130, 260))).isoformat(), "closed": None, "source": "sample"})
        posts = []
        n = ppm * 12
        claims = list(CLAIMS.get(s["id"], []))
        for i in range(n):
            age = int(rnd.random() ** (1.4 if s["id"] != "koshpay" else 0.8) * 360)
            p = {"date": (today - timedelta(days=age)).isoformat(), "channel": rnd.choice(["LinkedIn", "LinkedIn", "X", "Founder LinkedIn", "Instagram"]),
                 "substance": max(1, min(5, round(rnd.gauss(sub, 0.8)))), "original": rnd.random() < orig,
                 "engagement": round(max(0.1, rnd.gauss(eng, eng * 0.25)), 2), "source": "sample"}
            if claims and rnd.random() < 0.2:
                fig, st = claims.pop(0)
                p["claim"] = {"figure": fig, "status": st}
            posts.append(p)
        for fig, st in claims:
            posts.append({"date": (today - timedelta(days=rnd.randint(10, 120))).isoformat(), "channel": "LinkedIn", "substance": 4,
                          "original": True, "engagement": eng, "claim": {"figure": fig, "status": st}, "source": "sample"})
        github = None
        if gh:
            weeks, rel = gh
            active = set(rnd.sample(range(12), weeks))
            github = {"weekly_commits": [rnd.randint(4, 40) if w in active else 0 for w in range(12)], "releases_90d": rel, "public_repos": rnd.randint(2, 9)}
        out[s["id"]] = {
            "jobs": jobs,
            "posts": posts,
            "github": github,
            "product": {"last_update": (today - timedelta(days=prod_days)).isoformat()},
            "website": {"status": 200, "own_domain": True, "parked": False},
            "news": [{"date": (today - timedelta(days=a)).isoformat(), "tier": t, "kind": k, "title": f"{s['name']}: sample headline", "source": "sample"} for a, t, k in news],
            "funding": {"last_round_date": (today - timedelta(days=fund_days)).isoformat() if fund_days else None},
            "provenance": "sample",
        }
    return {"as_of": today.isoformat(), "provenance": "SAMPLE: generated, not collected", "startups": out}
