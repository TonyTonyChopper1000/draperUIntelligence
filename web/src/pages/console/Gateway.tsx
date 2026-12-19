import { PageHead } from '../../components/bits'
import { MODELS } from '../../data/plan'
import { setHealth, useGateway } from '../../lib/gateway'

const LAT = { primary: '2.1 s', bedrock: '2.4 s', trinity: '3.8 s' }
const CALLS = { primary: '1,204', bedrock: '14', trinity: '0' }

export default function Gateway() {
  const gw = useGateway()
  return (
    <>
      <PageHead title="Model gateway" sub="Every AI call passes one LiteLLM gateway. It retries twice, then sends the same request to the next model in line. Workflows and Jarvis never call a model directly." />
      <div className="gw-lanes">
        {MODELS.map((m, i) => {
          const up = gw.health[m.id] === 'up'
          const active = gw.active === m.id
          return (
            <div key={m.id} className={`lane ${i === 0 ? 'primary' : 'backup'} ${active ? 'is-active' : ''} ${up ? '' : 'is-down'}`}>
              <span className="lane-n">{i + 1}</span>
              <div>
                <h3>{m.name} {active && <span className={`tag ${i === 0 ? 'tag-primary' : 'tag-warn'}`} style={{ marginLeft: 8 }}><span className="dot" />Routing here</span>}</h3>
                <p>{m.tier} · {m.host} · {m.note}</p>
                <p>{m.price}</p>
              </div>
              <div className="lat">p50 latency<span className="num">{up ? LAT[m.id] : '—'}</span></div>
              <div className="lat">calls today<span className="num">{CALLS[m.id]}</span></div>
              <div className="switch-wrap">
                <span>{up ? 'Healthy' : 'Down'}</span>
                <button role="switch" aria-checked={up} aria-label={`${m.name} health (simulate)`} className="switch" onClick={() => setHealth(m.id, up ? 'down' : 'up')} />
              </div>
            </div>
          )
        })}
        {gw.active === 'queued' && <div className="lane is-active" style={{ borderColor: 'var(--crit)', gridTemplateColumns: '1fr' }}><div><h3>All down: jobs queued</h3><p>Retry every 15 min. Telegram alert sent. Bulk post rating waits for Claude to return.</p></div></div>}
      </div>
      <p className="faint" style={{ fontSize: 12.5, marginTop: 10 }}>Use the switches to simulate an outage. Jarvis and the rail tag answers with whichever model the gateway picks.</p>

      <div className="gw-grid">
        <section className="panel">
          <div className="panel-head"><h3>Gateway log</h3></div>
          <div className="panel-body">
            <ul className="events" aria-live="polite">
              {gw.events.map((e, i) => <li key={i}><span className="num faint">{e.t}</span><span className={`dot k-${e.kind}`} /><span>{e.text}</span></li>)}
            </ul>
          </div>
        </section>
        <section className="panel">
          <div className="panel-head"><h3>Rules that make the switch safe</h3></div>
          <div className="panel-body">
            <ol className="rules">
              <li>Prompts and tool definitions are written once, in the gateway's common format, so every model receives the same instructions.</li>
              <li>Answers come back as JSON with a fixed schema; any reply that does not match is rejected and retried.</li>
              <li>A test set of 50 questions and 100 rated posts runs on every backup each month, and before trusting a backup with scoring.</li>
              <li>During a switch, bulk post rating waits for Claude to return; only Jarvis chat and alerts need a live backup.</li>
              <li>Which model produced every score and memo is logged, so results can be re-run on Claude later.</li>
              <li>Switch back to Claude after 15 minutes of healthy checks.</li>
            </ol>
          </div>
        </section>
      </div>
    </>
  )
}
