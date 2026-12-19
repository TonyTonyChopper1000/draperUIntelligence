// Facts taken directly from the plan document (Startup Investment
// Intelligence System, complete plan, draft of 6 December 2026).

export const FUNNEL = [
  { id: 'load', stage: 'Load everything', what: 'Every DPIIT-recognised startup, joined to MCA status', who: 'W0 · SQL', count: 250000, label: 'about 2.5 lakh' },
  { id: 'hard', stage: 'Hard filters', what: 'Active on MCA; your sectors, stage, cities, company age', who: 'W0 · SQL rules, no AI', count: 25000, label: '10,000–25,000' },
  { id: 'life', stage: 'Signs of life', what: 'Live website on own domain, LinkedIn page, activity in last 90 days', who: 'W1 · automated checks', count: 5000, label: '3,000–5,000' },
  { id: 'score', stage: 'Full scoring', what: 'Every post rated, all metrics as percentiles, red flags', who: 'W2 + W3 · Haiku 5.5 + code', count: 500, label: 'top 500' },
  { id: 'review', stage: 'AI analyst review', what: 'Full post history read, claims checked, memo written', who: 'W3 · Opus 5.5', count: 50, label: 'top 50' },
  { id: 'you', stage: 'Your decision', what: 'Read memos, call founders, decide', who: 'You', count: 10, label: 'top 10' },
] as const

export const WEIGHTS = [
  { key: 'team', name: 'Team and founder commitment', weight: 20, metrics: 'Full-time founders, relevant experience, past startups, team growth' },
  { key: 'traction', name: 'Traction', weight: 20, metrics: 'Revenue from MCA filings where filed, customers, app downloads and ratings, web traffic' },
  { key: 'social', name: 'Social and digital activity', weight: 15, metrics: 'Post quality and consistency, growth, engagement, claim check' },
  { key: 'momentum', name: 'Momentum', weight: 15, metrics: 'Funding recency, news mentions, hiring, incubator or award selection' },
  { key: 'market', name: 'Market', weight: 10, metrics: 'Market size and growth, competition' },
  { key: 'legal', name: 'Legal and compliance health', weight: 10, metrics: 'MCA filings on time, GST active, DPIIT recognised, trademarks' },
  { key: 'product', name: 'Product and IP', weight: 5, metrics: 'Product live, patents filed, GitHub activity' },
  { key: 'fit', name: 'Fit for you', weight: 5, metrics: 'Sector, stage and ticket size match your thesis' },
] as const

export type WeightKey = (typeof WEIGHTS)[number]['key']

export const WORKFLOWS = [
  { id: 'W0', name: 'Load + hard filter', trigger: 'Weekly', steps: 'Import DPIIT list and new recognitions; add MCA status by CIN or name; apply thesis rules in SQL', model: 'None', output: 'The pool (10,000–25,000)' },
  { id: 'W1', name: 'Signs of life', trigger: 'Weekly', steps: 'Check website and own domain; LinkedIn page; any activity in 90 days; record reasons for drops', model: 'None', output: '3,000–5,000 tracked' },
  { id: 'W2', name: 'Signals + every post', trigger: 'Weekly; daily for top 500', steps: 'Collect posts, followers, hiring, apps, GitHub, news; rate each new post; extract facts from news', model: 'Haiku 5.5 (batch)', output: 'Dated data points, rated posts' },
  { id: 'W3', name: 'Score + top 10', trigger: 'Monday', steps: 'Percentiles and scores; red-flag penalties; Opus reads top 50 in full, checks claims, writes memos', model: 'Opus 5.5 (batch)', output: 'Top 10 report, review sheet' },
  { id: 'W4', name: 'Cold outreach', trigger: 'You approve a startup', steps: 'Find founder email; draft personalised email from the memo; send to you; send on approval; log', model: 'Opus 5.5', output: 'Sent email, logged' },
  { id: 'W5', name: 'Follow-ups', trigger: 'Daily', steps: 'Threads with no reply after 4 days get a follow-up draft; stop after 2; sort replies; suggest meeting', model: 'Opus 5.5', output: 'Follow-ups, reply status' },
  { id: 'W6', name: 'Brief + alerts', trigger: 'Daily 8 am; on events', steps: 'Summarise top-500 changes and waiting replies; alert on funding, launches, founder exits, bad news', model: 'Opus 5.5', output: 'Telegram text or audio' },
] as const

