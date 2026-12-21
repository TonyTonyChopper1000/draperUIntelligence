import { CheckCircle2, Clock, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { PageHead } from '../../components/bits'
import SievePanel from '../../components/SievePanel'
import { FUNNEL, WORKFLOWS } from '../../data/plan'

const RUNS: Record<string, { state: 'ok' | 'run' | 'wait'; last: string; next: string; note: string }> = {
  W0: { state: 'ok', last: 'Sun 13 Dec 22:00', next: 'Sun 20 Dec 22:00', note: '2,50,046 loaded · 21,480 passed hard filters' },
  W1: { state: 'ok', last: 'Mon 14 Dec 01:30', next: 'Mon 21 Dec 01:30', note: '4,212 alive · 17,268 dropped with reasons' },
  W2: { state: 'run', last: 'Today 05:00', next: 'running', note: '1,873 posts rated this week · batch 3 of 4' },
  W3: { state: 'ok', last: 'Mon 14 Dec 06:12', next: 'Mon 21 Dec 05:00', note: '500 scored · 50 memos · top 10 published' },
  W4: { state: 'wait', last: 'Thu 17 Dec 18:40', next: 'on your approval', note: '2 drafts waiting' },
  W5: { state: 'ok', last: 'Today 07:30', next: 'Tomorrow 07:30', note: '1 follow-up due · 1 reply sorted as positive' },
  W6: { state: 'ok', last: 'Today 08:00', next: 'Tomorrow 08:00', note: 'Brief sent to Telegram, text + audio' },
}
const ACTUAL = [250046, 21480, 4212, 500, 50, 10]

const STATE_LABEL = { all: 'All', run: 'Running', wait: 'Waiting on you', ok: 'Done' } as const

export default function Pipeline() {
  const max = Math.log10(ACTUAL[0])
  const [state, setState] = useState<keyof typeof STATE_LABEL>('all')
  const flows = WORKFLOWS.filter((w) => state === 'all' || RUNS[w.id].state === state)
  return (
    <>
      <PageHead title="Pipeline" sub="Each stage costs more per startup than the one before, so cheap checks always run first. Counts are this week's run against the plan's targets." />
      <SievePanel counts={ACTUAL} />
      <section className="panel" style={{ marginTop: 20 }}>
        <div className="panel-head"><h3>Filter funnel · week 51</h3><span className="muted" style={{ fontSize: 13 }}>bar length on a log scale</span></div>
        <div className="panel-body funnel-viz">
          {FUNNEL.map((f, i) => (
            <div className="fv-row" key={f.id}>
              <div><b>{f.stage}</b><small>{f.who}</small></div>
              <div className="fv-bar" title={f.what}><i style={{ width: `${(Math.log10(ACTUAL[i]) / max) * 100}%`, animationDelay: `${i * 80}ms` }} /><span>{f.what}</span></div>
              <div className="num">{ACTUAL[i].toLocaleString('en-IN')}<small style={{ display: 'block' }}>target {f.label}</small></div>
            </div>
          ))}
        </div>
      </section>

      <section className="panel" style={{ marginTop: 20 }}>
        <div className="panel-head">
          <h3>Workflows (n8n) <span className="muted" style={{ fontSize: 13, fontWeight: 400 }}>· anything that sends a message waits for your approval</span></h3>
          <div className="seg" role="group" aria-label="Filter workflows by state">
            {(Object.keys(STATE_LABEL) as (keyof typeof STATE_LABEL)[]).map((k) => (
              <button key={k} aria-pressed={state === k} onClick={() => setState(k)}>{STATE_LABEL[k]} <span className="num faint">{k === 'all' ? WORKFLOWS.length : WORKFLOWS.filter((w) => RUNS[w.id].state === k).length}</span></button>
            ))}
          </div>
        </div>
        <div className="panel-body" style={{ overflowX: 'auto' }}>
          <table className="table wf-table">
            <thead><tr><th>ID</th><th>Workflow</th><th>Trigger</th><th>Model</th><th>Last run</th><th>Result</th><th>Next</th></tr></thead>
            <tbody>
              {flows.map((w) => {
                const r = RUNS[w.id]
                const Icon = r.state === 'ok' ? CheckCircle2 : r.state === 'run' ? Loader2 : Clock
                return (
                  <tr key={w.id}>
                    <td>{w.id}</td>
                    <td><b style={{ fontWeight: 600 }}>{w.name}</b><small className="muted" style={{ display: 'block', fontSize: 12.5, maxWidth: '46ch' }}>{w.steps}</small></td>
                    <td>{w.trigger}</td>
                    <td className="muted">{w.model}</td>
                    <td><span className={`run-state ${r.state}`}><Icon size={14} className={r.state === 'run' ? 'spin' : ''} /> {r.last}</span></td>
                    <td className="muted">{r.note}</td>
                    <td className="num" style={{ fontSize: 13 }}>{r.next}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}
