import { ArrowDownUp, ArrowRight, Search } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Breakdown, Delta, PageHead, StatusTag, Trend } from '../../components/bits'
import { STARTUPS, type Startup } from '../../data/startups'

type SortKey = 'score' | 'delta' | 'name' | 'founded'

export default function Top10() {
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [sector, setSector] = useState('All')
  const [sort, setSort] = useState<{ k: SortKey; dir: 1 | -1 }>({ k: 'score', dir: -1 })
  const [peek, setPeek] = useState<Startup>(STARTUPS[0])
  const sectors = ['All', ...Array.from(new Set(STARTUPS.map((s) => s.sector))).sort()]

  const rows = useMemo(() => {
    const ql = q.trim().toLowerCase()
    const list = STARTUPS.map((s, i) => ({ s, rank: i + 1 })).filter(({ s }) =>
      (sector === 'All' || s.sector === sector) &&
      (!ql || [s.name, s.city, s.sector, s.oneLiner, ...s.founders.map((f) => f.name)].join(' ').toLowerCase().includes(ql)))
    const val = (s: Startup) => sort.k === 'score' ? s.score : sort.k === 'delta' ? (s.lastWeek ? s.score - s.lastWeek : 99) : sort.k === 'founded' ? s.founded : 0
    return list.sort((a, b) => sort.k === 'name' ? sort.dir * a.s.name.localeCompare(b.s.name) * -1 : sort.dir * (val(a.s) - val(b.s)))
  }, [q, sector, sort])

  const th = (k: SortKey, label: string) => (
    <th aria-sort={sort.k === k ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
      <button onClick={() => setSort((o) => ({ k, dir: o.k === k ? (o.dir === 1 ? -1 : 1) : -1 }))}>{label} <ArrowDownUp size={12} aria-hidden /></button>
    </th>
  )

  return (
    <>
      <PageHead title="Top 10" sub={<>Scored Monday 14 Dec from 500 fully-scored startups. Score = Σ(weight × percentile) − red-flag penalties, percentiles by sector and age. <span className="faint">Sample data.</span></>} />
      <div className="filters">
        <label className="visually-hidden" htmlFor="q">Search</label>
        <div style={{ position: 'relative' }}>
          <Search size={15} style={{ position: 'absolute', left: 11, top: 11.5, color: 'var(--faint)' }} aria-hidden />
          <input id="q" className="input" style={{ paddingLeft: 32, width: 260 }} placeholder="Name, city, founder…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="seg" role="group" aria-label="Sector">
          {sectors.slice(0, 6).map((x) => <button key={x} aria-pressed={sector === x} onClick={() => setSector(x)}>{x}</button>)}
        </div>
        <label className="visually-hidden" htmlFor="sector">More sectors</label>
        <select id="sector" className="select" value={sector} onChange={(e) => setSector(e.target.value)}>
          {sectors.map((x) => <option key={x}>{x}</option>)}
        </select>
      </div>

      <div className="top-split">
        <div className="table-wrap">
          {rows.length === 0 ? (
            <div className="empty">
              <p>No startup in this week's top 10 matches “{q || sector}”.</p>
              <button className="btn" onClick={() => { setQ(''); setSector('All') }}>Clear filters</button>
            </div>
          ) : (
            <table className="table top-table">
              <thead>
                <tr>
                  <th>#</th>
                  {th('name', 'Startup')}
                  {th('score', 'Score')}
                  {th('delta', 'vs last week')}
                  <th>12 weeks</th>
                  <th>Sector · city</th>
                  <th>Stage</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                <AnimatePresence initial={false}>
                  {rows.map(({ s, rank }) => (
                    <motion.tr
                      layout
                      key={s.id}
                      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                      className={s.flags.length ? 'is-flagged' : ''}
                      onMouseEnter={() => setPeek(s)}
                      onClick={() => nav(`/console/startup/${s.id}`)}
                    >
                      <td className="rank-cell num">{rank}</td>
                      <td className="name-cell"><Link to={`/console/startup/${s.id}`} onFocus={() => setPeek(s)} onClick={(e) => e.stopPropagation()}>{s.name}</Link><small>{s.oneLiner}</small></td>
                      <td className="score-cell"><span className="num">{s.score.toFixed(1)}</span><span className="score-bar" aria-hidden><i style={{ width: `${s.score}%` }} /></span></td>
                      <td><Delta now={s.score} prev={s.lastWeek} /></td>
                      <td><Trend data={s.history} /></td>
                      <td>{s.sector}<small className="muted" style={{ display: 'block', fontSize: 12.5 }}>{s.city}</small></td>
                      <td>{s.stage}</td>
                      <td><StatusTag status={s.status} /></td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </tbody>
            </table>
          )}
        </div>

        <aside className="panel peek" aria-label="Preview">
          <div className="panel-body">
            <AnimatePresence mode="wait">
              <motion.div key={peek.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                <h3>{peek.name}</h3>
                <p className="memo">{peek.memo}</p>
                <Breakdown s={peek} compact />
                <Link to={`/console/startup/${peek.id}`} className="btn btn-sm" style={{ marginTop: 14 }}>Full evidence <ArrowRight /></Link>
              </motion.div>
            </AnimatePresence>
          </div>
        </aside>
      </div>
    </>
  )
}
