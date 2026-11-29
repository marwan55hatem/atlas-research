import { useEffect, useState } from 'react'
import { api } from '../api/client'
import type { RunEvent, RunStatus } from '../api/types'

export type NodeStatus = 'idle' | 'running' | 'done' | 'failed'

export interface RunProgress {
  planner: NodeStatus
  researchers: NodeStatus[]
  writer: NodeStatus
  critic: NodeStatus
  status: RunStatus
  criticRounds: number
  gapsSent: boolean
  usd: number
  tokens: number
  seconds: number
}

const PHASE: Record<string, NodeStatus> = { start: 'running', done: 'done', failed: 'failed' }

/** Everything the graph and budget meter show is derived from the event log alone. */
export function summarize(events: RunEvent[]): RunProgress {
  const p: RunProgress = {
    planner: 'idle',
    researchers: Array<NodeStatus>(5).fill('idle'),
    writer: 'idle',
    critic: 'idle',
    status: events.length ? 'planning' : 'queued',
    criticRounds: 0,
    gapsSent: false,
    usd: 0,
    tokens: 0,
    seconds: 0,
  }
  for (const e of events) {
    p.usd += e.cost_usd
    p.tokens += e.tokens_in + e.tokens_out
    const next = e.payload.phase ? PHASE[e.payload.phase] : undefined
    if (e.type === 'plan_created') p.status = 'awaiting_approval'
    if (e.type === 'plan_approved') p.status = 'researching'
    if (e.agent === 'planner' && next) p.planner = next
    if (e.agent === 'researcher' && e.payload.researcher && next) {
      p.researchers[e.payload.researcher - 1] = next
    }
    if (e.agent === 'writer') {
      if (next) p.writer = next
      if (p.status === 'researching') p.status = 'drafting'
    }
    if (e.agent === 'critic') {
      p.status = 'verifying'
      p.critic = next ?? 'running'
      if (e.type === 'verdict') p.criticRounds += 1
    }
    if (e.type === 'gap_found') p.gapsSent = true
    if (e.type === 'run_completed') p.status = 'completed'
    if (e.type === 'run_failed') p.status = 'failed'
  }
  if (events.length > 1) {
    p.seconds = Math.round((Date.parse(events[events.length - 1].ts) - Date.parse(events[0].ts)) / 1000)
  }
  return p
}

export function useRunEvents(runId: string, intervalMs: number, stopped: boolean) {
  const [events, setEvents] = useState<RunEvent[]>([])

  useEffect(() => setEvents([]), [runId])

  useEffect(() => {
    if (stopped) return
    // Like Last-Event-ID: resume after the newest event already received.
    let last = 0
    setEvents((current) => {
      last = current.at(-1)?.seq ?? 0
      return current
    })
    return api.subscribeEvents(
      runId,
      (event) => setEvents((current) => (current.some((e) => e.seq === event.seq) ? current : [...current, event])),
      intervalMs,
      last,
    )
  }, [runId, intervalMs, stopped])

  return events
}
