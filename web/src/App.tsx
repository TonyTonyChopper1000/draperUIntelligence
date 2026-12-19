import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import ConsoleLayout from './pages/console/Layout'

const Brief = lazy(() => import('./pages/console/Brief'))
const Top10 = lazy(() => import('./pages/console/Top10'))
const StartupView = lazy(() => import('./pages/console/StartupView'))
const Pipeline = lazy(() => import('./pages/console/Pipeline'))
const Jarvis = lazy(() => import('./pages/console/Jarvis'))
const Outreach = lazy(() => import('./pages/console/Outreach'))
const Gateway = lazy(() => import('./pages/console/Gateway'))
const Architecture = lazy(() => import('./pages/console/Architecture'))
const Costs = lazy(() => import('./pages/console/Costs'))
const Verdicts = lazy(() => import('./pages/console/Verdicts'))

function Loading() {
  return <div className="route-loading" role="status"><span className="visually-hidden">Loading</span></div>
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/console/brief" replace />} />
      <Route path="/console" element={<ConsoleLayout />}>
        <Route index element={<Navigate to="brief" replace />} />
        {(
          [
            ['brief', Brief], ['verdicts', Verdicts], ['top10', Top10], ['startup/:id', StartupView], ['pipeline', Pipeline],
            ['jarvis', Jarvis], ['outreach', Outreach], ['gateway', Gateway], ['architecture', Architecture], ['costs', Costs],
          ] as const
        ).map(([path, Page]) => (
          <Route key={path} path={path} element={<Suspense fallback={<Loading />}><Page /></Suspense>} />
        ))}
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
