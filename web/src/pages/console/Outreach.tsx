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

  const GROUPS = [
    { key: 'draft', label: 'Needs approval' },
    { key: 'sent', label: 'Sent' },
    { key: 'discarded', label: 'Discarded' },
  ] as const
  const THREAD_GROUPS = [
    { label: 'Replies', test: (st: string) => st.startsWith('Replied') },
    { label: 'Meetings', test: (st: string) => st.startsWith('Meeting') },
    { label: 'Awaiting reply', test: (st: string) => st.startsWith('No reply') },
    { label: 'Stopped', test: (st: string) => st.startsWith('Stopped') },
  ]

  return (
    <>
      <PageHead title="Outreach" sub={<>W4 drafts each email from the memo and sends only what you approve. W5 follows up after 4 days, at most twice, and sorts every reply. <span className="faint">Sample data.</span></>} />
      <div className="mail">
        <nav className="mail-list" aria-label="Drafts">
          {GROUPS.map((g) => {
            const xs = drafts.filter((x) => x.state === g.key)
            if (!xs.length && g.key !== 'draft') return null
            return (
              <div key={g.key} className="mail-group">
                <h2>{g.label} <span className="num faint">{xs.length}</span></h2>
                {g.key === 'draft' && !xs.length && <p className="muted mail-empty">Nothing waiting. New drafts appear when you approve a startup.</p>}
                {xs.map((x) => (
                  <button key={x.id} className="mail-item" aria-current={x.id === sel} onClick={() => setSel(x.id)}>
                    <span className="mail-from"><b>{byId(x.startup)!.name}</b>{x.state === 'draft' && <span className="mail-dot" aria-label="needs approval" />}</span>
                    <span className="mail-subj">{x.subject}</span>
                    <small>To {x.to}</small>
                  </button>
                ))}
              </div>
            )
          })}
          <p className="faint mail-count">{waiting ? `${waiting} waiting for approval` : 'Nothing waiting for approval'}</p>
        </nav>

        <section className="mail-read" aria-label="Selected draft">
          <AnimatePresence mode="wait">
            {d.state === 'draft' ? (
              <motion.div key={d.id + 'edit'} className="draft-editor" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
                <p className="muted mail-basis-lede">Built from facts in the <Link to={`/console/startup/${s.id}`}>{s.name} memo</Link>:</p>
                <div className="basis">{d.basis.map((b) => <span key={b} className="tag">{b}</span>)}</div>
                <div className="field"><label htmlFor="to">To</label><input id="to" className="input" value={`${d.to} <${d.email}>`} readOnly /></div>
                <div className="field"><label htmlFor="subj">Subject</label><input id="subj" className="input" value={d.subject} onChange={(e) => update({ subject: e.target.value })} /></div>
                <div className="field"><label htmlFor="body">Message</label><textarea id="body" className="input" value={d.body} onChange={(e) => update({ body: e.target.value })} /></div>
                {!/stop/i.test(d.body) && <p className="mail-warn" role="alert">The opt-out line is missing. Add it back before sending.</p>}
                <div className="draft-actions">
                  <button className="btn btn-primary" disabled={!/stop/i.test(d.body) || !d.subject.trim()} onClick={() => update({ state: 'sent' })}><Send /> Approve and send</button>
                  <button className="btn btn-ghost" onClick={() => update({ state: 'discarded' })}><Trash2 /> Discard</button>
                  <span className="faint mail-via">Sends from your outreach domain via Gmail · logged to outreach</span>
                </div>
              </motion.div>
            ) : (
              <motion.div key={d.id + d.state} className="sent-state" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ ease: [0.16, 1, 0.3, 1] }}>
                {d.state === 'sent' ? <Lottie src={approved} loop={false} autoplay className="sent-lottie" aria-label="Sent" /> : <Trash2 style={{ color: 'var(--muted)' }} />}
                <h2>{d.state === 'sent' ? `Sent to ${d.to}` : 'Draft discarded'}</h2>
                <p className="muted">{d.state === 'sent' ? 'W5 will draft a follow-up if there is no reply in 4 days.' : 'The startup stays in your list. Jarvis will not draft again unless you ask.'}</p>
                <button className="btn" onClick={() => update({ state: 'draft' })}><RotateCcw /> Undo</button>
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      </div>

      <section className="threads" aria-labelledby="threads-title">
        <div className="sec-head"><h2 id="threads-title">Conversations</h2><span className="muted">W5 runs daily</span></div>
        <div className="thread-groups">
          {THREAD_GROUPS.map((g) => {
            const xs = THREADS.filter((t) => g.test(t.status))
            if (!xs.length) return null
            return (
              <div key={g.label} className="thread-group">
                <h3>{g.label} <span className="num faint">{xs.length}</span></h3>
                <ul>
                  {xs.map((t) => (
                    <li key={t.startup}>
                      <Link to={`/console/startup/${t.startup}`} className="thread-name">{byId(t.startup)!.name}</Link>
                      <span className="thread-who">{t.who}</span>
                      <span className={`tag ${t.status.startsWith('Replied') || t.status.startsWith('Meeting') ? 'tag-ok' : t.status.startsWith('Stopped') ? '' : 'tag-warn'}`}>{t.status}</span>
                      <span className="thread-next">{t.next}</span>
                      <span className="num faint thread-meta">sent {t.sent} · {t.followUps} / 2 follow-ups</span>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      </section>
    </>
  )
}
