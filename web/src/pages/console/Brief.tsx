import { AlertTriangle, ArrowRight, Banknote, MessageSquareReply, Pause, Play, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Delta, PageHead } from '../../components/bits'
import { SplineSlot } from '../../components/MediaSlots'
import VoiceOrb from '../../components/VoiceOrb'
import Aurora from '../../components/vendor/Aurora'
import { BorderBeam } from '../../components/vendor/BorderBeam'
import { NumberTicker } from '../../components/vendor/NumberTicker'
import SpotlightCard from '../../components/vendor/SpotlightCard'
import { useReducedMotion } from '../../lib/hooks'
import { useTheme } from '../../lib/theme'
import { BRIEF, STARTUPS } from '../../data/startups'

function briefScript() {
  const parts = [
    `Good morning. Here is your brief for ${BRIEF.date}.`,
    ...BRIEF.newEntries.map((x) => `New entry. ${x}`),
    ...BRIEF.funding.map((x) => x.text),
    ...BRIEF.redFlags.map((x) => `Red flag. ${x.text}`),
    ...BRIEF.replies.map((x) => x.text),
    `The top of the list is ${STARTUPS[0].name}, at ${STARTUPS[0].score}.`,
  ]
  return parts.join(' ')
}

export default function Brief() {
  const theme = useTheme()
  const reduced = useReducedMotion()
  const [speaking, setSpeaking] = useState(false)
  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window

  useEffect(() => () => { if (canSpeak) window.speechSynthesis.cancel() }, [canSpeak])

  const toggle = () => {
    if (!canSpeak) return
    if (speaking) { window.speechSynthesis.cancel(); setSpeaking(false); return }
    const u = new SpeechSynthesisUtterance(briefScript())
    u.lang = 'en-IN'
    u.rate = 1.02
    u.onend = () => setSpeaking(false)
    u.onerror = () => setSpeaking(false)
    window.speechSynthesis.speak(u)
    setSpeaking(true)
  }

  return (
    <>
      <PageHead title="Morning brief" sub={`${BRIEF.date} · sent to Telegram at 08:00`} />

      <section className="brief-hero">
        <div className="brief-aurora" aria-hidden>
          <Aurora
            colorStops={theme === 'light' ? ['#bfe6ff', '#87cefa', '#d9f1ff'] : ['#1d4f7a', '#87cefa', '#2a6d9e']}
            amplitude={0.9} blend={0.6} speed={0.6} lightMode={theme === 'light'} paused={reduced} opacity={theme === 'light' ? 0.55 : 0.6}
          />
        </div>
        <BorderBeam size={160} duration={10} />
        <SplineSlot className="brief-spline" fallback={<VoiceOrb level={speaking ? 1 : 0.12} size={132} label="Jarvis" />} />
        <div className="brief-hero-copy">
          <h2>One new entry, two funding events, a red flag and two replies waiting.</h2>
          <p>{BRIEF.stats.changed} of the top 500 changed since yesterday. Nothing has been sent on your behalf; two drafts wait for approval.</p>
          <div className="cta-row">
            <button className="btn btn-primary" onClick={toggle} disabled={!canSpeak} aria-pressed={speaking}>
              {speaking ? <><Pause /> Stop</> : <><Play /> Listen to the brief</>}
            </button>
            <Link to="/console/outreach" className="btn">Review 2 drafts <ArrowRight /></Link>
          </div>
          {!canSpeak && <p className="faint" style={{ fontSize: 12.5 }}>Your browser has no speech output. The Telegram brief includes an audio version.</p>}
        </div>
      </section>

      <dl className="brief-stats">
        {[
          ['Startups tracked', BRIEF.stats.tracked], ['Posts rated this week', BRIEF.stats.rated],
          ['Top 500 changes', BRIEF.stats.changed], ['Instant alerts', BRIEF.stats.alerts],
        ].map(([label, v], i) => (
          <SpotlightCard
            key={label as string}
            theme={theme}
            spotlightColor={theme === 'light' ? 'rgba(56, 160, 220, 0.35)' : 'rgba(135, 206, 250, 0.3)'}
            className="stat-card"
            style={{ ['--spotlight-card-surface' as string]: 'var(--surface)', ['--spotlight-card-border' as string]: 'var(--line)', ['--spotlight-card-shadow' as string]: 'var(--shadow-1)' }}
          >
            <dt>{label}</dt>
            <dd className="num"><NumberTicker value={v as number} delay={i * 0.08} /></dd>
          </SpotlightCard>
        ))}
      </dl>

      <div className="brief-grid">
        <section className="panel">
          <div className="panel-head"><h3>What changed</h3></div>
          <div className="panel-body">
            <ul className="feed">
              {BRIEF.newEntries.map((t) => (
                <li key={t}><Sparkles className="k-new" aria-label="New entry" /><span>{t}</span><Link to="/console/startup/orbitkrishi" className="btn btn-sm btn-ghost">Open</Link></li>
              ))}
              {BRIEF.funding.map((f) => (
                <li key={f.text}><Banknote className="k-fund" aria-label="Funding" /><span>{f.text}</span><Link to={`/console/startup/${f.id}`} className="btn btn-sm btn-ghost">Open</Link></li>
              ))}
              {BRIEF.redFlags.map((f) => (
                <li key={f.text}><AlertTriangle className="k-flag" aria-label="Red flag" /><span>{f.name && <b>{f.name}: </b>}{f.text}</span>{f.id ? <Link to={`/console/startup/${f.id}`} className="btn btn-sm btn-ghost">Open</Link> : <span />}</li>
              ))}
              {BRIEF.replies.map((f) => (
                <li key={f.text}><MessageSquareReply className="k-reply" aria-label="Reply" /><span>{f.text}</span><Link to="/console/outreach" className="btn btn-sm btn-ghost">Thread</Link></li>
              ))}
            </ul>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head"><h3>This week's top 10</h3><Link to="/console/top10" className="btn btn-sm btn-ghost">All <ArrowRight /></Link></div>
          <div className="panel-body">
            <ol className="mini-top">
              {STARTUPS.map((s, i) => (
                <li key={s.id}>
                  <Link to={`/console/startup/${s.id}`}>
                    <span className="rank num">{i + 1}</span>
                    <span className="mt-name">{s.name}<small>{s.sector} · {s.city}</small></span>
                    <Delta now={s.score} prev={s.lastWeek} />
                    <span className="num">{s.score.toFixed(1)}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </div>
    </>
  )
}
