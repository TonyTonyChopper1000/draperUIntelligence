import { ArrowUpRight, ChevronRight, MessageCircle, Send, Shrink, Waypoints, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Delta } from '../bits'
import { VerdictTag } from '../VerdictBits'
import { byId, rankOf } from '../../data/startups'
import { LIVE, verdictOf, type Verdict } from '../../data/verdicts'
import { edgesOf, KIND_ONE, nodeOf, other } from '../../lib/universe'
import { KIND_ICON } from './icons'

/** What the graph knows about one entity: identity, the evidence behind it, every relationship and its source. */
export default function EntityPanel({ id, expanded, onSelect, onToggleExpand, onClose, onAsk, onOpenLive }: {
  id: string
  expanded: boolean
  onSelect: (id: string) => void
  onToggleExpand: (id: string) => void
  onClose: () => void
  onAsk: (q: string) => void
  onOpenLive: (v: Verdict) => void
}) {
  const n = nodeOf(id)
  if (!n) return null
  const Icon = KIND_ICON[n.kind]
  const rels = edgesOf(id)
  const s = n.kind === 'startup' && n.dataset === 'kb' ? byId(n.ref!) : undefined
  const v = n.kind === 'startup' ? (n.dataset === 'kb' ? verdictOf(n.ref!) : LIVE.verdicts.find((x) => x.id === n.ref)) : undefined
  const groups = Array.from(new Set(rels.map((e) => e.rel)))

  return (
    <article className="entity" aria-labelledby="entity-title">
      <header className="entity-head">
        <h2 id="entity-title">{n.label}</h2>
        <button className="icon-btn" onClick={onClose} aria-label="Close details"><X /></button>
      </header>
      <p className={`entity-kind t-${n.tone}`}><Icon aria-hidden />{KIND_ONE[n.kind]}{n.sub && <span>{n.sub}</span>}{n.dataset && <em>{n.dataset === 'live' ? 'Live news scan' : 'Sample data'}</em>}</p>

      {n.kind === 'startup' && (
        <div className="entity-score">
          <div>
            <b className="num">{n.score?.toFixed(1)}</b>
            <small>{n.dataset === 'kb' ? `score · #${rankOf(n.ref!)} this week` : v?.fundamentals === null ? 'activity score' : 'investability'}</small>
          </div>
          {s && <Delta now={s.score} prev={s.lastWeek} />}
          {v && <VerdictTag v={v} />}
        </div>
      )}

      {s && <p className="entity-memo">{s.memo}</p>}
      {!s && v?.ai && <p className="entity-memo">{v.ai.headline}</p>}
      {!s && v && !v.ai && v.next_step && <p className="entity-memo">{v.next_step}</p>}

      {s && s.signals.length > 0 && (
        <dl className="entity-signals">
          {s.signals.slice(0, 4).map((g) => <div key={g.label}><dt>{g.label}</dt><dd>{g.value}{g.delta && <small className={g.good ? 'good' : ''}>{g.delta}</small>}</dd></div>)}
        </dl>
      )}

      <section className="entity-rels" aria-label="Relationships">
        <h3>Connections <span className="num faint">{rels.length}</span></h3>
        {groups.map((g) => (
          <div key={g} className="rel-group">
            <h4>{g}</h4>
            <ul>
              {rels.filter((e) => e.rel === g).slice(0, 8).map((e) => {
                const o = nodeOf(other(e, id))!
                const OIcon = KIND_ICON[o.kind]
                return (
                  <li key={e.id}>
                    <button onClick={() => onSelect(o.id)} className={`rel t-${o.tone}`}>
                      <OIcon aria-hidden />
                      <span><b>{o.label}</b>{(o.sub || e.note) && <small>{[o.sub, e.note].filter(Boolean).join(' · ')}</small>}</span>
                      <ChevronRight aria-hidden className="rel-go" />
                    </button>
                  </li>
                )
              })}
              {rels.filter((e) => e.rel === g).length > 8 && <li className="faint rel-more">+{rels.filter((e) => e.rel === g).length - 8} more · expand to see them in the graph</li>}
            </ul>
          </div>
        ))}
        {!rels.length && <p className="faint">No recorded relationships.</p>}
      </section>

      {n.url && <p><a className="ext" href={n.url} target="_blank" rel="noreferrer noopener">Read the article <ArrowUpRight aria-hidden /></a></p>}

      <div className="entity-actions">
        {n.kind === 'startup' && n.dataset === 'kb' && <Link to={`/console/startup/${n.ref}`} className="btn btn-primary btn-sm">View startup</Link>}
        {n.kind === 'startup' && n.dataset === 'live' && v && <button className="btn btn-primary btn-sm" onClick={() => onOpenLive(v)}>Review evidence</button>}
        {rels.length > 0 && (
          <button className="btn btn-sm" onClick={() => onToggleExpand(id)} aria-pressed={expanded}>
            {expanded ? <><Shrink /> Collapse</> : <><Waypoints /> Expand connections</>}
          </button>
        )}
        {n.kind === 'startup' && <button className="btn btn-sm btn-ghost" onClick={() => onAsk(`Tell me about ${n.label}`)}><MessageCircle /> Ask Jarvis</button>}
        {n.kind === 'startup' && n.dataset === 'kb' && <Link to="/console/outreach" className="btn btn-sm btn-ghost"><Send /> Outreach</Link>}
      </div>
    </article>
  )
}
