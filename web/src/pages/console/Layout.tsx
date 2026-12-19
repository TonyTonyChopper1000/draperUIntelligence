import { Boxes, Coins, Filter, Inbox, LayoutList, Menu, MessageCircle, Moon, Network, Scale, Sun, SunMedium, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import Logo from '../../components/Logo'
import { useReducedMotion } from '../../lib/hooks'
import { useGateway } from '../../lib/gateway'
import { useSmoothScroll } from '../../lib/smooth'
import { setTheme, useTheme } from '../../lib/theme'
import './console.css'

const NAV = [
  { to: 'brief', label: 'Morning brief', icon: Sun },
  { to: 'verdicts', label: 'Verdicts', icon: Scale },
  { to: 'top10', label: 'Top 10', icon: LayoutList },
  { to: 'jarvis', label: 'Jarvis', icon: MessageCircle },
  { to: 'outreach', label: 'Outreach', icon: Inbox },
  { to: 'pipeline', label: 'Pipeline', icon: Filter },
  { to: 'gateway', label: 'Model gateway', icon: Network },
  { to: 'architecture', label: 'Architecture', icon: Boxes },
  { to: 'costs', label: 'Costs', icon: Coins },
]

export default function ConsoleLayout() {
  const loc = useLocation()
  const reduced = useReducedMotion()
  const [open, setOpen] = useState(false)
  const gw = useGateway()
  useSmoothScroll(!reduced)
  const theme = useTheme()
  useEffect(() => { setOpen(false); window.scrollTo(0, 0) }, [loc.pathname])

  return (
    <div className="console">
      <aside className={`rail ${open ? 'is-open' : ''}`} aria-label="Console navigation">
        <div className="rail-top">
          <Link to="/console/brief" className="rail-brand"><Logo /> <span>Startup Intelligence</span></Link>
          <button className="btn btn-ghost btn-sm rail-close" onClick={() => setOpen(false)} aria-label="Close menu"><X /></button>
        </div>
        <nav>
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={({ isActive }) => `rail-link ${isActive ? 'is-active' : ''}`}>
              <Icon aria-hidden /> <span>{label}</span>
              {to === 'outreach' && <span className="rail-count num">2</span>}
            </NavLink>
          ))}
        </nav>
        <Link to="gateway" className={`rail-health is-${gw.active}`}>
          <span className="dot" />
          <span>
            <b>{gw.activeModel.name}</b>
            <small>{gw.active === 'primary' ? 'All AI calls on the primary path' : `Failover: ${gw.activeModel.tier}`}</small>
          </span>
        </Link>
        <p className="rail-foot faint">Sample data. Connect Supabase to go live.</p>
      </aside>
      {open && <div className="rail-scrim" onClick={() => setOpen(false)} />}

      <div className="console-main">
        <header className="topbar">
          <button className="btn btn-ghost btn-sm menu-btn" onClick={() => setOpen(true)} aria-label="Open menu"><Menu /></button>
          <p className="topbar-week muted">Week 51 · scored Monday 14 Dec, 06:12</p>
          <Link to="jarvis" className="ask-box">
            <MessageCircle aria-hidden />
            <span>Ask Jarvis about any startup…</span>
          </Link>
          <button
            className="btn btn-ghost btn-sm theme-toggle"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
          >
            {theme === 'dark' ? <SunMedium /> : <Moon />}
          </button>
        </header>
        <AnimatePresence mode="wait">
          <motion.main
            key={loc.pathname}
            className="console-page"
            initial={reduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          >
            <Outlet />
          </motion.main>
        </AnimatePresence>
      </div>
    </div>
  )
}
