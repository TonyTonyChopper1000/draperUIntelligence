import { lazy, Suspense, type ReactNode } from 'react'

/*
  Optional slots for hosted 3D and vector assets. Spline scenes and Rive files are
  served from prod.spline.design and the Rive CDN, so they only render when a URL
  is configured (and the host is reachable). Otherwise the fallback shows.

    VITE_SPLINE_SCENE=https://prod.spline.design/<id>/scene.splinecode
    VITE_RIVE_JARVIS=/rive/jarvis.riv          (state machine: "State Machine 1")
*/

const Spline = lazy(() => import('@splinetool/react-spline'))
const RiveCanvas = lazy(() => import('./RiveCanvas'))

export const SPLINE_SCENE = import.meta.env.VITE_SPLINE_SCENE as string | undefined
export const RIVE_JARVIS = import.meta.env.VITE_RIVE_JARVIS as string | undefined

export function SplineSlot({ fallback, className }: { fallback: ReactNode; className?: string }) {
  if (!SPLINE_SCENE) return <>{fallback}</>
  return (
    <div className={className}>
      <Suspense fallback={fallback}><Spline scene={SPLINE_SCENE} /></Suspense>
    </div>
  )
}

export function RiveSlot({ fallback, size = 160 }: { fallback: ReactNode; size?: number }) {
  if (!RIVE_JARVIS) return <>{fallback}</>
  return (
    <div style={{ width: size, height: size }}>
      <Suspense fallback={fallback}><RiveCanvas src={RIVE_JARVIS} /></Suspense>
    </div>
  )
}
