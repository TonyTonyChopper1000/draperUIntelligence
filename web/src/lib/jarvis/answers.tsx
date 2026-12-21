import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import InvestAnswer from '../../components/invest/InvestAnswer'
import McaRequest from '../../components/invest/McaRequest'
import { WEIGHTS } from '../../data/plan'
import { BRIEF, rankOf, STARTUPS, type Startup } from '../../data/startups'
import { LIVE, PULSE } from '../../data/verdicts'
const VERDICTS_KB = PULSE.verdicts
const LIVE_COUNT = LIVE.verdicts.length

/*
  Front-end stand-in for the Jarvis agent, moved unchanged from pages/console/Jarvis.tsx.
  In production each question goes to the LiteLLM gateway with tools (SQL, vector search,
  web search, MCA lookup, n8n triggers). Here the same tools are answered from the sample
  tables so the interface, tool trace and failover tagging can be used end to end.

  The only addition is `focus`: the knowledge-graph ids of the entities each answer is
  already built from, so the graph can highlight them. It never adds entities the answer
  did not use.
*/

export type Answer = { body: ReactNode; speak?: string; sources?: string[]; tools?: string[]; wide?: boolean; focus?: string[] }

export const SUGGESTIONS = [
  { verb: 'Decide', q: 'Which startup can I invest in?' },
  { verb: 'Verify', q: 'Verify MCA for the shortlist' },
  { verb: 'Ask', q: 'Top 5 healthtech startups in Hyderabad whose founders are full-time and active on LinkedIn' },
  { verb: 'Explain', q: 'Why did KoshPay drop this week?' },
  { verb: 'Act', q: 'Draft intros to the founders of the top 3' },
  { verb: 'Listen', q: 'Read me the 8 am brief' },
]

const kb = (id: string) => `s:kb:${id}`
const live = (id: string) => `s:live:${id}`

function findStartup(q: string) {
  const l = q.toLowerCase()
  return STARTUPS.find((s) => l.includes(s.name.toLowerCase()) || l.includes(s.id))
}

function weakest(s: Startup) {
  return [...WEIGHTS].sort((a, b) => s.percentiles[a.key] - s.percentiles[b.key])[0]
}
function strongest(s: Startup) {
  return [...WEIGHTS].sort((a, b) => b.weight * s.percentiles[b.key] - a.weight * s.percentiles[a.key])[0]
}

