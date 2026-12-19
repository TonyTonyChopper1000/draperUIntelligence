import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationLinkDatum, type SimulationNodeDatum } from 'd3-force'
import { motion } from 'motion/react'
import { useMemo, useState } from 'react'
import type { VerdictKey } from '../../data/verdicts'
import { useReducedMotion } from '../../lib/hooks'
import type { Pick } from './data'

type N = SimulationNodeDatum & { id: string; kind: 'root' | 'verdict' | 'sector' | 'startup'; label: string; r: number; verdict?: VerdictKey; pick?: Pick; depth: number }
type L = SimulationLinkDatum<N> & { kind: 'hub' | 'verdict' | 'sector' }

const VCOLOR: Record<VerdictKey, string> = { invest: 'var(--ok)', track: 'var(--accent-fill)', watch: 'var(--warn)', pass: 'var(--crit)' }
const VLABEL: Record<VerdictKey, string> = { invest: 'Invest', track: 'Track', watch: 'Watch', pass: 'Pass' }
const W = 900, H = 620

function build(picks: Pick[]) {
  const nodes: N[] = [{ id: 'root', kind: 'root', label: 'Your thesis', r: 32, depth: 0, fx: 0, fy: 0 }]
  const links: L[] = []
  const verdicts = Array.from(new Set(picks.map((p) => p.v.verdict))) as VerdictKey[]
  const order: VerdictKey[] = ['invest', 'track', 'watch', 'pass']
  verdicts.sort((a, b) => order.indexOf(a) - order.indexOf(b)).forEach((v, i, arr) => {
    const ang = -Math.PI / 2 + (i / arr.length) * Math.PI * 2
    nodes.push({ id: `v:${v}`, kind: 'verdict', label: VLABEL[v], r: 24, verdict: v, depth: 1, x: Math.cos(ang) * 170, y: Math.sin(ang) * 170 })
    links.push({ source: 'root', target: `v:${v}`, kind: 'hub' })
  })
  const sectors = Array.from(new Set(picks.map((p) => p.v.sector)))
  sectors.forEach((s) => nodes.push({ id: `s:${s}`, kind: 'sector', label: s, r: 7, depth: 3 }))
  picks.forEach((p) => {
    const id = `${p.dataset}:${p.v.id}`
    nodes.push({ id, kind: 'startup', label: p.v.name, r: 5 + (p.v.investability / 100) * 9, verdict: p.v.verdict, pick: p, depth: 2 })
    links.push({ source: id, target: `v:${p.v.verdict}`, kind: 'verdict' })
    links.push({ source: id, target: `s:${p.v.sector}`, kind: 'sector' })
  })
  const sim = forceSimulation(nodes)
    .force('link', forceLink<N, L>(links).id((d) => d.id).distance((l) => (l.kind === 'hub' ? 150 : l.kind === 'verdict' ? 62 : 90)).strength((l) => (l.kind === 'sector' ? 0.22 : 0.9)))
    .force('charge', forceManyBody<N>().strength((d) => (d.kind === 'startup' ? -55 : d.kind === 'sector' ? -90 : -260)))
    .force('collide', forceCollide<N>().radius((d) => d.r + (d.kind === 'startup' ? 6 : 14)))
    .force('x', forceX<N>(0).strength((d) => (d.kind === 'sector' ? 0.12 : 0.04)))
    .force('y', forceY<N>(0).strength((d) => (d.kind === 'sector' ? 0.16 : 0.07)))
    .stop()
  for (let i = 0; i < 360; i++) sim.tick()
  // fit into the view box
  const xs = nodes.map((n) => n.x ?? 0), ys = nodes.map((n) => n.y ?? 0)
  const minX = Math.min(...xs) - 60, maxX = Math.max(...xs) + 60, minY = Math.min(...ys) - 40, maxY = Math.max(...ys) + 40
  const k = Math.min(W / (maxX - minX), H / (maxY - minY))
  nodes.forEach((n) => { n.x = ((n.x ?? 0) - minX) * k + (W - (maxX - minX) * k) / 2; n.y = ((n.y ?? 0) - minY) * k + (H - (maxY - minY) * k) / 2 })
  return { nodes, links: links as (L & { source: N; target: N })[] }
}

