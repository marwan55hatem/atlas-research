import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import type { Run, RunStatus } from '../api/types'
import { PageHeader } from '../components/Shell'
import { Loading, Panel, Segmented, StatusPill } from '../components/ui'

type Filter = 'all' | 'completed' | 'failed' | 'budget_exhausted'

const linkFor = (run: Run) => {
  const page: Partial<Record<RunStatus, string>> = { completed: 'report', budget_exhausted: 'report', awaiting_approval: 'plan' }
  return `/runs/${run.id}/${page[run.status] ?? 'live'}`
}

const supported = (r: Run) => (r.claims_total ? `${r.claims_supported} of ${r.claims_total}` : 'none')

const METRICS: [string, (r: Run) => string][] = [
  ['Cost', (r) => `$${r.spent_usd.toFixed(2)}`],
  ['Time', (r) => `${Math.floor(r.duration_seconds / 60)}m ${r.duration_seconds % 60}s`],
  ['Claims supported', supported],
  ['Citation precision', (r) => (r.citation_precision === null ? 'not measured' : `${Math.round(r.citation_precision * 100)}%`)],
  ['Critic rounds', (r) => String(r.critic_rounds)],
]

export function History() {
  const runs = useQuery({ queryKey: ['runs'], queryFn: api.listRuns })
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [picked, setPicked] = useState<string[]>([])

  if (!runs.data) return <Loading error={runs.error} />

  const shown = runs.data.filter((r) => (filter === 'all' || r.status === filter) && r.question.toLowerCase().includes(search.trim().toLowerCase()))
  const compared = picked.map((id) => runs.data.find((r) => r.id === id)).filter((r): r is Run => !!r)
  // Keep at most two picks: choosing a third replaces the oldest.
  const pick = (id: string) => setPicked(picked.includes(id) ? picked.filter((p) => p !== id) : [...picked, id].slice(-2))

  return (
    <div className="mx-auto max-w-[1120px] space-y-5 p-4 md:p-8">
      <PageHeader title="History" note="Past runs, what they cost and how well their claims held up. Tick two runs to compare them." />

      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          aria-label="Search questions"
          placeholder="Search questions"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-[10px] border border-line-strong bg-surface px-3 py-2 sm:w-72"
        />
        <Segmented<Filter> label="Filter by status" value={filter} onChange={setFilter} options={[['all', 'All'], ['completed', 'Completed'], ['failed', 'Failed'], ['budget_exhausted', 'Budget stop']]} />
      </div>

      <Panel className="overflow-x-auto" padding="p-0">
        <table className="w-full min-w-[720px] text-start">
          <thead>
            <tr className="border-b border-line text-xs text-ink-3">
              <th className="w-10 p-3">
                <span className="sr-only">Compare</span>
              </th>
              {['Question', 'Status', 'Depth', 'Claims supported', 'Cost', 'Date'].map((h) => (
                <th key={h} className="p-3 text-start font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id} className={picked.includes(r.id) ? 'border-b border-line bg-accent-soft' : 'border-b border-line last:border-0'}>
                <td className="p-3 text-center">
                  <input type="checkbox" checked={picked.includes(r.id)} onChange={() => pick(r.id)} aria-label={`Compare: ${r.question} (${r.model})`} className="size-6 accent-accent" />
                </td>
                <td className="max-w-[360px] p-3">
                  <Link to={linkFor(r)} dir="auto" className="block py-0.5 font-medium hover:text-accent hover:underline">
                    {r.question}
                  </Link>
                  <p className="text-xs text-ink-3">{r.model}</p>
                </td>
                <td className="p-3">
                  <StatusPill status={r.status} />
                </td>
                <td className="p-3 text-ink-2 capitalize">{r.depth}</td>
                <td className="p-3 tabular-nums">{supported(r)}</td>
                <td className="p-3 tabular-nums">${r.spent_usd.toFixed(2)}</td>
                <td className="p-3 whitespace-nowrap text-ink-2">{r.created_at}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!shown.length && <p className="p-6 text-center text-ink-3">No runs match. Clear the search or pick another status.</p>}
      </Panel>

      {compared.length === 2 && (
        <Panel>
          <h2 className="font-semibold">Comparing 2 runs</h2>
          <div className="mt-3 grid gap-4 md:grid-cols-2">
            {compared.map((r, i) => (
              <section key={r.id} aria-label={`Run ${i ? 'B' : 'A'}`} className="rounded-[10px] bg-subtle p-4">
                <h3 className="font-medium">
                  Run {i ? 'B' : 'A'}, {r.model}
                </h3>
                <p dir="auto" className="truncate text-xs text-ink-2">
                  {r.question}
                </p>
                <dl className="mt-3 space-y-1.5">
                  {METRICS.map(([label, value]) => (
                    <div key={label} className="flex justify-between gap-3">
                      <dt className="text-ink-2">{label}</dt>
                      <dd className="font-medium tabular-nums">{value(r)}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
          </div>
          {picked.includes('demo') && picked.includes('demo-20b') && (
            <div className="mt-4 space-y-1 rounded-[10px] bg-subtle p-3 text-xs">
              <p className="font-medium text-ink-2">What changed in “Dialect quality”</p>
              <p className="rounded bg-unsupported-bg px-2 py-1 text-unsupported">
                <del>Small open models match large hosted models on dialect text.</del>
              </p>
              <p className="rounded bg-supported-bg px-2 py-1 text-supported">
                <ins className="no-underline">Performance on formal Arabic does not reliably predict performance on regional dialects.</ins>
              </p>
            </div>
          )}
        </Panel>
      )}
    </div>
  )
}
