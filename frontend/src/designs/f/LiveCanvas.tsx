import '@fontsource-variable/figtree'
import { useQuery } from '@tanstack/react-query'
import { ArrowDown, ArrowUp, Trash2, X } from 'lucide-react'
import { AnimatePresence, motion, Reorder, useReducedMotion } from 'motion/react'
import { Link, NavLink, Route, Routes, useParams } from 'react-router-dom'
import { api } from '../../api/client'
import type { Depth, Language, Source, Verdict } from '../../api/types'
import { VERDICT_LABEL } from '../../components/ui'
import type { NodeStatus } from '../../hooks/useRunEvents'
import { download, TEXT, toMarkdown } from '../../pages/Report'
import { clock, ESTIMATE, EXAMPLE, METRICS, money, runPage, STATUS_LABEL, TOPICS, useHistory, useLiveRun, useNewRun, usePlanEditor, useReport } from '../shared'
import './f.css'

const BASE = '/designs/f'
const PAPER = ['#fde68a', '#bbf7d0', '#fbcfe8', '#bfdbfe', '#ddd6fe']
const WHO = { planner: '#6d28d9', writer: '#0e7490', critic: '#be123c', researchers: ['#b45309', '#15803d', '#a21caf', '#1d4ed8', '#4338ca'] }

const Wait = ({ error }: { error?: Error | null }) => <p className="f-wrap f-soft" role={error ? 'alert' : 'status'}>{error ? error.message : 'Loading…'}</p>

const IDEAS = [
  { text: 'Find the passages', at: { left: '4%', top: 130 }, turn: -6 },
  { text: 'Write one claim at a time', at: { right: '5%', top: 90 }, turn: 5 },
  { text: 'Prove it or cut it', at: { right: '8%', top: 420 }, turn: -4 },
  { text: 'Say when sources disagree', at: { left: '7%', top: 440 }, turn: 4 },
]

function New() {
  const f = useNewRun(BASE)
  return (
    <div className="relative min-h-[680px] overflow-hidden">
      {IDEAS.map((n, i) => (
        <motion.div key={n.text} aria-hidden drag dragMomentum={false} className="f-note f-floating" style={{ ...n.at, background: PAPER[i] }} initial={{ opacity: 0, scale: 0.6, rotate: 0 }} animate={{ opacity: 1, scale: 1, rotate: n.turn }} transition={{ delay: 0.3 + i * 0.12, type: 'spring' }} whileDrag={{ scale: 1.08, rotate: 0 }}>
          {n.text}
        </motion.div>
      ))}
      <form className="f-wrap max-w-[760px]! text-center" onSubmit={f.submit} noValidate>
        <motion.h1 className="f-huge mt-6" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          Your research team is on the canvas.
        </motion.h1>
        <motion.div className="f-card mt-8 p-5 text-start" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
          <textarea className="f-field" aria-label="Research question" dir="auto" value={f.question} onChange={(e) => f.setQuestion(e.target.value)} placeholder={EXAMPLE} />
          {f.error && <p role="alert" className="f-error mt-2">{f.error}</p>}
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
            <div className="f-seg" role="group" aria-label="Depth">
              {(['quick', 'standard', 'deep'] as Depth[]).map((d) => <button key={d} type="button" aria-pressed={f.depth === d} onClick={() => f.setDepth(d)}>{d}</button>)}
            </div>
            <select aria-label="Language" value={f.language} onChange={(e) => f.setLanguage(e.target.value as Language | 'auto')}>
              <option value="auto">Auto language</option>
              <option value="en">English</option>
              <option value="ar">العربية</option>
            </select>
            <label className="flex items-center gap-2">
              <span className="f-soft">Budget</span>
              <input type="range" min={0.25} max={3} step={0.25} value={f.budget} onChange={(e) => f.setBudget(Number(e.target.value))} aria-label="Budget cap in dollars" />
              <b className="tabular-nums">{money(f.budget)}</b>
            </label>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={f.approve} onChange={(e) => f.setApprove(e.target.checked)} />
              Review the plan first
            </label>
            <button type="submit" className="f-btn primary" disabled={f.pending}>Start research</button>
          </div>
        </motion.div>
        <p className="f-soft mt-3">A {f.depth} run usually costs {ESTIMATE[f.depth]}.</p>
      </form>
    </div>
  )
}