export const MODELS = [
  { id: 'primary', tier: 'Primary', name: 'Claude Opus 5.5 / Haiku 5.5', host: 'Anthropic API', note: 'Normal path', price: 'Opus $4 / $20 · Haiku $0.10 / $0.50 per 1M tokens; batch half price' },
  { id: 'bedrock', tier: 'Backup 1', name: 'Claude Opus 5.5 on Amazon Bedrock', host: 'AWS account', note: 'Same model and prompts', price: 'Same as primary' },
  { id: 'trinity', tier: 'Backup 2', name: 'Trinity Large Thinking', host: 'OpenRouter / Arcee API', note: 'Open source, Apache 2.0', price: '$0.25 / $0.90 per 1M tokens (OpenRouter)' },
] as const

export const LAYERS = [
  { n: 1, name: 'Data sources', parts: [
    ['DPIIT', 'registry, ~2.5 lakh startups'], ['MCA21', '+ data.gov.in: status, filings, directors'], ['Tracxn / Inc42', 'funding, investors'],
    ['News RSS', 'Inc42, ET, YourStory, Entrackr'], ['Social media', 'LinkedIn, X, Instagram, YouTube'], ['Web + apps', 'websites, app stores, GitHub'], ['Incubators', 'T-Hub, NSRCEL, CIIE, SINE'],
  ] },
  { n: 2, name: 'Ingestion and automation', sub: 'n8n, self-hosted', parts: [
    ['W0 Load + hard filter', 'weekly: DPIIT + MCA join, your thesis rules in SQL'], ['W1 Signs of life', 'weekly: website, own domain, LinkedIn, activity in 90 days'], ['W2 Signals + every post', 'social, hiring, apps, news; small model rates each post'],
  ] },
  { n: 3, name: 'Storage', sub: 'Supabase', parts: [
    ['PostgreSQL', 'startups, founders, funding, signals, posts, scores, outreach'], ['pgvector', 'embeddings of news, posts and memos'], ['File storage', 'raw posts, web pages, filings, memo PDFs'],
  ] },
  { n: 4, name: 'Intelligence', parts: [
    ['Jarvis agent', 'tools: SQL, vector search, web search, MCA lookup, n8n triggers; memory: your thesis, past decisions, notes'],
    ['LLM gateway (LiteLLM)', 'routes every AI call, with failover'],
    ['Scoring engine (W3)', 'Python + SQL every Monday; percentiles by sector + age; 8 weighted categories; red-flag penalties; top 50 → AI memos; top 10 → you'],
  ] },
  { n: 5, name: 'Interfaces', sub: 'how you use Jarvis', parts: [
    ['Chat window', 'Open WebUI, phone or laptop'], ['Voice', 'speech-to-text + text-to-speech'], ['Telegram (W6)', '8 am brief, instant alerts'], ['Review sheet', 'approve startups and email drafts'],
  ] },
  { n: 6, name: 'Actions', parts: [
    ['W4 Cold outreach', 'find email → AI draft → you approve → Gmail'], ['W5 Follow-ups', 'after 4 days, max 2; AI sorts every reply'], ['Meetings', 'calendar slots, founder calls'],
  ] },
  { n: 7, name: 'Runs under everything', parts: [
    ['Monitoring', 'n8n run logs, gateway logs, AI cost tracker, uptime'], ['Security', 'API keys in a secrets vault, daily database backups'], ['Compliance', 'DPDP Act, email opt-outs, platform and API terms'],
  ] },
] as const

