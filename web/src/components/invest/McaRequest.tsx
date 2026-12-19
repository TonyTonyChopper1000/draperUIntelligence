import { Download, ExternalLink, Save } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import type { Verdict } from '../../data/verdicts'
import { CIN_RE, preview, saveMca, toCsv, useMca, type McaRecord, type McaStatus } from '../../lib/mca'

const STATUSES: McaStatus[] = ['Active', 'Strike Off', 'Dormant', 'Under process of striking off', 'Amalgamated']
const NAME = { invest: 'Invest', track: 'Track', watch: 'Watch', pass: 'Pass' } as const
const LINKS = [
  ['MCA master data (CIN, status, filings)', 'https://www.mca.gov.in/content/mca/global/en/mca/master-data/MDS.html'],
  ['Startup India: verify DPIIT recognition', 'https://www.startupindia.gov.in/'],
  ['GST: search taxpayer', 'https://services.gst.gov.in/services/searchtp'],
]

function McaCard({ v }: { v: Verdict }) {
  const all = useMca()
  const saved = all[v.id]
  const [f, setF] = useState<Omit<McaRecord, 'savedAt'>>(saved ?? { cin: '', status: 'Active', incorporated: '', lastFiling: '', filingsOnTime: true, dpiit: false, dpiitNo: '', gstActive: true })
  const [touched, setTouched] = useState(false)
  const cinOk = CIN_RE.test(f.cin.trim().toUpperCase())
  const set = <K extends keyof typeof f>(k: K, val: (typeof f)[K]) => setF((x) => ({ ...x, [k]: val }))
  const p = saved ? preview(v, saved) : null
  const id = (k: string) => `mca-${v.id}-${k}`

  return (
    <div className="mca-card">
      <header><b>{v.name}</b><span className="muted">{[v.sector, v.stage, v.last_amount].filter(Boolean).join(' · ')}</span></header>
      <form onSubmit={(e) => { e.preventDefault(); setTouched(true); if (cinOk) saveMca(v.id, { ...f, cin: f.cin.trim().toUpperCase(), savedAt: new Date().toISOString() }) }}>
        <div className="mca-grid">
          <label htmlFor={id('cin')}>CIN
            <input id={id('cin')} className="input num" value={f.cin} onChange={(e) => set('cin', e.target.value)} placeholder="U72900KA2023PTC123456" aria-invalid={touched && !cinOk} aria-describedby={id('cin-err')} />
          </label>
          <label htmlFor={id('status')}>MCA status
            <select id={id('status')} className="select" value={f.status} onChange={(e) => set('status', e.target.value as McaStatus)}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
          </label>
          <label htmlFor={id('inc')}>Incorporated
            <input id={id('inc')} type="date" className="input" value={f.incorporated} onChange={(e) => set('incorporated', e.target.value)} />
          </label>
          <label htmlFor={id('last')}>Last annual filing
            <input id={id('last')} className="input" value={f.lastFiling} onChange={(e) => set('lastFiling', e.target.value)} placeholder="FY 2025-26" />
          </label>
        </div>
        {touched && !cinOk && <p id={id('cin-err')} className="mca-err">A CIN is 21 characters, like U72900KA2023PTC123456. Check it on MCA master data.</p>}
        <div className="mca-checks">
          <label><input type="checkbox" checked={f.filingsOnTime} onChange={(e) => set('filingsOnTime', e.target.checked)} /> Annual filings on time</label>
          <label><input type="checkbox" checked={f.dpiit} onChange={(e) => set('dpiit', e.target.checked)} /> DPIIT recognised</label>
          {f.dpiit && <input className="input" aria-label="DPIIT certificate number" value={f.dpiitNo} onChange={(e) => set('dpiitNo', e.target.value)} placeholder="DIPP number" />}
          <label><input type="checkbox" checked={f.gstActive} onChange={(e) => set('gstActive', e.target.checked)} /> GST active</label>
          <button className="btn btn-primary btn-sm" type="submit"><Save /> {saved ? 'Update' : 'Save'}</button>
        </div>
      </form>
      <AnimatePresence>
        {p && (
          <motion.div className="mca-result" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
            {p.struck
              ? <p><b>Pass.</b> MCA status “{saved!.status}” rules out investing until it is restored.</p>
              : <p>
                  Legal <b className="num">{p.legal}</b> · fundamentals <span className="num">{v.fundamentals?.toFixed(1) ?? '—'}</span> → <b className="num">{p.fundamentals.toFixed(1)}</b> ·
                  {' '}investability <span className="num">{v.investability.toFixed(1)}</span> → <b className="num">{p.investability.toFixed(1)}</b> ·
                  {' '}formula verdict <b>{NAME[p.formula as keyof typeof NAME]}</b>
                  {p.held && <> (scores qualify for Invest; held because activity data covers only {Math.round(v.confidence * 100)}% of sources)</>}
                </p>}
            <p className="faint">Saved in this browser. On the next engine run, Claude re-reads the case with these details and makes the call.</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/** Jarvis asks for the MCA details it needs to clear the strongest startups. */
export default function McaRequest({ picks }: { picks: Verdict[] }) {
  const all = useMca()
  const n = Object.keys(all).length
  const download = () => {
    const url = URL.createObjectURL(new Blob([toCsv(all)], { type: 'text/csv' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: 'mca.csv' })
    a.click()
    URL.revokeObjectURL(url)
  }
  if (!picks.length) return <p>Every startup I'd take further already has its legal checks.</p>
  return (
    <div className="mca-request">
      <p>
        To clear {picks.map((p) => p.name).join(' and ')} for a meeting, I need their MCA details: CIN, company status, filings and DPIIT recognition.
        Look them up below and tell me here; I'll rescore straight away.
      </p>
      <ul className="mca-links">
        {LINKS.map(([l, u]) => <li key={u}><a href={u} target="_blank" rel="noreferrer noopener"><ExternalLink aria-hidden /> {l}</a></li>)}
      </ul>
      {picks.map((v) => <McaCard key={v.id} v={v} />)}
      {n > 0 && <button className="btn btn-sm" onClick={download}><Download /> Download mca.csv ({n})</button>}
    </div>
  )
}
