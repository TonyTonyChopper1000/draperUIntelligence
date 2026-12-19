import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import { WEIGHTS } from '../data/plan'
import type { Startup } from '../data/startups'

export function Delta({ now, prev }: { now: number; prev: number }) {
  if (!prev) return <span className="delta is-new">New</span>
  const d = Math.round((now - prev) * 10) / 10
  const cls = d > 0.4 ? 'up' : d < -0.4 ? 'down' : 'flat'
  const Icon = cls === 'up' ? ArrowUpRight : cls === 'down' ? ArrowDownRight : Minus
  return (
    <span className={`delta is-${cls} num`} aria-label={`${d > 0 ? 'up' : d < 0 ? 'down' : 'unchanged'} ${Math.abs(d)} since last week`}>
      <Icon aria-hidden /> {d > 0 ? '+' : ''}{d.toFixed(1)}
    </span>
  )
}

/** Twelve weeks of score, onset of the latest change marked. */
export function Trend({ data, w = 96, h = 28 }: { data: number[]; w?: number; h?: number }) {
  const vals = data.filter((x) => x > 0)
  const off = data.length - vals.length
  const min = Math.min(...vals) - 2
  const max = Math.max(...vals) + 2
  const x = (i: number) => ((i + off) / (data.length - 1)) * (w - 4) + 2
  const y = (v: number) => h - 3 - ((v - min) / (max - min)) * (h - 6)
  const d = vals.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
  const last = vals.length - 1
  const up = vals[last] >= (vals[last - 1] ?? vals[last])
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="trend" role="img" aria-label={`12-week score trend, from ${vals[0]} to ${vals[last]}`}>
      <path d={d} fill="none" stroke="var(--line-2)" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
      {last > 0 && <path d={`M${x(last - 1)},${y(vals[last - 1])} L${x(last)},${y(vals[last])}`} stroke={up ? 'var(--ok)' : 'var(--crit)'} strokeWidth="2" strokeLinecap="round" />}
      <circle cx={x(last)} cy={y(vals[last])} r="2.6" fill={up ? 'var(--ok)' : 'var(--crit)'} />
    </svg>
  )
}

export function ScoreDial({ score, size = 64 }: { score: number; size?: number }) {
  const r = size / 2 - 5
  const c = 2 * Math.PI * r
  return (
    <div className="dial" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-3)" strokeWidth="4" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--accent)" strokeWidth="4" strokeLinecap="round"
          strokeDasharray={`${(score / 100) * c} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      <span className="num">{score.toFixed(1)}</span>
    </div>
  )
}

/** Weighted contribution of each category: bar length = weight × percentile. */
export function Breakdown({ s, compact = false }: { s: Startup; compact?: boolean }) {
  return (
    <div className={`breakdown ${compact ? 'is-compact' : ''}`}>
      {WEIGHTS.map((w) => {
        const pct = s.percentiles[w.key]
        const pts = (w.weight * pct) / 100
        return (
          <div className="bd-row" key={w.key} title={`${w.name}: percentile ${pct} × weight ${w.weight}% = ${pts.toFixed(1)} points`}>
            <span className="bd-name">{w.name}</span>
            <span className="bd-track" style={{ ['--w' as string]: `${w.weight * 5}%` }}>
              <i style={{ width: `${pct}%` }} />
            </span>
            {!compact && <span className="bd-pct num">p{pct}</span>}
            <span className="bd-pts num">{pts.toFixed(1)}</span>
          </div>
        )
      })}
      {s.penalties.map((p) => (
        <div className="bd-row is-pen" key={p.reason}>
          <span className="bd-name">{p.reason}</span>
          <span className="bd-track" />
          {!compact && <span className="bd-pct" />}
          <span className="bd-pts num">−{p.points.toFixed(1)}</span>
        </div>
      ))}
    </div>
  )
}

export function StatusTag({ status }: { status: Startup['status'] }) {
  const cls = status === 'Meeting' ? 'tag-ok' : status === 'Outreach' ? 'tag-accent' : status === 'Passed' ? 'tag-crit' : status === 'New' ? 'tag-primary' : ''
  return <span className={`tag ${cls}`}>{status}</span>
}

export function PageHead({ title, sub, children }: { title: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {sub && <p className="muted">{sub}</p>}
      </div>
      {children && <div className="page-actions">{children}</div>}
    </div>
  )
}
