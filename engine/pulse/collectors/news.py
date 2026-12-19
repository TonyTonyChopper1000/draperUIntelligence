"""News mentions from public RSS: Google News search plus Indian startup publishers."""
from __future__ import annotations

import re
import urllib.parse
import xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime

from .http import get

TIER1 = ("economic times", "economictimes", "mint", "livemint", "business standard", "inc42", "the ken", "moneycontrol", "techcrunch", "entrackr", "yourstory")
PUBLISHER_FEEDS = ["https://inc42.com/feed/", "https://entrackr.com/feed/", "https://yourstory.com/feed"]
KINDS = [
    ("negative", r"\b(layoff|lays off|shuts? down|fraud|probe|insolven|defaults?|raid|lawsuit)\b"),
    ("funding", r"\b(raises?|raised|funding|seed|series [a-e]|invest(s|ed|ment))\b"),
    ("launch", r"\b(launch(es|ed)?|unveil|rolls? out|introduc)\b"),
    ("hire", r"\b(appoints?|hires?|joins as|names .* (ceo|cto|cfo))\b"),
]


def classify(title: str) -> str:
    t = title.lower()
    return next((k for k, rx in KINDS if re.search(rx, t)), "other")


def _items(xml: bytes):
    root = ET.fromstring(xml)
    for it in root.iter("item"):
        title = (it.findtext("title") or "").strip()
        src = (it.findtext("source") or it.findtext("{http://purl.org/dc/elements/1.1/}creator") or "").strip()
        try:
            day = parsedate_to_datetime(it.findtext("pubDate") or "").date().isoformat()
        except (TypeError, ValueError):
            continue
        yield {"title": title, "source": src, "date": day, "url": it.findtext("link")}


def collect(name: str, extra_feeds: bool = True) -> list[dict]:
    q = urllib.parse.quote(f'"{name}"')
    feeds = [f"https://news.google.com/rss/search?q={q}&hl=en-IN&gl=IN&ceid=IN:en"] + (PUBLISHER_FEEDS if extra_feeds else [])
    out, seen = [], set()
    for url in feeds:
        status, _, body = get(url)
        if status != 200:
            continue
        for it in _items(body):
            if name.lower() not in it["title"].lower() or it["title"] in seen:
                continue
            seen.add(it["title"])
            src = (it["source"] or url).lower()
            it["tier"] = 1 if any(t in src for t in TIER1) else 2
            it["kind"] = classify(it["title"])
            out.append(it)
    return out
