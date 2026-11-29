import { lazy, Suspense } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import { Shell } from './components/Shell'
import { Loading } from './components/ui'
import { History } from './pages/History'
import { NewRun } from './pages/NewRun'
import { PlanReview } from './pages/PlanReview'
import { Report } from './pages/Report'

const Designs = lazy(() => import('./designs/Designs'))
const LiveRun = lazy(() => import('./pages/LiveRun').then((m) => ({ default: m.LiveRun })))

function NotFound() {
  return (
    <p className="p-8 text-ink-2">
      There is no page here.{' '}
      <Link to="/" className="text-accent underline">
        Start a new research question
      </Link>
      .
    </p>
  )
}

function CurrentDesign({ intervalMs }: { intervalMs?: number }) {
  return (
    <Shell>
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route path="/" element={<NewRun />} />
          <Route path="/runs/:runId/plan" element={<PlanReview />} />
          <Route path="/runs/:runId/live" element={<LiveRun intervalMs={intervalMs} />} />
          <Route path="/runs/:runId/report" element={<Report />} />
          <Route path="/history" element={<History />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </Shell>
  )
}

export function App({ intervalMs }: { intervalMs?: number }) {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route path="/designs/*" element={<Designs intervalMs={intervalMs} />} />
        <Route path="*" element={<CurrentDesign intervalMs={intervalMs} />} />
      </Routes>
    </Suspense>
  )
}
