// SAMPLE DATA. Fictional startups used to demonstrate the interface.
// Replace with rows from Supabase (startups, scores, posts, signals) when connected.
import { WEIGHTS, type WeightKey } from './plan'

export type PostType = 'Product update' | 'Customer win' | 'Hiring' | 'Funding' | 'Team' | 'Event' | 'Opinion' | 'Promotion' | 'Repost'

export interface Post {
  date: string
  channel: 'LinkedIn' | 'X' | 'YouTube' | 'Instagram' | 'Founder LinkedIn' | 'GitHub'
  type: PostType
  substance: 1 | 2 | 3 | 4 | 5
  text: string
  claim?: { figure: string; status: 'supported' | 'unverified' | 'contradicted'; source: string }
  original: boolean
  engagement: number // engagement rate %
  author: string
}

export interface Startup {
  id: string
  name: string
  oneLiner: string
  sector: string
  city: string
  stage: 'Pre-seed' | 'Seed' | 'Pre-Series A' | 'Series A'
  founded: number
  dpiit: string
  cin: string
  founders: { name: string; role: string; fullTime: boolean; prior: string }[]
  score: number
  lastWeek: number
  history: number[] // 12 weekly scores, oldest first
  percentiles: Record<WeightKey, number>
  penalties: { reason: string; points: number }[]
  flags: string[]
  signals: { label: string; value: string; delta?: string; good?: boolean }[]
  memo: string
  posts: Post[]
  model: string
  status: 'New' | 'Reviewing' | 'Outreach' | 'Meeting' | 'Passed'
}

const p = (t: number, s: number, so: number, m: number, mk: number, l: number, pr: number, f: number) =>
  ({ team: t, traction: s, social: so, momentum: m, market: mk, legal: l, product: pr, fit: f })

