"""Job postings ("classifieds") from public applicant-tracking-system boards.

These boards publish open roles as JSON with no key: Greenhouse, Lever, Ashby, Workable.
Set a startup's `jobs_board` to e.g. {"provider": "lever", "slug": "acme"}.
"""
from __future__ import annotations

import re
from datetime import datetime, timezone

from .http import get_json

INDIA = re.compile(r"india|bengaluru|bangalore|mumbai|delhi|gurugram|gurgaon|noida|pune|hyderabad|chennai|kolkata|ahmedabad|jaipur|kochi|remote - in", re.I)


def _day(ts) -> str:
    if isinstance(ts, (int, float)):
        return datetime.fromtimestamp(ts / 1000, tz=timezone.utc).date().isoformat()
    return str(ts)[:10]


def greenhouse(slug: str) -> list[dict]:
    data = get_json(f"https://boards-api.greenhouse.io/v1/boards/{slug}/jobs?content=true")
    return [{
        "title": j["title"],
        "department": (j.get("departments") or [{}])[0].get("name", ""),
        "posted": _day(j.get("first_published") or j.get("updated_at")),
        "closed": None, "url": j.get("absolute_url"), "source": "greenhouse", "location": (j.get("location") or {}).get("name", ""),
    } for j in data.get("jobs", [])]


def lever(slug: str) -> list[dict]:
    data = get_json(f"https://api.lever.co/v0/postings/{slug}?mode=json")
    return [{
        "title": j["text"], "department": (j.get("categories") or {}).get("team", ""),
        "posted": _day(j.get("createdAt")), "closed": None, "url": j.get("hostedUrl"), "source": "lever",
        "location": (j.get("categories") or {}).get("location", ""),
    } for j in data]


def ashby(slug: str) -> list[dict]:
    data = get_json(f"https://api.ashbyhq.com/posting-api/job-board/{slug}")
    return [{
        "title": j["title"], "department": j.get("department", ""), "posted": _day(j.get("publishedAt")),
        "closed": None, "url": j.get("jobUrl"), "source": "ashby", "location": j.get("location", ""),
    } for j in data.get("jobs", [])]


def workable(slug: str) -> list[dict]:
    data = get_json(f"https://apply.workable.com/api/v1/widget/accounts/{slug}")
    return [{
        "title": j["title"], "department": j.get("department", ""), "posted": _day(j.get("published_on")),
        "closed": None, "url": j.get("url"), "source": "workable",
    } for j in data.get("jobs", [])]


PROVIDERS = {"greenhouse": greenhouse, "lever": lever, "ashby": ashby, "workable": workable}


def collect(board: dict) -> list[dict]:
    return PROVIDERS[board["provider"]](board["slug"])


def _norm(s: str) -> str:
    return re.sub(r"[^a-z0-9]", "", s.lower())


def find_board(name: str) -> tuple[dict | None, list[dict]]:
    """Look for a startup's public job board by its name, and accept it only when it is verifiably theirs:
    a Greenhouse board whose company name matches, or a Lever/Ashby board with roles located in India."""
    base = _norm(name)
    slugs = list(dict.fromkeys([base, re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-"), base + "hq", base + "india"]))
    for sl in slugs:
        try:
            meta = get_json(f"https://boards-api.greenhouse.io/v1/boards/{sl}")
            if _norm(meta.get("name", "")).startswith(base[:6]):
                jobs = greenhouse(sl)
                if jobs:
                    return {"provider": "greenhouse", "slug": sl, "verified": "board name matches"}, jobs
        except Exception:
            pass
        for prov, fn in (("lever", lever), ("ashby", ashby)):
            try:
                jobs = fn(sl)
            except Exception:
                continue
            if jobs and sum(1 for j in jobs if INDIA.search(j.get("location") or "")) >= max(1, len(jobs) // 2):
                return {"provider": prov, "slug": sl, "verified": "roles located in India"}, jobs
    return None, []
