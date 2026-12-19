"""Job postings ("classifieds") from public applicant-tracking-system boards.

These boards publish open roles as JSON with no key: Greenhouse, Lever, Ashby, Workable.
Set a startup's `jobs_board` to e.g. {"provider": "lever", "slug": "acme"}.
"""
from __future__ import annotations

from datetime import datetime, timezone

from .http import get_json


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
        "closed": None, "url": j.get("absolute_url"), "source": "greenhouse",
    } for j in data.get("jobs", [])]


def lever(slug: str) -> list[dict]:
    data = get_json(f"https://api.lever.co/v0/postings/{slug}?mode=json")
    return [{
        "title": j["text"], "department": (j.get("categories") or {}).get("team", ""),
        "posted": _day(j.get("createdAt")), "closed": None, "url": j.get("hostedUrl"), "source": "lever",
    } for j in data]


def ashby(slug: str) -> list[dict]:
    data = get_json(f"https://api.ashbyhq.com/posting-api/job-board/{slug}")
    return [{
        "title": j["title"], "department": j.get("department", ""), "posted": _day(j.get("publishedAt")),
        "closed": None, "url": j.get("jobUrl"), "source": "ashby",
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
