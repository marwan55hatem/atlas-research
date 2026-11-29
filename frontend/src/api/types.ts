// Shapes follow docs/architecture.md: run states and endpoints (section 7),
// data model and event envelope (section 5).

export type RunStatus =
  | 'queued'
  | 'planning'
  | 'awaiting_approval'
  | 'researching'
  | 'drafting'
  | 'verifying'
  | 'completed'
  | 'failed'
  | 'cancelled'
  | 'budget_exhausted'

export type Depth = 'quick' | 'standard' | 'deep'
export type Language = 'en' | 'ar'
export type Verdict = 'supported' | 'partial' | 'unsupported' | 'contradicted'
export type Agent = 'orchestrator' | 'planner' | 'researcher' | 'writer' | 'critic'

export type EventType =
  | 'run_started'
  | 'plan_created'
  | 'plan_approved'
  | 'llm_call'
  | 'tool_call'
  | 'evidence_stored'
  | 'claim_drafted'
  | 'verdict'
  | 'gap_found'
  | 'report_version'
  | 'budget_warning'
  | 'run_completed'
  | 'run_failed'

export interface RunEvent {
  run_id: string
  seq: number
  ts: string
  agent: Agent
  type: EventType
  payload: {
    summary: string
    /** Which parallel Researcher sent this event (1-based). */
    researcher?: number
    /** 'start' and 'done' mark an agent beginning and finishing its step. */
    phase?: 'start' | 'done' | 'failed'
    [key: string]: unknown
  }
  tokens_in: number
  tokens_out: number
  cost_usd: number
  latency_ms: number
}

export interface Run {
  id: string
  question: string
  depth: Depth
  status: RunStatus
  model: string
  budget_usd: number
  budget_tokens: number
  budget_seconds: number
  spent_usd: number
  claims_supported: number
  claims_total: number
  citation_precision: number | null
  critic_rounds: number
  duration_seconds: number
  created_at: string
}

export interface SubQuestion {
  id: string
  text: string
  rationale: string
  queries: string[]
}

export interface Plan {
  sub_questions: SubQuestion[]
}

export interface NewRunRequest {
  question: string
  depth: Depth
  language: Language | 'auto'
  budget_usd: number
  require_plan_approval: boolean
}

export interface Claim {
  id: string
  text: string
  verdict: Verdict
  /** Source numbers as shown in the report, e.g. [1, 2]. */
  citations: number[]
}

export interface Source {
  number: number
  publisher: string
  title: string
  url: string
  retrieved: string
  /** Text around the cited passage; `passage` is a substring of it. */
  context: string
  passage: string
}

export interface Report {
  run_id: string
  language: Language
  title: string
  sections: { heading: string; claims: Claim[] }[]
  risks: string[]
  sources: Source[]
  coverage: { label: string; claims: number; sources: number; thin: boolean }[]
}

export interface ClaimDetail {
  claim: Claim
  sources: Source[]
  rounds: { round: number; verdict: Verdict; note: string }[]
}
