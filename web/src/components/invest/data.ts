import { STARTUPS } from '../../data/startups'
import { LIVE, PULSE, type Verdict } from '../../data/verdicts'

export type Dataset = 'kb' | 'live'
export type Pick = { v: Verdict; dataset: Dataset }

export const ALL: Pick[] = [
  ...PULSE.verdicts.map((v) => ({ v, dataset: 'kb' as const })),
  ...LIVE.verdicts.map((v) => ({ v, dataset: 'live' as const })),
]

export function investSummary() {
  const kbInvest = PULSE.verdicts.filter((v) => v.verdict === 'invest')
  const liveTrack = LIVE.verdicts.filter((v) => v.verdict === 'track')
  const flagged = PULSE.verdicts.filter((v) => v.reason).length + STARTUPS.filter((s) => s.flags.length).length * 0
  const counts = (vs: Verdict[]) => vs.reduce((a, v) => ({ jobs: a.jobs + v.counts.jobs, posts: a.posts + v.counts.posts, news: a.news + v.counts.news }), { jobs: 0, posts: 0, news: 0 })
  const c = counts([...PULSE.verdicts, ...LIVE.verdicts])
  return {
    kbInvest, liveTrack, flagged,
    steps: [
      { key: 'load', title: 'Load startups', value: PULSE.verdicts.length + LIVE.verdicts.length, unit: 'startups', note: `${PULSE.verdicts.length} tracked · ${LIVE.verdicts.length} found in this month's funding news` },
      { key: 'collect', title: 'Collect activity', value: c.jobs + c.posts + c.news, unit: 'signals', note: `${c.jobs} job postings · ${c.posts} posts · ${c.news} news articles` },
      { key: 'score', title: 'Pulse formula', value: PULSE.verdicts.length + LIVE.verdicts.length, unit: 'scored', note: 'hiring · social · shipping · momentum × integrity × freshness' },
      { key: 'flags', title: 'Red-flag checks', value: [...PULSE.verdicts, ...LIVE.verdicts].filter((v) => v.cons.some((x) => /full-time|contradict|late|ghost/i.test(x))).length, unit: 'flagged', note: 'founders, MCA filings, claims, ghost listings' },
      { key: 'verdict', title: 'Verdicts', value: kbInvest.length, unit: 'invest-ready', note: `${liveTrack.length} from the news scan need MCA checks` },
    ],
  }
}
