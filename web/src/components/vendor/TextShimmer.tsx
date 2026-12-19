// Motion Primitives · TextShimmer (https://github.com/ibelick/motion-primitives) · MIT
// Ported from Tailwind classes to plain CSS (see vendor.css).
import { motion } from 'motion/react'
import { memo } from 'react'

function TextShimmerInner({ children, duration = 1.8, spread = 2, className }: { children: string; duration?: number; spread?: number; className?: string }) {
  return (
    <motion.span
      className={`text-shimmer ${className ?? ''}`}
      initial={{ backgroundPosition: '100% center' }}
      animate={{ backgroundPosition: '0% center' }}
      transition={{ repeat: Infinity, duration, ease: 'linear' }}
      style={{ ['--spread' as string]: `${children.length * spread}px` }}
    >
      {children}
    </motion.span>
  )
}
export const TextShimmer = memo(TextShimmerInner)
