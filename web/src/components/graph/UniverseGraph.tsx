import { Expand, List, Minus, Plus, RotateCcw, Search, SlidersHorizontal } from 'lucide-react'
import { KIND_ICON } from './icons'
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useReducedMotion } from '../../lib/hooks'
import { edgesOf, KIND_LABEL, KIND_ONE, nodeOf, other, U, type Kind, type UEdge } from '../../lib/universe'
import { place, placeLabels, type P } from './layout'

const KIND_ORDER: Kind[] = ['startup', 'risk', 'funding', 'investor', 'meeting', 'outreach', 'founder', 'sector', 'city', 'news']
const EXPAND_LIMIT = 14

type View = { x: number; y: number; k: number }
const memory = new Map<string, { cache: Map<string, P>; view: View | null; list: boolean }>()

export type GraphProps = {
  persistKey: string
  seed: string[]
  selected: string | null
  onSelect: (id: string | null) => void
  expanded: string[]
  onToggleExpand: (id: string) => void
  /** ids the latest Jarvis answer was built from */
  highlight?: string[]
  highlightSeq?: number
  /** edge label from the core to seed startups, e.g. "In today's brief" */
  coreEdge?: string
  hub?: string
  center?: (size: number) => ReactNode
  /** space kept clear for overlays, in px */
  pad?: { top: number; right: number; bottom: number; left: number }
  compact?: boolean
  label: string
  onReset?: () => void
}

/** Secondary labels are shortened in the graph; the panel and the node's accessible name carry the full text. */
const shortLabel = (id: string) => {
  const n = nodeOf(id)!
  return n.kind !== 'startup' && n.label.length > 26 ? `${n.label.slice(0, 25).trimEnd()}…` : n.label
}

const radiusOf = (id: string) => {
  const n = nodeOf(id)
  if (!n) return 10
  return n.kind === 'startup' ? 8 + ((n.score ?? 50) / 100) * 8 : 11
}

function shape(kind: Kind, h: number) {
  switch (kind) {
    case 'sector': case 'outreach': case 'meeting': return <rect x={-h} y={-h} width={h * 2} height={h * 2} rx={4} />
    case 'investor': { const p = Array.from({ length: 6 }, (_, i) => { const t = Math.PI / 6 + (i * Math.PI) / 3; return `${(Math.cos(t) * h * 1.12).toFixed(1)},${(Math.sin(t) * h * 1.12).toFixed(1)}` }).join(' '); return <polygon points={p} /> }
    case 'funding': case 'news': return <rect x={-h * 0.85} y={-h * 0.85} width={h * 1.7} height={h * 1.7} rx={3} transform="rotate(45)" />
    case 'risk': return <path d={`M0 ${-h * 1.2} L${h * 1.15} ${h * 0.85} L${-h * 1.15} ${h * 0.85} Z`} strokeLinejoin="round" />
    default: return <circle r={h} />
  }
}

