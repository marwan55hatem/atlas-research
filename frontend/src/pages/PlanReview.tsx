import { useMutation, useQuery } from '@tanstack/react-query'
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api/client'
import type { SubQuestion } from '../api/types'
import { PageHeader } from '../components/Shell'
import { Button, buttonClass, Loading, Panel, StatusPill } from '../components/ui'

const MAX_QUESTIONS = 7 // the Planner schema caps the plan at 7

export function PlanReview() {
  const { runId = '' } = useParams()
  const navigate = useNavigate()
  const run = useQuery({ queryKey: ['run', runId], queryFn: () => api.getRun(runId) })
  const plan = useQuery({ queryKey: ['plan', runId], queryFn: () => api.getPlan(runId) })
  const [items, setItems] = useState<SubQuestion[]>([])

  useEffect(() => {
    if (plan.data) setItems(plan.data.sub_questions)
  }, [plan.data])

  const approve = useMutation({
    mutationFn: () => api.approvePlan(runId, { sub_questions: items }),
    onSuccess: () => navigate(`/runs/${runId}/live`),
  })

  if (!run.data || !plan.data) return <Loading error={run.error ?? plan.error} />

  const update = (id: string, text: string) => setItems(items.map((q) => (q.id === id ? { ...q, text } : q)))
  const move = (from: number, to: number) => {
    const next = [...items]
    next.splice(to, 0, ...next.splice(from, 1))
    setItems(next)
  }
  const add = () =>
    setItems([...items, { id: `new-${Date.now()}`, text: '', rationale: 'Added by you. Search queries are written when research starts.', queries: [] }])
  const waiting = run.data.status === 'awaiting_approval'
  const ready = items.length > 0 && items.every((q) => q.text.trim())
  const icon = 'rounded-md p-1.5 text-ink-3 hover:bg-subtle hover:text-ink disabled:opacity-30'

  return (
    <div className="mx-auto max-w-[1120px] space-y-6 p-4 md:p-8">
      <PageHeader title={run.data.question} note="Edit, remove, reorder or add sub-questions, then approve to start research.">
        <StatusPill status={run.data.status} />
      </PageHeader>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_300px]">
        <div>
          <ol className="space-y-2.5">
            {items.map((q, i) => (
              <li key={q.id} className="flex gap-3 rounded-[10px] border border-line bg-surface p-4">
                <span className="mt-1 grid size-6 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-medium text-accent">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <textarea
                    aria-label={`Sub-question ${i + 1}`}
                    value={q.text}
                    onChange={(e) => update(q.id, e.target.value)}
                    rows={1}
                    dir="auto"
                    placeholder="Write a sub-question"
                    className="field-sizing-content w-full resize-none rounded-md border border-transparent bg-transparent px-1 py-0.5 font-medium hover:border-line focus:border-line-strong"
                  />
                  <p className="px-1 text-xs text-ink-2">{q.rationale}</p>
                  <ul className="mt-2 flex flex-wrap gap-1.5 px-1">
                    {q.queries.map((query) => (
                      <li key={query} className="rounded-md bg-subtle px-2 py-0.5 text-xs text-ink-2">
                        {query}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-start">
                  <button type="button" className={icon} aria-label={`Move sub-question ${i + 1} up`} disabled={i === 0} onClick={() => move(i, i - 1)}>
                    <ArrowUp className="size-4" />
                  </button>
                  <button type="button" className={icon} aria-label={`Move sub-question ${i + 1} down`} disabled={i === items.length - 1} onClick={() => move(i, i + 1)}>
                    <ArrowDown className="size-4" />
                  </button>
                  <button type="button" className={icon} aria-label={`Remove sub-question ${i + 1}`} onClick={() => setItems(items.filter((x) => x.id !== q.id))}>
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </li>
            ))}
          </ol>
          <Button variant="ghost" className="mt-3" onClick={add} disabled={items.length >= MAX_QUESTIONS}>
            <Plus className="size-4" /> Add sub-question
          </Button>
        </div>

        <Panel>
          <h2 className="font-semibold">Before you approve</h2>
          <dl className="mt-3 space-y-2">
            {[
              ['Sub-questions', `${items.length} of ${MAX_QUESTIONS}`],
              ['Projected spend', '$0.70 to $1.10'],
              ['Budget cap', `$${run.data.budget_usd.toFixed(2)}`],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3">
                <dt className="text-ink-2">{k}</dt>
                <dd className="font-medium tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs text-ink-3">Nothing has been spent on search yet.</p>
          {waiting ? (
            <Button variant="primary" className="mt-4 w-full" disabled={!ready || approve.isPending} onClick={() => approve.mutate()}>
              Approve and start research
            </Button>
          ) : (
            <>
              <p className="mt-3 text-ink-2">This plan is no longer waiting for approval, so changes here are not saved.</p>
              <Link to={`/runs/${runId}/live`} className={`${buttonClass('secondary')} mt-3 w-full`}>
                Open the run
              </Link>
            </>
          )}
          {waiting && !ready && <p className="mt-2 text-xs text-unsupported">Every sub-question needs text, and the plan needs at least one.</p>}
        </Panel>
      </div>
    </div>
  )
}
