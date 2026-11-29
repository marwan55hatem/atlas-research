import { useQuery } from '@tanstack/react-query'
import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api/client'
import type { EventType } from '../api/types'
import type { NodeStatus } from '../hooks/useRunEvents'
import { pop, PAPER, Wait, WHO } from '../components/common'
import { VERDICT_LABEL } from '../report'
import { clock, money, STATUS_LABEL, TOPICS, useLiveRun } from '../shared'

/** A named multiplayer cursor that glides to where its agent is working. */
function Cursor({ name, color, x, y, busy, seed = 0 }: { name: string; color: string; x: number; y: number; busy: boolean; seed?: number }) {
  const still = useReducedMotion()
  return (
    <motion.div className="cv-cursor" aria-hidden initial={false} animate={{ left: `${x}%`, top: y }} transition={{ type: 'spring', stiffness: 60, damping: 13 }}>
      <motion.div animate={busy && !still ? { x: [0, 26, -8, 18, 0], y: [0, -10, 14, 6, 0] } : { x: 0, y: 0 }} transition={busy ? { repeat: Infinity, duration: 3 + seed * 0.3, ease: 'easeInOut' } : undefined}>
        <svg width="18" height="20" viewBox="0 0 18 20"><path d="M1 1l15 8-7 2-3 7z" fill={color} stroke="#fff" strokeWidth="1.5" /></svg>
        <span style={{ background: color }}>{name}</span>
      </motion.div>
    </motion.div>
  )
}

const FILTERS = {
  All: null,
  'Model calls': ['llm_call'],
  Tools: ['tool_call', 'evidence_stored'],
  Verdicts: ['verdict', 'gap_found'],
} satisfies Record<string, EventType[] | null>

