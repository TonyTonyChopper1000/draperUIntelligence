import { ChevronsLeft, ChevronsRight, Menu, Moon, Search, SunMedium, TriangleAlert, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import Logo from '../../components/Logo'
import CommandPalette from '../../components/shell/CommandPalette'
import { NAV, TITLE } from '../../components/shell/nav'
import { OUTREACH } from '../../data/startups'
import { useGateway } from '../../lib/gateway'
import { useMedia, useReducedMotion } from '../../lib/hooks'
import { useSmoothScroll } from '../../lib/smooth'
import { setTheme, useTheme } from '../../lib/theme'
import './console.css'

const RAIL_KEY = 'si-rail'
const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

export default function ConsoleLayout() {
  const loc = useLocation()
  const reduced = useReducedMotion()
  const mobile = useMedia('(max-width: 900px)')
  const [drawer, setDrawer] = useState(false)
  const [wide, setWide] = useState(() => { try { return localStorage.getItem(RAIL_KEY) === 'wide' } catch { return false } })
  const [palette, setPalette] = useState(false)
  const [status, setStatus] = useState(false)
  const gw = useGateway()
  const theme = useTheme()
  const page = loc.pathname.split('/')[2] ?? 'brief'
  const immersive = page === 'brief' || page === 'jarvis'
  useSmoothScroll(!reduced && !immersive)
  useEffect(() => { setDrawer(false); setStatus(false); window.scrollTo(0, 0) }, [loc.pathname])
  useEffect(() => { try { localStorage.setItem(RAIL_KEY, wide ? 'wide' : 'narrow') } catch { /* private mode */ } }, [wide])
  const toggleRail = useCallback(() => setWide((w) => !w), [])
  const closePalette = useCallback(() => setPalette(false), [])

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((p) => !p) }
      if ((e.metaKey || e.ctrlKey) && e.key === '\\') { e.preventDefault(); toggleRail() }
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [toggleRail])

  const statusRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!status) return
    const off = (e: MouseEvent) => { if (!statusRef.current?.contains(e.target as Node)) setStatus(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setStatus(false) }
    document.addEventListener('mousedown', off)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', off); document.removeEventListener('keydown', esc) }
  }, [status])

  const drafts = OUTREACH.filter((d) => d.state === 'draft').length
  const expanded = mobile || wide
  const degraded = gw.active !== 'primary'

  return (
    <div className={`console ${expanded ? 'rail-wide' : 'rail-narrow'} ${immersive ? 'is-immersive' : ''}`}>
      <a className="skip" href="#main">Skip to content</a>
      <aside className={`rail ${drawer ? 'is-open' : ''}`} aria-label="Console navigation">
        <div className="rail-top">
          <Link to="/console/brief" className="rail-brand" aria-label="Startup Intelligence, morning brief"><Logo /><span>Startup Intelligence</span></Link>
          {mobile && <button className="icon-btn" onClick={() => setDrawer(false)} aria-label="Close menu"><X /></button>}
        </div>
        <nav>
          {NAV.map((g) => (
            <div key={g.label} className="rail-group" role="group" aria-label={g.label}>
              <p className="rail-group-label" aria-hidden>{g.label}</p>
              {g.items.map(({ to, label, icon: Icon }) => (
                <NavLink key={to} to={to} className={({ isActive }) => `rail-link ${isActive ? 'is-active' : ''}`} data-tip={label} aria-label={!expanded ? label + (to === 'outreach' && drafts ? `, ${drafts} waiting` : '') : undefined}>
                  <Icon aria-hidden />
                  <span className="rail-text">{label}</span>
                  {to === 'outreach' && drafts > 0 && <span className="rail-count num" aria-label={`${drafts} drafts waiting`}>{drafts}</span>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="rail-foot" ref={statusRef}>
          <button className={`rail-status is-${gw.active}`} onClick={() => setStatus((s) => !s)} aria-expanded={status} aria-controls="sys-status" data-tip="System status">
            <span className="dot" aria-hidden />
            <span className="rail-text">{degraded ? (gw.active === 'queued' ? 'All models down' : 'Backup model active') : 'Systems normal'}</span>
          </button>
          <AnimatePresence>
            {status && (
              <motion.div id="sys-status" className="sys-pop" role="region" aria-label="System status" initial={reduced ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 4 }} transition={{ duration: 0.18 }}>
                <p className="sys-model"><span className={`dot is-${gw.active}`} />{gw.activeModel.name}</p>
                <p className="muted">{gw.active === 'primary' ? 'All AI calls on the primary path.' : gw.active === 'queued' ? 'Jobs are queued and retried every 15 minutes.' : `Failover: ${gw.activeModel.tier}. Jarvis tags answers from the backup.`}</p>
                <p className="faint">Sample data. Connect Supabase to go live.</p>
                <Link to="/console/gateway" className="btn btn-sm">Open model gateway</Link>
              </motion.div>
            )}
          </AnimatePresence>
          {!mobile && (
            <button className="rail-toggle" onClick={toggleRail} aria-label={wide ? 'Collapse navigation' : 'Expand navigation'} data-tip={`${wide ? 'Collapse' : 'Expand'} (${isMac ? '⌘' : 'Ctrl'} \\)`}>
              {wide ? <ChevronsLeft aria-hidden /> : <ChevronsRight aria-hidden />}
              <span className="rail-text">Collapse</span>
            </button>
          )}
        </div>
      </aside>
      {drawer && <div className="rail-scrim" onClick={() => setDrawer(false)} aria-hidden />}

      <div className="console-main">
        <header className="topbar">
          <button className="icon-btn menu-btn" onClick={() => setDrawer(true)} aria-label="Open menu"><Menu /></button>
          <p className="topbar-title">{page === 'startup' ? 'Startup' : TITLE[page] ?? ''}</p>
          {degraded && (
            <Link to="/console/gateway" className={`topbar-alert ${gw.active === 'queued' ? 'is-crit' : ''}`}>
              <TriangleAlert aria-hidden />{gw.active === 'queued' ? 'All models down · jobs queued' : `Running on ${gw.activeModel.tier.toLowerCase()}`}
            </Link>
          )}
          <span className="sample-chip" title="Knowledge base, brief and outreach are sample data until Supabase is connected">Sample data</span>
          <button className="cmdk-trigger" onClick={() => setPalette(true)} aria-label="Search or ask Jarvis" aria-keyshortcuts={isMac ? 'Meta+K' : 'Control+K'}>
            <Search aria-hidden /><span>Search or ask Jarvis</span><kbd>{isMac ? '⌘' : 'Ctrl'} K</kbd>
          </button>
          <button className="icon-btn" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'} title={theme === 'dark' ? 'Light theme' : 'Dark theme'}>
            {theme === 'dark' ? <SunMedium /> : <Moon />}
          </button>
        </header>
        <AnimatePresence mode="wait">
          <motion.main
            id="main"
            key={loc.pathname}
            className={`console-page ${immersive ? 'is-immersive' : ''}`}
            initial={reduced ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          >
            <Outlet />
          </motion.main>
        </AnimatePresence>
      </div>
      <CommandPalette open={palette} onClose={closePalette} onToggleRail={toggleRail} />
    </div>
  )
}
