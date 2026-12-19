// Output of the Pulse engine (engine/, `python -m pulse score`). Regenerate after each W3 run.
import raw from './verdicts.json'
import live from './verdicts.live.json'

export type VerdictKey = 'invest' | 'track' | 'watch' | 'pass'
export interface Verdict {
  id: string; name: string; sector: string; city: string; rank: number
  fundamentals: number | null; pulse: number; investability: number; confidence: number
  verdict: VerdictKey; label: string; reason: string | null; next_step: string
  pros: string[]; cons: string[]
  components: { key: string; name: string; score: number; has_data: boolean; evidence: string[] }[]
  integrity: number; integrity_evidence: string[]; freshness: number; quiet_days: number | null
  counts: { jobs: number; posts: number; news: number }
  provenance: string
  stage?: string | null; last_amount?: string | null; last_funding?: string | null
  sources?: { date: string; title: string; url: string; source: string }[]
  news_sample?: { date: string; title: string; url: string; kind: string }[]
  fundamentals_coverage?: number | null
  fundamentals_detail?: { key: string; name: string; weight: number; percentile: number | null; evidence: string | null; quote: string | null }[] | null
  articles?: { date: string; title: string; url: string; source: string }[]
  founders?: { name: string; role: string; fullTime: boolean | null; prior: string }[]
  founded?: number | null; lead_investors?: string[]; revenue_cr?: number | null; customers?: number | null
}
export type PulseRun = { engine: string; as_of: string; provenance: string; formula: { pulse: string; investability: string }; verdicts: Verdict[] }
export const PULSE = raw as unknown as PulseRun
export const LIVE = live as unknown as PulseRun
export const VERDICTS = PULSE.verdicts
export const verdictOf = (id: string) => VERDICTS.find((v) => v.id === id)
export const VERDICT_TAG: Record<VerdictKey, string> = { invest: 'tag-ok', track: 'tag-primary', watch: 'tag-warn', pass: 'tag-crit' }
