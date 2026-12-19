import { useMemo, useState } from 'react'
import { PageHead } from '../../components/bits'
import { API_USAGE, MONTHLY_COSTS } from '../../data/plan'

export default function Costs() {
  const [scale, setScale] = useState(0) // 0 start .. 100 full scale
  const t = scale / 100
  const rows = useMemo(() => MONTHLY_COSTS.map((c) => {
    const lo = c.start[0] + (c.full[0] - c.start[0]) * t
    const hi = c.start[1] + (c.full[1] - c.start[1]) * t
    return { ...c, lo, hi }
  }), [t])
  const lo = rows.reduce((a, r) => a + r.lo, 0)
  const hi = rows.reduce((a, r) => a + r.hi, 0)
  const maxHi = 700
  const api = API_USAGE.reduce((a, x) => a + x.cost, 0)
  const $ = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`

  return (
    <>
      <PageHead title="Costs" sub="Estimates in US dollars, December 2026, and dependent on volume. Check each provider's current pricing before you commit." />
      <dl className="cost-top">
        <div><dt>Monthly running cost at this scale</dt><dd className="num">{$(lo)}–{$(hi)}</dd></div>
        <div><dt>Claude API at full scale</dt><dd className="num">about ${api} <small>/ month</small></dd></div>
        <div><dt>Same workload on Trinity via OpenRouter</dt><dd className="num">about $65 <small>/ month</small></dd></div>
      </dl>

      <section className="panel">
        <div className="panel-head">
          <h3>Monthly running cost</h3>
          <div className="seg" role="group" aria-label="Scale">
            <button aria-pressed={scale === 0} onClick={() => setScale(0)}>Start</button>
            <button aria-pressed={scale === 100} onClick={() => setScale(100)}>Full scale</button>
          </div>
        </div>
        <div className="panel-body">
          <div className="slider-row">
            <label htmlFor="scale">Scale: {scale === 0 ? 'start' : scale === 100 ? 'full scale' : `${scale}% of the way to full scale`}</label>
            <input id="scale" type="range" min={0} max={100} value={scale} onChange={(e) => setScale(+e.target.value)} />
            <span />
          </div>
          {rows.map((r) => (
            <div key={r.item} className="slider-row" title={r.note}>
              <span>{r.item}<small className="muted" style={{ display: 'block', fontSize: 12 }}>{r.note}</small></span>
              <span className="range-bar" aria-hidden><i style={{ left: `${(r.lo / maxHi) * 100}%`, width: `max(4px, ${((r.hi - r.lo) / maxHi) * 100}%)` }} /></span>
              <span className="num" style={{ textAlign: 'right' }}>{'quote' in r && r.quote && t > 0.5 ? 'Quote' : Math.round(r.lo) === Math.round(r.hi) ? $(r.lo) : `${$(r.lo)}–${$(r.hi)}`}</span>
            </div>
          ))}
          <div className="slider-row" style={{ fontWeight: 600, borderTop: '1px solid var(--line)', marginTop: 6 }}>
            <span>Total</span><span /><span className="num" style={{ textAlign: 'right' }}>{$(lo)}–{$(hi)}</span>
          </div>
          <p className="faint" style={{ fontSize: 12.5 }}>Plus any paid startup database. The plan rounds these to about $125–250 to start and $600–1,200 at full scale.</p>
        </div>
      </section>

      <div className="two-col" style={{ marginTop: 20 }}>
        <section className="panel">
          <div className="panel-head"><h3>Claude API usage behind the estimate</h3></div>
          <div className="panel-body" style={{ overflowX: 'auto' }}>
            <table className="table">
              <thead><tr><th>Job</th><th>Model and mode</th><th>Volume (in / out)</th><th style={{ textAlign: 'right' }}>Est.</th></tr></thead>
              <tbody>
                {API_USAGE.map((u) => <tr key={u.job}><td>{u.job}</td><td className="muted">{u.model}</td><td className="num" style={{ fontSize: 12.5 }}>{u.volume}</td><td className="num" style={{ textAlign: 'right' }}>${u.cost}</td></tr>)}
                <tr><td colSpan={3}><b>Total</b></td><td className="num" style={{ textAlign: 'right' }}><b>about ${api}</b></td></tr>
              </tbody>
            </table>
          </div>
        </section>
        <section className="panel">
          <div className="panel-head"><h3>One-time costs</h3></div>
          <div className="panel-body">
            <table className="table">
              <tbody>
                <tr><td>Rate the last 12 months of posts for the first 4,000 startups</td><td className="num">about $70</td></tr>
                <tr><td>Outreach domain, plus SPF, DKIM and DMARC setup</td><td className="num">$10–15 / yr</td></tr>
                <tr><td>Optional later: self-hosted, fine-tuned Trinity</td><td className="num">$500–1,500 / run</td></tr>
                <tr><td>Optional later: hosting Trinity yourself, 24/7</td><td className="num">$12,000–20,000 / mo</td></tr>
              </tbody>
            </table>
            <p className="faint" style={{ fontSize: 12.5, marginTop: 10 }}>GPU figures are rough market rates for 8 rented 80 GB GPUs, not quotes.</p>
          </div>
        </section>
      </div>
    </>
  )
}
