import { Check } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { NumberTicker } from '../vendor/NumberTicker'
import { useReducedMotion } from '../../lib/hooks'

type Step = { key: string; title: string; value: number; unit: string; note: string }

/** Jarvis's working, shown as a pipeline that lights up stage by stage. Calls onDone when the last stage lands. */
export default function InvestWorkflow({ steps, onDone }: { steps: Step[]; onDone?: () => void }) {
  const reduced = useReducedMotion()
  const [at, setAt] = useState(reduced ? steps.length : 0)
  useEffect(() => {
    if (at >= steps.length) { onDone?.(); return }
    const t = setTimeout(() => setAt((a) => a + 1), at === 0 ? 250 : 520)
    return () => clearTimeout(t)
  }, [at, steps.length, onDone])

  return (
    <ol className="iw" aria-label="How Jarvis built the shortlist">
      <span className="iw-rail" aria-hidden><motion.i initial={{ scaleX: 0 }} animate={{ scaleX: Math.max(0, at - 1) / (steps.length - 1) }} transition={{ duration: reduced ? 0 : 0.5, ease: [0.16, 1, 0.3, 1] }} /></span>
      {steps.map((s, i) => {
        const state = i < at - 1 || at >= steps.length ? 'done' : i === at - 1 ? 'now' : 'wait'
        return (
          <motion.li
            key={s.key}
            className={`iw-step is-${state}`}
            initial={reduced ? false : { opacity: 0.25, y: 8 }}
            animate={{ opacity: i < at ? 1 : 0.3, y: i < at ? 0 : 8 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          >
            <span className="iw-dot" aria-hidden>{state === 'done' ? <Check /> : <span className="num">{i + 1}</span>}</span>
            <b>{s.title}</b>
            <span className="iw-val">
              {i < at ? <NumberTicker value={s.value} /> : <span className="num">0</span>}
              <small> {s.unit}</small>
            </span>
            <small className="iw-note">{s.note}</small>
          </motion.li>
        )
      })}
    </ol>
  )
}
