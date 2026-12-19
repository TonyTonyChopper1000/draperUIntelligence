import { ArrowUp, Check, Loader2, Mic, MicOff, Volume2, VolumeX } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { RiveSlot } from '../../components/MediaSlots'
import InvestAnswer from '../../components/invest/InvestAnswer'
import McaRequest from '../../components/invest/McaRequest'
import VoiceOrb from '../../components/VoiceOrb'
import { BorderBeam } from '../../components/vendor/BorderBeam'
import { TextShimmer } from '../../components/vendor/TextShimmer'
import { WEIGHTS } from '../../data/plan'
import { BRIEF, rankOf, STARTUPS, type Startup } from '../../data/startups'
import { LIVE, PULSE } from '../../data/verdicts'
const VERDICTS_KB = PULSE.verdicts
const LIVE_COUNT = LIVE.verdicts.length
import { useGateway } from '../../lib/gateway'

/*
  Front-end stand-in for the Jarvis agent. In production each question goes to
  the LiteLLM gateway with tools (SQL, vector search, web search, MCA lookup,
  n8n triggers). Here the same tools are answered from the sample tables so the
  interface, tool trace and failover tagging can be used end to end.
*/

type Msg = { role: 'you' | 'jarvis'; body: ReactNode; speak?: string; sources?: string[]; model?: string; tools?: string[]; wide?: boolean }

const SUGGESTIONS = [
  { verb: 'Decide', q: 'Which startup can I invest in?' },
  { verb: 'Verify', q: 'Verify MCA for the shortlist' },
  { verb: 'Ask', q: 'Top 5 healthtech startups in Hyderabad whose founders are full-time and active on LinkedIn' },
  { verb: 'Explain', q: 'Why did KoshPay drop this week?' },
  { verb: 'Act', q: 'Draft intros to the founders of the top 3' },
  { verb: 'Listen', q: 'Read me the 8 am brief' },
]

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

function answer(q: string): Omit<Msg, 'role' | 'model'> {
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
    }
  }

  if (/brief|8 ?am|morning/.test(l)) {
    const text = [...BRIEF.newEntries, ...BRIEF.funding.map((f) => f.text), ...BRIEF.redFlags.map((f) => f.text), ...BRIEF.replies.map((f) => f.text)]
    return {
      body: <>{text.map((t) => <p key={t}>{t}</p>)}</>,
      speak: text.join(' '),
      sources: ['W6 brief · 19 Dec 08:00', 'signals', 'outreach'],
      tools: ['sql.query(changes_24h, top_500)', 'sql.query(outreach, replies_waiting)'],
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
    }
  }

  return {
    body: <p>I answer from your database: scores, founders, signals, posts, news and outreach. Try naming a startup, a sector or a city, or ask me to read the brief.</p>,
    speak: 'I answer from your database. Try naming a startup, a sector or a city.',
    sources: [],
    tools: ['vector.search(query)'],
  }
}

type SR = { start(): void; stop(): void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null; lang: string; interimResults: boolean }