export const STARTUPS: Startup[] = [
  {
    id: 'kisanledger', name: 'KisanLedger', oneLiner: 'Credit scoring for farmer producer organisations from mandi sale records',
    sector: 'Agritech', city: 'Pune', stage: 'Seed', founded: 2023, dpiit: 'DIPP148812', cin: 'U62099PN2023PTC21XXXX',
    founders: [
      { name: 'Ananya Kulkarni', role: 'CEO', fullTime: true, prior: '6 yrs credit risk, regional bank' },
      { name: 'Rohit Patil', role: 'CTO', fullTime: true, prior: 'Built lending stack at a fintech NBFC' },
    ],
    score: 87.4, lastWeek: 84.1, history: [61, 63, 66, 68, 71, 72, 75, 78, 80, 82, 84.1, 87.4],
    percentiles: p(92, 88, 81, 94, 77, 96, 70, 95), penalties: [], flags: [],
    signals: [
      { label: 'FPOs live', value: '142', delta: '+31 in 90 days', good: true },
      { label: 'FY25 revenue (MCA)', value: '₹1.9 Cr', delta: 'filed on time', good: true },
      { label: 'Team (LinkedIn)', value: '23', delta: '+6 in 90 days', good: true },
      { label: 'Last funding', value: 'Seed · Aug 2026', delta: '4 months ago', good: true },
    ],
    memo: 'Two full-time founders with direct lending experience. Revenue in MCA filings matches the FPO count they post about (₹1.9 Cr FY25, roughly ₹13k per FPO a year). Posting is steady and specific: named FPOs, district launches, default-rate numbers. Main risk is dependence on one NBFC partner for disbursal.',
    posts: [
      { date: '2026-12-12', channel: 'LinkedIn', type: 'Customer win', substance: 5, text: 'Live with 18 new FPOs across Nashik and Ahmednagar this month. 142 FPOs now underwritten on mandi data.', claim: { figure: '142 FPOs', status: 'supported', source: 'Matches FY25 revenue per FPO in MCA filing' }, original: true, engagement: 4.8, author: 'Company page' },
      { date: '2026-12-03', channel: 'Founder LinkedIn', type: 'Opinion', substance: 4, text: 'Why mandi receipts are a better repayment signal than land records: 14 months of default data.', original: true, engagement: 6.1, author: 'Ananya Kulkarni' },
      { date: '2026-11-21', channel: 'LinkedIn', type: 'Hiring', substance: 3, text: 'Hiring two field credit officers for Vidarbha.', original: true, engagement: 2.2, author: 'Company page' },
      { date: '2026-11-08', channel: 'X', type: 'Product update', substance: 4, text: 'Marathi voice onboarding for FPO accountants is live.', original: true, engagement: 3.4, author: 'Company page' },
      { date: '2026-10-19', channel: 'LinkedIn', type: 'Promotion', substance: 1, text: 'Happy Diwali from team KisanLedger!', original: true, engagement: 1.9, author: 'Company page' },
    ],
    model: 'Claude Opus 5.5 · Anthropic API', status: 'Outreach',
  },
  {
    id: 'sutradhar', name: 'Sutradhar Robotics', oneLiner: 'Retrofit kits that automate yarn handling on existing power looms',
    sector: 'Deeptech', city: 'Coimbatore', stage: 'Pre-Series A', founded: 2022, dpiit: 'DIPP131207', cin: 'U29299TZ2022PTC03XXXX',
    founders: [
      { name: 'Karthik Raman', role: 'CEO', fullTime: true, prior: 'Ex-textile mill operations head' },
      { name: 'Meera Sundaram', role: 'CTO', fullTime: true, prior: 'Mechatronics PhD, IIT Madras' },
    ],
    score: 84.9, lastWeek: 85.6, history: [72, 74, 75, 77, 79, 80, 82, 83, 84, 85, 85.6, 84.9],
    percentiles: p(95, 83, 62, 86, 74, 91, 97, 82), penalties: [], flags: [],
    signals: [
      { label: 'Looms retrofitted', value: '1,240', delta: '+180 in 90 days', good: true },
      { label: 'Patents filed', value: '3', delta: '1 granted', good: true },
      { label: 'FY25 revenue (MCA)', value: '₹4.6 Cr', good: true },
      { label: 'Posting', value: '2 / month', delta: 'below sector median' },
    ],
    memo: 'Strongest product and IP in the cohort: three filed patents, one granted, and a hardware margin above 40% in filings. Social activity is thin, which pulls the score down slightly this week, but every post is substantive. Ask about service network outside Tamil Nadu.',
    posts: [
      { date: '2026-12-09', channel: 'YouTube', type: 'Product update', substance: 5, text: 'Kit v3 install time down to 40 minutes per loom. Full walkthrough.', original: true, engagement: 7.2, author: 'Company page' },
      { date: '2026-11-14', channel: 'LinkedIn', type: 'Customer win', substance: 5, text: '1,240 looms retrofitted across Tiruppur, Erode and Surat.', claim: { figure: '1,240 looms', status: 'supported', source: 'Consistent with FY25 kit revenue' }, original: true, engagement: 3.9, author: 'Company page' },
    ],
    model: 'Claude Opus 5.5 · Anthropic API', status: 'Meeting',
  },
  {
    id: 'nabzhealth', name: 'Nabz Health', oneLiner: 'Remote cardiac monitoring patches for tier-2 hospital step-down wards',
    sector: 'Healthtech', city: 'Hyderabad', stage: 'Seed', founded: 2023, dpiit: 'DIPP152044', cin: 'U33100TG2023PTC17XXXX',
    founders: [
      { name: 'Dr. Farhan Siddiqui', role: 'CEO', fullTime: true, prior: 'Cardiologist, 9 yrs' },
      { name: 'Sravya Reddy', role: 'CTO', fullTime: true, prior: 'Embedded firmware, medical devices' },
    ],
    score: 82.7, lastWeek: 78.6, history: [58, 59, 60, 62, 64, 66, 69, 70, 72, 74, 76, 82.7],
    percentiles: p(90, 79, 85, 93, 81, 84, 78, 88), penalties: [], flags: [],
    signals: [
      { label: 'Hospitals live', value: '27', delta: '+9 in 90 days', good: true },
      { label: 'CDSCO licence', value: 'Class B', delta: 'granted Nov 2026', good: true },
      { label: 'Funding', value: 'Seed ext. · Dec 2026', delta: 'news: Inc42', good: true },
      { label: 'Team', value: '31', delta: '+8', good: true },
    ],
    memo: 'Up 6.7 points this week on a seed extension and a CDSCO Class B licence, both confirmed in news and the regulator list. Founders full-time and posting about named hospitals. Watch the hardware working capital.',
    posts: [
      { date: '2026-12-15', channel: 'LinkedIn', type: 'Funding', substance: 5, text: 'Closed our seed extension to expand to 60 hospitals in Telangana and AP.', claim: { figure: 'Seed extension', status: 'supported', source: 'Inc42, 15 Dec 2026' }, original: true, engagement: 9.4, author: 'Company page' },
      { date: '2026-11-28', channel: 'Founder LinkedIn', type: 'Product update', substance: 5, text: 'CDSCO Class B licence granted for the Nabz patch.', claim: { figure: 'Class B licence', status: 'supported', source: 'CDSCO device list' }, original: true, engagement: 8.1, author: 'Dr. Farhan Siddiqui' },
    ],
    model: 'Claude Opus 5.5 · Anthropic API', status: 'New',
  },
  {
    id: 'ghatflow', name: 'GhatFlow', oneLiner: 'Water-loss analytics for municipal supply networks using pressure sensors',
    sector: 'Climate', city: 'Bengaluru', stage: 'Seed', founded: 2022, dpiit: 'DIPP127730', cin: 'U74999KA2022PTC16XXXX',
    founders: [
      { name: 'Nikhil Shenoy', role: 'CEO', fullTime: true, prior: 'Smart-city PM, 2 municipal deployments' },
      { name: 'Divya Hegde', role: 'CTO', fullTime: true, prior: 'Hydraulic modelling, IISc' },
    ],
    score: 80.2, lastWeek: 80.9, history: [70, 71, 73, 74, 75, 77, 78, 79, 80, 81, 80.9, 80.2],
    percentiles: p(86, 74, 77, 72, 92, 88, 83, 90), penalties: [], flags: [],
    signals: [
      { label: 'Cities under contract', value: '4', good: true },
      { label: 'Litres saved (claimed)', value: '38 M / day', delta: 'unverified' },
      { label: 'GitHub', value: '41 commits / week', good: true },
      { label: 'Last funding', value: 'Seed · Mar 2025', delta: '21 months ago' },
    ],
    memo: 'Clear market (non-revenue water above 35% in most Indian cities) and four municipal contracts. The "38 million litres a day" figure is not supported by any source yet. Funding is 21 months old, which lowers momentum.',
    posts: [
      { date: '2026-12-01', channel: 'LinkedIn', type: 'Customer win', substance: 4, text: 'Mysuru goes live: 212 km of pipeline monitored.', original: true, engagement: 3.1, author: 'Company page' },
      { date: '2026-11-11', channel: 'X', type: 'Opinion', substance: 3, text: 'Our network saves 38 million litres a day.', claim: { figure: '38 M litres/day', status: 'unverified', source: 'No matching tender or city report found' }, original: true, engagement: 1.4, author: 'Nikhil Shenoy' },
    ],
    model: 'Claude Opus 5.5 · Amazon Bedrock', status: 'Reviewing',
  },
  {
    id: 'pathshalaos', name: 'PathshalaOS', oneLiner: 'School operations software for affordable private schools, in 9 languages',
    sector: 'Edtech', city: 'Jaipur', stage: 'Pre-Series A', founded: 2021, dpiit: 'DIPP098341', cin: 'U80900RJ2021PTC07XXXX',
    founders: [
      { name: 'Aditya Sharma', role: 'CEO', fullTime: true, prior: 'Ran a 3-school chain' },
      { name: 'Pooja Meena', role: 'COO', fullTime: true, prior: 'Ops lead, edtech unicorn' },
    ],
    score: 78.8, lastWeek: 79.2, history: [74, 75, 75, 76, 77, 77, 78, 78, 79, 79, 79.2, 78.8],
    percentiles: p(80, 86, 79, 70, 71, 93, 68, 74), penalties: [], flags: [],
    signals: [
      { label: 'Schools paying', value: '3,400', delta: '+260 in 90 days', good: true },
      { label: 'Play Store rating', value: '4.6', delta: '18k reviews', good: true },
      { label: 'FY25 revenue (MCA)', value: '₹7.2 Cr', good: true },
    ],
    memo: 'The most revenue in the list and the cleanest compliance record. Growth is steady rather than fast. Ticket size may be above your thesis range for this round.',
    posts: [
      { date: '2026-12-10', channel: 'Instagram', type: 'Event', substance: 2, text: 'Highlights from our principals meet in Udaipur.', original: true, engagement: 2.8, author: 'Company page' },
    ],
    model: 'Claude Opus 5.5 · Anthropic API', status: 'Reviewing',
  },
  {
    id: 'vahanaev', name: 'Vahana Cells', oneLiner: 'Second-life battery packs for e-rickshaw fleets',
    sector: 'EV & Mobility', city: 'Delhi NCR', stage: 'Seed', founded: 2023, dpiit: 'DIPP150119', cin: 'U31400DL2023PTC40XXXX',
    founders: [
      { name: 'Harsh Vardhan', role: 'CEO', fullTime: true, prior: 'Fleet ops, ride-hailing' },
      { name: 'Ishita Bose', role: 'CTO', fullTime: true, prior: 'Battery management systems, OEM' },
    ],
    score: 77.5, lastWeek: 74.3, history: [60, 62, 63, 65, 66, 68, 69, 71, 72, 73, 74.3, 77.5],
    percentiles: p(84, 76, 88, 82, 85, 72, 75, 80), penalties: [{ reason: 'Annual filing for FY24 filed 5 months late', points: 2 }], flags: [],
    signals: [
      { label: 'Packs deployed', value: '2,900', delta: '+700 in 90 days', good: true },
      { label: 'Fleet partners', value: '11', good: true },
      { label: 'MCA filing', value: 'FY24 late', delta: '−2 penalty' },
    ],
    memo: 'Fast unit growth and strong, specific posting. A late FY24 filing costs 2 points; now current. Check cell sourcing contracts.',
    posts: [
      { date: '2026-12-14', channel: 'LinkedIn', type: 'Customer win', substance: 5, text: '700 packs delivered to 3 new fleets in Ghaziabad this quarter.', claim: { figure: '700 packs', status: 'supported', source: 'Fleet partner post, 12 Dec' }, original: true, engagement: 5.5, author: 'Company page' },
    ],
    model: 'Claude Opus 5.5 · Anthropic API', status: 'New',
  },
  {
    id: 'koshpay', name: 'KoshPay', oneLiner: 'GST-linked working-capital lines for kirana distributors',
    sector: 'Fintech', city: 'Ahmedabad', stage: 'Seed', founded: 2022, dpiit: 'DIPP129955', cin: 'U65999GJ2022PTC13XXXX',
    founders: [
      { name: 'Jay Mehta', role: 'CEO', fullTime: true, prior: 'FMCG distribution, 8 yrs' },
      { name: 'Riya Desai', role: 'CTO', fullTime: false, prior: 'Senior engineer, listed IT company' },
    ],
    score: 74.1, lastWeek: 75.5, history: [70, 72, 73, 74, 76, 77, 78, 79, 79, 78, 78.3, 74.1],
    percentiles: p(58, 82, 74, 79, 83, 86, 71, 78), penalties: [{ reason: 'Co-founder still full-time at another company', points: 4 }],
    flags: ['Founders working full-time somewhere else'],
    signals: [
      { label: 'Distributors', value: '860', good: true },
      { label: 'Book size', value: '₹38 Cr', delta: 'claimed' },
      { label: 'CTO status', value: 'Part-time', delta: 'LinkedIn: current role elsewhere' },
    ],
    memo: 'Dropped 4.2 points. The CTO\'s LinkedIn shows a current full-time role at another company, which triggers the full-time founders red flag (−4). Traction otherwise solid. Ask whether the CTO is joining full-time and when.',
    posts: [
      { date: '2026-12-08', channel: 'LinkedIn', type: 'Promotion', substance: 2, text: 'KoshPay: credit that moves at the speed of your business.', original: false, engagement: 0.9, author: 'Company page' },
    ],
    model: 'Claude Opus 5.5 · Anthropic API', status: 'Reviewing',
  },
  {
    id: 'dhaagalabs', name: 'Dhaaga Labs', oneLiner: 'Traceability and resale marketplace for handloom sarees',
    sector: 'D2C & Commerce', city: 'Varanasi', stage: 'Pre-seed', founded: 2024, dpiit: 'DIPP171402', cin: 'U52390UP2024PTC19XXXX',
    founders: [
      { name: 'Sana Ansari', role: 'CEO', fullTime: true, prior: 'Weaver family, NIFT' },
      { name: 'Kabir Malhotra', role: 'CTO', fullTime: true, prior: 'Marketplace engineer' },
    ],
    score: 72.6, lastWeek: 74.9, history: [55, 57, 58, 60, 62, 64, 66, 67, 68, 69, 70.2, 72.6],
    percentiles: p(83, 61, 91, 77, 66, 89, 64, 70), penalties: [], flags: [],
    signals: [
      { label: 'Weavers onboarded', value: '1,150', good: true },
      { label: 'Instagram engagement', value: '6.3%', delta: 'sector median 1.8%', good: true },
      { label: 'Incubator', value: 'NSRCEL cohort 2026', good: true },
    ],
    memo: 'Activity is excellent, but capped at 15% of the score by design. Revenue is early. Worth tracking; probably early for a cheque.',
    posts: [],
    model: 'Claude Opus 5.5 · Anthropic API', status: 'New',
  },
  {
    id: 'medisetu', name: 'MediSetu', oneLiner: 'Pharmacy inventory exchange that moves near-expiry stock between chemists',
    sector: 'Healthtech', city: 'Hyderabad', stage: 'Seed', founded: 2022, dpiit: 'DIPP133508', cin: 'U51397TG2022PTC16XXXX',
    founders: [
      { name: 'Vikram Rao', role: 'CEO', fullTime: true, prior: 'Pharma distribution' },
      { name: 'Lakshmi Iyer', role: 'CTO', fullTime: true, prior: 'Supply-chain SaaS' },
    ],
    score: 71.9, lastWeek: 75.6, history: [66, 67, 68, 69, 70, 71, 71, 72, 72, 72, 72.4, 71.9],
    percentiles: p(79, 75, 69, 66, 78, 85, 72, 86), penalties: [], flags: [],
    signals: [
      { label: 'Chemists on network', value: '4,800', good: true },
      { label: 'GMV (claimed)', value: '₹14 Cr / yr', delta: 'filings show ₹6.1 Cr revenue' },
    ],
    memo: 'Solid, unspectacular. Claimed GMV is plausible against filed revenue at a marketplace take rate.',
    posts: [],
    model: 'Trinity Large Thinking · OpenRouter', status: 'New',
  },
  {
    id: 'orbitkrishi', name: 'Orbit Krishi', oneLiner: 'Satellite crop-health alerts for crop insurers',
    sector: 'Agritech', city: 'Ahmedabad', stage: 'Pre-seed', founded: 2024, dpiit: 'DIPP169977', cin: 'U01100GJ2024PTC15XXXX',
    founders: [
      { name: 'Tanvi Joshi', role: 'CEO', fullTime: true, prior: 'Remote sensing, ISRO SAC project' },
      { name: 'Arjun Nair', role: 'CTO', fullTime: true, prior: 'ML engineer' },
    ],
    score: 70.3, lastWeek: 0, history: [0, 0, 0, 0, 0, 0, 0, 0, 0, 58, 64, 70.3],
    percentiles: p(70, 40, 72, 90, 80, 82, 79, 92), penalties: [], flags: [],
    signals: [
      { label: 'Pilot', value: '1 insurer', delta: 'news: YourStory', good: true },
      { label: 'Award', value: 'Winner, agri hackathon', good: true },
    ],
    memo: 'New to the top 10 this week after an insurer pilot announcement. Very early; strong thesis fit.',
    posts: [],
    model: 'Claude Opus 5.5 · Anthropic API', status: 'New',
  },
]

