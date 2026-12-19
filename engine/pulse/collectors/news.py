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


_FEED_CACHE: dict[str, tuple[int, bytes]] = {}


def _get_cached(url: str):
    if url not in _FEED_CACHE:
        status, _, body = get(url)
        _FEED_CACHE[url] = (status, body)
    return _FEED_CACHE[url]


COMMON = set("""about after again against their there these those which while would could should startup startups india indian
company raises raised funding round million crore series seed brand platform round-up weekly roundup report other""".split())


def context_words(titles: list[str], name: str) -> set[str]:
    words = set()
    for t in titles:
        for w in re.findall(r"[a-z][a-z\-]{4,}", t.lower()):
            if w not in COMMON and w not in name.lower():
                words.add(w)
    return words


def collect(name: str, extra_feeds: bool = True, context: str = "startup", topic: set[str] | None = None) -> list[dict]:
    """News whose headline names the startup (case-sensitive). With `topic` words, stories that are not
    funding, launch, hire or negative news must also share a topic word, which keeps generic names clean."""
    q = urllib.parse.quote(f'"{name}" {context}'.strip())
    feeds = [f"https://news.google.com/rss/search?q={q}&hl=en-IN&gl=IN&ceid=IN:en"] + (PUBLISHER_FEEDS if extra_feeds else [])
    out, seen = [], set()
    for url in feeds:
        status, body = _get_cached(url) if url in PUBLISHER_FEEDS else get(url)[::2]
        if status != 200:
            continue
        try:
            items = list(_items(body))
        except ET.ParseError:
            continue
        for it in items:
            if not re.search(r"(?<![\w])" + re.escape(name) + r"(?![\w])", it["title"]) or it["title"] in seen:
                continue
            kind = classify(it["title"])
            if topic and kind == "other" and not (topic & set(re.findall(r"[a-z][a-z\-]{4,}", it["title"].lower()))) and "startup" not in it["title"].lower():
                continue
            seen.add(it["title"])
            src = (it["source"] or url).lower()
            it["tier"] = 1 if any(t in src for t in TIER1) else 2
            it["kind"] = classify(it["title"])
            out.append(it)
    return out
