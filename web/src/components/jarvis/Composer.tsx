import { ArrowUp, Check, Mic, RotateCcw, Square, Volume2, VolumeX, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import {
  ask, cancel, cancelListening, dismissError, phaseOf, setVoiceOut, speechOutSupported, startListening,
  stopListening, stopSpeaking, useJarvis, voiceInSupported,
} from '../../lib/jarvis/store'

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

/** The single command input for Jarvis: voice, text, and the controls for whatever Jarvis is doing now. */
export default function Composer({ suggestions = [], autoFocusKey = true, compact = false, placeholder }: { suggestions?: string[]; autoFocusKey?: boolean; compact?: boolean; placeholder?: string }) {
  const j = useJarvis()
  const phase = phaseOf(j)
  const [text, setText] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const micOk = voiceInSupported()
  const outOk = speechOutSupported()

  // "/" focuses the composer from anywhere that is not already a text field
  useEffect(() => {
    if (!autoFocusKey) return
    const on = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !/INPUT|TEXTAREA|SELECT/.test(el.tagName) && !el.isContentEditable) {
        e.preventDefault()
        input.current?.focus()
      }
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [autoFocusKey])

  const submit = (q: string) => { if (!q.trim()) return; ask(q); setText('') }
  const value = j.listening ? j.interim : text
  const current = j.trace.find((x) => !x.done)?.t

  return (
    <div className={`composer-wrap ${compact ? 'is-compact' : ''}`}>
      <form
        className={`composer is-${phase}`}
        onSubmit={(e) => { e.preventDefault(); submit(text) }}
        onKeyDown={(e) => {
          if (e.key !== 'Escape') return
          if (j.listening) cancelListening()
          else if (j.busy) cancel()
          else if (j.speaking) stopSpeaking()
        }}
      >
        <button
          type="button"
          className={`cmp-mic ${j.listening ? 'is-on' : ''}`}
          onClick={() => (j.listening ? stopListening() : startListening())}
          disabled={!micOk || j.busy}
          aria-pressed={j.listening}
          aria-label={!micOk ? 'Voice input is not supported in this browser' : j.listening ? 'Stop listening and send' : 'Speak to Jarvis'}
          title={!micOk ? 'Voice input needs Chrome, Edge or Safari' : j.listening ? 'Stop listening and send' : 'Speak to Jarvis'}
        >
          {j.listening ? <Check /> : <Mic />}
        </button>
        <label htmlFor="jarvis-input" className="visually-hidden">Ask Jarvis</label>
        <input
          id="jarvis-input"
          ref={input}
          className="cmp-input"
          placeholder={j.listening ? 'Listening…' : placeholder ?? 'Ask Jarvis about your startup universe…'}
          value={value}
          onChange={(e) => setText(e.target.value)}
          readOnly={j.listening}
          autoComplete="off"
          enterKeyHint="send"
        />
        {!value && !j.listening && !compact && <kbd className="cmp-kbd" aria-hidden>/</kbd>}
        {outOk && (
          <button type="button" className="cmp-icon" onClick={() => setVoiceOut(!j.voiceOut)} aria-pressed={j.voiceOut} aria-label={j.voiceOut ? 'Mute spoken answers' : 'Speak answers aloud'} title={j.voiceOut ? 'Spoken answers on' : 'Spoken answers off'}>
            {j.voiceOut ? <Volume2 /> : <VolumeX />}
          </button>
        )}
        {j.listening ? (
          <button type="button" className="cmp-icon" onClick={cancelListening} aria-label="Cancel listening" title="Cancel (Esc)"><X /></button>
        ) : j.busy ? (
          <button type="button" className="cmp-send is-stop" onClick={cancel} aria-label="Stop this request" title="Stop (Esc)"><Square /></button>
        ) : j.speaking ? (
          <button type="button" className="cmp-send is-stop" onClick={stopSpeaking} aria-label="Stop speaking" title="Stop speaking (Esc)"><Square /></button>
        ) : (
          <button type="submit" className="cmp-send" disabled={!text.trim()} aria-label="Send"><ArrowUp /></button>
        )}
      </form>

      <p className={`cmp-status is-${phase}`} role="status" aria-live="polite">
        {phase === 'listening' && <><span className="cmp-dot" aria-hidden />Microphone on{j.micAnalysed ? '' : ' (level not measured)'}. Press <Check aria-label="check" className="inline-ico" /> to send, Esc to cancel.</>}
        {phase === 'thinking' && <><span className="cmp-dot" aria-hidden />Working{current ? <> · <code>{current}</code></> : '…'}</>}
        {phase === 'speaking' && <><span className="cmp-dot" aria-hidden />Speaking · <button className="link-btn" onClick={stopSpeaking}>Stop</button></>}
        {phase === 'error' && j.error && (
          <>
            <span className="cmp-err">{j.error.message}</span>
            {j.error.retry === 'listen' && micOk && <button className="link-btn" onClick={() => { dismissError(); startListening() }}><RotateCcw className="inline-ico" aria-hidden /> Try again</button>}
            <button className="link-btn" onClick={() => { dismissError(); input.current?.focus() }}>Type instead</button>
          </>
        )}
        {phase === 'idle' && !compact && <span className="faint">Voice or text · <kbd>/</kbd> to type · <kbd>{isMac ? '⌘' : 'Ctrl'} K</kbd> for everything</span>}
      </p>

      {suggestions.length > 0 && phase === 'idle' && (
        <div className="cmp-suggest" role="group" aria-label="Suggested questions">
          {suggestions.map((q) => <button key={q} type="button" onClick={() => submit(q)}>{q}</button>)}
        </div>
      )}
    </div>
  )
}
