"""Fundamentals for startups found in the live scan, from public articles plus optional MCA/DPIIT data.

The plan's eight categories, each turned into a percentile against the cohort being scored:

  team      20%  named founders, and prior-experience markers next to them (ex-, former, IIT, IIM, serial founder)
  traction  20%  revenue figures (₹ crore), customer or user counts, stated growth multiples
  social    15%  Pulse social component (needs post data; usually missing for the live scan)
  momentum  15%  size of the latest round, tier-1 lead investors, number of rounds reported
  market    10%  not scored: no defensible public source for market size per startup
  legal     10%  MCA status, filings on time, DPIIT recognition: from an import file (mca.csv)
  product    5%  product live or launched, apps, patents filed or granted
  fit        5%  sector, stage and round size against your thesis

Facts are extracted with rules from article text, and every score keeps the sentence it came from.
A category with no evidence is "not scored", never zero; fundamentals are the weighted mean of the
scored ones, pulled toward 50 when evidence is thin:

  Fundamentals = 50 + (weighted mean − 50) × min(1, coverage / 0.60)

so a startup known only by its funding round cannot outrank one with founders, revenue and customers
on record. Invest needs legal data, as in the plan.
"""
from __future__ import annotations

import csv
import html
import json
import math
import re
import urllib.parse

from .collectors.http import get

SHRINK_FULL_AT = 0.60
ABSOLUTE = {"fit", "legal"}
WEIGHTS = {"team": 20, "traction": 20, "social": 15, "momentum": 15, "market": 10, "legal": 10, "product": 5, "fit": 5}
THESIS = {  # from Jarvis memory: agritech, healthtech, climate, deeptech · seed to pre-Series A · ₹50 L–2 Cr tickets
    "sectors": {"Agritech", "Healthtech", "Climate & Energy", "Climate", "Deeptech"},
    "stages": {"Pre-Seed", "Seed", "Pre-Series A", "Bridge", "Angel"},
    "max_round_usd_m": 10,
}
TIER1 = ["accel", "peak xv", "sequoia", "lightspeed", "elevation", "blume", "z47", "matrix partners", "nexus", "kalaari", "bessemer",
         "general catalyst", "chiratae", "3one4", "stellaris", "prime venture", "rainmatter", "info edge", "y combinator", "speciale invest",
         "antler", "a91", "fireside", "india quotient", "titan capital", "omnivore", "eximius", "endiya", "w health", "vertex", "lok capital",
         "elevar", "together fund", "arkam", "rtp global", "tiger global", "softbank", "temasek", "iron pillar", "inflexor", "kae capital"]
CITIES = "Bengaluru|Bangalore|Mumbai|Delhi|New Delhi|Gurugram|Gurgaon|Noida|Pune|Hyderabad|Chennai|Kolkata|Ahmedabad|Jaipur|Kochi|Coimbatore|Indore|Chandigarh|Lucknow|Bhubaneswar|Surat|Ludhiana|Thiruvananthapuram|Mysuru|Nagpur|Vadodara"
UNIT = {"cr": 1.0, "crore": 1.0, "lakh": 0.01, "mn": 8.3, "million": 8.3, "m": 8.3, "bn": 8300.0, "billion": 8300.0, "k": 0.0}


def _num(s: str) -> float:
    return float(s.replace(",", ""))


def to_crore(amount: str, unit: str, currency: str) -> float | None:
    """Rupee crore. $1M ≈ ₹8.3 Cr (approx., Dec 2026)."""
    try:
        x = _num(amount)
    except ValueError:
        return None
    u = unit.lower().rstrip(".")
    if currency in ("$", "usd", "us$"):
        return x * {"mn": 8.3, "million": 8.3, "m": 8.3, "bn": 8300.0, "billion": 8300.0, "k": 0.0083}.get(u, 8.3)
    return x * UNIT.get(u, 1.0)


def articles(name: str, limit: int = 5) -> list[dict]:
    """Inc42 posts (WordPress REST API, full text) that are about this startup."""
    url = f"https://inc42.com/wp-json/wp/v2/posts?search={urllib.parse.quote(name)}&per_page=10&_fields=date,link,title,content"
    status, _, body = get(url)
    if status != 200:
        return []
    out = []
    word = re.compile(r"(?<![\w])" + re.escape(name) + r"(?![\w])")
    for p in json.loads(body):
        title = html.unescape(p["title"]["rendered"])
        text = " ".join(html.unescape(re.sub(r"<[^>]+>", " ", p["content"]["rendered"])).split())
        if word.search(title) or len(word.findall(text)) >= 2:
            out.append({"date": p["date"][:10], "url": p["link"], "title": title, "text": text, "source": "Inc42"})
    return out[:limit]


