import { ArrowRight, CornerDownLeft, Mic, MessageCircle, Moon, PanelLeft, Search, SunMedium, Waypoints, type LucideIcon } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { STARTUPS } from '../../data/startups'
import { LIVE } from '../../data/verdicts'
import { useReducedMotion } from '../../lib/hooks'
import { ask, startListening, voiceInSupported } from '../../lib/jarvis/store'
import { setTheme, useTheme } from '../../lib/theme'
import { NAV } from './nav'

type Cmd = { id: string; group: string; label: string; hint?: string; icon: LucideIcon; run: () => void; keywords?: string }

/** ⌘K / Ctrl+K: go anywhere, open any startup, or ask Jarvis. */
export default function CommandPalette({ open, onClose, onToggleRail }: { open: boolean; onClose: () => void; onToggleRail: () => void }) {
  const nav = useNavigate()
  const theme = useTheme()
  const reduced = useReducedMotion()
  const [q, setQ] = useState('')
  const [i, setI] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const restore = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (open) { restore.current = document.activeElement as HTMLElement; setQ(''); setI(0); setTimeout(() => input.current?.focus(), 0) }
    else restore.current?.focus?.()
  }, [open])

  const cmds = useMemo<Cmd[]>(() => {
    const go = (to: string, state?: unknown) => () => { nav(to, state ? { state } : undefined); onClose() }
    return [
      ...NAV.flatMap((g) => g.items.map((n) => ({ id: `nav-${n.to}`, group: 'Go to', label: n.label, hint: g.label, icon: n.icon, run: go(`/console/${n.to}`) }))),
      ...STARTUPS.map((s) => ({ id: `kb-${s.id}`, group: 'Startups', label: s.name, hint: `${s.sector} · ${s.city} · sample`, icon: Waypoints, keywords: `${s.oneLiner} ${s.founders.map((f) => f.name).join(' ')}`, run: go(`/console/startup/${s.id}`) })),
      ...LIVE.verdicts.map((v) => ({ id: `live-${v.id}`, group: 'Startups', label: v.name, hint: `${v.sector} · live scan`, icon: Waypoints, keywords: (v.founders ?? []).map((f) => f.name).join(' '), run: go('/console/verdicts', { open: v.id }) })),
      { id: 'theme', group: 'Actions', label: theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme', icon: theme === 'dark' ? SunMedium : Moon, run: () => { setTheme(theme === 'dark' ? 'light' : 'dark'); onClose() } },
      { id: 'rail', group: 'Actions', label: 'Expand or collapse navigation', icon: PanelLeft, run: () => { onToggleRail(); onClose() } },
      ...(voiceInSupported() ? [{ id: 'voice', group: 'Actions', label: 'Speak to Jarvis', icon: Mic, run: () => { onClose(); nav('/console/jarvis'); setTimeout(startListening, 50) } }] : []),
    ]
  }, [nav, onClose, onToggleRail, theme])

  const results = useMemo(() => {
    const s = q.trim().toLowerCase()
    const hits = s ? cmds.filter((c) => `${c.label} ${c.hint ?? ''} ${c.keywords ?? ''}`.toLowerCase().includes(s)).slice(0, 12) : cmds.filter((c) => c.group !== 'Startups' || c.id.startsWith('kb-')).slice(0, 14)
    const askCmd: Cmd[] = s ? [{ id: 'ask', group: 'Jarvis', label: `Ask Jarvis: “${q.trim()}”`, icon: MessageCircle, run: () => { ask(q.trim()); nav('/console/jarvis'); onClose() } }] : []
    return [...hits.slice(0, 6), ...askCmd, ...hits.slice(6)]
  }, [q, cmds, nav, onClose])

  useEffect(() => { list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }) }, [i])

  let lastGroup = ''
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="cmdk-scrim" onMouseDown={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : 0.16 }}>
          <motion.div
            className="cmdk" role="dialog" aria-modal="true" aria-label="Command palette" onMouseDown={(e) => e.stopPropagation()}
            initial={reduced ? false : { opacity: 0, y: -8, scale: 0.985 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={reduced ? undefined : { opacity: 0, y: -6, scale: 0.99 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') { e.preventDefault(); onClose() }
              else if (e.key === 'ArrowDown') { e.preventDefault(); setI((x) => Math.min(results.length - 1, x + 1)) }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setI((x) => Math.max(0, x - 1)) }
              else if (e.key === 'Enter') { e.preventDefault(); results[i]?.run() }
              else if (e.key === 'Tab') e.preventDefault()
            }}
          >
            <div className="cmdk-input">
              <Search aria-hidden />
              <input
                ref={input} autoFocus value={q} onChange={(e) => { setQ(e.target.value); setI(0) }}
                placeholder="Go to a page, open a startup, or ask Jarvis…" aria-label="Search or ask Jarvis"
                role="combobox" aria-expanded="true" aria-controls="cmdk-list" aria-activedescendant={results[i] ? `cmdk-${results[i].id}` : undefined} autoComplete="off"
              />
              <kbd>Esc</kbd>
            </div>
            <ul className="cmdk-list" id="cmdk-list" role="listbox" ref={list} data-lenis-prevent>
              {results.length === 0 && <li className="cmdk-empty">Nothing matches. Press Enter to ask Jarvis instead.</li>}
              {results.map((c, k) => {
                const head = c.group !== lastGroup
                lastGroup = c.group
                return (
                  <li key={c.id} role="presentation">
                    {head && <p className="cmdk-group" aria-hidden>{c.group}</p>}
                    <div id={`cmdk-${c.id}`} role="option" aria-selected={k === i} className="cmdk-item" onMouseMove={() => setI(k)} onClick={c.run}>
                      <c.icon aria-hidden />
                      <span>{c.label}</span>
                      {c.hint && <small>{c.hint}</small>}
                      {k === i ? <CornerDownLeft aria-hidden className="cmdk-enter" /> : <ArrowRight aria-hidden className="cmdk-go" />}
                    </div>
                  </li>
                )
              })}
            </ul>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
