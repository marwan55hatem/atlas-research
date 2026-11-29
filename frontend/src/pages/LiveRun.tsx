import { useQuery } from '@tanstack/react-query'
import { Square } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api/client'
import type { EventType, RunEvent } from '../api/types'
import { AgentGraph } from '../components/AgentGraph'
import { PageHeader } from '../components/Shell'
import { Button, buttonClass, cx, Loading, Meter, Panel, Segmented, StatusPill } from '../components/ui'
import { summarize, useRunEvents } from '../hooks/useRunEvents'

type Filter = 'all' | 'llm' | 'tools' | 'verdicts'

const FILTERS: Record<Filter, EventType[] | null> = {
  all: null,
  llm: ['llm_call'],
  tools: ['tool_call', 'evidence_stored'],
  verdicts: ['verdict', 'gap_found'],
}

const time = (ts: string) => ts.slice(11, 19)

export function LiveRun({ intervalMs = 700 }: { intervalMs?: number }) {
  const { runId = '' } = useParams()
  const run = useQuery({ queryKey: ['run', runId], queryFn: () => api.getRun(runId) })
  const [stopped, setStopped] = useState(false)
  const [filter, setFilter] = useState<Filter>('all')
  const [selected, setSelected] = useState<number | null>(null)
  const ended = run.data?.status === 'failed' || run.data?.status === 'cancelled'
  const events = useRunEvents(runId, intervalMs, stopped || ended || !run.data)

  if (!run.data) return <Loading error={run.error} />

  const progress = summarize(events)
  const status = stopped ? 'cancelled' : ended ? run.data.status : progress.status
  const finished = status === 'completed' || status === 'cancelled' || status === 'failed'
  const types = FILTERS[filter]
  const shown = events.filter((e) => !types || types.includes(e.type)).reverse()
  const detail: RunEvent | undefined = events.find((e) => e.seq === selected) ?? events.at(-1)
  const stop = () => {
    setStopped(true)
    void api.cancelRun(runId)
  }

  return (
    <div className="space-y-5 p-4 md:p-6 lg:p-8">
      <PageHeader title={run.data.question} note={`${run.data.depth[0].toUpperCase()}${run.data.depth.slice(1)} depth, model ${run.data.model}`}>
        <StatusPill status={status} />
        {status === 'completed' ? (
          <Link to={`/runs/${runId}/report`} className={buttonClass('primary')}>
            Open report
          </Link>
        ) : (
          <Button onClick={stop} disabled={finished}>
            <Square aria-hidden className="size-3.5" /> Stop run
          </Button>
        )}
      </PageHeader>

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-5">
          <Panel padding="p-3">
            <h2 className="px-2 font-semibold">Agents</h2>
            <AgentGraph progress={progress} />
          </Panel>

          <Panel padding="p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-semibold">Events</h2>
              <Segmented<Filter> label="Filter events" value={filter} onChange={setFilter} options={[['all', 'All'], ['llm', 'Model calls'], ['tools', 'Tools'], ['verdicts', 'Verdicts']]} />
            </div>
            {shown.length === 0 ? (
              <p className="py-6 text-center text-ink-3">{events.length ? 'No events of this kind yet.' : ended ? 'This run ended early and has no stored events to show.' : 'Waiting for the first agent step.'}</p>
            ) : (
              <ul className="mt-3 max-h-[380px] overflow-y-auto">
                {shown.map((e) => (
                  <li key={e.seq}>
                    <button
                      type="button"
                      onClick={() => setSelected(e.seq)}
                      aria-pressed={detail?.seq === e.seq}
                      className={cx('grid w-full grid-cols-[auto_1fr_auto] items-baseline gap-x-3 rounded-md px-2 py-2 text-start hover:bg-subtle', detail?.seq === e.seq && 'bg-accent-soft')}
                    >
                      <span className="font-mono text-xs text-ink-3">{time(e.ts)}</span>
                      <span className="min-w-0">
                        <span className="me-2 rounded bg-subtle px-1.5 py-px text-xs font-medium text-ink-2">{e.agent}</span>
                        {e.payload.summary}
                      </span>
                      <span className="text-xs text-ink-3 tabular-nums">{e.cost_usd ? `$${e.cost_usd.toFixed(3)}` : ''}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className="space-y-5">
          <Panel className="space-y-4">
            <h2 className="font-semibold">Budget</h2>
            <Meter label="Dollars" used={progress.usd} cap={run.data.budget_usd} format={(n) => `$${n.toFixed(2)}`} />
            <Meter label="Tokens" used={progress.tokens} cap={run.data.budget_tokens} format={(n) => `${Math.round(n / 1000)}k`} />
            <Meter label="Time" used={progress.seconds} cap={run.data.budget_seconds} format={(n) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`} />
            {status === 'cancelled' && <p className="text-xs text-ink-2">You stopped this run. Everything collected so far is kept.</p>}
          </Panel>

          {detail && (
            <Panel className="space-y-3">
              <div className="flex justify-between gap-3">
                <h2 className="font-semibold">Event {detail.seq}</h2>
                <span className="font-mono text-xs text-accent">{detail.type}</span>
              </div>
              <p className="text-ink-2">{detail.payload.summary}</p>
              <pre dir="ltr" tabIndex={0} aria-label="Raw event" className="max-h-72 overflow-auto rounded-[10px] bg-subtle p-3 font-mono text-xs">
                {JSON.stringify(detail, null, 2)}
              </pre>
            </Panel>
          )}
        </div>
      </div>
    </div>
  )
}
