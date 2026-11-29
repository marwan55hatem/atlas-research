import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react'
import { AnimatePresence, Reorder } from 'motion/react'
import { Link, useParams } from 'react-router-dom'
import { PAPER, Wait, WHO } from '../components/common'
import { STATUS_LABEL, usePlanEditor } from '../shared'

export function PlanReview() {
  const { runId = '' } = useParams()
  const p = usePlanEditor(runId)
  if (!p.run) return <Wait error={p.error} />
  return (
    <div className="cv-wrap max-w-[820px]!">
      <span className={`cv-tag ${p.run.status}`}>{STATUS_LABEL[p.run.status]}</span>
      <h1 className="cv-title mt-3">{p.run.question}</h1>
      <p className="cv-soft mt-1 mb-6">The Planner stuck these on the board. Drag to reorder, rewrite them, or peel one off.</p>
      <Reorder.Group axis="y" values={p.items} onReorder={p.setItems} as="ol" className="cv-plan">
        <AnimatePresence>
          {p.items.map((q, i) => (
            <Reorder.Item key={q.id} value={q} className="cv-note" style={{ background: PAPER[i % PAPER.length] }} initial={{ opacity: 0, scale: 0.8, rotate: -4 }} animate={{ opacity: 1, scale: 1, rotate: i % 2 ? 0.6 : -0.6 }} exit={{ opacity: 0, rotate: 12, y: 40 }} whileDrag={{ scale: 1.04, rotate: 2, boxShadow: '0 24px 40px -18px rgb(0 0 0 / .45)' }}>
              <div className="min-w-0 flex-1">
                <textarea aria-label={`Sub-question ${i + 1}`} rows={1} dir="auto" value={q.text} placeholder="Write a sub-question" onChange={(e) => p.update(q.id, e.target.value)} onPointerDown={(e) => e.stopPropagation()} />
                <p className="px-0.5">{q.rationale}</p>
                <p className="mt-2 flex items-center gap-2">
                  <span className="cv-avatar !size-5 !text-[10px]" style={{ background: WHO.researchers[i % 5] }} aria-hidden>R</span>
                  Researcher {i + 1} will take this one
                </p>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-start">
                <button type="button" className="cv-icon" disabled={i === 0} onClick={() => p.move(i, i - 1)} aria-label={`Move sub-question ${i + 1} up`}><ArrowUp size={16} /></button>
                <button type="button" className="cv-icon" disabled={i === p.items.length - 1} onClick={() => p.move(i, i + 1)} aria-label={`Move sub-question ${i + 1} down`}><ArrowDown size={16} /></button>
                <button type="button" className="cv-icon" onClick={() => p.remove(q.id)} aria-label={`Remove sub-question ${i + 1}`}><Trash2 size={16} /></button>
              </div>
            </Reorder.Item>
          ))}
        </AnimatePresence>
      </Reorder.Group>
      <div className="mt-3 flex flex-wrap justify-between gap-3">
        <button type="button" className="cv-btn" onClick={p.add} disabled={p.full}>Add sub-question</button>
        {p.waiting ? (
          <button type="button" className="cv-btn primary" onClick={p.approve} disabled={!p.ready || p.approving}>Approve and start research</button>
        ) : (
          <Link className="cv-btn" to={`/runs/${runId}/live`}>Open the run</Link>
        )}
      </div>
    </div>
  )
}