function Plan() {
  const { runId = '' } = useParams()
  const p = usePlanEditor(runId, BASE)
  if (!p.run) return <Wait error={p.error} />
  return (
    <div className="f-wrap max-w-[820px]!">
      <span className={`f-tag ${p.run.status}`}>{STATUS_LABEL[p.run.status]}</span>
      <h1 className="f-title mt-3">{p.run.question}</h1>
      <p className="f-soft mt-1 mb-6">The Planner stuck these on the board. Drag to reorder, rewrite them, or peel one off.</p>
      <Reorder.Group axis="y" values={p.items} onReorder={p.setItems} as="ol" className="f-plan">
        <AnimatePresence>
          {p.items.map((q, i) => (
            <Reorder.Item key={q.id} value={q} className="f-note" style={{ background: PAPER[i % PAPER.length] }} initial={{ opacity: 0, scale: 0.8, rotate: -4 }} animate={{ opacity: 1, scale: 1, rotate: i % 2 ? 0.6 : -0.6 }} exit={{ opacity: 0, rotate: 12, y: 40 }} whileDrag={{ scale: 1.04, rotate: 2, boxShadow: '0 24px 40px -18px rgb(0 0 0 / .45)' }}>
              <div className="min-w-0 flex-1">
                <textarea aria-label={`Sub-question ${i + 1}`} rows={1} dir="auto" value={q.text} placeholder="Write a sub-question" onChange={(e) => p.update(q.id, e.target.value)} onPointerDown={(e) => e.stopPropagation()} />
                <p className="px-0.5">{q.rationale}</p>
                <p className="mt-2 flex items-center gap-2">
                  <span className="f-avatar !size-5 !text-[10px]" style={{ background: WHO.researchers[i % 5] }} aria-hidden>R</span>
                  Researcher {i + 1} will take this one
                </p>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-start">
                <button type="button" className="f-icon" disabled={i === 0} onClick={() => p.move(i, i - 1)} aria-label={`Move sub-question ${i + 1} up`}><ArrowUp size={16} /></button>
                <button type="button" className="f-icon" disabled={i === p.items.length - 1} onClick={() => p.move(i, i + 1)} aria-label={`Move sub-question ${i + 1} down`}><ArrowDown size={16} /></button>
                <button type="button" className="f-icon" onClick={() => p.remove(q.id)} aria-label={`Remove sub-question ${i + 1}`}><Trash2 size={16} /></button>
              </div>
            </Reorder.Item>
          ))}
        </AnimatePresence>
      </Reorder.Group>
      <div className="mt-3 flex flex-wrap justify-between gap-3">
        <button type="button" className="f-btn" onClick={p.add} disabled={p.full}>Add sub-question</button>
        {p.waiting ? (
          <button type="button" className="f-btn primary" onClick={p.approve} disabled={!p.ready || p.approving}>Approve and start research</button>
        ) : (
          <Link className="f-btn" to={`${BASE}/runs/${runId}/live`}>Open the run</Link>
        )}
      </div>
    </div>
  )
}