export const byId = (id: string) => STARTUPS.find((s) => s.id === id)

export const BRIEF = {
  date: 'Saturday, 19 December 2026',
  newEntries: ['Orbit Krishi entered the top 10 at #10 after an insurer pilot.'],
  funding: [
    { id: 'nabzhealth', text: 'Nabz Health closed a seed extension (Inc42, 15 Dec).' },
    { id: 'vahanaev', text: 'Vahana Cells shipped 700 packs to three new fleets.' },
  ],
  redFlags: [
    { id: 'koshpay', text: 'KoshPay CTO still lists a full-time role elsewhere. Score −4.2.' },
    { name: 'Tarang Audio (#212)', text: 'MCA status changed to "dormant". Removed from the top 500.' },
  ],
  replies: [
    { id: 'kisanledger', text: 'Ananya Kulkarni replied: open to a call next week. Jarvis suggested 3 slots.' },
    { id: 'sutradhar', text: 'Meeting with Karthik Raman confirmed for Tue 22 Dec, 11:00.' },
  ],
  stats: { tracked: 4212, rated: 1873, changed: 64, alerts: 3 },
}

export const OUTREACH = [
  {
    id: 'o1', startup: 'nabzhealth', to: 'Dr. Farhan Siddiqui', email: 'farhan@nabz.example', state: 'draft' as const,
    subject: 'Your CDSCO Class B licence and the step-down ward rollout',
    body: `Hi Dr. Siddiqui,

Congratulations on the Class B licence for the Nabz patch, and on the seed extension. I've followed your posts on the 27 hospitals already live, particularly the note on alarm fatigue in step-down wards.

I invest in early healthtech in South India and would like to understand your plan for 60 hospitals across Telangana and AP. Would a 30-minute call next week work?

Best,
[Your name]

If you'd rather not hear from me, reply "stop" and I won't write again.`,
    basis: ['CDSCO device list, Nov 2026', 'Inc42, 15 Dec 2026', 'Company LinkedIn, 15 Dec 2026'],
  },
  {
    id: 'o2', startup: 'vahanaev', to: 'Harsh Vardhan', email: 'harsh@vahana.example', state: 'draft' as const,
    subject: '700 packs in a quarter: second-life cells for e-rickshaw fleets',
    body: `Hi Harsh,

Saw the 700 packs delivered to three new Ghaziabad fleets this quarter. That's a fast ramp for second-life cells.

I'd like to learn how you source cells and price the packs against new LFP. Open to a short call?

Best,
[Your name]

If you'd rather not hear from me, reply "stop" and I won't write again.`,
    basis: ['Company LinkedIn, 14 Dec 2026', 'Fleet partner post, 12 Dec 2026'],
  },
]