def _sentences(text: str, name: str) -> list[str]:
    return re.split(r"(?<=[.!?])\s+", text)


PRONOUN = re.compile(r"\b(the|this|its) (startup|company|platform|brand|firm|venture)\b", re.I)
PERSON = r"([A-Z][a-z][\w'’.-]*(?: [A-Z][a-z][\w'’.-]*){0,2})"
ROLE = r"(?i:co-?founders?|cofounders?|founders?)(?: (?i:and) (?:group )?(?:CEO|CTO|COO|CFO|MD|(?i:chief executive officer|chairman)))?"
NOT_NAMES = {"The", "Its", "Our", "This", "Inc", "Bengaluru", "Mumbai", "Delhi"}


def _founders_in(s: str, name: str) -> list[str]:
    found = []
    # "Abhishek Upperwal, founder of Soket AI"
    for m in re.finditer(PERSON + r",? (?:the )?" + ROLE + r" (?:of|at) " + re.escape(name), s, re.I if False else 0):
        found.append(m.group(1))
    # "Cofounder and CEO Aditya Gupta", "founder Rahul Shah" (skip "Meesho co-founders Vidit ...")
    for m in re.finditer(r"(?:(?<=^)|(?<=[\s,“\"(]))(" + ROLE + r")\s+" + PERSON, s):
        before = s[: m.start()].split()
        prev = before[-1] if before else ""
        if prev and prev[0].isupper() and prev.strip("“\"(,") not in NOT_NAMES and prev not in name.split() and not prev.endswith((".", ":")):
            continue
        found.append(m.group(2))
    # "founded by A, B and C"
    m = re.search(r"(?:founded|started|set up|co-founded)\s+(?:in\s+\d{4}\s+)?by\s+" + PERSON + r"((?:,\s*" + PERSON[1:-1] + r")*(?:,?\s+and\s+" + PERSON[1:-1] + r")?)", s)
    if m and name in s:
        found += [n.strip(" ,") for n in re.split(r",|\band\b", m.group(1) + (m.group(2) or "")) if n.strip(" ,")]
    clean = []
    for n in found:
        words = [w for w in n.split() if w.rstrip(".,") not in {"said", "told", "added", "says", "noted", "of", "and"}]
        if words and words[0] not in NOT_NAMES and all(w[0].isupper() for w in words) and len(" ".join(words)) > 3:
            clean.append(" ".join(w.rstrip(".,") for w in words))
    return clean


def extract(name: str, texts: list) -> dict:
    """Facts about `name` from article text. Each value keeps the sentence that supports it.

    `texts` holds strings or (text, primary) pairs; "the startup" sentences count only in primary
    articles (whose headline names the startup), so a roundup's other companies don't leak in."""
    facts: dict = {"founders": [], "experience": [], "revenue_cr": None, "customers": None, "growth": None,
                   "founded": None, "city": None, "investors": [], "patents": False, "product_live": False, "evidence": {}}
    for item in texts:
        text, primary = item if isinstance(item, tuple) else (item, True)
        for s in _sentences(text, name):
            about = name in s or (primary and bool(PRONOUN.search(s)))
            for person in _founders_in(s, name):
                if person not in facts["founders"] and len(facts["founders"]) < 5:
                    facts["founders"].append(person)
                    facts["evidence"].setdefault("team", s)
                    facts["experience"] += re.findall(r"\b(ex-[A-Z]\w+|former \w+|previously|IIT\b|IIM\b|BITS\b|ISB\b|serial entrepreneur|alumn\w+|veteran)", s)
            if not facts["founded"]:
                y = re.search(r"(?:founded|incorporated|started|set up)\s+(?:in\s+)?((?:19|20)\d{2})", s, re.I)
                if y and about:
                    facts["founded"] = int(y.group(1))
            if not facts["city"] and about:
                c = re.search(rf"\b({CITIES})-(?:based|headquartered)\b", s)
                if c:
                    facts["city"] = c.group(1).replace("Bangalore", "Bengaluru").replace("Gurgaon", "Gurugram")
            if not about:
                continue
            r = re.search(r"(?:revenue|topline|ARR|annual recurring revenue|GMV)\s+(?:of|at|to|stood at|was|from|reached|touched|crossed|grew to|jumped to|rose to|surged to|of over|of about|of nearly|in FY\d\d (?:of|at|stood at|was))?\s*(₹|Rs\.?|INR|\$|USD)\s?([\d.,]+)\s?(Cr|crore|Mn|million|lakh|Bn|billion|M)\b", s, re.I)
            if r:
                cur = r.group(1).lower().rstrip(".")
                v = to_crore(r.group(2), r.group(3), "$" if cur in ("$", "usd") else "rs")
                if v and (facts["revenue_cr"] is None or v > facts["revenue_cr"]):
                    facts["revenue_cr"] = round(v, 2)
                    facts["evidence"]["traction"] = s
            for cm in re.finditer(r"([\d.,]+)\s?(lakh|Mn|million|K|thousand|Cr|crore)?\+?\s+(customers|clients|users|merchants|farmers|hospitals|schools|enterprises|brands|stores|businesses|patients|retailers|sellers|households|SMEs|MSMEs|vehicles|drivers)", s):
                try:
                    n = _num(cm.group(1)) * {"lakh": 1e5, "mn": 1e6, "million": 1e6, "k": 1e3, "thousand": 1e3, "cr": 1e7, "crore": 1e7}.get((cm.group(2) or "").lower(), 1)
                except ValueError:
                    continue
                if n >= 10 and (facts["customers"] is None or n > facts["customers"]):
                    facts["customers"] = int(n)
                    facts["evidence"].setdefault("traction", s)
            g = re.search(r"(\d+(?:\.\d+)?)\s?(?:x|X|times)\b[^.]{0,40}(?:growth|grew|increase|revenue)|grew\s+(?:by\s+)?(\d{2,4})%", s)
            if g:
                facts["growth"] = float(g.group(1)) if g.group(1) else 1 + float(g.group(2)) / 100
            low = s.lower()
            for inv in TIER1:
                if inv in low and re.search(r"led by|participation|backed|investors|raised|round", low) and inv not in facts["investors"]:
                    facts["investors"].append(inv)
                    facts["evidence"].setdefault("momentum", s)
            if re.search(r"\bpatents?\b", low):
                facts["patents"] = True
                facts["evidence"]["product"] = s
            if re.search(r"\b(launched|is live|app\b|platform|deployed|customers across|commercial)", low):
                facts["product_live"] = True
                facts["evidence"].setdefault("product", s)
    return facts


