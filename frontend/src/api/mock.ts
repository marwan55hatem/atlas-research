// Sample data only, built from the worked example in docs/architecture.md section 9.
// Sources, counts and costs are illustrative, not real research results.
import type { Agent, EventType, Language, Plan, Report, Run, RunEvent, Verdict } from './types'

export const DEMO_RUN_ID = 'demo'

export const DEMO_QUESTION =
  'Which type of language model should a small business use for Arabic customer support, and what are the risks?'

const run = (r: Partial<Run> & Pick<Run, 'id' | 'question' | 'status' | 'created_at'>): Run => ({
  depth: 'standard',
  model: 'openai/gpt-oss-120b',
  budget_usd: 1.5,
  budget_tokens: 300_000,
  budget_seconds: 360,
  spent_usd: 0,
  claims_supported: 0,
  claims_total: 0,
  citation_precision: null,
  critic_rounds: 0,
  duration_seconds: 0,
  ...r,
})

export const SAMPLE_RUNS: Run[] = [
  run({ id: DEMO_RUN_ID, question: DEMO_QUESTION, status: 'completed', created_at: '2026-10-18', spent_usd: 0.84, claims_supported: 23, claims_total: 23, citation_precision: 0.96, critic_rounds: 2, duration_seconds: 220 }),
  run({ id: 'demo-20b', question: DEMO_QUESTION, status: 'completed', created_at: '2026-10-18', model: 'openai/gpt-oss-20b', spent_usd: 0.41, claims_supported: 19, claims_total: 22, citation_precision: 0.88, critic_rounds: 3, duration_seconds: 175 }),
  run({ id: 'vectors', question: 'Open-source vector databases for small teams', status: 'completed', depth: 'quick', created_at: '2026-10-16', spent_usd: 0.32, claims_supported: 14, claims_total: 15, citation_precision: 0.93, critic_rounds: 1, duration_seconds: 96 }),
  run({ id: 'speech', question: 'State of Arabic speech recognition in 2026', status: 'budget_exhausted', depth: 'deep', created_at: '2026-10-15', spent_usd: 1.5, claims_supported: 31, claims_total: 38, citation_precision: 0.82, critic_rounds: 2, duration_seconds: 360 }),
  run({ id: 'halal', question: 'Market size of halal food delivery in Egypt', status: 'failed', created_at: '2026-10-14', spent_usd: 0.12, duration_seconds: 41 }),
]

export const SAMPLE_PLAN: Plan = {
  sub_questions: [
    { id: 'q1', text: 'Which model options exist for Arabic customer support?', rationale: 'Sets the baseline: hosted APIs versus open models a small business can run.', queries: ['arabic llm customer support', 'hosted vs open llm small business'] },
    { id: 'q2', text: 'How well do these models handle regional Arabic dialects?', rationale: 'Formal Arabic scores may not predict dialect performance.', queries: ['llm arabic dialect benchmark', 'gulf egyptian dialect chatbot accuracy'] },
    { id: 'q3', text: 'What do hosting and running costs look like?', rationale: 'Compares API pricing with self-hosting and fine-tuning upkeep.', queries: ['llm api pricing per million tokens', 'self-hosting llm cost small business'] },
    { id: 'q4', text: 'What data-privacy risks come with each option?', rationale: 'Customer messages may contain personal data.', queries: ['llm customer data privacy', 'on-premises llm gdpr'] },
    { id: 'q5', text: 'How should a business evaluate a model before choosing?', rationale: 'Gives a practical test plan with real customer messages.', queries: ['evaluate chatbot arabic customers', 'llm evaluation checklist support'] },
  ],
}

type Script = [Agent, EventType, string, Partial<RunEvent['payload']>?, number?]

