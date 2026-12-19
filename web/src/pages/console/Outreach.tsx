import { Lottie } from 'lottie-react'
import { RotateCcw, Send, Trash2 } from 'lucide-react'
import approved from '../../assets/lottie/approved.json'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHead } from '../../components/bits'
import { byId, OUTREACH, THREADS } from '../../data/startups'

type Draft = Omit<(typeof OUTREACH)[number], 'state'> & { state: 'draft' | 'sent' | 'discarded' }

export default function Outreach() {
  const [drafts, setDrafts] = useState<Draft[]>(() => OUTREACH.map((d) => ({ ...d })))
  const [sel, setSel] = useState(drafts[0].id)
  const d = drafts.find((x) => x.id === sel)!
  const s = byId(d.startup)!
  const update = (patch: Partial<Draft>) => setDrafts((all) => all.map((x) => (x.id === sel ? { ...x, ...patch } : x)))
  const waiting = drafts.filter((x) => x.state === 'draft').length

  return (
    <>
      <PageHead title="Outreach" sub="W4 drafts each email from the memo and sends only what you approve. W5 follows up after 4 days, at most twice, and sorts every reply." />
      <div className="outreach-grid">
        <div className="draft-list" role="list" aria-label="Drafts">
          <p className="muted" style={{ fontSize: 13 }}>{waiting ? `${waiting} waiting for approval` : 'Nothing waiting. New drafts appear when you approve a startup.'}</p>
          {drafts.map((x) => (
            <button key={x.id} role="listitem" className="draft-item" aria-current={x.id === sel} onClick={() => setSel(x.id)}>
              <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <b>{byId(x.startup)!.name}</b>
                <span className={`tag ${x.state === 'sent' ? 'tag-ok' : x.state === 'discarded' ? '' : 'tag-accent'}`}>{x.state === 'draft' ? 'Needs approval' : x.state === 'sent' ? 'Sent' : 'Discarded'}</span>
              </span>
              <small>To {x.to}</small>
              <small>{x.subject}</small>
            </button>
          ))}
        </div>

        <section className="panel draft-editor">
          <div className="panel-body">
            <AnimatePresence mode="wait">
              {d.state === 'draft' ? (
                <motion.div key={d.id + 'edit'} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <p className="muted" style={{ fontSize: 13, marginBottom: 8 }}>Built from facts in the <Link to={`/console/startup/${s.id}`}>{s.name} memo</Link>:</p>
                  <div className="basis">{d.basis.map((b) => <span key={b} className="tag">{b}</span>)}</div>
                  <div className="field"><label htmlFor="to">To</label><input id="to" className="input" value={`${d.to} <${d.email}>`} readOnly /></div>
                  <div className="field"><label htmlFor="subj">Subject</label><input id="subj" className="input" value={d.subject} onChange={(e) => update({ subject: e.target.value })} /></div>
                  <div className="field"><label htmlFor="body">Message</label><textarea id="body" className="input" value={d.body} onChange={(e) => update({ body: e.target.value })} /></div>
                  {!/stop/i.test(d.body) && <p style={{ color: 'var(--crit)', fontSize: 13, marginBottom: 12 }}>The opt-out line is missing. Add it back before sending.</p>}
                  <div className="draft-actions">
                    <button className="btn btn-primary" disabled={!/stop/i.test(d.body) || !d.subject.trim()} onClick={() => update({ state: 'sent' })}><Send /> Approve and send</button>
                    <button className="btn btn-ghost" onClick={() => update({ state: 'discarded' })}><Trash2 /> Discard</button>
                    <span className="faint" style={{ fontSize: 12.5, marginLeft: 'auto' }}>Sends from your outreach domain via Gmail · logged to outreach</span>
                  </div>
                </motion.div>
              ) : (
                <motion.div key={d.id + d.state} className="sent-state" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ ease: [0.16, 1, 0.3, 1] }}>
                  {d.state === 'sent' ? <Lottie src={approved} loop={false} autoplay className="sent-lottie" aria-label="Sent" /> : <Trash2 style={{ color: 'var(--muted)' }} />}
                  <h2 style={{ fontSize: 24 }}>{d.state === 'sent' ? `Sent to ${d.to}` : 'Draft discarded'}</h2>
                  <p className="muted">{d.state === 'sent' ? 'W5 will draft a follow-up if there is no reply in 4 days.' : 'The startup stays in your list. Jarvis will not draft again unless you ask.'}</p>
                  <button className="btn" onClick={() => update({ state: 'draft' })}><RotateCcw /> Undo</button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>
      </div>

      <section className="panel" style={{ marginTop: 20 }}>
        <div className="panel-head"><h3>Threads</h3><span className="muted" style={{ fontSize: 13 }}>W5 runs daily</span></div>
        <div className="panel-body" style={{ overflowX: 'auto' }}>
          <table className="table">
            <thead><tr><th>Startup</th><th>Founder</th><th>First sent</th><th>Follow-ups</th><th>Status</th><th>Next</th></tr></thead>
            <tbody>
              {THREADS.map((t) => (
                <tr key={t.startup}>
                  <td><Link to={`/console/startup/${t.startup}`}>{byId(t.startup)!.name}</Link></td>
                  <td>{t.who}</td>
                  <td className="num">{t.sent}</td>
                  <td className="num">{t.followUps} / 2</td>
                  <td><span className={`tag ${t.status.startsWith('Replied') || t.status.startsWith('Meeting') ? 'tag-ok' : t.status.startsWith('Stopped') ? '' : 'tag-warn'}`}>{t.status}</span></td>
                  <td className="muted">{t.next}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}