export function answer(q: string): Answer {
  const l = q.toLowerCase()
  const s = findStartup(q)

  if (/\b(mca|cin|dpiit)\b|verify (the )?(legal|mca)|legal check/.test(l)) {
    const need = LIVE.verdicts.filter((v) => v.verdict === 'track' && v.fundamentals_detail?.some((c) => c.key === 'legal' && c.percentile === null))
    return {
      body: <McaRequest picks={need} />,
      wide: true,
      speak: `I need MCA details for ${need.map((v) => v.name).join(' and ')}.`,
      sources: ['live news scan', 'fundamentals'],
      tools: ['sql.query(verdicts, label="Track: verify MCA")'],
      focus: need.map((v) => live(v.id)),
    }
  }

  if (!s && /(which|what|where|best|top|recommend|shortlist|should).*(invest|bet|back|cheque|put (my )?money)|invest(able|ment)? (in|options|ideas)|^invest/.test(l)) {
    const ready = VERDICTS_KB.filter((v) => v.verdict === 'invest')
    return {
      body: <InvestAnswer />,
      wide: true,
      speak: `${ready.length} startups are ready for a meeting: ${ready.map((v) => v.name).join(', ')}. I've also shortlisted this month's strongest new names from the funding news. Click any startup in the graph for the full details.`,
      sources: ['knowledge base · week 51', 'Pulse engine', `live news scan · ${LIVE_COUNT} startups`],
      tools: ['sql.query(startups, scores)', 'pulse.collect(jobs, posts, github, news)', 'pulse.score(formula v1)', 'checks.red_flags(mca, founders, claims)', 'graph.build(verdict, sector)'],
      focus: ready.map((v) => kb(v.id)),
    }
  }

  if (/brief|8 ?am|morning/.test(l)) {
    const text = [...BRIEF.newEntries, ...BRIEF.funding.map((f) => f.text), ...BRIEF.redFlags.map((f) => f.text), ...BRIEF.replies.map((f) => f.text)]
    return {
      body: <>{text.map((t) => <p key={t}>{t}</p>)}</>,
      speak: text.join(' '),
      sources: ['W6 brief · 19 Dec 08:00', 'signals', 'outreach'],
      tools: ['sql.query(changes_24h, top_500)', 'sql.query(outreach, replies_waiting)'],
      focus: ['orbitkrishi', ...BRIEF.funding.map((f) => f.id), ...BRIEF.redFlags.flatMap((f) => (f.id ? [f.id] : [])), ...BRIEF.replies.map((f) => f.id)].map(kb),
    }
  }

  if (/draft|intro|outreach|email/.test(l)) {
    const top = STARTUPS.slice(0, 3)
    return {
      body: (
        <>
          <p>Three drafts are ready in your review sheet, each built from that startup's memo and citing its sources. Nothing is sent until you approve.</p>
          <table><thead><tr><th>Startup</th><th>To</th><th>Hook</th></tr></thead>
            <tbody>{top.map((t) => <tr key={t.id}><td>{t.name}</td><td>{t.founders[0].name}</td><td className="muted">{t.signals[0].label}: {t.signals[0].value}</td></tr>)}</tbody>
          </table>
          <p><Link to="/console/outreach">Open the review sheet</Link></p>
        </>
      ),
      speak: `Three drafts are ready for ${top.map((t) => t.name).join(', ')}. Nothing is sent until you approve.`,
      sources: ['memos (W3)', 'founder emails (Hunter.io)'],
      tools: ['sql.query(top_10)', 'hunter.find_email ×3', 'n8n.trigger(W4, approve_required=true)'],
      focus: top.map((t) => kb(t.id)),
    }
  }

  if (/health|hyderabad|full-time|full time/.test(l) && !s) {
    const rows = STARTUPS.filter((x) => (l.includes('health') ? x.sector === 'Healthtech' : true) && (l.includes('hyderabad') ? x.city === 'Hyderabad' : true) && x.founders.every((f) => f.fullTime))
    return {
      body: (
        <>
          <p>{rows.length} in this week's top 10 match: sector Healthtech, city Hyderabad, every founder full-time, company page posting in the last 30 days.</p>
          <table><thead><tr><th>#</th><th>Startup</th><th>Score</th><th>Posts / month</th></tr></thead>
            <tbody>{rows.map((x) => <tr key={x.id}><td>{rankOf(x.id)}</td><td><Link to={`/console/startup/${x.id}`}>{x.name}</Link></td><td className="num">{x.score}</td><td className="num">{Math.max(2, x.posts.length * 2)}</td></tr>)}</tbody>
          </table>
          <p className="muted">To reach five, I can widen to the top 500 (3 more qualify) or include founders who are part-time.</p>
        </>
      ),
      speak: `${rows.length} in this week's top 10 match. ${rows.map((x) => `${x.name}, at ${x.score}`).join('; ')}.`,
      sources: ['scores · week 51', 'founders', 'signals (LinkedIn provider)'],
      tools: ["sql.query(sector='Healthtech', city='Hyderabad')", 'sql.query(founders.full_time)', 'sql.query(posts, last_30d)'],
      focus: rows.map((x) => kb(x.id)),
    }
  }

  if (s) {
    const d = s.lastWeek ? Math.round((s.score - s.lastWeek) * 10) / 10 : null
    const w = weakest(s), st = strongest(s)
    return {
      body: (
        <>
          <p>
            <b>{s.name}</b> is #{rankOf(s.id)} at {s.score}{d !== null && <>, {d >= 0 ? 'up' : 'down'} {Math.abs(d)} on last week</>}.
            {' '}Its biggest contribution is {st.name.toLowerCase()} (percentile {s.percentiles[st.key]} × {st.weight}%). Its weakest category is {w.name.toLowerCase()} at percentile {s.percentiles[w.key]}.
          </p>
          {s.penalties.length > 0 && <p>Penalties: {s.penalties.map((p) => `${p.reason} (−${p.points})`).join('; ')}.</p>}
          <p>{s.memo}</p>
          <p><Link to={`/console/startup/${s.id}`}>Open the full evidence</Link></p>
        </>
      ),
      speak: `${s.name} is number ${rankOf(s.id)} at ${s.score}. ${s.memo}`,
      sources: ['scores · week 51', 'memo (W3)', ...s.posts.slice(0, 1).map((p) => `${p.channel} ${p.date}`)],
      tools: [`sql.query(scores, startup='${s.id}', weeks=2)`, 'vector.search(memos, posts)', `mca.lookup(${s.cin.slice(0, 12)}…)`],
      focus: [kb(s.id)],
    }
  }

  return {
    body: <p>I answer from your database: scores, founders, signals, posts, news and outreach. Try naming a startup, a sector or a city, or ask me to read the brief.</p>,
    speak: 'I answer from your database. Try naming a startup, a sector or a city.',
    sources: [],
    tools: ['vector.search(query)'],
  }
}