def load_mca(path: str) -> dict[str, dict]:
    """CSV with columns: id,cin,status,incorporated,last_filing,filings_on_time,dpiit,gst_active (from MCA21, Tofler, or by hand)."""
    with open(path, newline="", encoding="utf-8") as f:
        return {r["id"]: r for r in csv.DictReader(f)}


def _pct(values: dict[str, float | None]) -> dict[str, int | None]:
    have = sorted(v for v in values.values() if v is not None)
    out = {}
    for k, v in values.items():
        if v is None:
            out[k] = None
        else:
            below = sum(1 for x in have if x < v)
            equal = sum(1 for x in have if x == v)
            out[k] = round(100 * (below + 0.5 * equal) / len(have)) if have else None
    return out


def raw_scores(s: dict, f: dict, mca: dict | None, usd_m: float | None) -> tuple[dict, dict]:
    """Per-category raw values (higher is better) and the evidence behind each."""
    raw: dict[str, float | None] = {k: None for k in WEIGHTS}
    ev: dict[str, str] = {}
    if f["founders"]:
        n = len(f["founders"])
        raw["team"] = (1.0 if 2 <= n <= 3 else 0.7 if n == 1 else 0.85) + 0.25 * min(len(set(f["experience"])), 3)
        ev["team"] = f"{n} named founders ({', '.join(f['founders'])})" + (f"; background: {', '.join(sorted(set(f['experience'])))}" if f["experience"] else "")
    parts = []
    if f["revenue_cr"]:
        parts.append(math.log10(1 + f["revenue_cr"]) / 3)
    if f["customers"]:
        parts.append(math.log10(f["customers"]) / 7)
    if f["growth"]:
        parts.append(min(f["growth"], 10) / 10)
    if parts:
        raw["traction"] = sum(parts) / len(parts)
        bits = []
        if f["revenue_cr"]:
            bits.append(f"revenue ₹{f['revenue_cr']:g} Cr")
        if f["customers"]:
            bits.append(f"{f['customers']:,} customers or users")
        if f["growth"]:
            bits.append(f"{f['growth']:g}x growth")
        ev["traction"] = ", ".join(bits)
    m_parts, m_ev = [], []
    if usd_m:
        m_parts.append(math.log10(1 + usd_m) / 2)
        m_ev.append(f"latest round ≈ ${usd_m:g}M")
    if f["investors"]:
        m_parts.append(1.0)
        m_ev.append("tier-1 investors: " + ", ".join(i.title() for i in f["investors"][:3]))
    rounds = len(s.get("discovered_from") or [])
    if m_parts:
        m_parts.append(min(rounds, 3) / 3)
        raw["momentum"] = sum(m_parts) / len(m_parts)
        ev["momentum"] = "; ".join(m_ev)
    if f["patents"] or f["product_live"]:
        raw["product"] = (0.6 if f["product_live"] else 0) + (0.4 if f["patents"] else 0)
        ev["product"] = ", ".join(x for x, ok in (("product live", f["product_live"]), ("patents filed or granted", f["patents"])) if ok)
    fit = 0.0
    fit += 0.5 if s.get("sector") in THESIS["sectors"] else 0
    fit += 0.3 if (s.get("last_round") or "").title() in THESIS["stages"] else 0
    fit += 0.2 if usd_m is not None and usd_m <= THESIS["max_round_usd_m"] else 0
    raw["fit"] = fit
    ev["fit"] = ", ".join(x for x, ok in ((f"sector {s.get('sector')} in thesis", s.get("sector") in THESIS["sectors"]),
                                         (f"{s.get('last_round')} stage in thesis", (s.get("last_round") or "").title() in THESIS["stages"]),
                                         ("round small enough for your ticket", usd_m is not None and usd_m <= THESIS["max_round_usd_m"])) if ok) or "outside your thesis on sector, stage and round size"
    if mca:
        ok = (mca.get("status", "").lower() == "active") * 0.5 + (mca.get("filings_on_time", "").lower() in ("yes", "true", "1")) * 0.3 + (mca.get("dpiit", "").lower() in ("yes", "true", "1")) * 0.2
        raw["legal"] = ok
        ev["legal"] = f"MCA {mca.get('status')}, filings on time: {mca.get('filings_on_time')}, DPIIT: {mca.get('dpiit')}"
    return raw, ev


