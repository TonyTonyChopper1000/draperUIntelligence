import { lazy, Suspense, useState } from 'react'
import { hasWebGL, useMedia, useReducedMotion } from '../../lib/hooks'
import { useJarvis, phaseOf } from '../../lib/jarvis/store'
import { useTheme } from '../../lib/theme'
import VoiceWave from './VoiceWave'

const JarvisSphere = lazy(() => import('./JarvisSphere'))

const LABEL = { idle: 'ready', listening: 'listening', thinking: 'thinking', speaking: 'speaking', error: 'needs attention' } as const

/** Jarvis's presence: atmospheric light, the 3D sphere (or a quiet CSS fallback) and the voice ribbons. */
export default function SphereStage({ size = 340, waveWidth = 820 }: { size?: number; waveWidth?: number }) {
  const j = useJarvis()
  const phase = phaseOf(j)
  const light = useTheme() === 'light'
  const reduced = useReducedMotion()
  const coarse = useMedia('(max-width: 760px), (pointer: coarse)')
  const [gl] = useState(hasWebGL)
  const lowPower = coarse || (typeof navigator !== 'undefined' && (navigator.hardwareConcurrency ?? 8) <= 4)
  const box = Math.round(size * 1.5)

  return (
    <div className={`sphere-stage is-${phase}`} style={{ ['--sphere' as string]: `${size}px`, ['--box' as string]: `${box}px`, ['--wave-w' as string]: `${waveWidth}px` }} role="img" aria-label={`Jarvis, ${LABEL[phase]}`}>
      <div className="sphere-atmos" aria-hidden />
      <div className="sphere-wave"><VoiceWave phase={phase} light={light} reduced={reduced} micAnalysed={j.micAnalysed} /></div>
      <div className="sphere-box" aria-hidden>
        <div className="sphere-fallback" />
        {gl && (
          <Suspense fallback={null}>
            <JarvisSphere phase={phase} light={light} quality={lowPower ? 'low' : 'high'} reduced={reduced} micAnalysed={j.micAnalysed} />
          </Suspense>
        )}
      </div>
    </div>
  )
}
