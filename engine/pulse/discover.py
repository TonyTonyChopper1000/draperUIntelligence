"""Build a knowledge base of real startups from public funding news.

Searches Google News RSS and Indian startup publishers for recent funding headlines
("X raises ...", "X secures ...") and keeps the company named, with the round, amount,
date and source link. Only what the headlines say is recorded; sector is inferred from
headline words and marked as inferred.
"""
from __future__ import annotations

import re
import urllib.parse
from datetime import date, timedelta

from .collectors.http import get
from .collectors.news import _items

QUERIES = [
    "startup raises seed funding India",
    "startup raises pre-series A India",
    "startup raises Series A India",
    "startup secures funding India",
    "Indian startup bags funding",
    "D2C brand raises funding India",
    "fintech startup raises India",
    "healthtech startup raises India",
    "agritech startup raises India",
    "deeptech startup raises India",
    "SaaS startup raises India",
    "EV startup raises India",
]
FEEDS = ["https://inc42.com/feed/", "https://yourstory.com/feed"]
VERBS = r"(?:raises|raised|secures|bags|closes|nets|gets|picks up|lands|mops up|ropes in)"
STOP = {"India", "Indian", "Exclusive", "Startup", "Startups", "Funding", "Report", "Brand", "Platform", "Company", "Firm", "The", "This", "How", "Why",
        "Weekly", "From", "VC", "Fund", "Funds", "Global", "Bengaluru", "Mumbai", "Delhi", "Pune", "Chennai", "Hyderabad", "Gurugram", "Noida", "Kolkata", "Ahmedabad", "Jaipur"}
SECTORS = [
    ("Fintech", r"fintech|lending|loan|payments?|insur|wealth|credit|neobank|nbfc"),
    ("Healthtech", r"health|medic|clinic|pharma|diagnos|hospital|care\b"),
    ("Agritech", r"agri|farm|dairy|food supply|fpo"),
    ("Edtech", r"edtech|learning|school|education|upskill"),
    ("EV & Mobility", r"\bev\b|electric|mobility|battery|charging"),
    ("Deeptech", r"deep ?tech|robot|drone|semicon|chip|space|quantum|satellite|navigation|bionic|fusion|biotech"),
    ("Climate & Energy", r"climate|solar|carbon|clean ?tech|renewable|recycl|energy|power|waste heat|hydrogen"),
    ("Logistics", r"logistic|supply chain|warehous|freight|delivery"),
    ("D2C & Commerce", r"d2c|brand|beauty|apparel|fashion|snack|beverage|commerce|retail|jewel|fragrance|diamond|tea\b|food|cafe|bakery|cake"),
    ("SaaS & AI", r"saas|software|\bai\b|genai|platform|b2b|enterprise|cyber"),
]
ROUND = re.compile(r"(pre-seed|seed|pre-series [a-e]|series [a-e]|bridge|angel|debt)", re.I)
AMOUNT = re.compile(r"((?:\$|usd ?|rs\.? ?|₹|inr ?)[\d.,]+ ?(?:billion|bn|mn|million|m|cr|crore|lakh|k)?)", re.I)
NAME_BEFORE_VERB = re.compile(r"([A-Z0-9][\w&.'’+\-]*(?:\s+[A-Z0-9][\w&.'’+\-]*){0,3})\s+" + VERBS + r"\b")


def usd_millions(amount: str | None) -> float | None:
    if not amount:
        return None
    a = amount.lower().replace(",", "")
    m = re.search(r"\d+(?:\.\d+)?", a)
    if not m:
        return None
    x = float(m.group())
    if any(k in a for k in ("billion", "bn")):
        return x * 1000
    if any(k in a for k in ("cr", "crore")):
        return x * 0.12  # 1 crore rupees ≈ $0.12M (approximate, Dec 2026)
    if "lakh" in a:
        return x * 0.0012
    if any(k in a for k in ("rs", "₹", "inr")):
        return x / 83_000_000 * 1  # plain rupee figure, rarely used in headlines
    if any(k in a for k in ("mn", "million", "m")):
        return x
    return None


LATE_STAGE_USD_M = 100  # beyond the plan's seed to pre-Series A thesis


