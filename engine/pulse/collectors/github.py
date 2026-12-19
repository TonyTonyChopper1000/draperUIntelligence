"""Public GitHub activity for a startup's organisation. GITHUB_TOKEN raises the rate limit."""
from __future__ import annotations

import os
from datetime import date, timedelta

from .http import get_json


def _h():
    t = os.environ.get("GITHUB_TOKEN")
    return {"Accept": "application/vnd.github+json", **({"Authorization": f"Bearer {t}"} if t else {})}


def collect(org: str, today: date, max_repos: int = 5) -> dict:
    """`org` is an organisation ("acme") or a single repository ("acme/app")."""
    if "/" in org:
        org, name = org.split("/", 1)
        repos = [{"name": name}]
    else:
        repos = get_json(f"https://api.github.com/orgs/{org}/repos?per_page=100&sort=pushed&type=public", _h())
        repos = [r for r in repos if not r.get("fork") and not r.get("archived")][:max_repos]
    weekly = [0] * 12
    releases = 0
    since = today - timedelta(days=84)
    for r in repos:
        commits = get_json(f"https://api.github.com/repos/{org}/{r['name']}/commits?since={since.isoformat()}T00:00:00Z&per_page=100", _h())
        for c in commits:
            day = date.fromisoformat(c["commit"]["committer"]["date"][:10])
            idx = 11 - min(11, (today - day).days // 7)
            weekly[idx] += 1
        for rel in get_json(f"https://api.github.com/repos/{org}/{r['name']}/releases?per_page=20", _h()):
            if rel.get("published_at") and (today - date.fromisoformat(rel["published_at"][:10])).days <= 90:
                releases += 1
    return {"weekly_commits": weekly, "releases_90d": releases, "public_repos": len(repos), "org": org}
