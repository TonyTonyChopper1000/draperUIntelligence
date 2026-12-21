import { BRIEF, OUTREACH, STARTUPS, THREADS } from '../data/startups'
import { LIVE, verdictOf, type VerdictKey } from '../data/verdicts'

/*
  The startup knowledge graph, built in the browser from the tables the console already has
  (sample knowledge base, live news scan, brief, outreach). Every edge comes from a field in
  that data and carries the field it came from; nothing is inferred. The schema is untouched.
*/

export type Kind = 'startup' | 'founder' | 'sector' | 'city' | 'investor' | 'funding' | 'risk' | 'outreach' | 'meeting' | 'news'
export type Tone = 'ok' | 'warn' | 'crit' | 'accent' | 'link' | 'neutral'

export interface UNode {
  id: string
  kind: Kind
  label: string
  sub?: string
  dataset?: 'kb' | 'live'
  /** startup id in its dataset */
  ref?: string
  score?: number
  delta?: number | null
  verdict?: VerdictKey
  tone: Tone
  url?: string
}
export interface UEdge { id: string; a: string; b: string; rel: string; note?: string }

export const KIND_LABEL: Record<Kind, string> = {
  startup: 'Startups', founder: 'Founders', sector: 'Industries', city: 'Locations', investor: 'Investors',
  funding: 'Funding rounds', risk: 'Risk signals', outreach: 'Outreach', meeting: 'Meetings', news: 'News',
}
export const KIND_ONE: Record<Kind, string> = {
  startup: 'Startup', founder: 'Founder', sector: 'Industry', city: 'Location', investor: 'Investor',
  funding: 'Funding round', risk: 'Risk signal', outreach: 'Outreach', meeting: 'Meeting', news: 'News',
}
export const VERDICT_TONE: Record<VerdictKey, Tone> = { invest: 'ok', track: 'accent', watch: 'warn', pass: 'crit' }

const slug = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const clip = (x: string, n = 52) => (x.length > n ? `${x.slice(0, n - 1).trimEnd()}…` : x)

function build() {
  const nodes = new Map<string, UNode>()
  const edges: UEdge[] = []
  const add = (n: UNode) => { if (!nodes.has(n.id)) nodes.set(n.id, n); return n.id }
  const link = (a: string, b: string, rel: string, note?: string) => edges.push({ id: `${a}|${rel}|${b}`, a, b, rel, note })

  /* ---------- knowledge base (sample) ---------- */
  for (const s of STARTUPS) {
    const id = add({
      id: `s:kb:${s.id}`, kind: 'startup', label: s.name, sub: `${s.sector} · ${s.city}`, dataset: 'kb', ref: s.id,
      score: s.score, delta: s.lastWeek ? Math.round((s.score - s.lastWeek) * 10) / 10 : null,
      verdict: verdictOf(s.id)?.verdict, tone: verdictOf(s.id) ? VERDICT_TONE[verdictOf(s.id)!.verdict] : 'neutral',
    })
    for (const f of s.founders) {
      link(id, add({ id: `f:kb:${s.id}:${slug(f.name)}`, kind: 'founder', label: f.name, sub: `${f.role} · ${f.fullTime ? 'full-time' : 'not full-time'}`, tone: f.fullTime ? 'neutral' : 'crit' }), 'Founded by', f.prior)
    }
    link(id, add({ id: `i:${slug(s.sector)}`, kind: 'sector', label: s.sector, tone: 'neutral' }), 'Operates in')
    link(id, add({ id: `c:${slug(s.city)}`, kind: 'city', label: s.city, tone: 'neutral' }), 'Located in')
    s.penalties.forEach((p, k) => link(id, add({ id: `r:kb:${s.id}:p${k}`, kind: 'risk', label: p.reason, sub: `Score −${p.points}`, tone: 'crit' }), 'Risk signal', 'Red-flag penalty in the score'))
    if (!s.penalties.length) s.flags.forEach((f, k) => link(id, add({ id: `r:kb:${s.id}:f${k}`, kind: 'risk', label: f, tone: 'crit' }), 'Risk signal', 'Red-flag check'))
    s.posts.forEach((p, k) => {
      if (p.claim && p.claim.status !== 'supported') {
        link(id, add({ id: `r:kb:${s.id}:c${k}`, kind: 'risk', label: `${p.claim.figure}: ${p.claim.status}`, sub: p.claim.source, tone: p.claim.status === 'contradicted' ? 'crit' : 'warn' }), 'Claim check', `${p.channel}, ${p.date}`)
      }
    })
    s.signals.filter((g) => /funding/i.test(g.label)).forEach((g, k) => {
      link(id, add({ id: `fr:kb:${s.id}:${k}`, kind: 'funding', label: g.value, sub: g.delta, tone: 'link' }), 'Raised', g.label)
    })
  }
  for (const t of THREADS) {
    const sid = `s:kb:${t.startup}`
    link(sid, add({ id: `o:${t.startup}`, kind: 'outreach', label: `Thread with ${t.who}`, sub: t.status, tone: /Replied/.test(t.status) ? 'accent' : 'neutral' }), 'In conversation', `First sent ${t.sent} · ${t.next}`)
    if (/Meeting/.test(t.status)) link(sid, add({ id: `m:${t.startup}`, kind: 'meeting', label: t.next, sub: `with ${t.who}`, tone: 'ok' }), 'Meeting booked', t.status)
  }
  for (const d of OUTREACH) {
    link(`s:kb:${d.startup}`, add({ id: `o:draft:${d.id}`, kind: 'outreach', label: `Draft to ${d.to}`, sub: 'Needs your approval', tone: 'accent' }), 'Outreach draft', d.subject)
  }

  /* ---------- live public news scan (real) ---------- */
  for (const v of LIVE.verdicts) {
    const id = add({
      id: `s:live:${v.id}`, kind: 'startup', label: v.name, sub: [v.sector !== 'Unclassified' && v.sector, v.city].filter(Boolean).join(' · ') || 'Live scan',
      dataset: 'live', ref: v.id, score: v.investability, delta: null, verdict: v.verdict, tone: VERDICT_TONE[v.verdict],
    })
    for (const f of v.founders ?? []) link(id, add({ id: `f:live:${v.id}:${slug(f.name)}`, kind: 'founder', label: f.name, sub: `${f.role} · full-time status not verified`, tone: 'neutral' }), 'Founded by', 'Named in news coverage')
    if (v.sector && v.sector !== 'Unclassified') link(id, add({ id: `i:${slug(v.sector)}`, kind: 'sector', label: v.sector, tone: 'neutral' }), 'Operates in')
    if (v.city) link(id, add({ id: `c:${slug(v.city)}`, kind: 'city', label: v.city, tone: 'neutral' }), 'Located in')
    for (const inv of v.lead_investors ?? []) link(id, add({ id: `v:${slug(inv)}`, kind: 'investor', label: inv, tone: 'link' }), 'Backed by', 'Investor named in funding coverage')
    if (v.stage || v.last_amount) link(id, add({ id: `fr:live:${v.id}`, kind: 'funding', label: [v.stage, v.last_amount].filter(Boolean).join(' · '), sub: v.last_funding ?? undefined, tone: 'link' }), 'Raised', v.sources?.[0]?.source)
    const seen = new Set<string>()
    for (const a of [...(v.sources ?? []), ...(v.articles ?? [])]) {
      if (seen.has(a.url)) continue
      seen.add(a.url)
      link(id, add({ id: `n:${a.url}`, kind: 'news', label: clip(a.title), sub: `${a.source} · ${a.date}`, url: a.url, tone: 'neutral' }), 'Mentioned in', a.source)
    }
  }

  const adj = new Map<string, UEdge[]>()
  for (const e of edges) {
    if (!adj.has(e.a)) adj.set(e.a, [])
    if (!adj.has(e.b)) adj.set(e.b, [])
    adj.get(e.a)!.push(e)
    adj.get(e.b)!.push(e)
  }
  return { nodes, edges, adj }
}

