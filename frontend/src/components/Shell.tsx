import { Activity, FileText, Globe, History, Moon, Plus } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { DEMO_RUN_ID } from '../api/client'
import { cx, Toggle } from './ui'

const NAV = [
  { to: '/', label: 'New research', icon: Plus },
  { to: `/runs/${DEMO_RUN_ID}/live`, label: 'Live run', icon: Activity },
  { to: `/runs/${DEMO_RUN_ID}/report`, label: 'Report', icon: FileText },
  { to: '/history', label: 'History', icon: History },
]

function useTheme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  const set = (value: boolean) => {
    setDark(value)
    document.documentElement.classList.toggle('dark', value)
    try {
      localStorage.setItem('atlas-theme', value ? 'dark' : 'light')
    } catch {
      // Private browsing: the choice just lasts until reload.
    }
  }
  return [dark, set] as const
}

export function Shell({ children }: { children: ReactNode }) {
  const [dark, setDark] = useTheme()
  return (
    <div className="min-h-dvh md:flex">
      <aside className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-surface px-4 py-3 md:sticky md:top-0 md:h-dvh md:w-60 md:flex-col md:items-stretch md:gap-1 md:border-e md:border-b-0 md:py-5">
        <p className="flex items-center gap-2 px-2.5 text-[17px] font-semibold md:mb-4">
          <Globe aria-hidden className="size-5 text-accent" />
          Atlas Research
        </p>
        <nav aria-label="Main" className="order-last grid w-full grid-cols-4 gap-1 md:order-none md:flex md:flex-col">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end
              className={({ isActive }) =>
                cx(
                  'flex flex-col items-center gap-1 rounded-[10px] px-1 py-1.5 text-center text-xs font-medium md:flex-row md:gap-2.5 md:px-2.5 md:py-2 md:text-sm',
                  isActive ? 'bg-accent-soft text-accent' : 'text-ink-2 hover:bg-subtle',
                )
              }
            >
              <Icon aria-hidden className="size-[18px]" />
              {label}
            </NavLink>
          ))}
        </nav>
        <Link to="/designs" className="px-2.5 py-1 font-medium text-accent underline-offset-4 hover:underline md:mt-auto">
          See the 6 new designs
        </Link>
        <div className="ms-auto flex items-center gap-2.5 px-2.5 text-ink-2 md:ms-0">
          <Moon aria-hidden className="size-[18px]" />
          <span className="flex-1 font-medium">Dark mode</span>
          <Toggle checked={dark} onChange={setDark} label="Dark mode" />
        </div>
        <p className="hidden rounded-[10px] bg-partial-bg px-3 py-2 text-xs text-partial md:mt-3 md:block">
          Sample data. The research backend is not connected yet, so runs and sources are examples.
        </p>
      </aside>
      <main className="min-w-0 flex-1">
        <p className="bg-partial-bg px-4 py-1.5 text-xs text-partial md:hidden">Sample data: the backend is not connected yet.</p>
        {children}
      </main>
    </div>
  )
}

export function PageHeader({ title, note, children }: { title: string; note?: ReactNode; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[22px] font-semibold leading-snug tracking-tight">{title}</h1>
        {note && <p className="mt-1 text-ink-2">{note}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  )
}