export default function Jarvis() {
  const gw = useGateway()
  const [params, setParams] = useSearchParams()
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [trace, setTrace] = useState<{ t: string; done: boolean }[]>([])
  const [listening, setListening] = useState(false)
  const [voiceOut, setVoiceOut] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const log = useRef<HTMLDivElement>(null)
  const rec = useRef<SR | null>(null)
  const heard = useRef('')
  const askedFromUrl = useRef(false)
  const SRClass = typeof window !== 'undefined' ? ((window as unknown as Record<string, unknown>).SpeechRecognition ?? (window as unknown as Record<string, unknown>).webkitSpeechRecognition) as (new () => SR) | undefined : undefined

  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight, behavior: 'smooth' }) }, [msgs, busy])
  useEffect(() => () => { window.speechSynthesis?.cancel(); rec.current?.stop() }, [])

  const ask = (q: string) => {
    if (!q.trim() || busy) return
    setMsgs((m) => [...m, { role: 'you', body: q }])
    setInput('')
    setBusy(true)
    if (gw.active === 'queued') {
      setTimeout(() => {
        setMsgs((m) => [...m, { role: 'jarvis', body: <p>All three models are unreachable right now. Your question is queued and will be answered when one recovers; you'll get a Telegram message.</p>, model: 'Queued' }])
        setBusy(false)
      }, 600)
      return
    }
    const a = answer(q)
    const tools = a.tools ?? []
    setTrace(tools.map((t) => ({ t, done: false })))
    tools.forEach((_, i) => setTimeout(() => setTrace((tr) => tr.map((x, k) => (k <= i ? { ...x, done: true } : x))), 350 + i * 380))
    setTimeout(() => {
      setMsgs((m) => [...m, { role: 'jarvis', ...a, model: gw.activeModel.name }])
      setBusy(false)
      if (voiceOut && a.speak && 'speechSynthesis' in window) {
        const u = new SpeechSynthesisUtterance(a.speak)
        u.lang = 'en-IN'
        u.onend = () => setSpeaking(false)
        window.speechSynthesis.cancel()
        window.speechSynthesis.speak(u)
        setSpeaking(true)
      }
    }, 450 + tools.length * 380)
  }

  useEffect(() => {
    const q = params.get('q')
    if (q && !askedFromUrl.current) {
      askedFromUrl.current = true; setParams({}, { replace: true }); ask(q) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const toggleMic = () => {
    if (!SRClass) return
    if (listening) { rec.current?.stop(); return }
    const r = new SRClass()
    r.lang = 'en-IN'
    r.interimResults = true
    r.onresult = (e) => {
      const text = Array.from(e.results).map((x) => x[0].transcript).join('')
      heard.current = text
      setInput(text)
    }
    r.onend = () => { setListening(false); if (heard.current.trim()) ask(heard.current); heard.current = '' }
    r.onerror = () => setListening(false)
    rec.current = r
    r.start()
    setListening(true)
  }

  const level = listening ? 0.8 : speaking ? 1 : busy ? 0.5 : 0.12

  return (
    <div className="jarvis-page">
      <section className="chat" aria-label="Conversation with Jarvis">
        <div className="chat-log" ref={log} aria-live="polite" data-lenis-prevent>
          {msgs.length === 0 && (
            <div className="chat-empty">
              <VoiceOrb level={level} size={150} />
              <h2>Ask about any startup you track.</h2>
              <p className="muted">Answers come from your database with their sources, and say which model answered.</p>
              <div className="suggest">
                {SUGGESTIONS.map((s) => <button key={s.q} onClick={() => ask(s.q)}><b>{s.verb}</b>{s.q}</button>)}
              </div>
            </div>
          )}
          <AnimatePresence initial={false}>
            {msgs.map((m, i) => (
              <motion.div key={i} className={`msg ${m.role} ${m.wide ? 'is-wide' : ''}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}>
                <div className="body">{m.body}</div>
                {m.role === 'jarvis' && (
                  <div className="meta">
                    <span className={`tag ${m.model?.includes('Bedrock') || m.model?.includes('Trinity') ? 'tag-warn' : m.model === 'Queued' ? 'tag-crit' : 'tag-primary'}`}><span className="dot" />{m.model}</span>
                    {m.model?.includes('Bedrock') || m.model?.includes('Trinity') ? <span>A backup model answered this.</span> : null}
                    {m.sources && m.sources.length > 0 && <span>Sources: {m.sources.join(' · ')}</span>}
                  </div>
                )}
              </motion.div>
            ))}
          </AnimatePresence>
          {busy && <div className="msg jarvis muted"><TextShimmer>Searching your database…</TextShimmer></div>}
        </div>
        <form className="composer" style={{ position: 'relative' }} onSubmit={(e) => { e.preventDefault(); ask(input) }}>
          <button type="button" className={`btn mic-btn ${listening ? 'is-on' : ''}`} onClick={toggleMic} disabled={!SRClass} aria-pressed={listening} aria-label={SRClass ? (listening ? 'Stop listening' : 'Speak your question') : 'Voice input is not supported in this browser'} title={SRClass ? '' : 'Voice input needs Chrome, Edge or Safari'}>
            {listening ? <MicOff /> : <Mic />}
          </button>
          <label htmlFor="ask" className="visually-hidden">Question</label>
          <input id="ask" className="input" placeholder={listening ? 'Listening…' : 'Ask Jarvis…'} value={input} onChange={(e) => setInput(e.target.value)} autoComplete="off" />
          <button type="button" className="btn btn-ghost" onClick={() => { setVoiceOut((v) => !v); window.speechSynthesis?.cancel(); setSpeaking(false) }} aria-pressed={voiceOut} aria-label={voiceOut ? 'Turn spoken answers off' : 'Turn spoken answers on'}>
            {voiceOut ? <Volume2 /> : <VolumeX />}
          </button>
          <button type="submit" className="btn btn-primary" disabled={!input.trim() || busy} aria-label="Send"><ArrowUp /></button>
          {busy && <BorderBeam size={90} duration={2.4} borderWidth={1.5} />}
        </form>
      </section>

      <aside className="jarvis-side">
        <div className="panel orb-card">
          <RiveSlot fallback={<VoiceOrb level={level} size={160} />} />
          <b>{listening ? 'Listening' : speaking ? 'Speaking' : busy ? 'Thinking' : 'Ready'}</b>
          <span className="muted" style={{ fontSize: 12.5 }}>via LLM gateway · {gw.activeModel.name}</span>
        </div>
        <div className="panel">
          <div className="panel-head"><h3>Tools used</h3></div>
          <div className="panel-body">
            {trace.length === 0 ? <p className="muted" style={{ fontSize: 13 }}>SQL, vector search, web search, MCA lookup and n8n triggers appear here as Jarvis uses them.</p> : (
              <ul className="tool-trace">
                {trace.map((x) => <li key={x.t} className={x.done ? 'done' : ''}>{x.done ? <Check /> : <Loader2 className="spin" />}<code>{x.t}</code></li>)}
              </ul>
            )}
          </div>
        </div>
        <div className="panel">
          <div className="panel-head"><h3>Memory</h3></div>
          <div className="panel-body" style={{ fontSize: 13.5, color: 'var(--ink-2)', display: 'grid', gap: 6 }}>
            <p>Thesis: agritech, healthtech, climate, deeptech · seed to pre-Series A · ₹50 L–2 Cr tickets</p>
            <p className="muted">Passed on 3 startups this quarter; notes kept.</p>
          </div>
        </div>
      </aside>
    </div>
  )
}