export const MONTHLY_COSTS = [
  { item: 'Claude API (Opus 5.5 + Haiku 5.5)', start: [80, 130], full: [150, 250], note: 'Usage table below' },
  { item: 'Backup models (Bedrock, Trinity)', start: [0, 5], full: [10, 20], note: 'Only charged when used; Bedrock bills Claude at the same rates' },
  { item: 'n8n server (VPS, 4–8 GB RAM)', start: [10, 20], full: [30, 50], note: 'Docker on any cloud; also hosts the LiteLLM gateway' },
  { item: 'Supabase (database, vectors, files)', start: [25, 25], full: [25, 75], note: 'Pro plan; add compute as posts grow' },
  { item: 'Google Workspace mailbox, outreach domain', start: [8, 8], full: [15, 15], note: 'Separate domain protects your main email' },
  { item: 'Email finder (Hunter.io or Apollo)', start: [0, 0], full: [35, 50], note: 'Free tier covers early volume' },
  { item: 'Social media data', start: [0, 50], full: [300, 700], note: 'X API paid tier and a LinkedIn data provider are the big items' },
  { item: 'Voice (speech-to-text, text-to-speech)', start: [0, 5], full: [10, 20], note: 'Only for spoken use' },
  { item: 'Startup database', start: [0, 0], full: [0, 0], note: 'Inc42 Datalabs free tier first; Tracxn is priced on request', quote: true },
] as const

export const API_USAGE = [
  { job: 'Rate new posts', model: 'Haiku 5.5, batch ($0.05 / $0.25)', volume: '100,000 posts × 1,500 / 150', cost: 11 },
  { job: 'Read news', model: 'Haiku 5.5, batch', volume: '5,000 articles × 2,000 / 300', cost: 1 },
  { job: 'Top-50 analyst memos', model: 'Opus 5.5, batch ($2 / $10)', volume: '200 memos × 60,000 / 3,000', cost: 30 },
  { job: 'Jarvis questions', model: 'Opus 5.5, half the input cached', volume: '900 questions × 20,000 / 1,500', cost: 65 },
  { job: 'Outreach drafts and follow-ups', model: 'Opus 5.5', volume: '150 drafts × 5,000 / 500', cost: 5 },
  { job: 'Morning brief', model: 'Opus 5.5', volume: '30 briefs × 30,000 / 1,000', cost: 4 },
] as const

export const ROADMAP = [
  { when: 'Week 1', phase: 'Setup', work: 'Server, n8n, Supabase, LiteLLM gateway, API keys, outreach domain', check: 'Test call reaches all 3 models', done: true },
  { when: 'Weeks 2–3', phase: 'Data pipeline', work: 'W0 loads full DPIIT list with MCA status; hard filters run', check: 'Stage 2 list ready', done: true },
  { when: 'Weeks 4–5', phase: 'Jarvis agent', work: 'Tools, retrieval, memory of your thesis, failover rules', check: '20 test questions pass, on Claude and on a backup', done: false },
  { when: 'Weeks 6–7', phase: 'Signals and scoring', work: 'W1–W3: signs of life, every post rated, scores, memos', check: 'You agree with the top 10', done: false },
  { when: 'Weeks 8–9', phase: 'Outreach and brief', work: 'W4–W6 with approval; Telegram brief; voice', check: 'First 10 approved emails sent', done: false },
  { when: 'Months 3–4', phase: 'Improve', work: 'Paid data sources, weight tuning, labelled data for a possible fine-tune', check: 'Monthly backup test passes', done: false },
] as const

export const RED_FLAG_RULES = [
  'Struck off, dormant or inactive on MCA, or annual filings missing for 2 years or more; a director disqualified',
  'No website, or a parked domain; no activity on any channel for 6 months',
  'Founders working full-time somewhere else',
  'A large following with almost no engagement, a sign of bought followers',
  'A claimed figure that filings contradict',
] as const