def slug(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


EXCLUDE_TITLE = re.compile(
    r"\bfund\b|\bvc closes|to (?:back|lead|invest in)\b|gdp|ipo\b|deal from|\bbank\b|\borders?\b|\bcontracts?\b|\bpartnership\b|\bmandate\b|\bapproval\b|\bshares?\b|\bstake\b|rights issue|\bqip\b|preferential|\bncds?\b|debentures?|warrants|\bpaints?\b|\bltd\b|"
    r"€|£|\b(european|thai|uk-based|us-based|singapore-based|dubai-based|indonesian|vietnamese)\b", re.I)
EXCLUDE_NAME = re.compile(r"\b(ventures?|capital|vc|fund|partners|bank|holdings|group|air|airlines|limited|ltd)\b", re.I)
LATE_ROUND = re.compile(r"series [c-e]", re.I)


def extract_name(title: str) -> str | None:
    t = re.sub(r"^(exclusive|india|breaking|funding alert)\s*[:|-]\s*", "", title, flags=re.I)
    t = t.split(" - ")[0]  # Google News appends " - Publisher"
    m = NAME_BEFORE_VERB.search(t)
    if not m:
        return None
    raw = m.group(1).split()
    # drop descriptors: "Chennai-based", "Y Combinator-backed", "Sachin Bansal's"
    cut = max([i + 1 for i, w in enumerate(raw) if re.search(r"-(based|backed|featured|founded|led|focused)$", w, re.I) or re.search(r"['’]s$", w)] or [0])
    words = [w for w in raw[cut:] if w not in STOP]
    # keep the trailing capitalised run: "Home loan startup Ambak" -> "Ambak"
    run = []
    for w in reversed(words):
        if w[0].isupper() or w[0].isdigit():
            run.insert(0, w)
        else:
            break
    name = " ".join(run).strip(" '’-")
    if not name or len(name) < 3 or name.lower() in {"startups", "indian startups"} or re.search(r"\d+ (startups|companies)", t, re.I):
        return None
    return name


def sector_of(title: str) -> str:
    t = title.lower()
    return next((s for s, rx in SECTORS if re.search(rx, t)), "Unclassified")


def discover(days: int = 45, limit: int = 40, today: date | None = None) -> dict:
    today = today or date.today()
    since = today - timedelta(days=days)
    feeds = [f"https://news.google.com/rss/search?q={urllib.parse.quote(q + f' when:{days}d')}&hl=en-IN&gl=IN&ceid=IN:en" for q in QUERIES] + FEEDS
    found: dict[str, dict] = {}
    for url in feeds:
        status, _, body = get(url)
        if status != 200:
            continue
        try:
            items = list(_items(body))
        except Exception:
            continue
        for it in items:
            if (date.fromisoformat(it["date"]) < since or not re.search(VERBS, it["title"], re.I) or EXCLUDE_TITLE.search(it["title"])
                    or not re.search(r"fund|seed|series|round|\$|₹|rs\.? ?\d|crore|\bcr\b|million|\bmn\b|invest", it["title"], re.I)):
                continue
            name = extract_name(it["title"])
            amt0 = AMOUNT.search(it["title"])
            big = usd_millions(amt0.group(1)) if amt0 else None
            if not name or EXCLUDE_NAME.search(name) or LATE_ROUND.search(it["title"]) or (big and big >= LATE_STAGE_USD_M):
                continue
            key = slug(name)
            rnd = ROUND.search(it["title"])
            amt = AMOUNT.search(it["title"])
            rec = found.setdefault(key, {"name": name, "mentions": [], "sector": sector_of(it["title"])})
            rec["mentions"].append({"date": it["date"], "title": it["title"], "url": it["url"], "source": it["source"],
                                    "round": rnd.group(1).title() if rnd else None, "amount": amt.group(1) if amt else None})
            if rec["sector"] == "Unclassified":
                rec["sector"] = sector_of(it["title"])
    # merge "Savitar" and "Savitar Enterprises", "GenWorks" and "GenWorks Health", "Soket" and "SoketAI"
    def same(short: str, long: str) -> bool:
        a, b = short.replace("-", ""), long.replace("-", "")
        return a == b or long.startswith(short + "-") or (b.startswith(a) and b[len(a):] in {"ai", "labs", "health", "tech", "india", "hq", "energy", "technologies"})

    for key in sorted(found, key=len):
        if key not in found:
            continue
        for other in [k for k in list(found) if k != key and same(key, k)]:
            gone = found.pop(other)
            found[key]["mentions"] += gone["mentions"]
            if len(gone["name"]) > len(found[key]["name"]):
                found[key]["name"] = gone["name"]  # keep the fuller name, e.g. "Anubal Fusion"
            if found[key]["sector"] == "Unclassified":
                found[key]["sector"] = gone["sector"]
    # most recently funded first
    ranked = sorted(found.items(), key=lambda kv: max(m["date"] for m in kv[1]["mentions"]), reverse=True)[:limit]
    for _, r in ranked:
        if r["sector"] == "Unclassified":
            r["sector"] = next((sector_of(m["title"]) for m in r["mentions"] if sector_of(m["title"]) != "Unclassified"), "Unclassified")
    for _, r in ranked:  # same headline syndicated under two URLs: keep one
        uniq = {}
        for m in sorted(r["mentions"], key=lambda m: m["date"], reverse=True):
            uniq.setdefault(re.sub(r"\W+", " ", m["title"].split(" - ")[0].lower()).strip(), m)
        r["mentions"] = list(uniq.values())
    startups = []
    for key, r in ranked:
        latest = max(r["mentions"], key=lambda m: m["date"])
        startups.append({
            "id": key, "name": r["name"], "sector": r["sector"], "sector_inferred": True, "city": None, "stage": latest["round"],
            "founded": None, "cin": None, "founders": [], "fundamentals": None, "percentiles": None, "penalties": [], "flags": [], "risks": [],
            "website": None, "github_org": None, "jobs_board": "auto", "news_query": r["name"],
            "last_funding": latest["date"], "last_round": latest["round"], "last_amount": latest["amount"],
            "discovered_from": [{k: m[k] for k in ("date", "title", "url", "source")} for m in sorted(r["mentions"], key=lambda m: m["date"], reverse=True)[:3]],
        })
    return {"note": f"REAL startups discovered from public funding news, {since} to {today}. Fundamentals not scored: needs DPIIT and MCA data.",
            "provenance": "public-news-scan", "as_of": today.isoformat(), "startups": startups}
