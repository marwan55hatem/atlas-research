import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import type { Depth, Language } from '../api/types'
import { buttonClass, Panel, RangeSlider, Segmented, Toggle, Button } from '../components/ui'

const ESTIMATE: Record<Depth, string> = { quick: '$0.20 to $0.50', standard: '$0.60 to $1.20', deep: '$1.20 to $2.50' }

const field = 'mt-1.5 w-full rounded-[10px] border border-line-strong bg-surface px-3 py-2.5'

export function NewRun() {
  const navigate = useNavigate()
  const [question, setQuestion] = useState('')
  const [depth, setDepth] = useState<Depth>('standard')
  const [language, setLanguage] = useState<Language | 'auto'>('auto')
  const [budget, setBudget] = useState(1.5)
  const [approve, setApprove] = useState(true)
  const [error, setError] = useState('')

  const create = useMutation({
    mutationFn: api.createRun,
    onSuccess: ({ run_id }) => navigate(`/runs/${run_id}/${approve ? 'plan' : 'live'}`),
  })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (question.trim().length < 10) {
      setError('Write the question in at least 10 characters so the Planner has something to split.')
      return
    }
    create.mutate({ question: question.trim(), depth, language, budget_usd: budget, require_plan_approval: approve })
  }

  return (
    <div className="mx-auto max-w-[720px] px-4 py-10 md:py-14">
      <h1 className="text-[28px] font-semibold leading-tight tracking-tight">What do you want to research?</h1>
      <p className="mt-2 text-base text-ink-2">
        Atlas plans the research, reads sources in parallel and checks every claim against the passage it cites.
      </p>

      <form onSubmit={submit} noValidate>
        <Panel className="mt-6 space-y-5" padding="p-6">
          <label className="block text-xs font-medium text-ink-2">
            Research question
            <textarea
              value={question}
              onChange={(e) => {
                setQuestion(e.target.value)
                setError('')
              }}
              rows={4}
              dir="auto"
              aria-invalid={!!error}
              placeholder="Which type of language model should a small business use for Arabic customer support, and what are the risks?"
              className={`${field} text-sm font-normal text-ink placeholder:text-ink-3`}
            />
          </label>
          {error && (
            <p role="alert" className="!mt-2 text-unsupported">
              {error}
            </p>
          )}

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <p className="mb-1.5 text-xs font-medium text-ink-2">Depth</p>
              <Segmented<Depth> label="Depth" value={depth} onChange={setDepth} options={[['quick', 'Quick'], ['standard', 'Standard'], ['deep', 'Deep']]} />
            </div>
            <label className="block text-xs font-medium text-ink-2">
              Language
              <select value={language} onChange={(e) => setLanguage(e.target.value as Language | 'auto')} className={`${field} text-sm font-normal text-ink`}>
                <option value="auto">Auto-detect (Arabic or English)</option>
                <option value="en">English</option>
                <option value="ar">العربية</option>
              </select>
            </label>
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs font-medium">
              <span className="text-ink-2">Budget cap</span>
              <output className="tabular-nums">${budget.toFixed(2)}</output>
            </div>
            <RangeSlider label="Budget cap in dollars" value={budget} onChange={setBudget} min={0.25} max={3} step={0.25} />
            <p className="mt-1 text-xs text-ink-3">
              A {depth} run usually costs {ESTIMATE[depth]}. The run stops before it would pass the cap.
            </p>
          </div>

          <div className="flex items-center gap-4 rounded-[10px] bg-subtle px-4 py-3.5">
            <div className="flex-1">
              <p className="font-medium">Review the plan before research starts</p>
              <p className="text-xs text-ink-2">Edit, remove or add sub-questions before any search money is spent.</p>
            </div>
            <Toggle label="Review the plan before research starts" checked={approve} onChange={setApprove} />
          </div>

          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setQuestion('')}>
              Clear
            </Button>
            <button type="submit" className={buttonClass('primary')} disabled={create.isPending}>
              Start research
            </button>
          </div>
          {create.error && (
            <p role="alert" className="text-unsupported">
              {create.error.message}
            </p>
          )}
        </Panel>
      </form>
    </div>
  )
}
