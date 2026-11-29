import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { App } from '../App'
import { api } from '../api/client'

// jsdom lacks the observer that motion's whileInView uses.
globalThis.IntersectionObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return []
  }
} as unknown as typeof IntersectionObserver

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

it('lists the six designs', async () => {
  open('/designs')
  for (const name of ['Constellation', 'Marginalia', 'Assembly line', 'Transit map', 'Strata', 'Live canvas']) {
    expect(await screen.findByRole('link', { name: `Open ${name}` }, slow)).toBeInTheDocument()
  }
})

describe.each(['a', 'b', 'c', 'd', 'e', 'f'])('design %s', (d) => {
  const base = `/designs/${d}`

  it('validates and starts a new run, then approves the edited plan', async () => {
    const approve = vi.spyOn(api, 'approvePlan')
    const user = open(base)
    const start = await screen.findByRole('button', { name: 'Start research' }, slow)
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

  it('runs live to the end and offers the report', async () => {
    open(`${base}/runs/demo/live`)
    expect(await screen.findByRole('link', { name: 'Open report' }, slow)).toBeInTheDocument()
  })

  it('does not replay a failed run as a success', async () => {
    open(`${base}/runs/halal/live`)
    expect(await screen.findByText(/ended early/, undefined, slow)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Open report' })).not.toBeInTheDocument()
  })

  it('shows the highlighted passage, closes on Escape and switches to Arabic', async () => {
    const user = open(`${base}/runs/demo/report`)
    await user.click(await screen.findByRole('button', { name: /^Show evidence 3:/ }, slow))
    await waitFor(() => expect(document.querySelector('mark')).toHaveTextContent('Keeping the model on your own servers'), slow)
    await user.keyboard('{Escape}')
    await waitFor(() => expect(document.querySelector('mark')).not.toBeInTheDocument(), slow)
    await user.click(screen.getByRole('button', { name: 'العربية' }))
    const title = await screen.findByRole('heading', { name: 'النماذج اللغوية لدعم العملاء بالعربية' }, slow)
    expect(title.closest('[dir="rtl"]')).not.toBeNull()
  })

  it('compares two runs from history', async () => {
    const user = open(`${base}/history`)
    const picks = await screen.findAllByLabelText(/^Compare:/, undefined, slow)
    await user.click(picks[0])
    await user.click(picks[1])
    expect(await screen.findByRole('region', { name: 'Run A' })).toHaveTextContent('$0.84')
    expect(screen.getByRole('region', { name: 'Run B' })).toHaveTextContent('$0.41')
  })
})
