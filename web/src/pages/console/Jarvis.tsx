import { Check, Loader2 } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import EntityPanel from '../../components/graph/EntityPanel'
import UniverseGraph from '../../components/graph/UniverseGraph'
import StartupDrawer from '../../components/invest/StartupDrawer'
import type { Pick } from '../../components/invest/data'
import Composer from '../../components/jarvis/Composer'
import SphereStage from '../../components/jarvis/SphereStage'
import { RiveSlot } from '../../components/MediaSlots'
import { useGateway } from '../../lib/gateway'
import { useMedia, useReducedMotion } from '../../lib/hooks'
import { SUGGESTIONS } from '../../lib/jarvis/answers'
import { ask, phaseOf, useJarvis } from '../../lib/jarvis/store'
import { nodeOf } from '../../lib/universe'

const PHASE = { idle: 'Ready', listening: 'Listening', thinking: 'Thinking', speaking: 'Speaking', error: 'Needs attention' } as const

export default function Jarvis() {
  const gw = useGateway()
  const j = useJarvis()
  const phase = phaseOf(j)
  const reduced = useReducedMotion()
  const narrow = useMedia('(max-width: 1100px)')
  const [params, setParams] = useSearchParams()
  const log = useRef<HTMLDivElement>(null)
  const askedFromUrl = useRef(false)
  const [sel, setSel] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<string[]>([])
  const [drawer, setDrawer] = useState<Pick | null>(null)

  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight, behavior: reduced ? 'auto' : 'smooth' }) }, [j.msgs.length, j.busy, reduced])
  useEffect(() => {
    const q = params.get('q')
    if (q && !askedFromUrl.current) { askedFromUrl.current = true; setParams({}, { replace: true }); ask(q) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => { setSel(null); setExpanded([]) }, [j.focusSeq])

  const empty = j.msgs.length === 0
  const latest = [...j.msgs].reverse().find((m) => m.role === 'jarvis')

  return (
    <div className={`jv ${empty ? 'is-empty' : ''}`}>
      <section className="jv-main" aria-label="Conversation with Jarvis">
        <div className="jv-stage">
          <RiveSlot fallback={<SphereStage size={empty ? (narrow ? 200 : 280) : narrow ? 110 : 150} waveWidth={empty ? 760 : 520} />} />
          {!empty && <p className={`jv-phase is-${phase}`}><span className="dot" />{PHASE[phase]} · {gw.activeModel.name}</p>}
        </div>

        <div className="jv-log" ref={log} aria-live="polite" data-lenis-prevent>
          {empty && (
            <div className="jv-empty">
              <h1>Ask about any startup you track.</h1>
              <p className="muted">Answers come from your database with their sources, and say which model answered.</p>
              <div className="jv-suggest">
                {SUGGESTIONS.map((s) => <button key={s.q} onClick={() => ask(s.q)}><b>{s.verb}</b>{s.q}</button>)}
              </div>
            </div>
          )}
          <AnimatePresence initial={false}>
            {j.msgs.map((m) => (
              <motion.div key={m.id} className={`msg ${m.role} ${m.wide ? 'is-wide' : ''}`} initial={reduced ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}>
                <div className="body">{typeof m.body === 'string' ? <p>{m.body}</p> : m.body}</div>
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
          {j.busy && <div className="msg jarvis muted jv-working"><Loader2 className="spin" aria-hidden /> Searching your database…</div>}
        </div>

        <div className="jv-composer"><Composer compact={!empty} /></div>
      </section>

      <aside className="jv-side" aria-label="Context for the latest answer">
        <section>
          <h2>Tools used</h2>
          {j.trace.length === 0 ? <p className="faint">SQL, vector search, web search, MCA lookup and n8n triggers appear here as Jarvis uses them.</p> : (
            <ul className="tool-trace">
              {j.trace.map((x) => <li key={x.t} className={x.done ? 'done' : ''}>{x.done ? <Check aria-hidden /> : <Loader2 className="spin" aria-hidden />}<code>{x.t}</code></li>)}
            </ul>
          )}
        </section>
        <section className="jv-ents">
          <h2>Entities in the answer</h2>
          {latest?.focus?.length ? (
            <>
              <div className="jv-graph">
                <UniverseGraph
                  key={j.focusSeq}
                  persistKey={`jarvis-${j.focusSeq}`}
                  label="Entities used in Jarvis's latest answer and their connections"
                  seed={latest.focus}
                  hub={latest.focus.length === 1 ? latest.focus[0] : undefined}
                  expanded={latest.focus.length === 1 ? [latest.focus[0], ...expanded] : expanded}
                  onToggleExpand={(id) => setExpanded((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id]))}
                  selected={sel}
                  onSelect={setSel}
                  compact
                  pad={{ top: 52, right: 8, bottom: 8, left: 8 }}
                />
              </div>
              {sel && nodeOf(sel) && <EntityPanel id={sel} expanded={expanded.includes(sel)} onSelect={setSel} onToggleExpand={(id) => setExpanded((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id]))} onClose={() => setSel(null)} onAsk={ask} onOpenLive={(v) => setDrawer({ v, dataset: 'live' })} />}
            </>
          ) : <p className="faint">When an answer is built from specific startups, they appear here as a graph you can explore.</p>}
        </section>
        <section>
          <h2>Memory</h2>
          <p>Thesis: agritech, healthtech, climate, deeptech · seed to pre-Series A · ₹50 L–2 Cr tickets</p>
          <p className="faint">Passed on 3 startups this quarter; notes kept.</p>
        </section>
      </aside>
      <StartupDrawer pick={drawer} onClose={() => setDrawer(null)} />
    </div>
  )
}
