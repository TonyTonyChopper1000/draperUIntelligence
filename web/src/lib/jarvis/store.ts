import { useSyncExternalStore, type ReactNode } from 'react'
import { getGateway } from '../gateway'
import { answer } from './answers'
import { audio, speechPulse, startMic, stopMic } from './audio'

/*
  One Jarvis for the whole console: the conversation, the voice state and the graph focus
  live here so the Morning Brief, the Jarvis page and the command palette share them.
  The ask/answer flow (queued when every model is down, tool trace, model tag, optional
  spoken answer) is the same as the original Jarvis page.
*/

export type Msg = {
  id: number
  role: 'you' | 'jarvis' | 'note'
  body: ReactNode
  text?: string
  speak?: string
  sources?: string[]
  model?: string
  tools?: string[]
  wide?: boolean
  focus?: string[]
}
export type Phase = 'idle' | 'listening' | 'thinking' | 'speaking' | 'error'
type Trace = { t: string; done: boolean }
type JErr = { message: string; retry?: 'listen' | 'ask'; q?: string }

type State = {
  msgs: Msg[]
  busy: boolean
  trace: Trace[]
  listening: boolean
  micAnalysed: boolean
  speaking: boolean
  voiceOut: boolean
  interim: string
  error: JErr | null
  /** knowledge-graph ids the latest answer was built from */
  focus: string[]
  focusSeq: number
}

let s: State = {
  msgs: [], busy: false, trace: [], listening: false, micAnalysed: false, speaking: false,
  voiceOut: false, interim: '', error: null, focus: [], focusSeq: 0,
}
const listeners = new Set<() => void>()
const set = (patch: Partial<State>) => { s = { ...s, ...patch }; listeners.forEach((l) => l()) }
let seq = 0
let timers: number[] = []

export const phaseOf = (x: State): Phase =>
  x.error ? 'error' : x.listening ? 'listening' : x.busy ? 'thinking' : x.speaking ? 'speaking' : 'idle'

export function useJarvis() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => s)
}
export const getJarvis = () => s

/* ---------- asking ---------- */

export function ask(q: string) {
  if (!q.trim() || s.busy) return
  stopSpeaking()
  set({ msgs: [...s.msgs, { id: ++seq, role: 'you', body: q, text: q }], busy: true, error: null, interim: '' })
  const gw = getGateway()
  if (gw.active === 'queued') {
    timers.push(window.setTimeout(() => {
      set({
        msgs: [...s.msgs, { id: ++seq, role: 'jarvis', body: 'All three models are unreachable right now. Your question is queued and will be answered when one recovers; you\'ll get a Telegram message.', model: 'Queued' }],
        busy: false,
      })
    }, 600))
    return
  }
  const a = answer(q)
  const tools = a.tools ?? []
  set({ trace: tools.map((t) => ({ t, done: false })) })
  tools.forEach((_, i) => timers.push(window.setTimeout(() => set({ trace: s.trace.map((x, k) => (k <= i ? { ...x, done: true } : x)) }), 350 + i * 380)))
  timers.push(window.setTimeout(() => {
    timers = []
    set({
      msgs: [...s.msgs, { id: ++seq, role: 'jarvis', ...a, model: gw.activeModel.name }],
      busy: false,
      focus: a.focus ?? [],
      focusSeq: s.focusSeq + 1,
    })
    if (s.voiceOut && a.speak) speak(a.speak)
  }, 450 + tools.length * 380))
}

/** Stop a request that is still being worked on. Nothing partial is shown as an answer. */
export function cancel() {
  if (!s.busy) return
  timers.forEach(clearTimeout)
  timers = []
  set({ busy: false, trace: [], msgs: [...s.msgs, { id: ++seq, role: 'note', body: 'Stopped before Jarvis answered.' }] })
}

export function clearFocus() { set({ focus: [], focusSeq: s.focusSeq + 1 }) }
export function dismissError() { set({ error: null }) }

/* ---------- speaking ---------- */

const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window
export const speechOutSupported = canSpeak

export function speak(text: string) {
  if (!canSpeak()) return
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'en-IN'
  u.rate = 1.02
  u.onboundary = () => speechPulse()
  u.onstart = () => speechPulse()
  const end = () => { if (audio.source === 'speech') audio.source = 'none'; set({ speaking: false }) }
  u.onend = end
  u.onerror = end
  window.speechSynthesis.speak(u)
  set({ speaking: true })
}

export function stopSpeaking() {
  if (canSpeak()) window.speechSynthesis.cancel()
  if (s.speaking) set({ speaking: false })
}

export function setVoiceOut(on: boolean) {
  if (!on) stopSpeaking()
  set({ voiceOut: on })
}

/* ---------- listening ---------- */

type SR = {
  start(): void; stop(): void; abort(): void
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onend: (() => void) | null
  onerror: ((e: { error?: string }) => void) | null
  lang: string; interimResults: boolean
}
const SRClass = () => typeof window === 'undefined' ? undefined
  : ((window as unknown as Record<string, unknown>).SpeechRecognition ?? (window as unknown as Record<string, unknown>).webkitSpeechRecognition) as (new () => SR) | undefined
export const voiceInSupported = () => !!SRClass()

let rec: SR | null = null
let heard = ''
let aborted = false

const ERR: Record<string, string> = {
  'not-allowed': 'Microphone access was blocked. Allow it in your browser\'s site settings, or type your question.',
  'service-not-allowed': 'Microphone access was blocked. Allow it in your browser\'s site settings, or type your question.',
  'no-speech': 'I didn\'t hear anything. Try again, or type your question.',
  'audio-capture': 'No microphone was found. Check that one is connected, or type your question.',
  network: 'Speech recognition needs a network connection. Type your question instead.',
}

/** Starts only from an explicit user action. The microphone is released when listening ends. */
export function startListening() {
  const C = SRClass()
  if (!C || s.listening) return
  stopSpeaking()
  heard = ''
  aborted = false
  const r = new C()
  r.lang = 'en-IN'
  r.interimResults = true
  r.onresult = (e) => {
    heard = Array.from(e.results).map((x) => x[0].transcript).join('')
    set({ interim: heard })
  }
  r.onend = () => {
    stopMic()
    rec = null
    const q = heard.trim()
    heard = ''
    set({ listening: false, micAnalysed: false, interim: aborted ? '' : s.interim })
    if (q && !aborted) ask(q)
  }
  r.onerror = (e) => {
    if (e.error === 'aborted') return
    aborted = true
    set({ error: { message: ERR[e.error ?? ''] ?? `Voice input stopped (${e.error ?? 'unknown error'}). Try again, or type your question.`, retry: 'listen' } })
  }
  rec = r
  set({ listening: true, error: null, interim: '' })
  try { r.start() } catch { set({ listening: false }); return }
  // real level analysis for the visuals; if the browser refuses, visuals fall back to a state animation
  startMic().then((ok) => { if (rec === r) set({ micAnalysed: ok }); else if (ok) stopMic() })
}

/** Finish listening and send what was heard. */
export function stopListening() { rec?.stop() }

/** Stop listening and discard what was heard. */
export function cancelListening() {
  aborted = true
  rec?.abort()
  set({ interim: '' })
}

if (typeof document !== 'undefined') {
  // never keep the microphone open in a background tab
  document.addEventListener('visibilitychange', () => { if (document.hidden && s.listening) cancelListening() })
}

// development only: lets the visual test harness render each voice state without a microphone
if (import.meta.env.DEV && typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).__jarvisDev = { set: (p: Partial<State>) => set(p), speechPulse }
}
