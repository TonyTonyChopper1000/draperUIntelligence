// Magic UI · NumberTicker (https://github.com/magicuidesign/magicui) · MIT
// Ported from Tailwind classes to plain CSS; formats with en-IN grouping.
import { useInView, useMotionValue, useSpring } from 'motion/react'
import { useEffect, useRef, type ComponentPropsWithoutRef } from 'react'

interface NumberTickerProps extends ComponentPropsWithoutRef<'span'> {
  value: number
  startValue?: number
  delay?: number
  decimalPlaces?: number
}

const fmt = (v: number, d: number) =>
  Intl.NumberFormat('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d }).format(Number(v.toFixed(d)))

export function NumberTicker({ value, startValue = 0, delay = 0, decimalPlaces = 0, className, ...props }: NumberTickerProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const mv = useMotionValue(startValue)
  const spring = useSpring(mv, { damping: 60, stiffness: 100 })
  const inView = useInView(ref, { once: true })
  useEffect(() => {
    if (!inView) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { mv.jump(value); spring.jump(value); return }
    const t = setTimeout(() => mv.set(value), delay * 1000)
    return () => clearTimeout(t)
  }, [mv, spring, inView, delay, value])
  useEffect(() => spring.on('change', (v) => { if (ref.current) ref.current.textContent = fmt(v, decimalPlaces) }), [spring, decimalPlaces])
  return <span ref={ref} className={`number-ticker ${className ?? ''}`} {...props}>{fmt(startValue, decimalPlaces)}</span>
}
