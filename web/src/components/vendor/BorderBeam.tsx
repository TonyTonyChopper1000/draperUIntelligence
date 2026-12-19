// Magic UI · BorderBeam (https://github.com/magicuidesign/magicui) · MIT
// Ported from Tailwind classes to plain CSS (see vendor.css).
import { motion, type MotionStyle } from 'motion/react'

export function BorderBeam({ size = 120, duration = 8, delay = 0, colorFrom = 'var(--accent-fill)', colorTo = 'rgba(255,255,255,0.9)', borderWidth = 1.5, reverse = false }: {
  size?: number; duration?: number; delay?: number; colorFrom?: string; colorTo?: string; borderWidth?: number; reverse?: boolean
}) {
  return (
    <div className="border-beam" style={{ ['--border-beam-width' as string]: `${borderWidth}px` }} aria-hidden>
      <motion.div
        className="border-beam__dot"
        style={{ width: size, offsetPath: `rect(0 auto auto 0 round ${size}px)`, ['--color-from' as string]: colorFrom, ['--color-to' as string]: colorTo } as MotionStyle}
        initial={{ offsetDistance: '0%' }}
        animate={{ offsetDistance: reverse ? ['100%', '0%'] : ['0%', '100%'] }}
        transition={{ repeat: Infinity, ease: 'linear', duration, delay: -delay }}
      />
    </div>
  )
}