export function LiveRun({ intervalMs = 700 }: { intervalMs?: number }) {
  const { runId = '' } = useParams()
  const l = useLiveRun(runId, intervalMs)
  const report = useQuery({ queryKey: ['report', runId, 'en'], queryFn: () => api.getReport(runId, 'en'), enabled: !!l.run })
  const [filter, setFilter] = useState<keyof typeof FILTERS>('All')
  const board = useRef<HTMLDivElement>(null)
  // On a narrow screen the board scrolls sideways: follow the stage that is working.
  const stageIndex = l.status === 'drafting' ? 1 : l.status === 'verifying' || l.status === 'completed' ? 2 : 0
  useEffect(() => {
    const el = board.current
    if (el && el.scrollWidth > el.clientWidth) el.scrollTo?.({ left: (stageIndex / 2) * (el.scrollWidth - el.clientWidth), behavior: 'smooth' })
  }, [stageIndex])
  if (!l.run) return <Wait error={l.error} />
  const types: readonly EventType[] | null = FILTERS[filter]
  const listed = l.events.filter((e) => !types || types.includes(e.type)).reverse()
  const { run, progress: p, stage } = l
  const claims = report.data?.sections.flatMap((s) => s.claims) ?? []
  const shown = [claims[0], claims[1], claims[3], claims[claims.length - 1]].filter(Boolean)
  const busy = (s: NodeStatus) => s === 'running'
  const label = `Canvas. Planner ${p.planner}, ${p.researchers.map((s, i) => `Researcher ${i + 1} ${s}`).join(', ')}, Writer ${p.writer}, Critic ${p.critic}.`
  return (
    <div className="cv-wrap">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-[760px]">
          <span className={`cv-tag ${l.status}`} role="status">{STATUS_LABEL[l.status]}</span>
          <h1 className="cv-title mt-2">{run.question}</h1>
        </div>
        {l.status === 'completed'
          ? <Link className="cv-btn primary" to={`/runs/${runId}/report`}>Open report</Link>
          : <button type="button" className="cv-btn" onClick={l.stop} disabled={l.finished}>Stop run</button>}
      </div>

      <p className="cv-swipe cv-soft">Swipe the board sideways to see every stage.</p>
      <div className="cv-scroll" ref={board}>
        <div className="cv-board" role="img" aria-label={label}>
          <div className="cv-frame" style={{ left: '1.5%', width: '31%' }}><b>Research</b></div>
          <div className="cv-frame" style={{ left: '34.5%', width: '31%' }}><b>Draft</b></div>
          <div className="cv-frame" style={{ left: '67.5%', width: '31%' }}><b>Review</b></div>

          {p.researchers.map((s, i) => s === 'done' && (
            <motion.div key={i} className="cv-item cv-note" style={{ left: `${3 + (i % 2) * 14.5}%`, top: 60 + Math.floor(i / 2) * 120, width: '13%', height: 92, background: PAPER[i], rotate: i % 2 ? 3 : -3 }} {...pop}>
              <b>{TOPICS[i]}</b>
              <p>passages filed</p>
            </motion.div>
          ))}
          {p.researchers[4] === 'failed' && <motion.div className="cv-item cv-tag failed" style={{ left: '4%', top: 430 }} {...pop}>Evaluation page timed out</motion.div>}

          {stage.drafted && shown.map((c, i) => (
            <motion.div key={c.id} className="cv-item cv-card p-2.5 text-[13px] leading-snug" style={{ width: '28%' }} initial={{ opacity: 0, left: '36%', top: 60 + i * 112 }} animate={{ opacity: 1, left: stage.judged ? '69%' : '36%', top: 60 + i * 112 }} transition={{ delay: i * 0.18, type: 'spring', stiffness: 70, damping: 15 }}>
              <span className={stage.judged && c.verdict === 'unsupported' ? 'line-through decoration-rose-600 decoration-2' : ''}>{c.text}</span>
              {stage.judged && <motion.span className={`cv-tag ${c.verdict} mt-1 block w-max text-xs`} {...pop} transition={{ delay: 0.5 + i * 0.25, type: 'spring' }}>{VERDICT_LABEL[c.verdict].en}</motion.span>}
            </motion.div>
          ))}

          <Cursor name="Planner" color={WHO.planner} x={p.planner === 'running' ? 14 : 2} y={p.planner === 'running' ? 200 : 470} busy={busy(p.planner)} />
          {p.researchers.map((s, i) => (
            <Cursor key={i} name={`Researcher ${i + 1}`} color={WHO.researchers[i]} x={s === 'idle' ? 2 + i * 5 : 6 + (i % 2) * 14} y={s === 'idle' ? 520 : 110 + Math.floor(i / 2) * 120} busy={busy(s)} seed={i} />
          ))}
          <Cursor name="Writer" color={WHO.writer} x={p.writer === 'idle' ? 37 : 50} y={p.writer === 'idle' ? 500 : 440} busy={busy(p.writer)} seed={2} />
          <Cursor name="Critic" color={WHO.critic} x={p.critic === 'idle' ? 70 : 86} y={p.critic === 'idle' ? 500 : 210} busy={busy(p.critic)} seed={4} />
          {p.gapsSent && <motion.div className="cv-item cv-tag partial" style={{ left: '43%', top: 520 }} {...pop}>Critic: two gaps, back to research</motion.div>}
        </div>
      </div>

      <div className="cv-split">
        <section className="cv-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg">Activity</h2>
            <div className="cv-seg flex-wrap" role="group" aria-label="Filter events">
              {(Object.keys(FILTERS) as (keyof typeof FILTERS)[]).map((name) => (
                <button key={name} type="button" aria-pressed={filter === name} onClick={() => setFilter(name)}>{name}</button>
              ))}
            </div>
          </div>
          {l.events.length > 0 && !listed.length && <p className="cv-soft mt-2">No events of this kind yet.</p>}
          {!l.events.length && <p className="cv-soft mt-2">{l.finished ? 'This run ended early and has no stored events to show.' : 'Waiting for the first agent step.'}</p>}
          {l.status === 'cancelled' && <p className="mt-2">You stopped this run. Everything collected so far is kept.</p>}
          <ul className="mt-2 max-h-[300px] overflow-y-auto">
            {listed.map((e) => (
              <motion.li key={e.seq} className="flex gap-3 border-t border-[var(--line)] py-2" initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }}>
                <span className="cv-avatar" style={{ background: e.agent === 'researcher' ? WHO.researchers[(e.payload.researcher ?? 1) - 1] : e.agent === 'writer' ? WHO.writer : e.agent === 'critic' ? WHO.critic : WHO.planner }} aria-hidden>{e.agent[0].toUpperCase()}</span>
                <div className="min-w-0 flex-1">
                  <b className="capitalize">{e.agent}</b>
                  <p>{e.payload.summary}</p>
                  <details className="text-sm">
                    <summary className="cv-soft cursor-pointer">Raw event {e.seq}</summary>
                    <pre dir="ltr" className="cv-json">{JSON.stringify(e, null, 2)}</pre>
                  </details>
                </div>
              </motion.li>
            ))}
          </ul>
        </section>
        <section className="cv-card self-start p-4" aria-label="Budget">
          <h2 className="text-lg">Budget</h2>
          {([['Dollars', p.usd / run.budget_usd, `${money(p.usd)} of ${money(run.budget_usd)}`], ['Tokens', p.tokens / run.budget_tokens, `${Math.round(p.tokens / 1000)}k of ${run.budget_tokens / 1000}k`], ['Time', p.seconds / run.budget_seconds, `${clock(p.seconds)} of ${clock(run.budget_seconds)}`]] as const).map(([name, share, text]) => (
            <div key={name} className="mt-3">
              <p className="flex justify-between"><span className="cv-soft">{name}</span><b className="tabular-nums">{text}</b></p>
              <div className="cv-meter" role="meter" aria-label={name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)}>
                <motion.div className="h-full" animate={{ width: `${Math.min(share, 1) * 100}%` }} style={{ background: share >= 0.8 ? '#d97706' : 'var(--blue)' }} />
              </div>
            </div>
          ))}
        </section>
      </div>
    </div>
  )
}
