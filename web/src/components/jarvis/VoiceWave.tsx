import { useEffect, useRef } from 'react'
import { audio, pulseNow } from '../../lib/jarvis/audio'
import type { Phase } from '../../lib/jarvis/store'

/*
  Overlapping translucent ribbons on a 2D canvas, centred on Jarvis and wider than the sphere.
  Each ribbon is a lens shape (a curve and its softer mirror) under a Gaussian envelope that
  widens as the voice gets louder. Listening uses the microphone analyser when available;
  speaking uses the spoken answer's word boundaries; otherwise a slow state animation.
  The loop stops entirely once the waveform has settled to silence.
*/

const RIBBONS = [
  { f: 1.15, sp: 1.25, a: 1, band: 1, ph: 0 },
  { f: 1.85, sp: -1.6, a: 0.78, band: 3, ph: 1.7 },
  { f: 2.6, sp: 2.1, a: 0.6, band: 5, ph: 3.1 },
  { f: 0.8, sp: 0.9, a: 0.7, band: 0, ph: 4.4 },
  { f: 3.3, sp: -2.6, a: 0.42, band: 6, ph: 2.2 },
]

export default function VoiceWave({ phase, light, reduced, micAnalysed }: { phase: Phase; light: boolean; reduced: boolean; micAnalysed: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const st = useRef({ phase, light, micAnalysed, wake: () => {} })
  st.current.phase = phase
  st.current.light = light
  st.current.micAnalysed = micAnalysed

  useEffect(() => { st.current.wake() }, [phase, light, micAnalysed])

  useEffect(() => {
    const c = ref.current
    if (!c) return
    const ctx = c.getContext('2d')
    if (!ctx) return
    let W = 0, H = 0, dpr = 1
    const resize = () => {
      const r = c.getBoundingClientRect()
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      W = r.width; H = r.height
      c.width = Math.round(W * dpr); c.height = Math.round(H * dpr)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(c)

    let amp = 0, vel = 0, t = 0, last = performance.now(), raf = 0, running = false
    const amps = RIBBONS.map(() => 0)
    let spike = 0, spikeU = 0, nextSpike = 1.2

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const ph = st.current.phase
      const live = ph === 'listening' && st.current.micAnalysed
      const pulse = pulseNow(now)
      let target = 0
      if (ph === 'listening') target = live ? Math.min(1, audio.level * 1.25) : 0.32 + Math.sin(t * 1.7) * 0.06
      else if (ph === 'speaking') target = 0.42 + pulse * 0.62
      else if (ph === 'thinking') target = 0.1
      if (reduced) { amp = target * 0.5; vel = 0 } else {
        vel += (target - amp) * 0.12
        vel *= 0.78
        amp = Math.max(0, amp + vel)
      }
      t += dt * (reduced ? 0 : 1)

      // occasional strong peaks while a voice is active
      if (!reduced && (ph === 'speaking' || (ph === 'listening' && amp > 0.25))) {
        nextSpike -= dt
        if (nextSpike <= 0) { spike = 0.6 + Math.random() * 0.7; spikeU = (Math.random() - 0.5) * 0.9; nextSpike = 1.1 + Math.random() * 2.2 }
      }
      spike *= 0.93

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, W, H)
      const mid = H / 2
      const maxA = H * 0.46
      const light = st.current.light
      const cs = getComputedStyle(c)
      const cols = [cs.getPropertyValue('--wave-1'), cs.getPropertyValue('--wave-2'), cs.getPropertyValue('--wave-3'), cs.getPropertyValue('--wave-1'), cs.getPropertyValue('--wave-2')]
      ctx.globalCompositeOperation = light ? 'source-over' : 'lighter'
      const width = 2.2 + amp * 3.2 // envelope widens when louder
      RIBBONS.forEach((r, i) => {
        const bandVal = live ? audio.bands[r.band] : 0.55 + 0.45 * Math.sin(t * (0.7 + i * 0.23) + r.ph)
        amps[i] += (amp * r.a * (0.55 + bandVal * 0.75) - amps[i]) * 0.2
        const A = Math.min(maxA, amps[i] * maxA * 1.15)
        if (A < 0.4) return
        const top: number[] = []
        for (let x = 0; x <= W; x += 3) {
          const u = (x - W / 2) / (W / 2)
          const env = Math.exp(-u * u * (9 / width))
          const bump = 1 + spike * Math.exp(-((u - spikeU) ** 2) * 40) * (i === 0 ? 1 : 0.5)
          const y = A * env * bump * Math.sin(u * r.f * Math.PI * 2.4 + t * r.sp * 2 + r.ph)
          top.push(y)
        }
        const g = ctx.createLinearGradient(0, 0, W, 0)
        g.addColorStop(0, 'transparent')
        g.addColorStop(0.5, cols[i].trim() || '#4DE8D2')
        g.addColorStop(1, 'transparent')
        ctx.beginPath()
        top.forEach((y, k) => (k ? ctx.lineTo(k * 3, mid - y) : ctx.moveTo(0, mid - y)))
        for (let k = top.length - 1; k >= 0; k--) ctx.lineTo(k * 3, mid + top[k] * 0.38)
        ctx.closePath()
        ctx.globalAlpha = light ? 0.16 : 0.2
        ctx.fillStyle = g
        ctx.fill()
        ctx.beginPath()
        top.forEach((y, k) => (k ? ctx.lineTo(k * 3, mid - y) : ctx.moveTo(0, mid - y)))
        ctx.globalAlpha = light ? 0.7 : 0.85
        ctx.strokeStyle = g
        ctx.lineWidth = 0.8 + amps[i] * 2.4
        ctx.stroke()
      })
      ctx.globalAlpha = 1
      const settled = ph === 'idle' || ph === 'error'
      // reduced motion: one static frame per state change
      if (reduced) { running = false; return }
      if (settled && amp < 0.004 && Math.abs(vel) < 0.001) { running = false; ctx.clearRect(0, 0, W, H); return }
      raf = requestAnimationFrame(draw)
    }
    const wake = () => {
      if (running && !reduced) return
      running = true
      last = performance.now()
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(draw)
    }
    st.current.wake = wake
    const onVis = () => { if (document.hidden) { cancelAnimationFrame(raf); running = false } else wake() }
    document.addEventListener('visibilitychange', onVis)
    wake()
    return () => { cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener('visibilitychange', onVis); st.current.wake = () => {} }
  }, [reduced])

  return <canvas ref={ref} className="voice-wave" aria-hidden />
}
