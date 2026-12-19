import { ChevronDown, Sigma } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHead } from '../../components/bits'
import { ProsCons, PulseBars, ScoreSplit, VerdictTag } from '../../components/VerdictBits'
import { PULSE, VERDICTS, type VerdictKey } from '../../data/verdicts'

const FILTERS: { key: VerdictKey | 'all'; label: string }[] = [
  { key: 'all', label: 'All' }, { key: 'invest', label: 'Invest' }, { key: 'track', label: 'Track' }, { key: 'watch', label: 'Watch' }, { key: 'pass', label: 'Pass' },
]

export default function Verdicts() {
  const [filter, setFilter] = useState<VerdictKey | 'all'>('all')
  const [open, setOpen] = useState<string | null>(VERDICTS[0]?.id ?? null)
  const [showFormula, setShowFormula] = useState(false)
  const rows = VERDICTS.filter((v) => filter === 'all' || v.verdict === filter)
  const count = (k: VerdictKey | 'all') => (k === 'all' ? VERDICTS.length : VERDICTS.filter((v) => v.verdict === k).length)
  const sample = PULSE.provenance?.toLowerCase().includes('sample')

  return (
    <>
      <PageHead
        title="Verdicts"
        sub={<>Every startup in the knowledge base, scored on its public activity (job postings, posts, code, news) and its weekly fundamentals. {sample && <b>Activity data is sample data.</b>}</>}
      >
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
                <div><dt>Verdict</dt><dd>Invest ≥ 78 · Track ≥ 68 · Watch ≥ 55 · else Pass. A founder not full-time or a contradicted figure caps it at Track; an MCA strike-off makes it Pass. Invest also needs data from at least 60% of activity sources.</dd></div>
              </dl>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      <div className="seg verdict-filter" role="group" aria-label="Filter by verdict">
        {FILTERS.map((f) => <button key={f.key} aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}>{f.label} <span className="num faint">{count(f.key)}</span></button>)}
      </div>

      <ol className="verdict-list">
        {rows.length === 0 && <li className="empty"><p>No startup has this verdict this week.</p><button className="btn" onClick={() => setFilter('all')}>Show all</button></li>}
        {rows.map((v) => {
          const isOpen = open === v.id
          return (
            <motion.li layout key={v.id} className={`verdict-row v-${v.verdict} ${isOpen ? 'is-open' : ''}`}>
              <button className="vr-head" onClick={() => setOpen(isOpen ? null : v.id)} aria-expanded={isOpen} aria-controls={`vd-${v.id}`}>
                <span className="num vr-rank">{v.rank}</span>
                <span className="vr-name"><b>{v.name}</b><small>{v.sector} · {v.city}</small></span>
                <VerdictTag v={v} />
                <span className="vr-score"><b className="num">{v.investability.toFixed(1)}</b><small className="muted">investability</small></span>
                <ScoreSplit v={v} />
                <ChevronDown className="vr-chev" aria-hidden />
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div id={`vd-${v.id}`} className="vr-body" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}>
                    <div className="vr-inner">
                      {v.reason && <p className="vr-reason">{v.reason}</p>}
                      <ProsCons v={v} />
                      <h4 className="vr-sub">Activity behind the Pulse score</h4>
                      <PulseBars v={v} />
                      <div className="vr-foot">
                        <p><b>Next step:</b> {v.next_step}</p>
                        <p className="faint">Data from {Math.round(v.confidence * 100)}% of activity sources · {v.counts.jobs} postings · {v.counts.posts} posts · {v.counts.news} news items</p>
                        <Link to={`/console/startup/${v.id}`} className="btn btn-sm">Full evidence</Link>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.li>
          )
        })}
      </ol>
      <p className="faint" style={{ fontSize: 12.5, marginTop: 16 }}>
        {PULSE.engine} · scored {PULSE.as_of}. A screening aid, not financial advice: verify MCA filings and speak to founders before investing.
      </p>
    </>
  )
}
