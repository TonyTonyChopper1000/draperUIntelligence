import { AlertTriangle, Banknote, CalendarClock, ChevronDown, Mail, MessageSquareReply, Sparkles, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BRIEF, byId, OUTREACH } from '../data/startups'

type Item = {
  key: string
  group: 'attention' | 'opportunity' | 'funding' | 'meeting'
  icon: LucideIcon
  tone: 'crit' | 'accent' | 'ok' | 'link' | 'warn'
  entity?: string
  text: string
  /** graph id to focus when the item is selected */
  node?: string
  action?: { label: string; to?: string; focus?: boolean }
}

const GROUPS: { key: Item['group']; label: string }[] = [
  { key: 'attention', label: 'Requires attention' },
  { key: 'opportunity', label: 'New opportunities' },
  { key: 'funding', label: 'Funding and traction' },
  { key: 'meeting', label: 'Meetings' },
]

const strip = (text: string, name?: string) => (name && text.startsWith(name) ? text.slice(name.length).replace(/^[\s:]+/, '') : text)

/** Everything from today's brief, grouped by what it asks of you. Built only from BRIEF and OUTREACH. */
export function feedItems(): Item[] {
  const drafts = OUTREACH.filter((d) => d.state === 'draft')
  const items: Item[] = []
  for (const f of BRIEF.redFlags) {
    const s = f.id ? byId(f.id) : undefined
    items.push({ key: f.text, group: 'attention', icon: AlertTriangle, tone: 'crit', entity: s?.name ?? f.name, text: strip(f.text, s?.name), node: s ? `s:kb:${s.id}` : undefined, action: s ? { label: 'Review evidence', to: `/console/startup/${s.id}` } : undefined })
  }
  if (drafts.length) {
    items.push({ key: 'drafts', group: 'attention', icon: Mail, tone: 'accent', entity: `${drafts.length} outreach draft${drafts.length === 1 ? '' : 's'}`, text: `To ${drafts.map((d) => byId(d.startup)?.name).join(' and ')}. Nothing is sent until you approve.`, node: `o:draft:${drafts[0].id}`, action: { label: drafts.length === 1 ? 'Review draft' : 'Review drafts', to: '/console/outreach' } })
  }
  for (const r of BRIEF.replies) {
    const s = byId(r.id)
    const meeting = /meeting/i.test(r.text)
    items.push({
      key: r.text, group: meeting ? 'meeting' : 'attention', icon: meeting ? CalendarClock : MessageSquareReply, tone: meeting ? 'ok' : 'accent',
      entity: s?.name, text: r.text, node: meeting ? `m:${r.id}` : `o:${r.id}`, action: { label: 'View conversation', to: '/console/outreach' },
    })
  }
  for (const t of BRIEF.newEntries) {
    const s = byId('orbitkrishi')
    items.push({ key: t, group: 'opportunity', icon: Sparkles, tone: 'link', entity: s?.name, text: strip(t, s?.name), node: s ? `s:kb:${s.id}` : undefined, action: s ? { label: 'Investigate', focus: true } : undefined })
  }
  for (const f of BRIEF.funding) {
    const s = byId(f.id)
    items.push({ key: f.text, group: 'funding', icon: Banknote, tone: 'ok', entity: s?.name, text: strip(f.text, s?.name), node: s ? `s:kb:${s.id}` : undefined, action: s ? { label: 'View startup', to: `/console/startup/${s.id}` } : undefined })
  }
  return items
}

export default function IntelFeed({ onFocus, focused }: { onFocus: (node: string) => void; focused?: string | null }) {
  const items = feedItems()
  const [all, setAll] = useState(false)
  const LIMIT = 5
  let shown = 0

  return (
    <section className="feed" aria-labelledby="feed-title" id="intel-feed">
      <header className="feed-head">
        <h2 id="feed-title">Today</h2>
        <span className="faint">{BRIEF.date.replace(/^\w+, /, '')} · 08:00 brief · sample data</span>
      </header>
      {GROUPS.map((g) => {
        const xs = items.filter((x) => x.group === g.key)
        if (!xs.length) return null
        const visible = all ? xs : xs.filter(() => shown++ < LIMIT)
        if (!visible.length) return null
        return (
          <div key={g.key} className={`feed-group g-${g.key}`}>
            <h3>{g.label} <span className="num faint">{xs.length}</span></h3>
            <ul>
              {visible.map((x) => {
                const Icon = x.icon
                return (
                  <li key={x.key} className={`feed-item t-${x.tone} ${x.node && x.node === focused ? 'is-focused' : ''}`}>
                    <Icon className="feed-ico" aria-hidden />
                    <div className="feed-main">
                      {x.node ? (
                        <button className="feed-entity" onClick={() => onFocus(x.node!)} aria-label={`Show ${x.entity ?? 'this'} in the graph`}>{x.entity}</button>
                      ) : <b className="feed-entity">{x.entity}</b>}
                      <p>{x.text}</p>
                    </div>
                    {x.action && (x.action.to
                      ? <Link to={x.action.to} className="feed-act">{x.action.label}</Link>
                      : <button className="feed-act" onClick={() => x.node && onFocus(x.node)}>{x.action.label}</button>)}
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
      {items.length > LIMIT && (
        <button className="feed-more" onClick={() => setAll((a) => !a)} aria-expanded={all}>
          {all ? 'Show less' : `Show all ${items.length}`} <ChevronDown aria-hidden className={all ? 'is-up' : ''} />
        </button>
      )}
    </section>
  )
}
