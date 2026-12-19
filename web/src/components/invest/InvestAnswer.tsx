import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useMemo, useState } from 'react'
import { VerdictTag } from '../VerdictBits'
import { ALL, investSummary, type Pick } from './data'
import InvestWorkflow from './InvestWorkflow'
import KnowledgeGraph from './KnowledgeGraph'
import McaRequest from './McaRequest'
import StartupDrawer from './StartupDrawer'

/** Jarvis's answer to "which startup can I invest in?": the workflow, then the graph, then the shortlist. */
export default function InvestAnswer() {
  const sum = useMemo(investSummary, [])
  const [stage, setStage] = useState<'working' | 'graph'>('working')
  const [scope, setScope] = useState<'ready' | 'all'>('ready')
  const [pick, setPick] = useState<Pick | null>(null)
  const done = useCallback(() => setStage('graph'), [])
  const picks = useMemo(() => (scope === 'all' ? ALL : ALL.filter((p) => p.v.verdict === 'invest' || p.v.verdict === 'track')), [scope])
  const shortlist = ALL.filter((p) => p.v.verdict === 'invest')
  const nextUp = ALL.filter((p) => p.dataset === 'live' && p.v.verdict === 'track').slice(0, 5)

  return (
    <div className="invest-answer">
      <p>
        Here's how I got there. I scored every startup I can see, then checked each for red flags.
      </p>
      <InvestWorkflow steps={sum.steps} onDone={done} />
      <AnimatePresence>
        {stage === 'graph' && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}>
            <p>
              <b>{shortlist.length} are ready for a meeting:</b>{' '}
              {shortlist.map((p, i) => (
                <span key={p.v.id}>
                  <button className="link-btn" onClick={() => setPick(p)}>{p.v.name}</button>{' '}
                  <span className="num muted">({p.v.investability.toFixed(1)})</span>{i < shortlist.length - 1 ? ', ' : '. '}
                </span>
              ))}
              {nextUp.length > 0
                ? <>From this month's funding news, {nextUp.map((p) => p.v.name).join(' and ')} {nextUp.length === 1 ? 'has' : 'have'} the strongest fundamentals so far. Their legal checks (MCA status, filings, DPIIT) are still missing, so I'd verify those before a meeting.</>
                : <>Nothing from this month's funding news clears the bar yet; most have too little public evidence.</>}
            </p>
            <div className="kg-wrap">
              <div className="kg-bar">
                <div className="seg" role="group" aria-label="Show">
                  <button aria-pressed={scope === 'ready'} onClick={() => setScope('ready')}>Invest and Track</button>
                  <button aria-pressed={scope === 'all'} onClick={() => setScope('all')}>Everything</button>
                </div>
                <span className="kg-legend">
                  <span><i style={{ background: 'var(--ok)' }} />Invest</span>
                  <span><i style={{ background: 'var(--accent-fill)' }} />Track</span>
                  <span><i style={{ background: 'var(--warn)' }} />Watch</span>
                  <span><i className="is-live" />From news scan</span>
                </span>
              </div>
              <KnowledgeGraph key={scope} picks={picks} onSelect={setPick} selected={pick ? `${pick.dataset}:${pick.v.id}` : null} />
              <p className="faint kg-hint">Click any startup for full details. Hover to see what it connects to.</p>
            </div>
            <McaRequest picks={ALL.filter((p) => p.dataset === 'live' && p.v.verdict === 'track' && p.v.fundamentals_detail?.some((c) => c.key === 'legal' && c.percentile === null)).map((p) => p.v)} />
            <ol className="shortlist">
              {shortlist.map((p) => (
                <li key={p.v.id}>
                  <button onClick={() => setPick(p)}>
                    <span className="num faint">{p.v.rank}</span>
                    <b>{p.v.name}</b>
                    <span className="muted">{p.v.pros[0]}</span>
                    <VerdictTag v={p.v} />
                  </button>
                </li>
              ))}
            </ol>
          </motion.div>
        )}
      </AnimatePresence>
      <StartupDrawer pick={pick} onClose={() => setPick(null)} />
    </div>
  )
}
