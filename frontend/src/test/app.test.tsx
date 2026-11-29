import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { App } from '../App'
import { api } from '../api/client'
import { sampleEvents, sampleReport } from '../api/mock'
import { summarize } from '../hooks/useRunEvents'
import { toMarkdown } from '../report'

const open = (path: string) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <App intervalMs={3} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return userEvent.setup()
}
const slow = { timeout: 5000 }

const waitingRun = async () => {
  const { run_id } = await api.createRun({ question: 'Which database suits a small team?', depth: 'standard', language: 'auto', budget_usd: 1.5, require_plan_approval: true })
  return run_id
}

describe('progress from the event log', () => {
  it('starts idle and ends completed with the failed researcher refilled', () => {
    expect(summarize([]).status).toBe('queued')
    const done = summarize(sampleEvents('demo'))
    expect(done.status).toBe('completed')
    expect(done.researchers).toEqual(['done', 'done', 'done', 'done', 'done'])
    expect(done.criticRounds).toBe(2)
    expect(done.usd).toBeGreaterThan(0)
    expect(done.usd).toBeLessThan(1.5)
  })

  it('shows a researcher as failed when its fetch times out', () => {
    const events = sampleEvents('demo')
    const upToTimeout = events.slice(0, events.findIndex((e) => e.payload.phase === 'failed') + 1)
    expect(summarize(upToTimeout).researchers[4]).toBe('failed')
  })

  it('resumes after the last event seen', async () => {
    const seen: number[] = []
    const close = api.subscribeEvents('demo', (e) => seen.push(e.seq), 1, 3)
    await waitFor(() => expect(seen.length).toBeGreaterThan(1))
    close()
    expect(seen[0]).toBe(4)
  })
})

describe('new research and plan', () => {
  it('validates, starts a run and approves the edited plan', async () => {
    const approve = vi.spyOn(api, 'approvePlan')
    const user = open('/')
    const start = await screen.findByRole('button', { name: 'Start research' })
    await user.click(start)
    expect(screen.getByRole('alert')).toHaveTextContent('at least 10 characters')
    await user.type(screen.getByLabelText('Research question'), 'Which database suits a small team?')
    await user.click(start)
    await user.click(await screen.findByRole('button', { name: 'Remove sub-question 2' }, slow))
    await user.click(screen.getByRole('button', { name: 'Approve and start research' }))
    await waitFor(() => expect(approve).toHaveBeenCalled())
    expect(approve.mock.calls[0][1].sub_questions.map((q) => q.id)).toEqual(['q1', 'q3', 'q4', 'q5'])
    approve.mockRestore()
  })

  it('blocks approval of an empty sub-question', async () => {
    const user = open(`/runs/${await waitingRun()}/plan`)
    await user.click(await screen.findByRole('button', { name: 'Add sub-question' }))
    expect(screen.getByRole('button', { name: 'Approve and start research' })).toBeDisabled()
  })

  it('does not offer approval for a finished run', async () => {
    open('/runs/demo/plan')
    expect(await screen.findByRole('link', { name: 'Open the run' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Approve and start research' })).not.toBeInTheDocument()
  })
})

describe('live run', () => {
  it('runs to the end, filters events and offers the report', async () => {
    const user = open('/runs/demo/live')
    expect(await screen.findByRole('link', { name: 'Open report' }, slow)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Verdicts' }))
    expect(screen.queryByText('Report stored')).not.toBeInTheDocument()
    expect(screen.getByText('2 gaps sent back to targeted Researchers')).toBeInTheDocument()
    expect(screen.getAllByText(/^Raw event/).length).toBeGreaterThan(0)
  })

  it('keeps partial results when stopped', async () => {
    const user = open('/runs/demo/live')
    await user.click(await screen.findByRole('button', { name: 'Stop run' }))
    expect(screen.getByText(/You stopped this run/)).toBeInTheDocument()
  })

  it('does not replay a failed run as a success', async () => {
    open('/runs/halal/live')
    expect(await screen.findByText(/ended early/, undefined, slow)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Open report' })).not.toBeInTheDocument()
  })
})

describe('report', () => {
  it('shows the highlighted passage, closes on Escape and switches to Arabic', async () => {
    const user = open('/runs/demo/report')
    await user.click(await screen.findByRole('button', { name: /^Show evidence 3:/ }))
    const panel = screen.getByRole('complementary', { name: 'Evidence for' })
    await waitFor(() => expect(panel.querySelector('mark')).toHaveTextContent('Keeping the model on your own servers'))
    expect(within(panel).getByText(/Round 1: Partial/)).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(document.querySelector('mark')).not.toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: 'العربية' }))
    const title = await screen.findByRole('heading', { name: 'النماذج اللغوية لدعم العملاء بالعربية' })
    expect(title.closest('[dir="rtl"]')).not.toBeNull()
  })

  it('can hide unsupported claims', async () => {
    const user = open('/runs/demo/report')
    expect(await screen.findByText(/Small open models match/)).toBeInTheDocument()
    await user.click(screen.getByLabelText('Hide unsupported claims'))
    expect(screen.queryByText(/Small open models match/)).not.toBeInTheDocument()
  })

  it('never exports an unsupported claim', () => {
    const markdown = toMarkdown(sampleReport('demo', 'en'))
    expect(markdown).toContain('Hosted models are faster to launch. [1][2]')
    expect(markdown).not.toContain('Small open models match')
  })

  it('cites only sources that exist, with the passage inside its context', () => {
    for (const language of ['en', 'ar'] as const) {
      const report = sampleReport('demo', language)
      const numbers = report.sources.map((s) => s.number)
      for (const c of report.sections.flatMap((s) => s.claims)) expect(numbers).toEqual(expect.arrayContaining(c.citations))
      for (const s of report.sources) expect(s.context).toContain(s.passage)
    }
  })

  it('explains an unknown run', async () => {
    open('/runs/nope/report')
    expect(await screen.findByRole('alert')).toHaveTextContent('No run called "nope"')
  })
})

describe('history, theme and routing', () => {
  it('searches and compares two runs', async () => {
    const user = open('/history')
    const picks = await screen.findAllByLabelText(/^Compare:/)
    await user.click(picks[0])
    await user.click(picks[1])
    expect(screen.getByRole('region', { name: 'Run A' })).toHaveTextContent('$0.84')
    expect(screen.getByRole('region', { name: 'Run B' })).toHaveTextContent('$0.41')
    await user.type(screen.getByRole('searchbox'), 'halal')
    expect(screen.getAllByLabelText(/^Compare:/)).toHaveLength(1)
  })

  it('remembers dark mode', async () => {
    const user = open('/history')
    await user.click(screen.getByRole('button', { name: 'Dark mode' }))
    expect(document.documentElement).toHaveClass('dark')
    expect(localStorage.getItem('atlas-theme')).toBe('dark')
  })

  it('labels the data as a sample and explains unknown pages', () => {
    open('/nothing-here')
    expect(screen.getByText('Sample data')).toBeInTheDocument()
    expect(screen.getByText(/There is no page here/)).toBeInTheDocument()
  })
})

describe('navigation', () => {
  it('survives moving between screens', async () => {
    const user = open('/')
    await user.click(screen.getByRole('link', { name: 'History' }))
    expect(await screen.findByRole('heading', { name: 'Your boards' })).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Report' }))
    expect(await screen.findByRole('button', { name: /^Show evidence 3:/ })).toBeInTheDocument()
  })
})
