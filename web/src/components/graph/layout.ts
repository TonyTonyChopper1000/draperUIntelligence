import { edgesOf, nodeOf, other } from '../../lib/universe'

export type P = { x: number; y: number }
export type Ring = { rx: number; ry: number; core: number }

const minD = (id: string) => (nodeOf(id)?.kind === 'startup' ? 38 : 26)
const len = (p: P) => Math.hypot(p.x, p.y)

/**
 * Places only the nodes that have no position yet; everything already on screen stays put.
 * Deterministic: the same visible set always produces the same picture. No live simulation.
 */
export function place(ids: string[], cache: Map<string, P>, ring: Ring, hub?: string) {
  const fresh = ids.filter((id) => !cache.has(id))
  if (!fresh.length) return
  const visible = new Set(ids)
  const placedNb = (id: string) => edgesOf(id).map((e) => other(e, id)).filter((o) => visible.has(o) && cache.has(o))

  if (hub && !cache.has(hub) && visible.has(hub)) cache.set(hub, { x: 0, y: 0 })

  // 1. startups: an even ellipse around the core, grouped by industry so shared links stay short
  const anyPlaced = ids.some((id) => cache.has(id) && nodeOf(id)?.kind === 'startup')
  const startups = fresh.filter((id) => nodeOf(id)?.kind === 'startup' && id !== hub)
  if (!anyPlaced && !hub) {
    const sorted = [...startups].sort((a, b) => (nodeOf(a)!.sub ?? '').localeCompare(nodeOf(b)!.sub ?? '') || (nodeOf(b)!.score ?? 0) - (nodeOf(a)!.score ?? 0))
    sorted.forEach((id, i) => {
      const t = -Math.PI / 2 + ((i + 0.5) / sorted.length) * Math.PI * 2
      cache.set(id, { x: Math.cos(t) * ring.rx, y: Math.sin(t) * ring.ry })
    })
  }

  // 2. everything else (and startups added later) relative to what is already placed
  const children = new Map<string, number>()
  const leafTotal = new Map<string, number>()
  for (const id of fresh) { const nb = placedNb(id); if (nb.length === 1) leafTotal.set(nb[0], (leafTotal.get(nb[0]) ?? 0) + 1) }
  const pending = new Set(fresh.filter((id) => !cache.has(id)))
  const freshNb = (id: string) => edgesOf(id).filter((e) => pending.has(other(e, id))).length
  while (pending.size) {
    // most-anchored first; if nothing is anchored, start the new cluster from its best-connected node
    let id = '', best = -1
    for (const x of pending) { const n = placedNb(x).length; if (n > best) { best = n; id = x } }
    if (best === 0) { best = -1; for (const x of pending) { const n = freshNb(x); if (n > best) { best = n; id = x } } }
    pending.delete(id)
    const nb = placedNb(id).map((o) => cache.get(o)!)
    let p: P
    if (nb.length >= 2) {
      const m = { x: nb.reduce((s, q) => s + q.x, 0) / nb.length, y: nb.reduce((s, q) => s + q.y, 0) / nb.length }
      const r = Math.max(...nb.map(len)) + 105
      const l = len(m) || 1
      p = { x: (m.x / l) * r * (ring.rx / Math.max(ring.ry, 1)) ** 0.5, y: (m.y / l) * r }
    } else if (nb.length === 1) {
      const parentId = placedNb(id)[0]
      const parent = nb[0]
      const k = children.get(parentId) ?? 0
      children.set(parentId, k + 1)
      const l = len(parent)
      let t: number
      if (l < 1) {
        t = -Math.PI / 2 + (k / Math.max(1, leafTotal.get(parentId) ?? 1)) * Math.PI * 2
      } else {
        const base = Math.atan2(parent.y, parent.x)
        t = base + (k % 2 ? -1 : 1) * (0.5 + Math.floor(k / 2) * 0.46) // never straight out: that is where the parent's label sits
      }
      const d = (l < 1 ? 150 : 112) + Math.floor(k / 7) * 54
      p = { x: parent.x + Math.cos(t) * d, y: parent.y + Math.sin(t) * d }
    } else {
      const t = (cache.size * 2.399) % (Math.PI * 2)
      p = { x: Math.cos(t) * ring.rx * 1.45, y: Math.sin(t) * ring.ry * 1.45 }
    }
    cache.set(id, p)
  }

  // 3. resolve overlaps, moving only new nodes, and keep them off the core
  const movable = new Set(fresh.filter((id) => id !== hub))
  for (let it = 0; it < 90; it++) {
    let moved = false
    for (const a of movable) {
      const pa = cache.get(a)!
      for (const b of ids) {
        if (a === b) continue
        const pb = cache.get(b)
        if (!pb) continue
        const dx = pa.x - pb.x, dy = pa.y - pb.y
        const d = Math.hypot(dx, dy) || 0.01
        const m = minD(a) + minD(b)
        if (d < m) {
          const push = (m - d) / (movable.has(b) ? 2 : 1)
          pa.x += (dx / d) * push; pa.y += (dy / d) * push
          if (movable.has(b)) { pb.x -= (dx / d) * push; pb.y -= (dy / d) * push }
          moved = true
        }
      }
      const l = len(pa)
      if (ring.core && l < ring.core + 46) { const f = (ring.core + 46) / (l || 1); pa.x *= f; pa.y *= f; moved = true }
    }
    if (!moved) break
  }
}

export type LabelPos = { x: number; y: number; anchor: 'start' | 'end' | 'middle' }

/** Labels sit on the outer side of each node; stacked labels on one side are pushed apart. */
export function placeLabels(ids: string[], pos: Map<string, P>, text: (id: string) => string, radius: (id: string) => number) {
  const out = new Map<string, LabelPos>()
  const boxes: { id: string; x0: number; x1: number; y: number }[] = []
  for (const id of ids) {
    const p = pos.get(id)
    if (!p) continue
    const r = radius(id)
    const w = text(id).length * 6.7
    let l: LabelPos
    if (Math.abs(p.x) < 26 && p.y > 0) l = { x: p.x, y: p.y + r + 15, anchor: 'middle' }
    else if (Math.abs(p.x) < 26) l = { x: p.x, y: p.y - r - 8, anchor: 'middle' }
    else if (p.x >= 0) l = { x: p.x + r + 8, y: p.y + 4, anchor: 'start' }
    else l = { x: p.x - r - 8, y: p.y + 4, anchor: 'end' }
    out.set(id, l)
    const x0 = l.anchor === 'start' ? l.x : l.anchor === 'end' ? l.x - w : l.x - w / 2
    boxes.push({ id, x0, x1: x0 + w, y: l.y })
  }
  boxes.sort((a, b) => a.y - b.y)
  for (let i = 0; i < boxes.length; i++) {
    for (let j = 0; j < i; j++) {
      const a = boxes[j], b = boxes[i]
      if (a.x1 > b.x0 && b.x1 > a.x0 && Math.abs(b.y - a.y) < 15) {
        b.y = a.y + 15
        out.get(b.id)!.y = b.y
      }
    }
  }
  return out
}
