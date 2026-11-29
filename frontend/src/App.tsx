import { Moon, Sun } from 'lucide-react'
import { MotionConfig } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { DEMO_RUN_ID } from './api/client'
import { History } from './pages/History'
import { LiveRun } from './pages/LiveRun'
import { NewRun } from './pages/NewRun'
import { PlanReview } from './pages/PlanReview'
import { Report } from './pages/Report'
import './canvas.css'

function ThemeButton() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  const toggle = () => {
    const next = !dark
    setDark(next)
    document.documentElement.classList.toggle('dark', next)
    try {
      localStorage.setItem('atlas-theme', next ? 'dark' : 'light')
    } catch {
      // Private browsing: the choice just lasts until reload.
    }
  }
  const Icon = dark ? Sun : Moon
  return (
    <button type="button" onClick={toggle} aria-pressed={dark} aria-label="Dark mode">
      <Icon aria-hidden size={17} />
    </button>
  )
}

function NotFound() {
  return (
    <p className="cv-wrap cv-soft">
      There is no page here.{' '}
      <Link to="/" className="underline">
        Start a new research question
      </Link>
      .
    </p>
  )
}

export function App({ intervalMs }: { intervalMs?: number }) {
  const main = useRef<HTMLElement>(null)
  const { pathname } = useLocation()
  useEffect(() => {
    void main.current?.scrollTo?.(0, 0)
  }, [pathname])

  return (
    <MotionConfig reducedMotion="user">
      <div className="canvas">
        <main className="cv-main" ref={main}>
          <Routes>
            <Route path="/" element={<NewRun />} />
            <Route path="/runs/:runId/plan" element={<PlanReview />} />
            <Route path="/runs/:runId/live" element={<LiveRun intervalMs={intervalMs} />} />
            <Route path="/runs/:runId/report" element={<Report />} />
            <Route path="/history" element={<History />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>
        <div className="cv-bar">
          <nav className="cv-tools" aria-label="Main">
            <NavLink to="/" end>
              New
            </NavLink>
            <NavLink to={`/runs/${DEMO_RUN_ID}/live`}>Live run</NavLink>
            <NavLink to={`/runs/${DEMO_RUN_ID}/report`}>Report</NavLink>
            <NavLink to="/history">History</NavLink>
            <ThemeButton />
          </nav>
          <p className="cv-sample" title="The research backend is not connected yet, so runs and sources are examples.">
            Sample data
          </p>
        </div>
      </div>
    </MotionConfig>
  )
}