def score(kb: dict, mca_path: str | None = None, usd_of=None, fetch=articles) -> dict:
    mca = load_mca(mca_path) if mca_path else {}
    raws, evs, facts_all = {}, {}, {}
    for s in kb["startups"]:
        arts = fetch(s["name"])
        f = extract(s["name"], [(a["text"], s["name"] in a["title"]) for a in arts] + [m["title"] for m in s.get("discovered_from") or []])
        usd = usd_of(s.get("last_amount")) if usd_of else None
        raw, ev = raw_scores(s, f, mca.get(s["id"]), usd)
        raws[s["id"]], evs[s["id"]], facts_all[s["id"]] = raw, ev, (f, arts)
    # fit (your thesis) and legal (MCA/DPIIT checks) are absolute; the rest are percentiles within the cohort
    pct_by_cat = {c: ({sid: (round(100 * raws[sid][c]) if raws[sid][c] is not None else None) for sid in raws} if c in ABSOLUTE
                      else _pct({sid: raws[sid][c] for sid in raws})) for c in WEIGHTS}
    for s in kb["startups"]:
        sid = s["id"]
        f, arts = facts_all[sid]
        pct = {c: pct_by_cat[c][sid] for c in WEIGHTS}
        scored = {c: p for c, p in pct.items() if p is not None}
        cover = sum(WEIGHTS[c] for c in scored) / 100
        s["percentiles"] = pct
        raw_f = sum(WEIGHTS[c] * p for c, p in scored.items()) / sum(WEIGHTS[c] for c in scored) if scored else None
        # credibility weighting: thin evidence is pulled toward the cohort middle (50); full weight from 60% coverage
        s["fundamentals_unadjusted"] = round(raw_f, 1) if raw_f is not None else None
        s["fundamentals"] = round(50 + (raw_f - 50) * min(1.0, cover / SHRINK_FULL_AT), 1) if raw_f is not None else None
        s["fundamentals_coverage"] = round(cover, 2)
        s["fundamentals_evidence"] = evs[sid]
        s["fundamentals_quotes"] = {k: v for k, v in f["evidence"].items()}
        s["articles"] = [{k: a[k] for k in ("date", "title", "url", "source")} for a in arts]
        if f["founders"]:
            s["founders"] = [{"name": n, "role": "Founder", "fullTime": None, "prior": ""} for n in f["founders"]]
        s["city"] = s.get("city") or f["city"]
        s["founded"] = s.get("founded") or f["founded"]
        s["revenue_cr"] = f["revenue_cr"]
        s["customers"] = f["customers"]
        s["lead_investors"] = [i.title() for i in f["investors"]]
    kb["fundamentals_note"] = ("Fundamentals from Inc42 articles (rule-based extraction) and headlines; percentiles within this cohort. "
                               "Legal needs an MCA/DPIIT import; market is not scored.")
    return kb