/** A named multiplayer cursor that glides to where its agent is working. */
function Cursor({ name, color, x, y, busy, seed = 0 }: { name: string; color: string; x: number; y: number; busy: boolean; seed?: number }) {
  const still = useReducedMotion()
  return (
    <motion.div className="f-cursor" aria-hidden initial={false} animate={{ left: `${x}%`, top: y }} transition={{ type: 'spring', stiffness: 60, damping: 13 }}>
      <motion.div animate={busy && !still ? { x: [0, 26, -8, 18, 0], y: [0, -10, 14, 6, 0] } : { x: 0, y: 0 }} transition={busy ? { repeat: Infinity, duration: 3 + seed * 0.3, ease: 'easeInOut' } : undefined}>
        <svg width="18" height="20" viewBox="0 0 18 20"><path d="M1 1l15 8-7 2-3 7z" fill={color} stroke="#fff" strokeWidth="1.5" /></svg>
        <span style={{ background: color }}>{name}</span>
      </motion.div>
    </motion.div>
  )
}

const pop = { initial: { opacity: 0, scale: 0.3 }, animate: { opacity: 1, scale: 1 }, transition: { type: 'spring' as const, stiffness: 280, damping: 18 } }

function Live({ intervalMs }: { intervalMs: number }) {
  const { runId = '' } = useParams()
  const l = useLiveRun(runId, intervalMs)
  const report = useQuery({ queryKey: ['report', runId, 'en'], queryFn: () => api.getReport(runId, 'en'), enabled: !!l.run })
  if (!l.run) return <Wait error={l.error} />
  const { run, progress: p, stage } = l
  const claims = report.data?.sections.flatMap((s) => s.claims) ?? []
  const shown = [claims[0], claims[1], claims[3], claims[claims.length - 1]].filter(Boolean)
  const busy = (s: NodeStatus) => s === 'running'
  const label = `Canvas. Planner ${p.planner}, ${p.researchers.map((s, i) => `Researcher ${i + 1} ${s}`).join(', ')}, Writer ${p.writer}, Critic ${p.critic}.`
  return (
    <div className="f-wrap">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-[760px]">
          <span className={`f-tag ${l.status}`} role="status">{STATUS_LABEL[l.status]}</span>
          <h1 className="f-title mt-2">{run.question}</h1>
        </div>
        {l.status === 'completed'
          ? <Link className="f-btn primary" to={`${BASE}/runs/${runId}/report`}>Open report</Link>
          : <button type="button" className="f-btn" onClick={l.stop} disabled={l.finished}>Stop run</button>}
      </div>

      <div className="f-scroll">
        <div className="f-board" role="img" aria-label={label}>
          <div className="f-frame" style={{ left: '1.5%', width: '31%' }}><b>Research</b></div>
          <div className="f-frame" style={{ left: '34.5%', width: '31%' }}><b>Draft</b></div>
          <div className="f-frame" style={{ left: '67.5%', width: '31%' }}><b>Review</b></div>

          {p.researchers.map((s, i) => s === 'done' && (
            <motion.div key={i} className="f-item f-note" style={{ left: `${3 + (i % 2) * 14.5}%`, top: 60 + Math.floor(i / 2) * 120, width: '13%', height: 92, background: PAPER[i], rotate: i % 2 ? 3 : -3 }} {...pop}>
              <b>{TOPICS[i]}</b>
              <p>passages filed</p>
            </motion.div>
          ))}
          {p.researchers[4] === 'failed' && <motion.div className="f-item f-tag failed" style={{ left: '4%', top: 430 }} {...pop}>Evaluation page timed out</motion.div>}

          {stage.drafted && shown.map((c, i) => (
            <motion.div key={c.id} className="f-item f-card p-2.5 text-[13px] leading-snug" style={{ width: '28%' }} initial={{ opacity: 0, left: '36%', top: 60 + i * 112 }} animate={{ opacity: 1, left: stage.judged ? '69%' : '36%', top: 60 + i * 112 }} transition={{ delay: i * 0.18, type: 'spring', stiffness: 70, damping: 15 }}>
              <span className={stage.judged && c.verdict === 'unsupported' ? 'line-through decoration-rose-600 decoration-2' : ''}>{c.text}</span>
              {stage.judged && <motion.span className={`f-tag ${c.verdict} mt-1 block w-max text-xs`} {...pop} transition={{ delay: 0.5 + i * 0.25, type: 'spring' }}>{VERDICT_LABEL[c.verdict].en}</motion.span>}
            </motion.div>
          ))}

          <Cursor name="Planner" color={WHO.planner} x={p.planner === 'running' ? 14 : 2} y={p.planner === 'running' ? 200 : 470} busy={busy(p.planner)} />
          {p.researchers.map((s, i) => (
            <Cursor key={i} name={`Researcher ${i + 1}`} color={WHO.researchers[i]} x={s === 'idle' ? 2 + i * 5 : 6 + (i % 2) * 14} y={s === 'idle' ? 520 : 110 + Math.floor(i / 2) * 120} busy={busy(s)} seed={i} />
          ))}
          <Cursor name="Writer" color={WHO.writer} x={p.writer === 'idle' ? 37 : 50} y={p.writer === 'idle' ? 500 : 440} busy={busy(p.writer)} seed={2} />
          <Cursor name="Critic" color={WHO.critic} x={p.critic === 'idle' ? 70 : 86} y={p.critic === 'idle' ? 500 : 210} busy={busy(p.critic)} seed={4} />
          {p.gapsSent && <motion.div className="f-item f-tag partial" style={{ left: '43%', top: 520 }} {...pop}>Critic: two gaps, back to research</motion.div>}
        </div>
      </div>

      <div className="f-split">
        <section className="f-card p-4">
          <h2 className="text-lg">Activity</h2>
          {!l.events.length && <p className="f-soft mt-2">{l.finished ? 'This run ended early and has no stored events to show.' : 'Waiting for the first agent step.'}</p>}
          {l.status === 'cancelled' && <p className="mt-2">You stopped this run. Everything collected so far is kept.</p>}
          <ul className="mt-2 max-h-[300px] overflow-y-auto">
            {[...l.events].reverse().map((e) => (
              <motion.li key={e.seq} className="flex gap-3 border-t border-[var(--line)] py-2" initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }}>
                <span className="f-avatar" style={{ background: e.agent === 'researcher' ? WHO.researchers[(e.payload.researcher ?? 1) - 1] : e.agent === 'writer' ? WHO.writer : e.agent === 'critic' ? WHO.critic : WHO.planner }} aria-hidden>{e.agent[0].toUpperCase()}</span>
                <span><b className="capitalize">{e.agent}</b><br />{e.payload.summary}</span>
              </motion.li>
            ))}
          </ul>
        </section>
        <section className="f-card self-start p-4" aria-label="Budget">
          <h2 className="text-lg">Budget</h2>
          {([['Dollars', p.usd / run.budget_usd, `${money(p.usd)} of ${money(run.budget_usd)}`], ['Tokens', p.tokens / run.budget_tokens, `${Math.round(p.tokens / 1000)}k of ${run.budget_tokens / 1000}k`], ['Time', p.seconds / run.budget_seconds, `${clock(p.seconds)} of ${clock(run.budget_seconds)}`]] as const).map(([name, share, text]) => (
            <div key={name} className="mt-3">
              <p className="flex justify-between"><span className="f-soft">{name}</span><b className="tabular-nums">{text}</b></p>
              <div className="h-2 overflow-hidden rounded-full bg-zinc-100" role="meter" aria-label={name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)}>
                <motion.div className="h-full" animate={{ width: `${Math.min(share, 1) * 100}%` }} style={{ background: share >= 0.8 ? '#d97706' : 'var(--blue)' }} />
              </div>
            </div>
          ))}
        </section>
      </div>
    </div>
  )
}

