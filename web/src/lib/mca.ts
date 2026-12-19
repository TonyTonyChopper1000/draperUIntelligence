import { useSyncExternalStore } from 'react'
import type { Verdict } from '../data/verdicts'

/*
  MCA and DPIIT details the investor gives Jarvis, kept in this browser until the engine's next run
  picks them up as mca.csv (`python -m pulse fundamentals --mca mca.csv`).
*/
export type McaStatus = 'Active' | 'Strike Off' | 'Dormant' | 'Under process of striking off' | 'Amalgamated'
export interface McaRecord {
  cin: string; status: McaStatus; incorporated: string; lastFiling: string
  filingsOnTime: boolean; dpiit: boolean; dpiitNo: string; gstActive: boolean; savedAt: string
}

const KEY = 'si-mca'
const listeners = new Set<() => void>()
let cache: Record<string, McaRecord> = read()

function read(): Record<string, McaRecord> {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') } catch { return {} }
}
export function saveMca(id: string, rec: McaRecord) {
  cache = { ...cache, [id]: rec }
  try { localStorage.setItem(KEY, JSON.stringify(cache)) } catch { /* private mode */ }
  listeners.forEach((l) => l())
}
export function useMca() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => cache)
}

/** Official CIN shape: L/U + 5-digit industry code + state + year + company type + 6-digit number. */
export const CIN_RE = /^[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}$/

export function toCsv(all: Record<string, McaRecord>) {
  const rows = Object.entries(all).map(([id, r]) =>
    [id, r.cin, r.status, r.incorporated, r.lastFiling, r.filingsOnTime ? 'yes' : 'no', r.dpiit ? 'yes' : 'no', r.gstActive ? 'yes' : 'no'].join(','))
  return ['id,cin,status,incorporated,last_filing,filings_on_time,dpiit,gst_active', ...rows].join('\n') + '\n'
}

/** Same arithmetic as engine/pulse/fundamentals.py, so the preview matches the next run. */
export function preview(v: Verdict, r: McaRecord) {
  const struck = r.status !== 'Active'
  const legal = Math.round(100 * ((r.status === 'Active' ? 0.5 : 0) + (r.filingsOnTime ? 0.3 : 0) + (r.dpiit ? 0.2 : 0)))
  const cats = (v.fundamentals_detail ?? []).map((c) => (c.key === 'legal' ? { ...c, percentile: legal } : c))
  const scored = cats.filter((c) => c.percentile !== null)
  const w = scored.reduce((a, c) => a + c.weight, 0)
  const raw = w ? scored.reduce((a, c) => a + c.weight * (c.percentile as number), 0) / w : 50
  const cover = w / 100
  const fundamentals = Math.round((50 + (raw - 50) * Math.min(1, cover / 0.6)) * 10) / 10
  const investability = Math.round((0.6 * fundamentals + 0.4 * v.pulse) * 10) / 10
  let formula = struck ? 'pass' : investability >= 78 ? 'invest' : investability >= 68 ? 'track' : investability >= 55 ? 'watch' : 'pass'
  // same evidence gate as engine/pulse/verdict.py: Invest needs activity data from 60% of sources
  const held = formula === 'invest' && v.confidence < 0.6
  if (held) formula = 'track'
  return { legal, fundamentals, investability, formula, struck, held, coverage: cover }
}
