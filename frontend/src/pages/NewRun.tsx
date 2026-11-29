import { motion } from 'motion/react'
import type { Depth, Language } from '../api/types'
import { PAPER } from '../components/common'
import { ESTIMATE, EXAMPLE, money, useNewRun } from '../shared'

const IDEAS = [
  { text: 'Find the passages', at: { left: '4%', top: 130 }, turn: -6 },
  { text: 'Write one claim at a time', at: { right: '5%', top: 90 }, turn: 5 },
  { text: 'Prove it or cut it', at: { right: '8%', top: 420 }, turn: -4 },
  { text: 'Say when sources disagree', at: { left: '7%', top: 440 }, turn: 4 },
]

export function NewRun() {
  const f = useNewRun()
  return (
    <div className="relative min-h-[680px] overflow-hidden">
      {IDEAS.map((n, i) => (
        <motion.div key={n.text} aria-hidden drag dragMomentum={false} className="cv-note cv-floating" style={{ ...n.at, background: PAPER[i] }} initial={{ opacity: 0, scale: 0.6, rotate: 0 }} animate={{ opacity: 1, scale: 1, rotate: n.turn }} transition={{ delay: 0.3 + i * 0.12, type: 'spring' }} whileDrag={{ scale: 1.08, rotate: 0 }}>
          {n.text}
        </motion.div>
      ))}
      <form className="cv-wrap max-w-[760px]! text-center" onSubmit={f.submit} noValidate>
        <motion.h1 className="cv-huge mt-6" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          Your research team is on the canvas.
        </motion.h1>
        <motion.div className="cv-card mt-8 p-5 text-start" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
          <textarea className="cv-field" aria-label="Research question" dir="auto" value={f.question} onChange={(e) => f.setQuestion(e.target.value)} placeholder={EXAMPLE} />
          {f.error && <p role="alert" className="cv-error mt-2">{f.error}</p>}
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
            <div className="cv-seg" role="group" aria-label="Depth">
              {(['quick', 'standard', 'deep'] as Depth[]).map((d) => <button key={d} type="button" aria-pressed={f.depth === d} onClick={() => f.setDepth(d)}>{d}</button>)}
            </div>
            <select aria-label="Language" value={f.language} onChange={(e) => f.setLanguage(e.target.value as Language | 'auto')}>
              <option value="auto">Auto language</option>
              <option value="en">English</option>
              <option value="ar">العربية</option>
            </select>
            <label className="flex items-center gap-2">
              <span className="cv-soft">Budget</span>
              <input type="range" min={0.25} max={3} step={0.25} value={f.budget} onChange={(e) => f.setBudget(Number(e.target.value))} aria-label="Budget cap in dollars" />
              <b className="tabular-nums">{money(f.budget)}</b>
            </label>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={f.approve} onChange={(e) => f.setApprove(e.target.checked)} />
              Review the plan first
            </label>
            <button type="submit" className="cv-btn primary" disabled={f.pending}>Start research</button>
          </div>
        </motion.div>
        <p className="cv-soft mt-3">A {f.depth} run usually costs {ESTIMATE[f.depth]}.</p>
      </form>
    </div>
  )
}