const SCRIPT: Script[] = [
  ['orchestrator', 'run_started', 'Run created, Arabic and English detected'],
  ['planner', 'llm_call', 'Splitting the question into sub-questions', { phase: 'start' }, 0.012],
  ['planner', 'plan_created', '5 sub-questions and a report outline', { phase: 'done' }, 0.008],
  ['orchestrator', 'plan_approved', 'Plan approved'],
  ...[1, 2, 3, 4, 5].map((n): Script => ['researcher', 'tool_call', `web_search for sub-question ${n}, 8 results`, { researcher: n, phase: 'start' }, 0.008]),
  ['researcher', 'tool_call', 'fetch_page example.org/deployment, kept 4 passages', { researcher: 1 }, 0.031],
  ['researcher', 'evidence_stored', 'Model options: 6 passages stored', { researcher: 1, phase: 'done' }, 0.022],
  ['researcher', 'tool_call', 'fetch_page example.org/pricing, kept 4 passages', { researcher: 3 }, 0.031],
  ['researcher', 'evidence_stored', 'Dialect quality: 5 passages stored', { researcher: 2, phase: 'done' }, 0.041],
  ['researcher', 'evidence_stored', 'Privacy: 7 passages stored', { researcher: 4, phase: 'done' }, 0.044],
  ['researcher', 'tool_call', 'fetch_page example.org/eval timed out after 3 tries', { researcher: 5, phase: 'failed' }],
  ['researcher', 'evidence_stored', 'Cost and hosting: 6 passages stored', { researcher: 3, phase: 'done' }, 0.047],
  ['writer', 'llm_call', 'Drafting atomic claims from 31 evidence ids', { phase: 'start' }, 0.112],
  ['writer', 'claim_drafted', '22 claims, every cited id belongs to this run', { phase: 'done' }],
  ['critic', 'llm_call', 'Round 1: checking 22 claims against their passages', { phase: 'start' }, 0.146],
  ['critic', 'verdict', '15 supported, 4 partial, 2 unsupported, 1 contradicted'],
  ['critic', 'gap_found', '2 gaps sent back to targeted Researchers'],
  ['researcher', 'evidence_stored', 'Gap filled: 6 new passages', { researcher: 5, phase: 'done' }, 0.063],
  ['writer', 'report_version', 'Rewrote 4 claims, dropped 2, added 3', { phase: 'done' }, 0.094],
  ['critic', 'verdict', 'Round 2: 23 of 23 supported or framed as disagreement', { phase: 'done' }, 0.121],
  ['writer', 'report_version', 'Final prose with citation markers', { phase: 'done' }, 0.06],
  ['orchestrator', 'run_completed', 'Report stored'],
]

export const sampleEvents = (runId: string): RunEvent[] => {
  const start = Date.parse('2026-10-18T14:02:31Z')
  return SCRIPT.map(([agent, type, summary, extra, cost = 0], i) => ({
    run_id: runId,
    seq: i + 1,
    ts: new Date(start + i * 6500).toISOString(),
    agent,
    type,
    payload: { summary, ...extra },
    tokens_in: Math.round(cost * 120_000),
    tokens_out: Math.round(cost * 30_000),
    cost_usd: cost,
    latency_ms: cost ? 400 + Math.round(cost * 30_000) : 80,
  }))
}

const SOURCES: Report['sources'] = [
  { number: 1, publisher: 'Example Cloud Docs', title: 'Deployment guide', url: 'https://example.org/deployment', retrieved: '2026-10-18', context: 'Teams without infrastructure staff usually start with a hosted model. Hosted models can be connected to an existing helpdesk in a single afternoon, with no hardware to manage. Usage is billed per token.', passage: 'Hosted models can be connected to an existing helpdesk in a single afternoon, with no hardware to manage.' },
  { number: 2, publisher: 'Example Benchmark Group', title: 'Latency comparison', url: 'https://example.org/latency', retrieved: '2026-10-18', context: 'We measured time to first deployment. API-based setups reached production weeks earlier than self-hosted ones. Response latency was similar.', passage: 'API-based setups reached production weeks earlier than self-hosted ones.' },
  { number: 3, publisher: 'Example Infra Blog', title: 'Running open models on-premises', url: 'https://example.org/on-prem', retrieved: '2026-10-18', context: 'Privacy is the usual reason to self-host. Keeping the model on your own servers means customer messages never leave the building, provided you budget for GPUs, monitoring and updates. Small teams often underestimate the last part.', passage: 'Keeping the model on your own servers means customer messages never leave the building, provided you budget for GPUs, monitoring and updates.' },
  { number: 4, publisher: 'Example NLP Lab', title: 'The dialect gap in Arabic LLMs', url: 'https://example.org/dialects', retrieved: '2026-10-18', context: 'Most published scores use Modern Standard Arabic. High scores on formal Arabic did not predict accuracy on Egyptian or Gulf customer messages.', passage: 'High scores on formal Arabic did not predict accuracy on Egyptian or Gulf customer messages.' },
  { number: 5, publisher: 'Example Support Handbook', title: 'Choosing a chatbot model', url: 'https://example.org/choosing', retrieved: '2026-10-18', context: 'Before signing a contract, run a pilot. Collect a few hundred real customer messages and score each candidate model on them.', passage: 'Collect a few hundred real customer messages and score each candidate model on them.' },
  { number: 6, publisher: 'Example Cost Study', title: 'Fine-tuning at volume', url: 'https://example.org/ft-savings', retrieved: '2026-10-18', context: 'At more than a million messages a month, a fine-tuned small model cut total cost compared with a general hosted model.', passage: 'At more than a million messages a month, a fine-tuned small model cut total cost' },
  { number: 7, publisher: 'Example Ops Review', title: 'The hidden upkeep of tuned models', url: 'https://example.org/ft-upkeep', retrieved: '2026-10-18', context: 'Retraining, evaluation and hosting made fine-tuned deployments more expensive to keep than expected.', passage: 'Retraining, evaluation and hosting made fine-tuned deployments more expensive to keep than expected.' },
]

