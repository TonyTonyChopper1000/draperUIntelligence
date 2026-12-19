import { Check, CircleHelp, Minus, Sparkles, TriangleAlert } from 'lucide-react'
import { VERDICT_TAG, type Verdict } from '../data/verdicts'

export function VerdictTag({ v }: { v: Verdict }) {
  return <span className={`tag ${VERDICT_TAG[v.verdict]}`}><span className="dot" />{v.label}</span>
}

export function ProsCons({ v }: { v: Verdict }) {
  return (
    <div className="pros-cons">
      <div>
        <h4>For</h4>
        <ul>{v.pros.map((p) => <li key={p}><Check aria-hidden />{p}</li>)}</ul>
      </div>
      <div>
        <h4>Against</h4>
        <ul>{v.cons.map((c) => <li key={c} className="con"><Minus aria-hidden />{c}</li>)}</ul>
      </div>
    </div>
  )
}

export function PulseBars({ v }: { v: Verdict }) {
  return (
    <div className="pulse-bars">
      {v.components.map((c) => (
        <div className="pb-row" key={c.key}>
          <span className="pb-name">{c.name}</span>
          <span className="pb-track"><i style={{ width: `${c.has_data ? c.score : 0}%` }} /></span>
          <span className="num pb-val">{c.has_data ? Math.round(c.score) : '—'}</span>
          <span className="pb-ev muted">{c.evidence.slice(0, 2).join(' · ')}</span>
        </div>
      ))}
      <p className="pb-mult muted">
        <span>Claim integrity <b className="num">×{v.integrity.toFixed(2)}</b> · {v.integrity_evidence[0]}</span>
        <span>Freshness <b className="num">×{v.freshness.toFixed(2)}</b>{v.quiet_days !== null && (v.quiet_days === 0 ? ' · active today' : ` · last activity ${v.quiet_days} day${v.quiet_days === 1 ? '' : 's'} ago`)}</span>
      </p>
    </div>
  )
}

export function ScoreSplit({ v }: { v: Verdict }) {
  return (
    <div className="score-split" aria-label={`Investability ${v.investability}: fundamentals ${v.fundamentals ?? 'not scored'}, pulse ${v.pulse}`}>
      {v.fundamentals === null
        ? <div><span className="muted">Fundamentals</span><b className="num">—</b><span className="ss-empty faint">not scored yet</span></div>
        : <div><span className="muted">Fundamentals</span><b className="num">{v.fundamentals.toFixed(1)}</b><span className="ss-bar"><i style={{ width: `${v.fundamentals}%` }} /></span></div>}
      <div><span className="muted">Pulse</span><b className="num">{v.pulse.toFixed(1)}</b><span className="ss-bar pulse"><i style={{ width: `${v.pulse}%` }} /></span></div>
    </div>
  )
}

export function LiveSources({ v }: { v: Verdict }) {
  const coverage = (v.news_sample ?? []).filter((n) => !(v.sources ?? []).some((s) => s.title === n.title))
  return (
    <div className="live-sources">
      <div>
        <h4>Why it is on the list</h4>
        <ul>
          {(v.sources ?? []).map((s) => (
            <li key={s.url}><span className="num faint">{s.date}</span><a href={s.url} target="_blank" rel="noreferrer noopener">{s.title}</a></li>
          ))}
        </ul>
      </div>
      {coverage.length > 0 && (
        <div>
          <h4>Recent coverage</h4>
          <ul>
            {coverage.map((n) => (
              <li key={n.url}><span className="num faint">{n.date}</span><a href={n.url} target="_blank" rel="noreferrer noopener">{n.title}</a></li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

export function FundamentalsBars({ v }: { v: Verdict }) {
  if (!v.fundamentals_detail) return null
  const articles = v.articles ?? []
  return (
    <div className="fund-bars">
      {v.fundamentals_detail.map((c) => (
        <div className={`fb-row ${c.percentile === null ? 'is-empty' : ''}`} key={c.key}>
          <span className="fb-name">{c.name}<small className="faint num"> {c.weight}%</small></span>
          <span className="pb-track"><i style={{ width: `${c.percentile ?? 0}%` }} /></span>
          <span className="num pb-val">{c.percentile ?? '—'}</span>
          <span className="fb-ev">
            {c.percentile === null
              ? <span className="faint">{c.key === 'legal' ? 'Not scored: needs MCA status, filings and DPIIT recognition' : c.key === 'market' ? 'Not scored: no public market-size source per startup' : c.key === 'social' ? 'Not scored: needs LinkedIn or X post data' : 'Not scored: nothing found in public articles'}</span>
              : <>{c.evidence}{c.quote && <q className="fb-quote">{c.quote}</q>}</>}
          </span>
        </div>
      ))}
      <p className="pb-mult muted">
        <span>Scored from {articles.length ? `${articles.length} Inc42 article${articles.length === 1 ? '' : 's'}` : 'funding headlines only'} · coverage <b className="num">{Math.round((v.fundamentals_coverage ?? 0) * 100)}%</b></span>
        <span>Thin evidence is pulled toward 50 until coverage reaches 60%</span>
      </p>
    </div>
  )
}

const VNAME = { invest: 'Invest', track: 'Track', watch: 'Watch', pass: 'Pass' } as const

/** Claude's verdict on the evidence, or a clear note that the formula's verdict is showing until the AI step runs. */
export function AiVerdictPanel({ v }: { v: Verdict }) {
  const ai = v.ai
  if (!ai) {
    return (
      <div className="ai-panel is-pending">
        <p className="ai-head"><Sparkles aria-hidden /> <b>AI verdict pending</b></p>
        <p className="muted">This is the formula's verdict. Claude Opus 5.5 writes the final call, its reasoning and the questions to ask the founders when the engine's AI step runs (<code>python -m pulse ai</code>).</p>
      </div>
    )
  }
  return (
    <div className="ai-panel">
      <p className="ai-head">
        <Sparkles aria-hidden /> <b>Jarvis verdict</b>
        <span className="faint">{ai.model} · confidence {ai.confidence} · {ai.generated_at.slice(0, 10)}</span>
      </p>
      <p className="ai-headline">{ai.headline}</p>
      <p className="ai-thesis">{ai.thesis}</p>
      {ai.clamped && (
        <p className="ai-clamp"><TriangleAlert aria-hidden /> Claude proposed <b>{VNAME[ai.proposed]}</b>; held at <b>{VNAME[ai.verdict]}</b> because {ai.max_allowed_because.join('; ')}.</p>
      )}
      <div className="ai-cols">
        <div>
          <h4>Why</h4>
          <ul>{ai.reasons_for.map((r) => <li key={r.point}><Check aria-hidden /><span>{r.point}<q>{r.evidence}</q></span></li>)}</ul>
        </div>
        <div>
          <h4>Risks</h4>
          <ul>{ai.risks.map((r) => <li key={r.point} className="con"><Minus aria-hidden /><span>{r.point}<q>{r.evidence}</q></span></li>)}</ul>
        </div>
      </div>
      {ai.questions_for_founders.length > 0 && (
        <div className="ai-qs">
          <h4>Ask the founders</h4>
          <ol>{ai.questions_for_founders.map((q) => <li key={q}>{q}</li>)}</ol>
        </div>
      )}
      {ai.missing_data.length > 0 && (
        <p className="ai-missing muted"><CircleHelp aria-hidden /> Missing: {ai.missing_data.join(' · ')}</p>
      )}
    </div>
  )
}