function Passage({ source }: { source: Source }) {
  const [before, after] = source.context.split(source.passage)
  return <p dir="auto" className="mt-2 font-normal">{before}<mark>{source.passage}</mark>{after}</p>
}

function Report() {
  const { runId = '' } = useParams()
  const r = useReport(runId)
  if (!r.report) return <Wait error={r.error} />
  const t = TEXT[r.language]
  const report = r.report
  return (
    <div className="f-wrap">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="f-seg" role="group" aria-label="Report language">
          {(['en', 'ar'] as Language[]).map((l) => <button key={l} type="button" aria-pressed={r.language === l} onClick={() => r.setLanguage(l)}>{l === 'en' ? 'English' : 'العربية'}</button>)}
        </div>
        <button type="button" className="f-btn primary" onClick={() => download(`atlas-report-${r.language}.md`, toMarkdown(report))}>Download Markdown</button>
      </div>
      <div className="f-doc" dir={r.dir} lang={r.language}>
        <motion.article className="f-card p-6 sm:p-10" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="f-huge !text-[clamp(28px,4vw,46px)]">{report.title}</h1>
          <p className="f-soft mt-2">{t.note}</p>
          <ul className="my-5 flex flex-wrap gap-2" aria-label={t.coverage}>
            {report.coverage.map((c, i) => (
              <li key={c.label} className="f-note !p-2.5" style={{ background: PAPER[i % 5], rotate: `${i % 2 ? 1.5 : -1.5}deg` }}>
                <b>{c.label}</b>
                <br />
                {c.claims} {t.claims}, {c.sources} {t.sourceCount}{c.thin && `, ${t.thin}`}
              </li>
            ))}
          </ul>
          {report.sections.map((section) => (
            <section key={section.heading} className="mt-6">
              <h2 className="mb-1 text-2xl">{section.heading}</h2>
              {section.claims.map((c) => (
                <p key={c.id} className={`f-claim ${r.openClaim === c.id ? 'on' : ''} ${c.verdict === 'unsupported' ? 'gone' : ''}`}>
                  <span className="text">{c.text}</span>{' '}
                  {c.citations.map((n) => <button key={n} type="button" className="f-cite" onClick={() => r.setOpenClaim(c.id)} aria-label={`${t.show} ${n}: ${c.text}`}>{n}</button>)}{' '}
                  {c.verdict !== 'supported' && <span className={`f-tag ${c.verdict} text-sm`}>{VERDICT_LABEL[c.verdict as Verdict][r.language]}</span>}
                </p>
              ))}
            </section>
          ))}
          <section className="f-note mt-7" style={{ background: PAPER[0] }}>
            <h2 className="text-xl">{t.risks}</h2>
            <ul className="mt-1 list-disc ps-5 text-base">{report.risks.map((x) => <li key={x}>{x}</li>)}</ul>
          </section>
        </motion.article>

        <aside className={`f-comments ${r.openClaim ? 'open' : ''}`} aria-label={r.openClaim ? t.evidence : t.sources}>
          {!r.openClaim && (
            <div className="f-card p-4">
              <h2 className="text-lg">{t.sources}</h2>
              <ol className="mt-2 space-y-1.5">{report.sources.map((s) => <li key={s.number}>[{s.number}] <bdi>{s.publisher}</bdi></li>)}</ol>
            </div>
          )}
          {r.openClaim && (
            <>
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="text-xl">{t.evidence} {r.detail?.claim.citations.map((n) => `[${n}]`).join('')}</h2>
                <button type="button" className="f-btn" onClick={() => r.setOpenClaim(null)} aria-label={t.close}><X size={16} /></button>
              </div>
              {/* The Critic's verdicts read as a comment thread on the claim. */}
              {r.detail?.rounds.map((x, i) => (
                <motion.div key={`${r.openClaim}-${x.round}`} className="f-card mb-3 flex gap-3 p-3" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.12 * i }}>
                  <span className="f-avatar" style={{ background: WHO.critic }} aria-hidden>C</span>
                  <div>
                    <span className={`f-tag ${x.verdict} text-sm`}>{t.round} {x.round}: {VERDICT_LABEL[x.verdict][r.language]}</span>
                    <p className="mt-1 font-normal">{x.note}</p>
                  </div>
                </motion.div>
              ))}
              {r.detail?.sources.map((s, i) => (
                <motion.div key={`${r.openClaim}-${s.number}`} className="f-card mb-3 p-4" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + 0.12 * i }}>
                  <p className="f-soft text-sm">[{s.number}] <bdi>{s.publisher}</bdi>, {t.retrieved} {s.retrieved}</p>
                  <h3 dir="auto" className="text-lg">{s.title}</h3>
                  <Passage source={s} />
                </motion.div>
              ))}
            </>
          )}
        </aside>
      </div>
    </div>
  )
}