export default function KnowledgeGraph({ picks, onSelect, selected, labelAll = false }: { picks: Pick[]; onSelect: (p: Pick) => void; selected?: string | null; labelAll?: boolean }) {
  const reduced = useReducedMotion()
  const { nodes, links } = useMemo(() => build(picks), [picks])
  const topIds = useMemo(() => new Set([...picks].sort((a, b) => b.v.investability - a.v.investability).slice(0, 10).map((p) => `${p.dataset}:${p.v.id}`)), [picks])
  const [hover, setHover] = useState<string | null>(null)
  const focus = hover ?? selected ?? null
  const near = useMemo(() => {
    if (!focus) return null
    const set = new Set([focus])
    links.forEach((l) => { if (l.source.id === focus) set.add(l.target.id); if (l.target.id === focus) set.add(l.source.id) })
    return set
  }, [focus, links])
  const dim = (id: string) => (near && !near.has(id) ? 0.18 : 1)

  return (
    <svg className="kg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Knowledge graph of startups by verdict and sector">
      <g>
        {links.map((l, i) => (
          <motion.line
            key={i}
            x1={l.source.x} y1={l.source.y} x2={l.target.x} y2={l.target.y}
            className={`kg-link is-${l.kind}`}
            stroke={l.kind === 'verdict' && l.source.verdict ? VCOLOR[l.source.verdict] : undefined}
            initial={reduced ? false : { pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: near ? (near.has(l.source.id) && near.has(l.target.id) ? 0.9 : 0.06) : l.kind === 'sector' ? 0.22 : 0.5 }}
            transition={{ duration: 0.7, delay: reduced ? 0 : 0.15 + l.source.depth * 0.18, ease: [0.16, 1, 0.3, 1] }}
          />
        ))}
      </g>
      {nodes.map((n) => {
        const isStartup = n.kind === 'startup'
        const live = n.pick?.dataset === 'live'
        const showLabel = !isStartup || labelAll || n.verdict === 'invest' || near?.has(n.id) || topIds.has(n.id)
        return (
          <motion.g
            key={n.id}
            className={`kg-node is-${n.kind} ${selected === n.id ? 'is-selected' : ''}`}
            initial={reduced ? false : { opacity: 0, scale: 0.3 }}
            animate={{ opacity: dim(n.id), scale: 1 }}
            transition={{ duration: 0.45, delay: reduced ? 0 : 0.1 + n.depth * 0.22 + (isStartup ? (n.pick!.v.rank % 10) * 0.025 : 0), ease: [0.16, 1, 0.3, 1] }}
            style={{ transformOrigin: `${n.x}px ${n.y}px` }}
            onMouseEnter={() => setHover(n.id)}
            onMouseLeave={() => setHover(null)}
            {...(isStartup && {
              role: 'button', tabIndex: 0,
              'aria-label': `${n.label}: ${n.pick!.v.label}, score ${n.pick!.v.investability}${live ? ', from the live news scan' : ''}`,
              onClick: () => onSelect(n.pick!),
              onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(n.pick!) } },
              onFocus: () => setHover(n.id), onBlur: () => setHover(null),
            })}
          >
            {n.kind === 'root' && <circle cx={n.x} cy={n.y} r={n.r + 10} className="kg-halo" />}
            <circle
              cx={n.x} cy={n.y} r={n.r}
              className={live ? 'is-live' : ''}
              fill={n.kind === 'root' ? 'var(--accent-fill)' : n.kind === 'verdict' ? 'var(--surface)' : n.kind === 'sector' ? 'var(--surface-3)' : VCOLOR[n.verdict!]}
              stroke={n.kind === 'verdict' ? VCOLOR[n.verdict!] : undefined}
            />
            {showLabel && (
              <text x={n.x} y={(n.y ?? 0) + (isStartup || n.kind === 'sector' ? n.r + 13 : 4)} textAnchor="middle" className={`kg-label is-${n.kind}`}>
                {n.label}
              </text>
            )}
          </motion.g>
        )
      })}
    </svg>
  )
}
