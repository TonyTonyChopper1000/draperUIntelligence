import { useSyncExternalStore } from 'react'
import { MODELS } from '../data/plan'

/*
  Client-side model of the LiteLLM gateway's routing state, for the console.
  In production this would read the gateway's health endpoint.
*/
export type ModelId = (typeof MODELS)[number]['id']
type Health = Record<ModelId, 'up' | 'down'>
export type GatewayEvent = { t: string; text: string; kind: 'info' | 'warn' | 'crit' | 'ok' }

let health: Health = { primary: 'up', bedrock: 'up', trinity: 'up' }
let events: GatewayEvent[] = [
  { t: '06:12', text: 'W3 scoring batch finished on Claude Opus 5.5 (Anthropic API). 50 memos.', kind: 'ok' },
  { t: '03:40', text: 'Anthropic API timeouts. 2 retries failed. Routed 14 calls to Bedrock.', kind: 'warn' },
  { t: '03:55', text: 'Primary healthy for 15 minutes. Switched back to Anthropic API.', kind: 'ok' },
  { t: 'Sun', text: 'Monthly backup test: Trinity Large agreed with Claude on 46 of 50 questions.', kind: 'info' },
]
const listeners = new Set<() => void>()
let snap = compute()

function compute() {
  const order: ModelId[] = ['primary', 'bedrock', 'trinity']
  const active = order.find((m) => health[m] === 'up') ?? null
  return { health, events, active: active ?? 'queued', activeModel: MODELS.find((m) => m.id === active) ?? { id: 'queued', tier: 'Queued', name: 'All models down · jobs queued', host: '', note: '', price: '' } }
}
function emit() { snap = compute(); listeners.forEach((l) => l()) }

export function setHealth(id: ModelId, state: 'up' | 'down') {
  const now = new Date().toTimeString().slice(0, 5)
  const before = snap.active
  health = { ...health, [id]: state }
  const after = compute().active
  const name = MODELS.find((m) => m.id === id)!.name
  const add: GatewayEvent[] = [{ t: now, text: `${name}: ${state === 'down' ? 'error, overload or no reply in 60 s after 2 retries' : 'healthy checks resumed'}.`, kind: state === 'down' ? 'crit' : 'ok' }]
  if (before !== after) {
    const m = MODELS.find((x) => x.id === after)
    add.push(m
      ? { t: now, text: `Routing switched to ${m.name}. Jarvis will say when a backup answered.`, kind: m.id === 'primary' ? 'ok' : 'warn' }
      : { t: now, text: 'All models down. Jobs queued, retry every 15 min, Telegram alert sent.', kind: 'crit' })
  }
  events = [...add.reverse(), ...events].slice(0, 12)
  emit()
}

export function useGateway() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => snap)
}

/** Current routing state outside React (used by the Jarvis store when a question is asked). */
export const getGateway = () => snap
