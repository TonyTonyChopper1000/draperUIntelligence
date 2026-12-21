import { ArrowRight, Pause, Play, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import EntityPanel from '../../components/graph/EntityPanel'
import UniverseGraph from '../../components/graph/UniverseGraph'
import IntelFeed from '../../components/IntelFeed'
import StartupDrawer from '../../components/invest/StartupDrawer'
import type { Pick } from '../../components/invest/data'
import Composer from '../../components/jarvis/Composer'
import SphereStage from '../../components/jarvis/SphereStage'
import { SplineSlot } from '../../components/MediaSlots'
import { BRIEF, OUTREACH, STARTUPS, THREADS } from '../../data/startups'
import { useMedia, useReducedMotion } from '../../lib/hooks'
import { ask, clearFocus, speak, speechOutSupported, stopSpeaking, useJarvis, type Msg } from '../../lib/jarvis/store'
import { nodeOf, SCOPE_EDGE, seedFor, type Scope } from '../../lib/universe'

function briefScript() {
  const parts = [
    `Good morning. Here is your brief for ${BRIEF.date}.`,
    ...BRIEF.newEntries.map((x) => `New entry. ${x}`),
    ...BRIEF.funding.map((x) => x.text),
    ...BRIEF.redFlags.map((x) => `Red flag. ${x.text}`),
    ...BRIEF.replies.map((x) => x.text),
    `The top of the list is ${STARTUPS[0].name}, at ${STARTUPS[0].score}.`,
  ]
  return parts.join(' ')
}

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten']
const word = (n: number, lower = false) => { const w = WORDS[n] ?? String(n); return lower ? w.toLowerCase() : w }
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many)

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}
const NAME = (import.meta.env.VITE_OPERATOR_NAME as string | undefined)?.trim()

/** What the brief asks of you, counted from the brief and outreach tables. */
function lede() {
  const drafts = OUTREACH.filter((d) => d.state === 'draft').length
  const replies = THREADS.filter((t) => /^Replied/.test(t.status)).length
  const flags = BRIEF.redFlags.length
  const parts = [
    drafts && `${word(drafts)} ${plural(drafts, 'draft waits', 'drafts wait')} for your approval`,
    replies && `${word(replies, true)} founder replied`,
    flags && `${word(flags, true)} red ${plural(flags, 'flag needs', 'flags need')} a look`,
  ].filter(Boolean) as string[]
  if (!parts.length) return 'Nothing needs your attention.'
  const last = parts.pop()
  const s = parts.length ? `${parts.join(', ')} and ${last}` : last!
  return `${s[0].toUpperCase()}${s.slice(1)}.`
}

const SUGGEST = ['Which startup can I invest in?', 'Why did KoshPay drop this week?', 'Show me the connections around Nabz Health']

// remembered while the console is open, so returning to the brief keeps your place
const memo = { scope: 'brief' as Scope, selected: null as string | null, expanded: [] as string[], seenAnswer: 0 }

