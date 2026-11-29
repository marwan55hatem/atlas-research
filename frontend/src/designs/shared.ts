// Behaviour shared by the three design concepts. The concepts only differ in how
// these values are drawn, so whichever one wins keeps the same logic and tests.
import { useMutation, useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import type { Depth, Language, Run, RunEvent, RunStatus, SubQuestion } from '../api/types'
import { summarize, useRunEvents } from '../hooks/useRunEvents'

export const STATUS_LABEL: Record<RunStatus, string> = {
  queued: 'Queued',
  planning: 'Planning',
  awaiting_approval: 'Waiting for you',
  researching: 'Researching',
  drafting: 'Drafting',
  verifying: 'Checking claims',
  completed: 'Completed',
  failed: 'Failed',
  cancelled: 'Stopped',
  budget_exhausted: 'Budget used up',
}

export const TOPICS = ['Models', 'Dialects', 'Costs', 'Privacy', 'Evaluation']

export const ESTIMATE: Record<Depth, string> = { quick: '$0.20 to $0.50', standard: '$0.60 to $1.20', deep: '$1.20 to $2.50' }

export const EXAMPLE = 'Which type of language model should a small business use for Arabic customer support, and what are the risks?'

export const money = (n: number) => `$${n.toFixed(2)}`
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`

export function useNewRun(base: string) {
  const navigate = useNavigate()
  const [question, setQuestionValue] = useState('')
  const [depth, setDepth] = useState<Depth>('standard')
  const [language, setLanguage] = useState<Language | 'auto'>('auto')
  const [budget, setBudget] = useState(1.5)
  const [approve, setApprove] = useState(true)
  const [error, setError] = useState('')
  const create = useMutation({
    mutationFn: api.createRun,
    onSuccess: ({ run_id }) => navigate(`${base}/runs/${run_id}/${approve ? 'plan' : 'live'}`),
  })
  const setQuestion = (value: string) => {
    setQuestionValue(value)
    setError('')
  }
  const submit = (event?: { preventDefault(): void }) => {
    event?.preventDefault()
    if (question.trim().length < 10) {
      setError('Write at least 10 characters so the Planner has something to split.')
      return
    }
    create.mutate({ question: question.trim(), depth, language, budget_usd: budget, require_plan_approval: approve })
  }
  return { question, setQuestion, depth, setDepth, language, setLanguage, budget, setBudget, approve, setApprove, error, submit, pending: create.isPending }
}

export function usePlanEditor(runId: string, base: string) {
  const navigate = useNavigate()
  const run = useQuery({ queryKey: ['run', runId], queryFn: () => api.getRun(runId) })
  const plan = useQuery({ queryKey: ['plan', runId], queryFn: () => api.getPlan(runId) })
  const [items, setItems] = useState<SubQuestion[]>([])
  useEffect(() => {
    if (plan.data) setItems(plan.data.sub_questions)
  }, [plan.data])
  const approve = useMutation({
    mutationFn: () => api.approvePlan(runId, { sub_questions: items }),
    onSuccess: () => navigate(`${base}/runs/${runId}/live`),
  })
  const waiting = run.data?.status === 'awaiting_approval'
  return {
    run: run.data,
    error: run.error ?? plan.error,
    items,
    setItems,
    waiting,
    ready: items.length > 0 && items.every((q) => q.text.trim()),
    full: items.length >= 7,
    update: (id: string, text: string) => setItems((all) => all.map((q) => (q.id === id ? { ...q, text } : q))),
    remove: (id: string) => setItems((all) => all.filter((q) => q.id !== id)),
    add: () => setItems((all) => [...all, { id: `new-${Date.now()}`, text: '', rationale: 'Added by you.', queries: [] }]),
    move: (from: number, to: number) =>
      setItems((all) => {
        const next = [...all]
        next.splice(to, 0, ...next.splice(from, 1))
        return next
      }),
    approve: () => approve.mutate(),
    approving: approve.isPending,
  }
}

/** How far the draft has got, judged from the event log. */
export function draftStage(events: RunEvent[]) {
  const has = (test: (e: RunEvent) => boolean) => events.some(test)
  return {
    drafted: has((e) => e.type === 'claim_drafted'),
    judged: has((e) => e.type === 'verdict'),
    revised: has((e) => e.type === 'report_version'),
    done: has((e) => e.type === 'run_completed'),
  }
}

export function useLiveRun(runId: string, intervalMs: number) {
  const run = useQuery({ queryKey: ['run', runId], queryFn: () => api.getRun(runId) })
  const [stopped, setStopped] = useState(false)
  const ended = run.data?.status === 'failed' || run.data?.status === 'cancelled'
  const events = useRunEvents(runId, intervalMs, stopped || ended || !run.data)
  const progress = summarize(events)
  const status: RunStatus = stopped ? 'cancelled' : ended ? run.data!.status : progress.status
  return {
    run: run.data,
    error: run.error,
    events,
    progress,
    status,
    stage: draftStage(events),
    stored: events.filter((e) => e.type === 'evidence_stored').length,
    finished: status === 'completed' || status === 'cancelled' || status === 'failed',
    stop: () => {
      setStopped(true)
      void api.cancelRun(runId)
    },
  }
}

export function useReport(runId: string) {
  const [language, setLanguage] = useState<Language>('en')
  const [openClaim, setOpenClaim] = useState<string | null>(null)
  const report = useQuery({ queryKey: ['report', runId, language], queryFn: () => api.getReport(runId, language) })
  const detail = useQuery({
    queryKey: ['claim', runId, openClaim, language],
    queryFn: () => api.getClaim(runId, openClaim!, language),
    enabled: !!openClaim,
  })
  useEffect(() => {
    if (!openClaim) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpenClaim(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openClaim])
  return {
    language,
    setLanguage,
    dir: (language === 'ar' ? 'rtl' : 'ltr') as 'rtl' | 'ltr',
    report: report.data,
    error: report.error,
    openClaim,
    setOpenClaim,
    detail: openClaim ? detail.data : undefined,
  }
}

export function useHistory() {
  const runs = useQuery({ queryKey: ['runs'], queryFn: api.listRuns })
  const [picked, setPicked] = useState<string[]>([])
  return {
    runs: runs.data,
    error: runs.error,
    picked,
    compared: picked.map((id) => runs.data?.find((r) => r.id === id)).filter((r): r is Run => !!r),
    // At most two picks: a third replaces the oldest.
    pick: (id: string) => setPicked((all) => (all.includes(id) ? all.filter((p) => p !== id) : [...all, id].slice(-2))),
  }
}

export const runPage = (base: string, run: Run) => {
  const page: Partial<Record<RunStatus, string>> = { completed: 'report', budget_exhausted: 'report', awaiting_approval: 'plan' }
  return `${base}/runs/${run.id}/${page[run.status] ?? 'live'}`
}

export const METRICS: [string, (r: Run) => string][] = [
  ['Cost', (r) => money(r.spent_usd)],
  ['Time', (r) => clock(r.duration_seconds)],
  ['Claims supported', (r) => (r.claims_total ? `${r.claims_supported} of ${r.claims_total}` : 'none')],
  ['Citation precision', (r) => (r.citation_precision === null ? 'not measured' : `${Math.round(r.citation_precision * 100)}%`)],
  ['Critic rounds', (r) => String(r.critic_rounds)],
]
