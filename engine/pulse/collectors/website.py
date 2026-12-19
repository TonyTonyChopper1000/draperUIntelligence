"""Is the startup's own website live, on its own domain, and not parked?"""
from __future__ import annotations

import urllib.parse

from .http import get

PARKED = ("domain is for sale", "buy this domain", "parked free", "this domain may be for sale", "sedoparking", "hugedomains")


def collect(url: str) -> dict:
    try:
        status, headers, body = get(url, timeout=15)
    except Exception as e:  # DNS failure, TLS error, timeout
        return {"status": 0, "error": type(e).__name__, "own_domain": False, "parked": False}
    text = body[:200_000].decode("utf-8", "ignore").lower()
    host = urllib.parse.urlparse(url).hostname or ""
    shared = any(s in host for s in ("wixsite.", "blogspot.", "wordpress.com", "carrd.co", "notion.site", "linktr.ee"))
    return {
        "status": status,
        "own_domain": not shared,
        "parked": any(p in text for p in PARKED),
        "last_modified": headers.get("Last-Modified"),
    }


def find_site(name: str) -> str | None:
    """Try the likely domains (name.com, .in, .ai, .co, .io) and accept one whose page names the startup."""
    import re
    base = re.sub(r"[^a-z0-9]", "", name.lower())
    for tld in ("com", "in", "ai", "co", "io", "co.in"):
        url = f"https://{base}.{tld}"
        try:
            status, _, body = get(url, timeout=8)
        except Exception:
            continue
        if status == 200 and name.lower().split()[0] in body[:60_000].decode("utf-8", "ignore").lower():
            return url
    return None