export default function Brief() {
  const j = useJarvis()
  const nav = useNavigate()
  const narrow = useMedia('(max-width: 900px)')
  const reduced = useReducedMotion()
  const [scope, setScopeState] = useState<Scope>(memo.scope)
  const [selected, setSelectedState] = useState<string | null>(memo.selected)
  const [expanded, setExpanded] = useState<string[]>(memo.expanded)
  const [drawer, setDrawer] = useState<Pick | null>(null)
  const [seen, setSeen] = useState(memo.seenAnswer)
  const [readingBrief, setReadingBrief] = useState(false)
  useEffect(() => { memo.scope = scope; memo.selected = selected; memo.expanded = expanded; memo.seenAnswer = seen }, [scope, selected, expanded, seen])
  useEffect(() => { if (!j.speaking) setReadingBrief(false) }, [j.speaking])
  useEffect(() => () => { stopSpeaking() }, [])

  const setSelected = useCallback((id: string | null) => setSelectedState(id), [])
  const toggleExpand = useCallback((id: string) => setExpanded((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id])), [])
  const setScope = (s: Scope) => { setScopeState(s); setSelectedState(null); setExpanded([]); clearFocus() }
  const seed = useMemo(() => seedFor(scope), [scope])

  // a Jarvis answer that names a single startup focuses it
  const latest = [...j.msgs].reverse().find((m) => m.role === 'jarvis') as Msg | undefined
  useEffect(() => {
    if (!latest || latest.id <= memo.seenAnswer) return
    if (latest.focus?.length === 1) setSelectedState(latest.focus[0])
    if (latest.focus?.length === 1 && /connection/i.test(j.msgs.find((m) => m.id === latest.id - 1)?.text ?? '')) setExpanded((xs) => (xs.includes(latest.focus![0]) ? xs : [...xs, latest.focus![0]]))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latest?.id])

  const showAnswer = latest && latest.id > seen && !j.busy
  const tracked = BRIEF.stats

  const panel = (
    <>
      <AnimatePresence initial={false}>
        {(j.busy || showAnswer) && (
          <motion.div key={j.busy ? 'busy' : latest!.id} initial={reduced ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}>
            {j.busy ? <ThinkingCard /> : <AnswerCard m={latest!} q={j.msgs.find((m) => m.id === latest!.id - 1)?.text} onSelect={setSelected} onDismiss={() => { setSeen(latest!.id); clearFocus() }} onOpen={() => nav('/console/jarvis')} />}
          </motion.div>
        )}
      </AnimatePresence>
      {selected && nodeOf(selected)
        ? <EntityPanel id={selected} expanded={expanded.includes(selected)} onSelect={setSelected} onToggleExpand={toggleExpand} onClose={() => setSelected(null)} onAsk={ask} onOpenLive={(v) => setDrawer({ v, dataset: 'live' })} />
        : <IntelFeed onFocus={(id) => setSelected(id)} focused={selected} />}
    </>
  )

  return (
    <div className="brief">
      <section className="brief-stage" aria-label="Intelligence workspace">
        <header className="brief-head">
          <h1>{greeting()}{NAME ? `, ${NAME}` : ''}.</h1>
          <p className="brief-lede">
            <span className="num">{tracked.changed}</span> of your top 500 changed overnight. {lede()}
          </p>
          <div className="stats-strip" role="group" aria-label="This week">
            <Link to="/console/pipeline"><span className="st-v num">{tracked.tracked.toLocaleString('en-IN')}</span><span className="st-l">tracked</span></Link>
            <Link to="/console/pipeline"><span className="st-v num">{tracked.rated.toLocaleString('en-IN')}</span><span className="st-l">posts rated</span></Link>
            <button onClick={() => setScope('brief')}><span className="st-v num">{tracked.changed}</span><span className="st-l">changes</span></button>
            <button onClick={() => { setSelected(null); document.getElementById('intel-feed')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }) }}><span className="st-v num t-crit">{tracked.alerts}</span><span className="st-l">alerts</span></button>
            {speechOutSupported() && (
              <button className="brief-listen" onClick={() => { if (readingBrief) stopSpeaking(); else { speak(briefScript()); setReadingBrief(true) } }} aria-pressed={readingBrief}>
                {readingBrief ? <><Pause aria-hidden /> Stop</> : <><Play aria-hidden /> Listen</>}
              </button>
            )}
          </div>
        </header>


        <div className="brief-canvas">
        <UniverseGraph
          key={scope}
          persistKey={`brief-${scope}-${narrow ? 'm' : 'd'}`}
          label={`Knowledge graph: ${SCOPE_EDGE[scope].toLowerCase()}, with their founders, industries, funding, risks and outreach`}
          seed={seed}
          selected={selected}
          onSelect={setSelected}
          expanded={expanded}
          onToggleExpand={toggleExpand}
          highlight={j.focus}
          highlightSeq={j.focusSeq}
          coreEdge={SCOPE_EDGE[scope]}
          center={(size) => <SplineSlot className="brief-spline" fallback={<SphereStage size={size} waveWidth={Math.round(size * 2.7)} />} />}
          pad={narrow ? { top: 56, right: 8, bottom: 8, left: 8 } : { top: 170, right: 32, bottom: 150, left: 32 }}
          compact={narrow}
          onReset={() => { setExpanded([]); setSelected(null); clearFocus() }}
        />
        </div>

        <div className="brief-scope seg" role="group" aria-label="Graph scope">
          {(['brief', 'top10', 'live'] as const).map((s) => (
            <button key={s} aria-pressed={scope === s} onClick={() => setScope(s)}>{s === 'brief' ? 'Today' : s === 'top10' ? 'Top 10' : 'Live scan'}</button>
          ))}
        </div>
        <div className="brief-composer">
          <Composer suggestions={narrow ? SUGGEST.slice(0, 2) : SUGGEST} placeholder={narrow ? 'Ask Jarvis…' : undefined} />
        </div>
      </section>

      {narrow ? (
        <>
          <aside className="brief-panel" aria-label="Today's intelligence"><IntelFeed onFocus={setSelected} focused={selected} /></aside>
          <AnimatePresence>
            {(selected || j.busy || showAnswer) && (
              <motion.div className="sheet" role="dialog" aria-modal="false" aria-label="Details" data-lenis-prevent
                initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={reduced ? { duration: 0 } : { type: 'spring', damping: 34, stiffness: 320 }}>
                <div className="sheet-grip" aria-hidden />
                {(j.busy || showAnswer) && panel}
                {!j.busy && !showAnswer && selected && <EntityPanel id={selected} expanded={expanded.includes(selected)} onSelect={setSelected} onToggleExpand={toggleExpand} onClose={() => setSelected(null)} onAsk={ask} onOpenLive={(v) => setDrawer({ v, dataset: 'live' })} />}
              </motion.div>
            )}
          </AnimatePresence>
        </>
      ) : (
        <aside className="brief-panel" aria-label="Context" data-lenis-prevent>{panel}</aside>
      )}

      <StartupDrawer pick={drawer} onClose={() => setDrawer(null)} />
    </div>
  )
}

