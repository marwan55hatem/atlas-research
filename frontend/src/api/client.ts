// The only place the UI gets data from. Today it serves sample data; connecting the
// FastAPI backend means replacing the bodies here, one per endpoint.
import { DEMO_RUN_ID, SAMPLE_PLAN, SAMPLE_RUNS, sampleEvents, sampleReport, sampleRounds } from './mock'
import type { ClaimDetail, Language, NewRunRequest, Plan, Report, Run, RunEvent } from './types'

let runs: Run[] = []
let plans = new Map<string, Plan>()

export const resetMockData = () => {
  runs = SAMPLE_RUNS.map((r) => ({ ...r }))
  plans = new Map()
}
resetMockData()

const findRun = (id: string): Run => {
  const run = runs.find((r) => r.id === id)
  if (!run) throw new Error(`No run called "${id}". Open History to pick one.`)
  return run
}

export const api = {
  /** POST /api/runs */
  async createRun(request: NewRunRequest): Promise<{ run_id: string }> {
    const id = `run-${runs.length + 1}`
    runs.unshift({
      ...SAMPLE_RUNS[0],
      id,
      question: request.question,
      depth: request.depth,
      budget_usd: request.budget_usd,
      status: request.require_plan_approval ? 'awaiting_approval' : 'researching',
      spent_usd: 0,
      claims_supported: 0,
      claims_total: 0,
      citation_precision: null,
      critic_rounds: 0,
      duration_seconds: 0,
      created_at: new Date().toISOString().slice(0, 10),
    })
    return { run_id: id }
  },
  /** GET /api/runs */
  async listRuns(): Promise<Run[]> {
    return runs.map((r) => ({ ...r }))
  },
  /** GET /api/runs/{id} */
  async getRun(id: string): Promise<Run> {
    return { ...findRun(id) }
  },
  /** Read the proposed plan (part of the run detail in the backend). */
  async getPlan(id: string): Promise<Plan> {
    findRun(id)
    return structuredClone(plans.get(id) ?? SAMPLE_PLAN)
  },
  /** POST /api/runs/{id}/plan/approve */
  async approvePlan(id: string, plan: Plan): Promise<void> {
    plans.set(id, structuredClone(plan))
    findRun(id).status = 'researching'
  },
  /** POST /api/runs/{id}/cancel */
  async cancelRun(id: string): Promise<void> {
    findRun(id).status = 'cancelled'
  },
  /** GET /api/runs/{id}/report */
  async getReport(id: string, language: Language): Promise<Report> {
    findRun(id)
    return sampleReport(id, language)
  },
  /** GET /api/runs/{id}/claims/{claim_id} */
  async getClaim(id: string, claimId: string, language: Language): Promise<ClaimDetail> {
    const report = sampleReport(id, language)
    const claim = report.sections.flatMap((s) => s.claims).find((c) => c.id === claimId)
    if (!claim) throw new Error('That claim is not in this report.')
    return {
      claim,
      sources: report.sources.filter((s) => claim.citations.includes(s.number)),
      rounds: sampleRounds(claimId, language),
    }
  },
  /**
   * GET /api/runs/{id}/events (server-sent events in the backend).
   * Replays stored events after `afterSeq`, then the rest one by one.
   * Returns a function that closes the stream.
   */
  subscribeEvents(id: string, onEvent: (event: RunEvent) => void, intervalMs = 700, afterSeq = 0) {
    const pending = sampleEvents(id).filter((e) => e.seq > afterSeq)
    let next = 0
    const timer = setInterval(() => {
      if (next >= pending.length) {
        clearInterval(timer)
        return
      }
      onEvent(pending[next++])
    }, intervalMs)
    return () => clearInterval(timer)
  },
}

export { DEMO_RUN_ID }
