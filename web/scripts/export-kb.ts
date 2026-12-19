import { writeFileSync } from 'node:fs'
import { STARTUPS } from '../src/data/startups'
import { WEIGHTS } from '../src/data/plan'

// Risks named in each analyst memo (W3), carried into the verdict's cons.
const RISKS: Record<string, string[]> = {
  kisanledger: ['Depends on one NBFC partner for disbursal (memo)'],
  sutradhar: ['Service network outside Tamil Nadu is unproven (memo)'],
  nabzhealth: ['Hardware working capital will grow with each hospital (memo)'],
  vahanaev: ['Cell sourcing contracts not yet verified (memo)'],
  pathshalaos: ['Ticket size for this round may exceed your thesis range (memo)'],
  dhaagalabs: ['Revenue is early; probably early for a cheque (memo)'],
  orbitkrishi: ['Very early: one insurer pilot so far (memo)'],
}
const kb = {
  note: 'SAMPLE knowledge base: fictional startups. Replace with rows from Supabase (startups, founders, scores).',
  weights: WEIGHTS.map((w) => ({ key: w.key, name: w.name, weight: w.weight })),
  startups: STARTUPS.map((s) => ({
    id: s.id, name: s.name, sector: s.sector, city: s.city, stage: s.stage, founded: s.founded, cin: s.cin,
    founders: s.founders, fundamentals: s.score, percentiles: s.percentiles, penalties: s.penalties, flags: s.flags,
    risks: RISKS[s.id] ?? [], website: `https://${s.id}.example`, github_org: null, jobs_board: null, news_query: s.name,
  })),
}
writeFileSync(new URL('../../engine/data/knowledge_base.json', import.meta.url), JSON.stringify(kb, null, 2))
console.log(kb.startups.length, 'startups exported')
