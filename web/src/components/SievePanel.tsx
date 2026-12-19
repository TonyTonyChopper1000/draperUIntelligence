import { Pause, Play } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { FUNNEL } from '../data/plan'
import { hasWebGL, useMedia, useNearViewport, useReducedMotion } from '../lib/hooks'
import { gsap } from '../lib/smooth'
import { useTheme } from '../lib/theme'
import type { ProgressRef } from '../three/FunnelScene'

const FunnelScene = lazy(() => import('../three/FunnelScene'))

/** This week's run through the six stages, as a 3D sieve. `counts` are the actual numbers per stage. */
export default function SievePanel({ counts }: { counts: number[] }) {
  const reduced = useReducedMotion()
  const theme = useTheme()
  const small = useMedia('(max-width: 760px)')
  const host = useRef<HTMLDivElement>(null)
  const near = useNearViewport(host, '100px')
  const use3D = hasWebGL() && !reduced
  const progress = useRef<ProgressRef>({ current: 0 }).current
  const [stage, setStage] = useState(0)
  const [playing, setPlaying] = useState(!reduced)
  const countEl = useRef<HTMLSpanElement>(null)
  const shown = useRef({ v: counts[0] })

  // move the sieve and the counter to the chosen stage
  useEffect(() => {
    const d = reduced ? 0 : 1.4
    const t1 = gsap.to(progress, { current: stage, duration: d, ease: 'power3.inOut' })
    const t2 = gsap.to(shown.current, {
      v: counts[stage], duration: d, ease: 'expo.out',
      onUpdate: () => { if (countEl.current) countEl.current.textContent = Math.round(shown.current.v).toLocaleString('en-IN') },
    })
    return () => { t1.kill(); t2.kill() }
  }, [stage, counts, progress, reduced])

  // autoplay through the stages once the panel is on screen
  useEffect(() => {
    if (!playing || !near) return
    const id = setTimeout(() => {
      if (stage >= 5) setPlaying(false)
      else setStage((s) => s + 1)
    }, stage === 0 ? 1200 : 2400)
    return () => clearTimeout(id)
  }, [playing, near, stage])

  const f = FUNNEL[stage]
  return (
    <section className="panel sieve-panel" aria-label="This week's filter funnel in 3D">
      <div className="sieve-canvas" ref={host} aria-hidden>
        {use3D && near && (
          <Suspense fallback={null}>
            <FunnelScene progress={progress} lite={small} light={theme === 'light'} />
          </Suspense>
        )}
      </div>
      <div className="sieve-overlay">
        <div className="sieve-count">
          <span className="num" ref={countEl}>{counts[0].toLocaleString('en-IN')}</span>
          <span className="muted">startups {stage === 0 ? 'loaded' : 'left'} · week 51</span>
        </div>
        <AnimatePresence mode="wait">
          <motion.div key={stage} className="sieve-copy" initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}>
            <h2>{f.stage}</h2>
            <p>{f.what}.</p>
            <p className="sieve-who"><span>{f.who}</span><span className="faint">Target {f.label}</span></p>
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="sieve-controls">
        <button className="btn btn-sm" onClick={() => { if (stage >= 5 && !playing) setStage(0); setPlaying((p) => !p) }} aria-label={playing ? 'Pause' : 'Play through the stages'}>
          {playing ? <Pause /> : <Play />}
        </button>
        <div className="seg sieve-steps" role="group" aria-label="Stage">
          {FUNNEL.map((x, i) => (
            <button key={x.id} aria-pressed={i === stage} onClick={() => { setPlaying(false); setStage(i) }}>{x.stage}</button>
          ))}
        </div>
      </div>
      <p className="sieve-note faint">Dots scaled for legibility; dropped startups fall to the floor.</p>
    </section>
  )
}