export const THREADS = [
  { startup: 'kisanledger', who: 'Ananya Kulkarni', sent: '2026-12-10', followUps: 0, status: 'Replied · positive', next: 'Book a call: 3 slots offered' },
  { startup: 'sutradhar', who: 'Karthik Raman', sent: '2026-12-02', followUps: 1, status: 'Meeting booked', next: 'Tue 22 Dec, 11:00' },
  { startup: 'ghatflow', who: 'Nikhil Shenoy', sent: '2026-12-11', followUps: 1, status: 'No reply · day 8', next: 'Follow-up 2 drafted, waiting for you' },
  { startup: 'pathshalaos', who: 'Aditya Sharma', sent: '2026-12-15', followUps: 0, status: 'No reply · day 4', next: 'Follow-up 1 due today' },
  { startup: 'dhaagalabs', who: 'Sana Ansari', sent: '2026-11-20', followUps: 2, status: 'Stopped after 2', next: 'No further contact' },
]

// Score = sum(weight × percentile) − red-flag penalties, calculated in code (plan, section 7).
export function computeScore(s: Pick<Startup, 'percentiles' | 'penalties'>) {
  const raw = WEIGHTS.reduce((acc, w) => acc + (w.weight / 100) * s.percentiles[w.key], 0)
  const pen = s.penalties.reduce((a, x) => a + x.points, 0)
  return Math.round((raw - pen) * 10) / 10
}
for (const s of STARTUPS) {
  s.score = computeScore(s)
  s.history[s.history.length - 1] = s.score
  if (s.lastWeek) s.history[s.history.length - 2] = s.lastWeek
}
STARTUPS.sort((a, b) => b.score - a.score)
export const rankOf = (id: string) => STARTUPS.findIndex((s) => s.id === id) + 1