export const U = build()
export const nodeOf = (id: string) => U.nodes.get(id)
export const edgesOf = (id: string) => U.adj.get(id) ?? []
export const other = (e: UEdge, id: string) => (e.a === id ? e.b : e.a)

/* ---------- curated starting views ---------- */

export type Scope = 'brief' | 'top10' | 'live'

const kb = (id: string) => `s:kb:${id}`

/** Entities the morning brief is about, plus the specific nodes each brief item refers to. */
export function seedFor(scope: Scope): string[] {
  if (scope === 'brief') {
    const ids = ['orbitkrishi', ...BRIEF.funding.map((f) => f.id), ...BRIEF.redFlags.flatMap((f) => (f.id ? [f.id] : [])), ...BRIEF.replies.map((r) => r.id)]
    const startups = Array.from(new Set(ids)).map(kb)
    const extra = startups.flatMap((s) => edgesOf(s).filter((e) => ['Raised', 'Risk signal', 'Meeting booked', 'Outreach draft'].includes(e.rel) || (e.rel === 'In conversation' && /Replied/.test(nodeOf(other(e, s))?.sub ?? ''))).map((e) => other(e, s)))
    return [...startups, ...extra, ...sharedNeighbours(startups, 'sector')]
  }
  if (scope === 'top10') {
    const startups = STARTUPS.map((s) => kb(s.id))
    const risks = startups.flatMap((s) => edgesOf(s).filter((e) => e.rel === 'Risk signal' || e.rel === 'Claim check').map((e) => other(e, s)))
    return [...startups, ...risks, ...sharedNeighbours(startups, 'sector')]
  }
  const live = [...LIVE.verdicts].sort((a, b) => (a.verdict === 'track' ? -1 : 0) - (b.verdict === 'track' ? -1 : 0) || b.investability - a.investability).slice(0, 8).map((v) => `s:live:${v.id}`)
  return [...live, ...sharedNeighbours(live, 'investor'), ...sharedNeighbours(live, 'sector')]
}

/** Neighbours of a given kind that connect at least two of the given startups. */
function sharedNeighbours(startups: string[], kind: Kind) {
  const count = new Map<string, number>()
  for (const s of startups) for (const e of edgesOf(s)) { const o = other(e, s); if (nodeOf(o)?.kind === kind) count.set(o, (count.get(o) ?? 0) + 1) }
  return Array.from(count).filter(([, n]) => n >= 2).map(([id]) => id)
}

export const SCOPE_EDGE: Record<Scope, string> = { brief: 'In today\'s brief', top10: 'In this week\'s top 10', live: 'Found in the live news scan' }
