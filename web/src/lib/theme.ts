import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'
const KEY = 'si-theme'
const listeners = new Set<() => void>()

function current(): Theme {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
}

export function setTheme(t: Theme) {
  document.documentElement.dataset.theme = t
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'light' ? '#f6f3ec' : '#0d0d0b')
  try { localStorage.setItem(KEY, t) } catch { /* private mode */ }
  listeners.forEach((l) => l())
}

// follow the system setting until the person picks one
if (typeof window !== 'undefined') {
  window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', (e) => {
    let saved: string | null = null
    try { saved = localStorage.getItem(KEY) } catch { /* ignore */ }
    if (!saved) { document.documentElement.dataset.theme = e.matches ? 'light' : 'dark'; listeners.forEach((l) => l()) }
  })
}

export function useTheme(): Theme {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, current, () => 'dark')
}