function History() {
  const h = useHistory()
  if (!h.runs) return <Wait error={h.error} />
  return (
    <div className="f-wrap">
      <h1 className="f-huge !text-[clamp(30px,4vw,48px)]">Your boards</h1>
      <p className="f-soft mt-1 mb-6">Tick two to compare them.</p>
      {h.compared.length === 2 && (
        <motion.div className="mb-6 grid gap-4 md:grid-cols-2" {...pop}>
          {h.compared.map((r, i) => (
            <section key={r.id} className="f-card p-4" aria-label={`Run ${i ? 'B' : 'A'}`}>
              <h2 className="text-lg">Run {i ? 'B' : 'A'}, {r.model}</h2>
              {METRICS.map(([label, value]) => <p key={label} className="mt-1 flex justify-between"><span className="f-soft">{label}</span><b className="tabular-nums">{value(r)}</b></p>)}
            </section>
          ))}
        </motion.div>
      )}
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(290px,1fr))] gap-5">
        {h.runs.map((r, i) => (
          <motion.li key={r.id} className={`f-card p-3 ${h.picked.includes(r.id) ? '!border-[var(--blue)] ring-2 ring-[var(--blue)]' : ''}`} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }} whileHover={{ y: -5 }}>
            {/* A miniature of the board: one note per supported claim. */}
            <div className="f-thumb" aria-hidden>
              {Array.from({ length: Math.min(r.claims_supported, 24) }, (_, k) => <i key={k} style={{ left: 10 + (k % 8) * 32, top: 14 + Math.floor(k / 8) * 34, background: PAPER[(k + i) % 5], rotate: `${((k * 7) % 11) - 5}deg` }} />)}
            </div>
            <div className="mt-3 flex items-center justify-between">
              <span className={`f-tag ${r.status} text-sm`}>{STATUS_LABEL[r.status]}</span>
              <input type="checkbox" checked={h.picked.includes(r.id)} onChange={() => h.pick(r.id)} aria-label={`Compare: ${r.question} (${r.model})`} />
            </div>
            <Link to={runPage(BASE, r)} className="mt-2 block text-lg font-extrabold leading-snug hover:underline">{r.question}</Link>
            <p className="f-soft mt-1">{r.model}, {money(r.spent_usd)}, {r.created_at}</p>
          </motion.li>
        ))}
      </ul>
    </div>
  )
}

export default function LiveCanvas({ intervalMs }: { intervalMs: number }) {
  return (
    <div className="f">
      <Routes>
        <Route index element={<New />} />
        <Route path="runs/:runId/plan" element={<Plan />} />
        <Route path="runs/:runId/live" element={<Live intervalMs={intervalMs} />} />
        <Route path="runs/:runId/report" element={<Report />} />
        <Route path="history" element={<History />} />
      </Routes>
      <nav className="f-tools" aria-label="Live canvas">
        <NavLink to={BASE} end>New</NavLink>
        <NavLink to={`${BASE}/runs/demo/live`}>Live run</NavLink>
        <NavLink to={`${BASE}/runs/demo/report`}>Report</NavLink>
        <NavLink to={`${BASE}/history`}>History</NavLink>
        <Link to="/designs">All designs</Link>
      </nav>
    </div>
  )
}