function ThinkingCard() {
  const j = useJarvis()
  return (
    <div className="answer is-thinking" aria-live="polite">
      <p className="answer-q">{[...j.msgs].reverse().find((m) => m.role === 'you')?.text}</p>
      <ul className="tool-trace">
        {j.trace.map((x) => <li key={x.t} className={x.done ? 'done' : ''}><span className="tt-dot" aria-hidden /><code>{x.t}</code></li>)}
      </ul>
    </div>
  )
}

/** Jarvis's latest answer beside the graph: the answer, the model, its sources and the entities it used. */
function AnswerCard({ m, q, onSelect, onDismiss, onOpen }: { m: Msg; q?: string; onSelect: (id: string) => void; onDismiss: () => void; onOpen: () => void }) {
  const backup = m.model?.includes('Bedrock') || m.model?.includes('Trinity')
  const ents = (m.focus ?? []).map(nodeOf).filter(Boolean)
  return (
    <div className="answer">
      <header>
        <p className="answer-q">{q}</p>
        <button className="icon-btn" onClick={onDismiss} aria-label="Dismiss answer"><X /></button>
      </header>
      <div className="answer-body">
        {m.wide ? <p>{m.speak}</p> : typeof m.body === 'string' ? <p>{m.body}</p> : m.body}
      </div>
      {ents.length > 0 && (
        <div className="answer-ents" aria-label="Entities in this answer">
          {ents.map((n) => <button key={n!.id} onClick={() => onSelect(n!.id)}>{n!.label}</button>)}
        </div>
      )}
      <footer className="answer-meta">
        <span className={`tag ${backup ? 'tag-warn' : m.model === 'Queued' ? 'tag-crit' : 'tag-primary'}`}><span className="dot" />{m.model}</span>
        {backup && <span>A backup model answered this.</span>}
        {m.sources && m.sources.length > 0 && <span>Sources: {m.sources.join(' · ')}</span>}
      </footer>
      <button className="answer-open" onClick={onOpen}>{m.wide ? 'Open the full answer in Jarvis' : 'Continue in Jarvis'} <ArrowRight aria-hidden /></button>
    </div>
  )
}
