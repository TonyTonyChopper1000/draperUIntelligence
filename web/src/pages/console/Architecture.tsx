import { lazy, Suspense, useRef, useState } from 'react'
import { PageHead } from '../../components/bits'
import { LAYERS } from '../../data/plan'
import { useGateway } from '../../lib/gateway'
import { useTheme } from '../../lib/theme'
import { hasWebGL, useMedia, useNearViewport, useReducedMotion } from '../../lib/hooks'

const ArchitectureScene = lazy(() => import('../../three/ArchitectureScene'))

export default function Architecture() {
  const [sel, setSel] = useState(3)
  const gw = useGateway()
  const theme = useTheme()
  const reduced = useReducedMotion()
  const small = useMedia('(max-width: 760px)')
  const host = useRef<HTMLDivElement>(null)
  const near = useNearViewport(host)
  const use3D = hasWebGL() && !reduced
  const L = LAYERS[sel]

  return (
    <>
      <PageHead title="Architecture" sub="Data flows down through seven layers. Every AI call goes through the LLM gateway in layer 4, which is where the switch to backup models happens." />
      <div className="arch">
        <div className="arch-canvas" ref={host}>
          {use3D ? (
            near && (
              <Suspense fallback={null}>
                <ArchitectureScene selected={sel} onSelect={setSel} active={gw.active} health={gw.health} lite={small} light={theme === 'light'} />
              </Suspense>
            )
          ) : (
            <div className="arch-flat panel-body">
              {LAYERS.map((l, i) => (
                <button key={l.n} className="draft-item" aria-current={i === sel} onClick={() => setSel(i)}><b>{l.n} · {l.name}</b><small>{l.parts.map((p) => p[0]).join(' · ')}</small></button>
              ))}
            </div>
          )}
          {use3D && <p className="arch-hint">Drag to orbit · click a layer · the three chips in layer 4 follow the live gateway state</p>}
        </div>

        <aside className="panel">
          <div className="panel-body">
            <ul className="layer-list" aria-label="Layers">
              {LAYERS.map((l, i) => (
                <li key={l.n}><button aria-pressed={i === sel} onClick={() => setSel(i)}><span className="num">{l.n}</span>{l.name}</button></li>
              ))}
            </ul>
            <div className="layer-detail">
              <h3 style={{ fontSize: 20 }}>{L.name}{'sub' in L && L.sub ? <span className="muted" style={{ fontSize: 14, fontWeight: 400 }}> · {L.sub}</span> : null}</h3>
              <ul>
                {L.parts.map(([a, b]) => <li key={a}>{a}<small>{b}</small></li>)}
              </ul>
            </div>
          </div>
        </aside>
      </div>
    </>
  )
}
