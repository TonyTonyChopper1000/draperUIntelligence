// Output of the Pulse engine (engine/, `python -m pulse score`). Regenerate after each W3 run.
import raw from './verdicts.json'

export type VerdictKey = 'invest' | 'track' | 'watch' | 'pass'
export interface Verdict {
  id: string; name: string; sector: string; city: string; rank: number
  fundamentals: number; pulse: number; investability: number; confidence: number
  verdict: VerdictKey; label: string; reason: string | null; next_step: string
  pros: string[]; cons: string[]
  components: { key: string; name: string; score: number; has_data: boolean; evidence: string[] }[]
  integrity: number; integrity_evidence: string[]; freshness: number; quiet_days: number | null
  counts: { jobs: number; posts: number; news: number }
  provenance: string
}
export const PULSE = raw as unknown as { engine: string; as_of: string; provenance: string; formula: { pulse: string; investability: string }; verdicts: Verdict[] }
export const VERDICTS = PULSE.verdicts
export const verdictOf = (id: string) => VERDICTS.find((v) => v.id === id)
export const VERDICT_TAG: Record<VerdictKey, string> = { invest: 'tag-ok', track: 'tag-primary', watch: 'tag-warn', pass: 'tag-crit' }