const claim = (id: string, verdict: Verdict, citations: number[], text: string) => ({ id, verdict, citations, text })

export const sampleReport = (runId: string, language: Language): Report => {
  const ar = language === 'ar'
  const t = (en: string, arabic: string) => (ar ? arabic : en)
  return {
    run_id: runId,
    language,
    title: t('Language models for Arabic customer support', 'النماذج اللغوية لدعم العملاء بالعربية'),
    sections: [
      {
        heading: t('Summary', 'الملخص'),
        claims: [
          claim('c1', 'supported', [1], t('Small businesses have two practical paths: a hosted model reached through an API, or a smaller open model run on their own hardware.', 'أمام الشركات الصغيرة خياران عمليان: نموذج مستضاف عبر واجهة برمجية، أو نموذج مفتوح أصغر يعمل على أجهزتها الخاصة.')),
          claim('c2', 'supported', [1, 2], t('Hosted models are faster to launch.', 'النماذج المستضافة أسرع في الإطلاق.')),
          claim('c3', 'partial', [3], t("Self-hosting keeps customer data on the company's own servers, but needs extra infrastructure.", 'الاستضافة الذاتية تُبقي بيانات العملاء على خوادم الشركة، لكنها تتطلب بنية تحتية إضافية.')),
        ],
      },
      {
        heading: t('Dialect quality', 'جودة اللهجات'),
        claims: [
          claim('c4', 'supported', [4], t('Performance on formal Arabic does not reliably predict performance on regional dialects.', 'الأداء على العربية الفصحى لا يتنبأ بدقة بالأداء على اللهجات المحلية.')),
          claim('c5', 'supported', [5], t('Test with real customer messages before choosing a model.', 'اختبر النموذج برسائل عملاء حقيقية قبل اعتماده.')),
        ],
      },
      {
        heading: t('Cost and hosting', 'التكلفة والاستضافة'),
        claims: [
          claim('c6', 'contradicted', [6, 7], t('Sources disagree on whether fine-tuning lowers total cost: one reports savings at high volume, another reports higher upkeep costs.', 'تختلف المصادر حول ما إذا كان الضبط الدقيق يخفض التكلفة: أحدها يذكر وفورات عند الحجم الكبير، وآخر يذكر تكاليف صيانة أعلى.')),
        ],
      },
      {
        heading: t('Removed by the Critic', 'ادعاءات استبعدها المدقق'),
        claims: [claim('c7', 'unsupported', [4], t('Small open models match large hosted models on dialect text.', 'النماذج المفتوحة الصغيرة تضاهي النماذج المستضافة الكبيرة في نصوص اللهجات.'))],
      },
    ],
    risks: [
      t('Evidence on dialect-specific accuracy is limited to 2 sources.', 'الأدلة حول دقة اللهجات محدودة بمصدرين فقط.'),
      t('Pricing changes often, so recheck figures before buying.', 'الأسعار تتغير كثيرًا، فراجع الأرقام قبل الشراء.'),
    ],
    sources: SOURCES,
    coverage: [
      { label: t('Model options', 'خيارات النماذج'), claims: 6, sources: 5, thin: false },
      { label: t('Dialect quality', 'جودة اللهجات'), claims: 4, sources: 2, thin: true },
      { label: t('Cost and hosting', 'التكلفة'), claims: 5, sources: 6, thin: false },
      { label: t('Privacy', 'الخصوصية'), claims: 5, sources: 4, thin: false },
      { label: t('Evaluation', 'التقييم'), claims: 3, sources: 4, thin: false },
    ],
  }
}

export const sampleRounds = (claimId: string, language: Language) => {
  const ar = language === 'ar'
  if (claimId === 'c3')
    return [
      { round: 1, verdict: 'partial' as const, note: ar ? 'المقطع يدعم إبقاء البيانات داخليًا فقط مع بنية تحتية إضافية، فضُيّقت الصياغة.' : 'The passage supports keeping data on-premises only with added infrastructure, so the wording was narrowed.' },
      { round: 2, verdict: 'supported' as const, note: ar ? 'الصياغة الجديدة مدعومة بالمقطع.' : 'The new wording is supported by the passage.' },
    ]
  if (claimId === 'c6')
    return [{ round: 1, verdict: 'contradicted' as const, note: ar ? 'المصدران يتعارضان، فأُعيدت صياغته كخلاف بين المصادر.' : 'The two sources conflict, so it is framed as a disagreement.' }]
  if (claimId === 'c7')
    return [{ round: 1, verdict: 'unsupported' as const, note: ar ? 'المقطع يتناول العربية الفصحى فقط، فاستُبعد الادعاء.' : 'The cited passage only discusses formal Arabic, so the claim was removed.' }]
  return [{ round: 1, verdict: 'supported' as const, note: ar ? 'المقطع المستشهد به يذكر ذلك مباشرة.' : 'The cited passage states this directly.' }]
}
