import { AlertTriangle, ArrowLeft, Check, CircleHelp, MessageCircle, Send, X } from 'lucide-react'
import { animate, stagger, svg } from 'animejs'
import { useEffect, useRef, useState } from 'react'
import EntityPanel from '../../components/graph/EntityPanel'
import UniverseGraph from '../../components/graph/UniverseGraph'
import { ask } from '../../lib/jarvis/store'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Breakdown, Delta, ScoreDial, StatusTag } from '../../components/bits'
import { RED_FLAG_RULES } from '../../data/plan'
import { VERDICTS, verdictOf } from '../../data/verdicts'
const verdictCount = VERDICTS.length
import { AiVerdictPanel, ProsCons, PulseBars, ScoreSplit, VerdictTag } from '../../components/VerdictBits'
import { byId, OUTREACH, rankOf, THREADS, type Startup } from '../../data/startups'

function History({ s }: { s: Startup }) {
  const lineRef = useRef<SVGPathElement>(null)
  const dotsRef = useRef<SVGGElement>(null)
  // Anime.js: draw the score line, then pop the weekly points in sequence
  useEffect(() => {
    if (!lineRef.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const a = animate(svg.createDrawable(lineRef.current), { draw: ['0 0', '0 1'], duration: 1400, ease: 'outExpo' })
    const b = dotsRef.current ? animate(dotsRef.current.querySelectorAll('circle'), { scale: [0, 1], opacity: [0, 1], delay: stagger(70, { start: 120 }), duration: 500, ease: 'outBack' }) : null
    return () => { a.revert(); b?.revert() }
  }, [s.id])
  const W = 560, H = 160, P = 28
  const pts = s.history.map((v, i) => ({ v, i })).filter((p) => p.v > 0)
  const min = Math.floor(Math.min(...pts.map((p) => p.v)) / 10) * 10
  const max = 100
  const x = (i: number) => P + (i / (s.history.length - 1)) * (W - P * 2)
  const y = (v: number) => H - 22 - ((v - min) / (max - min)) * (H - 40)
  const line = pts.map((p, k) => `${k ? 'L' : 'M'}${x(p.i)},${y(p.v)}`).join(' ')
  const area = `${line} L${x(pts[pts.length - 1].i)},${H - 22} L${x(pts[0].i)},${H - 22} Z`
  const ticks = [min, (min + max) / 2, max]
  return (
    <svg className="history-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Weekly score for 12 weeks, latest ${s.score}`}>
      <defs>
        <linearGradient id="hg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--accent)" stopOpacity="0.28" /><stop offset="1" stopColor="var(--accent)" stopOpacity="0" /></linearGradient>
      </defs>
      {ticks.map((t) => (
        <g key={t}><line x1={P} x2={W - P} y1={y(t)} y2={y(t)} stroke="var(--line)" /><text x={P - 6} y={y(t) + 4} textAnchor="end" fontSize="10" fill="var(--faint)" fontFamily="var(--font-mono)">{t}</text></g>
      ))}
      <path d={area} fill="url(#hg)" />
      <path ref={lineRef} d={line} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" />
      <g ref={dotsRef}>{pts.map((p) => <circle key={p.i} cx={x(p.i)} cy={y(p.v)} r={p.i === s.history.length - 1 ? 4 : 2} fill={p.i === s.history.length - 1 ? 'var(--accent)' : 'var(--surface)'} stroke="var(--accent)" strokeWidth="1.5" style={{ transformBox: 'fill-box', transformOrigin: 'center' }} />)}</g>
      <text x={x(0)} y={H - 4} fontSize="10" fill="var(--faint)">Week 40</text>
      <text x={x(s.history.length - 1)} y={H - 4} fontSize="10" fill="var(--faint)" textAnchor="end">Week 51</text>
    </svg>
  )
}

const claimIcon = { supported: Check, unverified: CircleHelp, contradicted: X }
const claimTag = { supported: 'tag-ok', unverified: 'tag-warn', contradicted: 'tag-crit' }

export default function StartupView() {
  const { id = '' } = useParams()
  const s = byId(id)
  const nav = useNavigate()
  const [sel, setSel] = useState<string | null>(null)
  const [exp, setExp] = useState<string[]>([])
  useEffect(() => { setSel(null); setExp([]) }, [id])
  if (!s) return (
    <div className="empty">
      <p>No startup with the id “{id}” is in the scored set.</p>
      <Link to="/console/top10" className="btn">Back to the top 10</Link>
    </div>
  )
  const initials = (n: string) => n.replace('Dr. ', '').split(' ').map((x) => x[0]).slice(0, 2).join('')
  return (
    <>
      <Link to="/console/top10" className="btn btn-ghost btn-sm" style={{ marginBottom: 14 }}><ArrowLeft /> Top 10</Link>
      <header className="sd-head">
        <ScoreDial score={s.score} size={84} />
        <div>
          <h1>{s.name}</h1>
          <p>{s.oneLiner}</p>
          <div className="sd-meta">
            <span className="tag">#{rankOf(s.id)} this week</span>
            <Delta now={s.score} prev={s.lastWeek} />
            <span className="tag">{s.sector}</span><span className="tag">{s.city}</span><span className="tag">{s.stage}</span>
            <span className="tag">Founded {s.founded}</span><StatusTag status={s.status} /><span className="tag sample-tag">Sample data</span>
          </div>
        </div>
        <div className="page-actions">
          <Link to={`/console/jarvis?q=${encodeURIComponent(`Why is ${s.name} ranked #${rankOf(s.id)}?`)}`} className="btn"><MessageCircle /> Ask Jarvis</Link>
          <Link to="/console/outreach" className="btn btn-primary"><Send /> Draft outreach</Link>
        </div>
      </header>

      {(() => {
        const v = verdictOf(s.id)
        if (!v) return null
        return (
          <section className="panel verdict-panel" aria-label="Verdict">
            <div className="panel-head">
              <h3>Verdict <VerdictTag v={v} /></h3>
              <Link to="/console/verdicts" className="btn btn-sm btn-ghost">All verdicts</Link>
            </div>
            <div className="panel-body">
              <div className="vp-top">
                <div className="vr-score"><b className="num">{v.investability.toFixed(1)}</b><small className="muted">investability · #{v.rank} of {verdictCount}</small></div>
                <ScoreSplit v={v} />
              </div>
              <AiVerdictPanel v={v} />
              {!v.ai && v.reason && <p className="vr-reason">{v.reason}</p>}
              <ProsCons v={v} />
              <h4 className="vr-sub">Activity behind the Pulse score</h4>
              <PulseBars v={v} />
              <p style={{ marginTop: 12 }}><b>Next step:</b> {v.next_step}</p>
            </div>
          </section>
        )
      })()}

      <div className="sd-grid">
        <div className="sd-col">
          <section className="panel">
            <div className="panel-head"><h3>Analyst memo</h3></div>
            <div className="panel-body">
              <p className="memo-block">{s.memo}</p>
              <p className="memo-meta faint">
                <span className={`tag ${s.model.includes('Anthropic') ? 'tag-primary' : 'tag-warn'}`}><span className="dot" />{s.model}</span>
                Written Monday 14 Dec by W3 · every figure links to its source · verify MCA status yourself before investing
              </p>
            </div>
          </section>

          <section className="panel">
            <div className="panel-head"><h3>Relationships</h3><span className="muted" style={{ fontSize: 13 }}>From the knowledge graph · click to explore, double-click to expand</span></div>
            <div className="panel-body">
              <div className="sd-graph">
                <UniverseGraph
                  persistKey={`sd-${s.id}`}
                  label={`${s.name} and its founders, industry, location, funding, risks and outreach`}
                  hub={`s:kb:${s.id}`}
                  seed={[`s:kb:${s.id}`]}
                  expanded={[`s:kb:${s.id}`, ...exp]}
                  onToggleExpand={(x) => setExp((xs) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]))}
                  selected={sel}
                  onSelect={setSel}
                  compact
                  pad={{ top: 56, right: 12, bottom: 12, left: 12 }}
                />
              </div>
              {sel && sel !== `s:kb:${s.id}` && (
                <div className="sd-graph-detail">
                  <EntityPanel id={sel} expanded={exp.includes(sel)} onSelect={setSel} onToggleExpand={(x) => setExp((xs) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]))} onClose={() => setSel(null)} onAsk={(q) => { ask(q); nav('/console/jarvis') }} onOpenLive={(v) => nav('/console/verdicts', { state: { open: v.id } })} />
                </div>
              )}
            </div>
          </section>

          <section className="panel">
            <div className="panel-head"><h3>Score breakdown</h3><span className="muted num" style={{ fontSize: 13 }}>track length = weight · fill = percentile</span></div>
            <div className="panel-body"><Breakdown s={s} /></div>
          </section>

          <section className="panel">
            <div className="panel-head"><h3>Every post, rated</h3><span className="muted" style={{ fontSize: 13 }}>Last 12 months · Claude Haiku 5.5</span></div>
            <div className="panel-body">
              {s.posts.length === 0 ? <p className="muted">Posts for this startup are queued for the next W2 batch (daily for the top 500).</p> : (
                <ul className="posts">
                  {s.posts.map((p) => {
                    const Icon = p.claim ? claimIcon[p.claim.status] : null
                    return (
                      <li key={p.date + p.text}>
                        <div className="post-top">
                          <span className="num">{p.date}</span><span>·</span><span>{p.channel}</span><span>·</span><span>{p.author}</span>
                          <span className="tag">{p.type}</span>
                          <span className="mini-sub" aria-label={`Substance ${p.substance} of 5`}>{[1, 2, 3, 4, 5].map((n) => <i key={n} className={n <= p.substance ? 'on' : ''} />)}</span>
                          <span className="num">{p.engagement}% eng.</span>
                          {!p.original && <span className="tag tag-warn">Not original</span>}
                        </div>
                        <p>{p.text}</p>
                        {p.claim && Icon && (
                          <p className="claim"><span className={`tag ${claimTag[p.claim.status]}`}><Icon size={12} /> {p.claim.figure}: {p.claim.status}</span><span className="muted">{p.claim.source}</span></p>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </section>
        </div>

        <div className="sd-col">
          <section className="panel">
            <div className="panel-head"><h3>12-week score</h3></div>
            <div className="panel-body"><History s={s} /></div>
          </section>
          <section className="panel">
            <div className="panel-head"><h3>Signals</h3></div>
            <div className="panel-body">
              <dl className="signals">
                {s.signals.map((g) => (
                  <div key={g.label}><dt>{g.label}</dt><dd>{g.value}{g.delta && <small className={g.good ? 'good' : ''}>{g.delta}</small>}</dd></div>
                ))}
              </dl>
            </div>
          </section>
          <section className="panel">
            <div className="panel-head"><h3>Founders</h3></div>
            <div className="panel-body">
              <ul className="founders">
                {s.founders.map((f) => (
                  <li key={f.name}>
                    <span className="avatar" aria-hidden>{initials(f.name)}</span>
                    <span>{f.name} · {f.role}<small>{f.prior}</small></span>
                    <span className={`tag ${f.fullTime ? 'tag-ok' : 'tag-crit'}`}>{f.fullTime ? 'Full-time' : 'Not full-time'}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
          {(THREADS.some((t) => t.startup === s.id) || OUTREACH.some((o) => o.startup === s.id)) && (
            <section className="panel">
              <div className="panel-head"><h3>Outreach history</h3><Link to="/console/outreach" className="btn btn-sm btn-ghost">Open outreach</Link></div>
              <div className="panel-body">
                <ul className="sd-outreach">
                  {OUTREACH.filter((o) => o.startup === s.id).map((o) => (
                    <li key={o.id}><span className="tag tag-accent">Draft · needs approval</span><span>To {o.to}: {o.subject}</span></li>
                  ))}
                  {THREADS.filter((t) => t.startup === s.id).map((t) => (
                    <li key={t.sent}>
                      <span className={`tag ${t.status.startsWith('Replied') || t.status.startsWith('Meeting') ? 'tag-ok' : t.status.startsWith('Stopped') ? '' : 'tag-warn'}`}>{t.status}</span>
                      <span>{t.who} · first sent <span className="num">{t.sent}</span> · {t.followUps} / 2 follow-ups<small className="muted">{t.next}</small></span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}
          <section className="panel">
            <div className="panel-head"><h3>Red-flag checks</h3></div>
            <div className="panel-body">
              <ul className="flag-list">
                {RED_FLAG_RULES.map((r) => {
                  const hit = s.flags.some((f) => r.toLowerCase().startsWith(f.toLowerCase().slice(0, 20)))
                  return <li key={r} className={hit ? 'bad' : 'ok'}>{hit ? <AlertTriangle /> : <Check />}<span>{r}</span></li>
                })}
              </ul>
              <p className="faint" style={{ fontSize: 12.5, marginTop: 12 }}>DPIIT {s.dpiit} · CIN {s.cin}</p>
            </div>
          </section>
        </div>
      </div>
    </>
  )
}
