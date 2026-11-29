import { motion } from 'motion/react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PAPER, pop, Wait } from '../components/common'
import { METRICS, money, runPage, STATUS_LABEL, useHistory } from '../shared'

const STATUSES = [['all', 'All'], ['completed', 'Completed'], ['failed', 'Failed'], ['budget_exhausted', 'Budget stop']]

export function History() {
  const h = useHistory()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  if (!h.runs) return <Wait error={h.error} />
  const shown = h.runs.filter((r) => (status === 'all' || r.status === status) && r.question.toLowerCase().includes(search.trim().toLowerCase()))
  return (
    <div className="cv-wrap">
      <h1 className="cv-huge !text-[clamp(30px,4vw,48px)]">Your boards</h1>
      <p className="cv-soft mt-1 mb-4">Tick two to compare them.</p>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <input type="search" aria-label="Search questions" placeholder="Search questions" value={search} onChange={(e) => setSearch(e.target.value)} />
        <div className="cv-seg flex-wrap" role="group" aria-label="Filter by status">
          {STATUSES.map(([key, label]) => <button key={key} type="button" aria-pressed={status === key} onClick={() => setStatus(key)}>{label}</button>)}
        </div>
      </div>
      {!shown.length && <p className="cv-soft">No boards match. Clear the search or pick another status.</p>}
      {h.compared.length === 2 && (
        <motion.div className="mb-6 grid gap-4 md:grid-cols-2" {...pop}>
          {h.compared.map((r, i) => (
            <section key={r.id} className="cv-card p-4" aria-label={`Run ${i ? 'B' : 'A'}`}>
              <h2 className="text-lg">Run {i ? 'B' : 'A'}, {r.model}</h2>
              {METRICS.map(([label, value]) => <p key={label} className="mt-1 flex justify-between"><span className="cv-soft">{label}</span><b className="tabular-nums">{value(r)}</b></p>)}
            </section>
          ))}
        </motion.div>
      )}
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(290px,1fr))] gap-5">
        {shown.map((r, i) => (
          <motion.li key={r.id} className={`cv-card p-3 ${h.picked.includes(r.id) ? '!border-[var(--blue)] ring-2 ring-[var(--blue)]' : ''}`} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }} whileHover={{ y: -5 }}>
            {/* A miniature of the board: one note per supported claim. */}
            <div className="cv-thumb" aria-hidden>
              {Array.from({ length: Math.min(r.claims_supported, 24) }, (_, k) => <i key={k} style={{ left: 10 + (k % 8) * 32, top: 14 + Math.floor(k / 8) * 34, background: PAPER[(k + i) % 5], rotate: `${((k * 7) % 11) - 5}deg` }} />)}
            </div>
            <div className="mt-3 flex items-center justify-between">
              <span className={`cv-tag ${r.status} text-sm`}>{STATUS_LABEL[r.status]}</span>
              <input type="checkbox" checked={h.picked.includes(r.id)} onChange={() => h.pick(r.id)} aria-label={`Compare: ${r.question} (${r.model})`} />
            </div>
            <Link to={runPage(r)} className="mt-2 block text-lg font-extrabold leading-snug hover:underline">{r.question}</Link>
            <p className="cv-soft mt-1">{r.model}, {money(r.spent_usd)}, {r.created_at}</p>
          </motion.li>
        ))}
      </ul>
    </div>
  )
}
