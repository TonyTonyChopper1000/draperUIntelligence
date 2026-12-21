import { ChevronDown, Sigma } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { PageHead } from '../../components/bits'
import { AiVerdictPanel, FundamentalsBars, LiveSources, ProsCons, PulseBars, ScoreSplit, VerdictTag } from '../../components/VerdictBits'
import { LIVE, PULSE, type VerdictKey } from '../../data/verdicts'
import KnowledgeGraph from '../../components/invest/KnowledgeGraph'
import StartupDrawer from '../../components/invest/StartupDrawer'
import type { Pick } from '../../components/invest/data'

const FILTERS: { key: VerdictKey | 'all'; label: string }[] = [
  { key: 'all', label: 'All' }, { key: 'invest', label: 'Invest' }, { key: 'track', label: 'Track' }, { key: 'watch', label: 'Watch' }, { key: 'pass', label: 'Pass' },
]

export default function Verdicts() {
  // the command palette can open a specific live-scan startup
  const wanted = (useLocation().state as { open?: string } | null)?.open
  const [dataset, setDataset] = useState<'live' | 'kb'>(wanted && !LIVE.verdicts.some((v) => v.id === wanted) ? 'kb' : 'live')
  const run = dataset === 'live' ? LIVE : PULSE
  const VERDICTS = run.verdicts
  const [filter, setFilter] = useState<VerdictKey | 'all'>('all')
  const [open, setOpen] = useState<string | null>(wanted ?? LIVE.verdicts[0]?.id ?? null)
  const [showFormula, setShowFormula] = useState(false)
  const rows = VERDICTS.filter((v) => filter === 'all' || v.verdict === filter)
  const count = (k: VerdictKey | 'all') => (k === 'all' ? VERDICTS.length : VERDICTS.filter((v) => v.verdict === k).length)
  const isLive = dataset === 'live'
  const [view, setView] = useState<'list' | 'graph'>('list')
  const [pick, setPick] = useState<Pick | null>(null)

  return (
    <>
      <PageHead
        title="Verdicts"
        sub={isLive
          ? <>{LIVE.verdicts.length} real startups funded in the last 45 days, found in public news. Fundamentals are scored from public articles; legal and compliance still need MCA and DPIIT data, so none can reach Invest yet.</>
          : <>The knowledge base, scored on activity and weekly fundamentals. <b>Startups and activity here are sample data.</b></>}
      >
        <span className={`tag ${run.ai ? 'tag-primary' : ''}`}>{run.ai ? `AI verdicts by ${run.ai.model} · ${run.ai.generated_at.slice(0, 10)}` : 'AI verdicts pending: formula verdicts shown'}</span>
        <button className="btn" onClick={() => setShowFormula((s) => !s)} aria-expanded={showFormula}><Sigma /> The formula</button>
      </PageHead>

      <AnimatePresence initial={false}>
        {showFormula && (
          <motion.section className="panel formula-panel" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}>
            <div className="panel-body">
              <div className="formula-eq">
                <p className="num">Pulse = (0.30 H + 0.30 S + 0.25 P + 0.15 M) × C × D</p>
                <p className="num">Investability = 0.60 × Fundamentals + 0.40 × Pulse</p>
              </div>
              <dl className="formula-terms">
                <div><dt>H · Hiring</dt><dd>Job postings from public boards (Greenhouse, Lever, Ashby, Workable) and careers pages: roles opened in 90 days plus half the open ones, weighted toward product and engineering. Postings open over 120 days count 15%.</dd></div>
                <div><dt>S · Social</dt><dd>12 months of posts: 50% average substance (1–5, recent weighted, half-life 90 days), 20% weeks with a post out of the last 12, 15% engagement percentile within the sector, 15% originality.</dd></div>
                <div><dt>P · Shipping</dt><dd>GitHub weeks with commits out of 12, releases in 90 days, and how recently the product changed (half-life 60 days).</dd></div>
                <div><dt>M · Momentum</dt><dd>News mentions with a 45-day half-life (tier-1 publishers count fully, others 60%), and funding recency.</dd></div>
                <div><dt>C · Integrity</dt><dd>0.7 + 0.3 × (supported + 0.4 × unverified) / claims − 0.1 × contradicted, between 0.5 and 1.0.</dd></div>
                <div><dt>D · Freshness</dt><dd>Decays once every channel has been quiet for more than 30 days.</dd></div>
                <div><dt>AI verdict</dt><dd>Claude Opus 5.5 reads every number above and the evidence behind it, then makes the call, cites its evidence, names risks and writes questions for the founders. It cannot go above the ceiling set by the hard rules below, and it may be more cautious than the formula.</dd></div>
                <div><dt>Formula verdict</dt><dd>Invest ≥ 78 · Track ≥ 68 · Watch ≥ 55 · else Pass. A founder not full-time or a contradicted figure caps it at Track; an MCA strike-off makes it Pass. Invest also needs data from at least 60% of activity sources.</dd></div>
              </dl>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      <div className="verdict-controls">
      <div className="seg" role="group" aria-label="Dataset">
        <button aria-pressed={isLive} onClick={() => { setDataset('live'); setFilter('all'); setOpen(LIVE.verdicts[0]?.id ?? null) }}>Live public scan</button>
        <button aria-pressed={!isLive} onClick={() => { setDataset('kb'); setFilter('all'); setOpen(PULSE.verdicts[0]?.id ?? null) }}>Knowledge base (sample)</button>
      </div>
      <div className="seg" role="group" aria-label="View">
        <button aria-pressed={view === 'list'} onClick={() => setView('list')}>List</button>
        <button aria-pressed={view === 'graph'} onClick={() => setView('graph')}>Graph</button>
      </div>
      <div className="seg verdict-filter" role="group" aria-label="Filter by verdict">
        {FILTERS.map((f) => <button key={f.key} aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}>{f.label} <span className="num faint">{count(f.key)}</span></button>)}
      </div>
      </div>

      {view === 'graph' && (
        <div className="kg-wrap kg-page">
          <KnowledgeGraph key={dataset + filter} picks={rows.map((v) => ({ v, dataset }))} onSelect={setPick} selected={pick ? `${pick.dataset}:${pick.v.id}` : null} labelAll={rows.length <= 14} />
          <p className="faint kg-hint">Click any startup for full details.</p>
        </div>
      )}
      <StartupDrawer pick={pick} onClose={() => setPick(null)} />
      {view === 'list' && <ol className="verdict-list">
        {rows.length === 0 && <li className="empty"><p>No startup has this verdict this week.</p><button className="btn" onClick={() => setFilter('all')}>Show all</button></li>}
        {rows.map((v) => {
          const isOpen = open === v.id
          return (
            <motion.li layout key={v.id} className={`verdict-row v-${v.verdict} ${isOpen ? 'is-open' : ''}`}>
              <button className="vr-head" onClick={() => setOpen(isOpen ? null : v.id)} aria-expanded={isOpen} aria-controls={`vd-${v.id}`}>
                <span className="num vr-rank">{v.rank}</span>
                <span className="vr-name"><b>{v.name}</b><small>{[v.sector, v.city, isLive && v.stage, isLive && v.last_amount].filter(Boolean).join(' · ')}</small></span>
                <VerdictTag v={v} />
                <span className="vr-score"><b className="num">{v.investability.toFixed(1)}</b><small className="muted">{v.fundamentals === null ? 'activity score' : 'investability'}</small></span>
                <ScoreSplit v={v} />
                <ChevronDown className="vr-chev" aria-hidden />
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div id={`vd-${v.id}`} className="vr-body" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}>
                    <div className="vr-inner">
                      <AiVerdictPanel v={v} />
                      {!v.ai && v.reason && <p className="vr-reason">{v.reason}</p>}
                      <h4 className="vr-sub">Formula's pros and cons</h4>
                      <ProsCons v={v} />
                      {isLive && v.fundamentals_detail && <><h4 className="vr-sub">Fundamentals behind the score</h4><FundamentalsBars v={v} /></>}
                      {isLive && <LiveSources v={v} />}
                      <h4 className="vr-sub">Activity behind the Pulse score</h4>
                      <PulseBars v={v} />
                      <div className="vr-foot">
                        <p><b>Next step:</b> {v.next_step}</p>
                        <p className="faint">Data from {Math.round(v.confidence * 100)}% of activity sources · {v.counts.jobs} postings · {v.counts.posts} posts · {v.counts.news} news items</p>
                        {!isLive && <Link to={`/console/startup/${v.id}`} className="btn btn-sm">Full evidence</Link>}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.li>
          )
        })}
      </ol>}
      <p className="faint" style={{ fontSize: 12.5, marginTop: 16 }}>
        {run.engine} · scored {run.as_of}{isLive && ' from public news and job boards; names are extracted automatically, so check each source'}. A screening aid, not financial advice: verify MCA filings and speak to founders before investing.
      </p>
    </>
  )
}
