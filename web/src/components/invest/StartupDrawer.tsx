import { ExternalLink, MessageCircle, Send, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { byId, rankOf } from '../../data/startups'
import { LiveSources, ProsCons, PulseBars, ScoreSplit, VerdictTag } from '../VerdictBits'
import type { Pick } from './data'

/** Everything known about one startup, in a side sheet. Escape or the close button dismisses it. */
export default function StartupDrawer({ pick, onClose }: { pick: Pick | null; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!pick) return
    const prev = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); prev?.focus?.() }
  }, [pick, onClose])

  const v = pick?.v
  const kb = pick?.dataset === 'kb' ? byId(pick.v.id) : undefined
  return (
    <AnimatePresence>
      {pick && v && (
        <>
          <motion.div className="drawer-scrim" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
          <motion.aside
            className="drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title" data-lenis-prevent
            initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', damping: 32, stiffness: 300 }}
          >
            <header className="drawer-head">
              <div>
                <p className="muted drawer-kicker">{pick.dataset === 'live' ? 'Live news scan' : `Knowledge base · #${rankOf(v.id)} in the weekly top 10`}</p>
                <h2 id="drawer-title">{v.name}</h2>
                <p className="muted">{[v.sector, v.city, v.stage, v.last_amount].filter(Boolean).join(' · ')}</p>
              </div>
              <button ref={closeRef} className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close details"><X /></button>
            </header>

            <div className="drawer-body">
              <div className="drawer-verdict">
                <VerdictTag v={v} />
                <div className="vr-score"><b className="num">{v.investability.toFixed(1)}</b><small className="muted">{v.fundamentals === null ? 'activity score' : 'investability'} · confidence {Math.round(v.confidence * 100)}%</small></div>
                <ScoreSplit v={v} />
              </div>
              {v.reason && <p className="vr-reason">{v.reason}</p>}

              {kb && (
                <section>
                  <h3>Analyst memo</h3>
                  <p className="memo-block">{kb.memo}</p>
                  <p className="faint" style={{ fontSize: 12.5, marginTop: 6 }}>{kb.model} · DPIIT {kb.dpiit} · CIN {kb.cin}</p>
                </section>
              )}

              <section>
                <h3>For and against</h3>
                <ProsCons v={v} />
              </section>

              <section>
                <h3>Activity behind the score</h3>
                <PulseBars v={v} />
              </section>

              {kb && (
                <>
                  <section>
                    <h3>Founders</h3>
                    <ul className="founders">
                      {kb.founders.map((f) => (
                        <li key={f.name}>
                          <span className="avatar" aria-hidden>{f.name.replace('Dr. ', '').split(' ').map((x) => x[0]).slice(0, 2).join('')}</span>
                          <span>{f.name} · {f.role}<small>{f.prior}</small></span>
                          <span className={`tag ${f.fullTime ? 'tag-ok' : 'tag-crit'}`}>{f.fullTime ? 'Full-time' : 'Not full-time'}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                  <section>
                    <h3>Signals</h3>
                    <dl className="signals">
                      {kb.signals.map((g) => <div key={g.label}><dt>{g.label}</dt><dd>{g.value}{g.delta && <small className={g.good ? 'good' : ''}>{g.delta}</small>}</dd></div>)}
                    </dl>
                  </section>
                </>
              )}

              {pick.dataset === 'live' && (
                <section>
                  <h3>Sources</h3>
                  <LiveSources v={v} />
                  <p className="faint" style={{ fontSize: 12.5, marginTop: 10 }}>Name and round were read from public headlines automatically. Check the sources before acting.</p>
                </section>
              )}

              <section>
                <h3>Next step</h3>
                <p>{v.next_step}</p>
              </section>
            </div>

            <footer className="drawer-foot">
              {kb ? (
                <>
                  <Link to={`/console/startup/${v.id}`} className="btn">Full evidence page</Link>
                  <Link to="/console/outreach" className="btn btn-primary"><Send /> Draft outreach</Link>
                </>
              ) : (
                <>
                  {v.sources?.[0] && <a href={v.sources[0].url} target="_blank" rel="noreferrer noopener" className="btn"><ExternalLink /> Read the funding news</a>}
                  <Link to={`/console/jarvis?q=${encodeURIComponent(`Tell me about ${v.name}`)}`} className="btn btn-primary"><MessageCircle /> Ask Jarvis</Link>
                </>
              )}
            </footer>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}
