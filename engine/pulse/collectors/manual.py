"""Import posts from a licensed data provider's export or a manual sheet (LinkedIn, X, Instagram).

CSV columns: startup_id,date,channel,type,substance,original,engagement,followers,text,claim_figure,claim_status,author
"""
from __future__ import annotations

import csv
from collections import defaultdict


def load_csv(path: str) -> dict[str, list[dict]]:
    out: dict[str, list[dict]] = defaultdict(list)
    with open(path, newline="", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            post = {
                "date": r["date"][:10], "channel": r["channel"], "type": r.get("type") or "Product update",
                "substance": int(r["substance"]) if r.get("substance") else None,
                "original": (r.get("original") or "true").lower() in ("1", "true", "yes"),
                "engagement": float(r.get("engagement") or 0), "followers": int(r.get("followers") or 0),
                "text": r.get("text", ""), "author": r.get("author", ""), "source": "manual-import",
            }
            if r.get("claim_figure"):
                post["claim"] = {"figure": r["claim_figure"], "status": r.get("claim_status") or "unverified"}
            out[r["startup_id"]].append(post)
    return out