function UniverseGraphInner(props: GraphProps) {
  const { persistKey, seed, selected, onSelect, expanded, onToggleExpand, highlight = [], highlightSeq = 0, coreEdge, hub, center, compact, label } = props
  const pad = props.pad ?? { top: 24, right: 24, bottom: 24, left: 24 }
  const reduced = useReducedMotion()
  const mem = useMemo(() => {
    if (!memory.has(persistKey)) memory.set(persistKey, { cache: new Map(), view: null, list: false })
    return memory.get(persistKey)!
  }, [persistKey])
  const wrap = useRef<HTMLDivElement>(null)
  const world = useRef<SVGGElement>(null)
  const centerEl = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const view = useRef<View>(mem.view ?? { x: 0, y: 0, k: 1 })
  const [hover, setHover] = useState<string | null>(null)
  const [hidden, setHidden] = useState<Set<Kind>>(new Set())
  const [list, setList] = useState(mem.list)
  const [filterOpen, setFilterOpen] = useState(false)
  const [q, setQ] = useState('')
  const [qi, setQi] = useState(0)
  useEffect(() => { mem.list = list }, [list, mem])

  useLayoutEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const usableW = Math.max(200, size.w - pad.left - pad.right)
  const usableH = Math.max(200, size.h - pad.top - pad.bottom)
  const sphere = Math.round(Math.max(compact ? 150 : 240, Math.min(compact ? 220 : 360, Math.min(size.w, size.h) * (compact ? 0.4 : 0.41))))
  const core = center ? sphere / 2 : 0
  const ring = useMemo(() => (compact
    ? { rx: core ? core + 50 : Math.max(70, usableW * 0.22), ry: core ? Math.max(core + 70, Math.min(usableH * 0.36, 240)) : Math.max(60, usableH * 0.3), core }
    : { rx: Math.max(core + 100, Math.min(usableW * 0.3, 380)), ry: Math.max(core + 60, Math.min(usableH * 0.36, 260)), core }
  ), [usableW, usableH, core, compact])

  /* ---------- what is visible ---------- */
  const visible = useMemo(() => {
    const v = new Set<string>(seed)
    if (hub) v.add(hub)
    highlight.forEach((id) => { if (nodeOf(id)) v.add(id) })
    for (const x of expanded) {
      if (!v.has(x)) v.add(x)
      const nb = edgesOf(x).map((e) => other(e, x)).sort((a, b) => KIND_ORDER.indexOf(nodeOf(a)!.kind) - KIND_ORDER.indexOf(nodeOf(b)!.kind))
      nb.slice(0, EXPAND_LIMIT).forEach((id) => v.add(id))
    }
    if (selected && nodeOf(selected)) v.add(selected)
    return Array.from(v).filter((id) => id === selected || id === hub || !hidden.has(nodeOf(id)!.kind))
  }, [seed, hub, highlight, expanded, selected, hidden])

  const measured = size.w > 0
  const pos = useMemo(() => {
    if (!measured) return mem.cache
    place(visible, mem.cache, ring, hub)
    return new Map(mem.cache)
  }, [visible, measured, ring, hub, mem])

  const visSet = useMemo(() => new Set(visible), [visible])
  const edges = useMemo(() => {
    const out: UEdge[] = []
    const seen = new Set<string>()
    for (const id of visible) for (const e of edgesOf(id)) {
      if (seen.has(e.id) || !visSet.has(e.a) || !visSet.has(e.b)) continue
      seen.add(e.id); out.push(e)
    }
    return out
  }, [visible, visSet])
  const coreTargets = useMemo(() => (center && coreEdge ? seed.filter((id) => nodeOf(id)?.kind === 'startup' && visSet.has(id)) : []), [center, coreEdge, seed, visSet])

  const focus = hover ?? selected
  const near = useMemo(() => {
    if (!focus) return null
    const s = new Set([focus])
    for (const e of edgesOf(focus)) s.add(other(e, focus))
    return s
  }, [focus])
  const hl = useMemo(() => new Set(highlight), [highlight])

  const showLabel = useCallback((id: string) => {
    const n = nodeOf(id)!
    if (n.kind === 'startup') return true
    if (near?.has(id) || hl.has(id) || id === selected) return true
    if (compact) return visible.length <= 14
    return visible.length <= 22 || ['risk', 'meeting', 'funding', 'outreach', 'investor'].includes(n.kind)
  }, [near, hl, selected, compact, visible.length])
  const labels = useMemo(() => placeLabels(visible.filter(showLabel), pos, shortLabel, radiusOf), [visible, showLabel, pos])

  /* ---------- view: pan, zoom, fit ---------- */
  const apply = useCallback(() => {
    const v = view.current
    const cx = pad.left + usableW / 2, cy = pad.top + usableH / 2
    world.current?.setAttribute('transform', `translate(${cx + v.x} ${cy + v.y}) scale(${v.k})`)
    wrap.current?.style.setProperty('--k', String(v.k))
    if (centerEl.current) centerEl.current.style.transform = `translate(${cx + v.x}px, ${cy + v.y}px) scale(${v.k})`
    mem.view = { ...v }
  }, [pad.left, pad.top, usableW, usableH, mem])
  useLayoutEffect(apply, [apply, size])

  const anim = useRef(0)
  const animateTo = useCallback((to: View) => {
    cancelAnimationFrame(anim.current)
    if (reduced) { view.current = to; apply(); return }
    const from = { ...view.current }
    const t0 = performance.now(), dur = 480
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / dur)
      const e = 1 - Math.pow(1 - t, 4)
      view.current = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, k: from.k + (to.k - from.k) * e }
      apply()
      if (t < 1) anim.current = requestAnimationFrame(step)
    }
    anim.current = requestAnimationFrame(step)
  }, [apply, reduced])

  /** bounding box of nodes and their labels, in world units */
  const extent = useCallback((ids: string[], withCore?: boolean, k = 1) => {
    const ks = Math.min(1, k) // labels keep their screen size when zoomed out
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (const id of ids) {
      const p = pos.get(id)
      if (!p) continue
      const r = radiusOf(id) + 6
      x0 = Math.min(x0, p.x - r); x1 = Math.max(x1, p.x + r); y0 = Math.min(y0, p.y - r); y1 = Math.max(y1, p.y + r)
      const l = labels.get(id)
      if (l) {
        const w = (shortLabel(id).length * 6.9 + (nodeOf(id)!.kind === 'startup' ? 40 : 0)) / ks
        const lx0 = l.anchor === 'start' ? l.x : l.anchor === 'end' ? l.x - w : l.x - w / 2
        x0 = Math.min(x0, lx0); x1 = Math.max(x1, lx0 + w); y0 = Math.min(y0, l.y - 13 / ks); y1 = Math.max(y1, l.y + 4 / ks)
      }
    }
    if (withCore && core) { x0 = Math.min(x0, -core); x1 = Math.max(x1, core); y0 = Math.min(y0, -core); y1 = Math.max(y1, core) }
    return { x0: x0 - 16, x1: x1 + 16, y0: y0 - 12, y1: y1 + 12 }
  }, [pos, labels, core])

  const fitTo = useCallback((ids: string[], opts: { withCore?: boolean; maxK?: number } = {}) => {
    if (!ids.some((id) => pos.has(id))) return
    let k = 1, b = extent(ids, opts.withCore, 1)
    for (let i = 0; i < 3; i++) { k = Math.max(0.35, Math.min(opts.maxK ?? 1.5, usableW / (b.x1 - b.x0), usableH / (b.y1 - b.y0))); b = extent(ids, opts.withCore, k) }
    const { x0, x1, y0, y1 } = b
    animateTo({ k, x: -((x0 + x1) / 2) * k, y: -((y0 + y1) / 2) * k })
  }, [pos, extent, usableW, usableH, animateTo])

  const fitAll = useCallback(() => fitTo(visible, { withCore: true, maxK: 1 }), [fitTo, visible])

  // first layout: fit once, unless returning to a remembered view
  const fitted = useRef(!!mem.view)
  useEffect(() => {
    if (!size.w || fitted.current) return
    fitted.current = true
    if (!visible.some((id) => pos.has(id))) return
    let k = 1, b = extent(visible, !!center, 1)
    for (let i = 0; i < 3; i++) { k = Math.max(0.35, Math.min(1, usableW / (b.x1 - b.x0), usableH / (b.y1 - b.y0))); b = extent(visible, !!center, k) }
    const { x0, x1, y0, y1 } = b
    view.current = { k, x: -((x0 + x1) / 2) * k, y: -((y0 + y1) / 2) * k }
    apply()
  }, [size.w, visible, pos, usableW, usableH, apply, extent, center])

  // bring the selection (and its relationships) into view
  const lastSel = useRef<string | null>(null)
  useEffect(() => {
    if (!selected || selected === lastSel.current || !size.w) { lastSel.current = selected; return }
    lastSel.current = selected
    const ids = [selected, ...edgesOf(selected).map((e) => other(e, selected)).filter((o) => visSet.has(o))]
    fitTo(ids, { maxK: 1.15 })
  }, [selected, visSet, fitTo, size.w])

  // after expanding a node, frame it with its newly revealed connections
  const lastExp = useRef(expanded)
  useEffect(() => {
    const added = expanded.find((x) => !lastExp.current.includes(x))
    lastExp.current = expanded
    if (!added || !size.w) return
    fitTo([added, ...edgesOf(added).map((e) => other(e, added)).filter((o) => visSet.has(o))], { maxK: 1.1 })
  }, [expanded, visSet, fitTo, size.w])

  // when Jarvis answers with entities, frame them
  const lastHl = useRef(highlightSeq)
  useEffect(() => {
    if (highlightSeq === lastHl.current || !size.w) return
    lastHl.current = highlightSeq
    if (highlight.length) fitTo(highlight, { withCore: !!center, maxK: 1 })
  }, [highlightSeq, highlight, fitTo, size.w, center])

  // pointer pan + pinch, wheel zoom at cursor
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const drag = useRef<{ moved: boolean; pinch?: number } | null>(null)
  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as Element).closest('.ug-tools, .ug-search-results, button, input')) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    drag.current = { moved: false }
  }
  const onPointerMove = (e: React.PointerEvent) => {
    const p = pointers.current.get(e.pointerId)
    if (!p || !drag.current) return
    const dx = e.clientX - p.x, dy = e.clientY - p.y
    if (pointers.current.size === 2) {
      const [a, b] = Array.from(pointers.current.values())
      const d0 = Math.hypot(a.x - b.x, a.y - b.y)
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
      const [c, d] = Array.from(pointers.current.values())
      const d1 = Math.hypot(c.x - d.x, c.y - d.y)
      if (d0 > 0) zoomBy(d1 / d0)
      drag.current.moved = true
      return
    }
    if (!drag.current.moved && Math.hypot(dx, dy) < 4) return
    if (!drag.current.moved) (e.currentTarget as Element).setPointerCapture?.(e.pointerId)
    drag.current.moved = true
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    cancelAnimationFrame(anim.current)
    view.current = { ...view.current, x: view.current.x + dx, y: view.current.y + dy }
    apply()
  }
  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId)
    if (!pointers.current.size) setTimeout(() => { drag.current = null }, 0)
  }
  const zoomBy = (f: number, at?: { x: number; y: number }) => {
    const v = view.current
    const k = Math.max(0.4, Math.min(2.6, v.k * f))
    const cx = pad.left + usableW / 2, cy = pad.top + usableH / 2
    const ax = (at?.x ?? cx) - cx, ay = (at?.y ?? cy) - cy
    view.current = { k, x: ax - ((ax - v.x) * k) / v.k, y: ay - ((ay - v.y) * k) / v.k }
    apply()
  }
  useEffect(() => {
    const el = wrap.current
    if (!el || list) return
    const on = (e: WheelEvent) => {
      if ((e.target as Element).closest('.ug-tools, .ug-search-results')) return
      e.preventDefault()
      cancelAnimationFrame(anim.current)
      const r = el.getBoundingClientRect()
      zoomBy(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), { x: e.clientX - r.left, y: e.clientY - r.top })
    }
    el.addEventListener('wheel', on, { passive: false })
    return () => el.removeEventListener('wheel', on)
  })

  const click = (id: string) => { if (drag.current?.moved) return; onSelect(selected === id ? null : id) }

  /* ---------- search ---------- */
  const results = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (s.length < 2) return []
    return Array.from(U.nodes.values()).filter((n) => n.label.toLowerCase().includes(s)).sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || a.label.localeCompare(b.label)).slice(0, 8)
  }, [q])
  const choose = (id: string) => { setQ(''); if (!visSet.has(id) && !expanded.includes(id)) onToggleExpand(id); onSelect(id) }

  const kindsHere = useMemo(() => KIND_ORDER.filter((k) => visible.some((id) => nodeOf(id)!.kind === k) || hidden.has(k)), [visible, hidden])

  return (
    <div className={`ug ${compact ? 'is-compact' : ''} ${focus ? 'has-focus' : ''}`} ref={wrap} onPointerDown={list ? undefined : onPointerDown} onPointerMove={list ? undefined : onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
      {!list && center && (
        <div className="ug-center" ref={centerEl} aria-hidden={false}>
          <div className="ug-center-inner" style={{ width: sphere, height: sphere }}>{center(sphere)}</div>
        </div>
      )}
      {!list && (
        <svg className="ug-svg" role="group" aria-label={label} onClick={(e) => { if (e.target === e.currentTarget && !drag.current?.moved) onSelect(null) }}>
          <g ref={world}>
            {coreTargets.map((id) => {
              const p = pos.get(id)
              if (!p) return null
              const l = Math.hypot(p.x, p.y) || 1
              const r0 = core * 0.98
              const lit = near ? near.has(id) : hl.size ? hl.has(id) : false
              return <line key={`core-${id}`} className={`ug-core-edge ${lit ? 'is-lit' : ''} ${near && !near.has(id) ? 'is-dim' : ''}`} x1={(p.x / l) * r0} y1={(p.y / l) * r0} x2={p.x - (p.x / l) * radiusOf(id)} y2={p.y - (p.y / l) * radiusOf(id)}><title>{coreEdge}</title></line>
            })}
            {edges.map((e) => {
              const a = pos.get(e.a), b = pos.get(e.b)
              if (!a || !b) return null
              const on = !!near && near.has(e.a) && near.has(e.b) && (e.a === focus || e.b === focus)
              const lit = !near && hl.size > 0 && (hl.has(e.a) || hl.has(e.b))
              const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2
              const nx = -(b.y - a.y), ny = b.x - a.x
              const nl = Math.hypot(nx, ny) || 1
              const bend = Math.min(18, nl * 0.08)
              const c = { x: mx + (nx / nl) * bend, y: my + (ny / nl) * bend }
              return (
                <g key={e.id} className={`ug-edge ${on ? 'is-on' : ''} ${lit ? 'is-lit' : ''} ${near && !on ? 'is-dim' : ''}`}>
                  <path d={`M${a.x},${a.y} Q${c.x},${c.y} ${b.x},${b.y}`} />
                  {on && (() => {
                    const [f, o] = e.a === focus ? [a, b] : [b, a]
                    const t = 0.62, u = 1 - t
                    const lx = u * u * f.x + 2 * u * t * c.x + t * t * o.x, ly = u * u * f.y + 2 * u * t * c.y + t * t * o.y
                    return <text x={lx} y={ly - 5} className="ug-edge-label" textAnchor="middle">{e.rel}</text>
                  })()}
                </g>
              )
            })}
            {visible.map((id) => {
              const n = nodeOf(id)!
              const p = pos.get(id)
              if (!p) return null
              const Icon = KIND_ICON[n.kind]
              const r = radiusOf(id)
              const dim = near && !near.has(id)
              const conn = edgesOf(id).length
              const isExp = expanded.includes(id)
              return (
                <g
                  key={id}
                  className={`ug-node k-${n.kind} t-${n.tone} ${n.dataset === 'live' ? 'is-live' : ''} ${id === selected ? 'is-selected' : ''} ${hl.has(id) ? 'is-hl' : ''} ${dim ? 'is-dim' : ''}`}
                  transform={`translate(${p.x} ${p.y})`}
                  role="button"
                  tabIndex={0}
                  aria-pressed={id === selected}
                  aria-label={`${KIND_ONE[n.kind]}: ${n.label}${n.sub ? `, ${n.sub}` : ''}${n.score != null ? `, score ${n.score.toFixed(1)}` : ''}${n.dataset === 'live' ? ', live news scan' : n.dataset === 'kb' ? ', sample data' : ''}. ${conn} connection${conn === 1 ? '' : 's'}. Enter to select, Shift+Enter to ${isExp ? 'collapse' : 'expand'}.`}
                  onClick={() => click(id)}
                  onDoubleClick={() => onToggleExpand(id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && e.shiftKey) { e.preventDefault(); onToggleExpand(id) }
                    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(selected === id ? null : id) }
                    else if (e.key === 'Escape') onSelect(null)
                  }}
                  onPointerEnter={() => setHover(id)}
                  onPointerLeave={() => setHover((h) => (h === id ? null : h))}
                  onFocus={() => setHover(id)}
                  onBlur={() => setHover((h) => (h === id ? null : h))}
                >
                  <circle className="ug-hit" r={Math.max(r + 8, 20)} />
                  {hl.has(id) && <circle className="ug-hl-ring" r={r + 7} />}
                  {n.kind === 'startup' ? (
                    <>
                      <circle className="ug-shape" r={r} />
                      <circle className="ug-core-dot" r={Math.max(2.5, r * 0.32)} />
                    </>
                  ) : (
                    <>
                      <g className="ug-shape">{shape(n.kind, 11)}</g>
                      <Icon x={-6.5} y={-6.5} width={13} height={13} className="ug-icon" strokeWidth={2} aria-hidden />
                    </>
                  )}
                  {isExp && <circle className="ug-exp-ring" r={r + 4} />}
                </g>
              )
            })}
            <g className="ug-labels" aria-hidden>
              {visible.map((id) => {
                const l = labels.get(id)
                if (!l) return null
                const n = nodeOf(id)!
                const dim = near && !near.has(id)
                return (
                  <text key={id} x={l.x} y={l.y} textAnchor={l.anchor} className={`ug-label k-${n.kind} ${dim ? 'is-dim' : ''} ${id === selected || id === hover ? 'is-strong' : ''}`}>
                    {shortLabel(id)}
                    {n.kind === 'startup' && n.score != null && <tspan className="ug-score" dx={5}>{n.score.toFixed(1)}</tspan>}
                  </text>
                )
              })}
            </g>
          </g>
        </svg>
      )}

      {list && <GraphList ids={visible} selected={selected} onSelect={onSelect} onToggleExpand={onToggleExpand} expanded={expanded} />}

      <div className="ug-tools" role="toolbar" aria-label="Graph controls">
        <div className="ug-search">
          <Search aria-hidden />
          <label htmlFor={`ug-q-${persistKey}`} className="visually-hidden">Find an entity</label>
          <input
            id={`ug-q-${persistKey}`} value={q} placeholder="Find entity" autoComplete="off"
            role="combobox" aria-expanded={results.length > 0} aria-controls={`ug-r-${persistKey}`} aria-autocomplete="list"
            aria-activedescendant={results[qi] ? `ug-r-${persistKey}-${qi}` : undefined}
            onChange={(e) => { setQ(e.target.value); setQi(0) }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setQi((i) => Math.min(results.length - 1, i + 1)) }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setQi((i) => Math.max(0, i - 1)) }
              else if (e.key === 'Enter' && results[qi]) { e.preventDefault(); choose(results[qi].id) }
              else if (e.key === 'Escape') setQ('')
            }}
          />
          {results.length > 0 && (
            <ul className="ug-search-results" id={`ug-r-${persistKey}`} role="listbox">
              {results.map((n, i) => {
                const Icon = KIND_ICON[n.kind]
                return (
                  <li key={n.id} id={`ug-r-${persistKey}-${i}`} role="option" aria-selected={i === qi} onMouseDown={(e) => { e.preventDefault(); choose(n.id) }} onMouseEnter={() => setQi(i)}>
                    <Icon aria-hidden /><span>{n.label}</span><small>{KIND_ONE[n.kind]}{n.dataset === 'live' ? ' · live' : n.dataset === 'kb' ? ' · sample' : ''}</small>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
        <div className="ug-filter">
          <button className={`ug-btn ${hidden.size ? 'is-on' : ''}`} onClick={() => setFilterOpen((o) => !o)} aria-expanded={filterOpen} aria-label={`Filter categories${hidden.size ? `, ${hidden.size} hidden` : ''}`} title="Filter categories"><SlidersHorizontal /></button>
          {filterOpen && (
            <fieldset className="ug-filter-menu" onKeyDown={(e) => e.key === 'Escape' && setFilterOpen(false)}>
              <legend>Show</legend>
              {kindsHere.map((k) => {
                const Icon = KIND_ICON[k]
                return (
                  <label key={k}>
                    <input type="checkbox" checked={!hidden.has(k)} onChange={() => setHidden((h) => { const n = new Set(h); if (n.has(k)) n.delete(k); else n.add(k); return n })} />
                    <Icon aria-hidden /> {KIND_LABEL[k]}
                  </label>
                )
              })}
            </fieldset>
          )}
        </div>
        {!list && !compact && (
          <>
            <button className="ug-btn" onClick={() => zoomBy(1.25)} aria-label="Zoom in" title="Zoom in"><Plus /></button>
            <button className="ug-btn" onClick={() => zoomBy(0.8)} aria-label="Zoom out" title="Zoom out"><Minus /></button>
          </>
        )}
        {!list && (
          <>
            <button className="ug-btn" onClick={() => (selected ? fitTo([selected, ...edgesOf(selected).map((e) => other(e, selected)).filter((o) => visSet.has(o))], { maxK: 1.35 }) : fitAll())} aria-label={selected ? 'Fit selection' : 'Fit everything'} title={selected ? 'Fit selection' : 'Fit everything'}><Expand /></button>
          </>
        )}
        <button className="ug-btn" onClick={() => { setHidden(new Set()); props.onReset?.(); mem.cache.clear(); fitted.current = false; mem.view = null; view.current = { x: 0, y: 0, k: 1 }; setSize((s) => ({ ...s })) }} aria-label="Reset graph" title="Reset graph"><RotateCcw /></button>
        <button className={`ug-btn ${list ? 'is-on' : ''}`} onClick={() => setList((l) => !l)} aria-pressed={list} aria-label="Show as list" title={list ? 'Show graph' : 'Show as list'}><List /></button>
      </div>
    </div>
  )
}

/** The same visible entities and relationships as an accessible list. */
function GraphList({ ids, selected, onSelect, onToggleExpand, expanded }: { ids: string[]; selected: string | null; onSelect: (id: string) => void; onToggleExpand: (id: string) => void; expanded: string[] }) {
  const set = new Set(ids)
  const groups = KIND_ORDER.map((k) => [k, ids.filter((id) => nodeOf(id)!.kind === k)] as const).filter(([, xs]) => xs.length)
  return (
    <div className="ug-list" data-lenis-prevent>
      {groups.map(([k, xs]) => (
        <section key={k}>
          <h4>{KIND_LABEL[k]} <span className="num faint">{xs.length}</span></h4>
          <ul>
            {xs.map((id) => {
              const n = nodeOf(id)!
              const rel = edgesOf(id).filter((e) => set.has(other(e, id)))
              return (
                <li key={id} className={id === selected ? 'is-selected' : ''}>
                  <button className="ug-list-name" onClick={() => onSelect(id)} aria-pressed={id === selected}>
                    <b>{n.label}</b>{n.score != null && <span className="num"> {n.score.toFixed(1)}</span>}
                    {n.dataset && <small className="faint"> · {n.dataset === 'live' ? 'live scan' : 'sample'}</small>}
                  </button>
                  {rel.length > 0 && (
                    <p className="ug-list-rel">
                      {rel.slice(0, 6).map((e, i) => {
                        const o = nodeOf(other(e, id))!
                        const out = e.a === id
                        return <span key={e.id}>{i > 0 && ' · '}{out ? `${e.rel} ` : ''}<button className="link-btn" onClick={() => onSelect(o.id)}>{o.label}</button>{!out ? ` (${e.rel.toLowerCase()})` : ''}</span>
                      })}
                      {rel.length > 6 && <span className="faint"> · +{rel.length - 6} more</span>}
                    </p>
                  )}
                  {edgesOf(id).length > rel.length && <button className="link-btn ug-list-exp" onClick={() => onToggleExpand(id)}>{expanded.includes(id) ? 'Collapse' : `Show ${Math.min(EXPAND_LIMIT, edgesOf(id).length - rel.length)} more connections`}</button>}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}

export default memo(UniverseGraphInner)
