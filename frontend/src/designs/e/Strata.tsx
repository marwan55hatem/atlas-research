import '@fontsource-variable/sora'
import { ArrowDown, ArrowUp, Trash2, X } from 'lucide-react'
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react'
import type { PointerEvent, ReactNode } from 'react'
import { Link, NavLink, Route, Routes, useParams } from 'react-router-dom'
import type { Depth, Language, Source, Verdict } from '../../api/types'
import { VERDICT_LABEL } from '../../components/ui'
import type { NodeStatus } from '../../hooks/useRunEvents'
import { download, TEXT, toMarkdown } from '../../pages/Report'
import { clock, ESTIMATE, EXAMPLE, METRICS, money, runPage, STATUS_LABEL, TOPICS, useHistory, useLiveRun, useNewRun, usePlanEditor, useReport } from '../shared'
import './e.css'

const BASE = '/designs/e'

const Wait = ({ error }: { error?: Error | null }) => <p className="e-wrap e-soft" role={error ? 'alert' : 'status'}>{error ? error.message : 'Loading…'}</p>

/** Leans toward the pointer, like a sheet of glass in your hand. */
function Tilt({ children, className, strength = 7 }: { children: ReactNode; className?: string; strength?: number }) {
  const still = useReducedMotion()
  const x = useSpring(useMotionValue(0), { stiffness: 140, damping: 18 })
  const y = useSpring(useMotionValue(0), { stiffness: 140, damping: 18 })
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (still || e.pointerType === 'touch') return
    const box = e.currentTarget.getBoundingClientRect()
    y.set(((e.clientX - box.left) / box.width - 0.5) * strength)
    x.set((0.5 - (e.clientY - box.top) / box.height) * strength)
  }
  return (
    <motion.div className={className} style={{ rotateX: x, rotateY: y, transformPerspective: 1200 }} onPointerMove={move} onPointerLeave={() => (x.set(0), y.set(0))}>
      {children}
    </motion.div>
  )
}

function New() {
  const f = useNewRun(BASE)
  return (
    <form className="e-wrap max-w-[880px]!" onSubmit={f.submit} noValidate>
      <motion.h1 className="e-huge" initial={{ opacity: 0, y: 30, filter: 'blur(14px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ duration: 0.8 }}>
        See all the way down to the source.
      </motion.h1>
      <p className="e-soft mt-4 max-w-[560px] text-lg">Every answer is built in layers: your question, the claims, and the passages that hold them up.</p>
      <Tilt className="e-sheet e-deck" strength={4}>
        <textarea className="e-field" aria-label="Research question" dir="auto" value={f.question} onChange={(e) => f.setQuestion(e.target.value)} placeholder={EXAMPLE} />
        {f.error && <p role="alert" className="e-error mt-2">{f.error}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-4">
          <div className="e-seg" role="group" aria-label="Depth">
            {(['quick', 'standard', 'deep'] as Depth[]).map((d) => <button key={d} type="button" aria-pressed={f.depth === d} onClick={() => f.setDepth(d)}>{d}</button>)}
          </div>
          <label className="flex items-center gap-2">
            <span className="e-soft">Budget</span>
            <input type="range" min={0.25} max={3} step={0.25} value={f.budget} onChange={(e) => f.setBudget(Number(e.target.value))} aria-label="Budget cap in dollars" />
            <b className="tabular-nums">{money(f.budget)}</b>
          </label>
          <select aria-label="Language" value={f.language} onChange={(e) => f.setLanguage(e.target.value as Language | 'auto')}>
            <option value="auto">Auto language</option>
            <option value="en">English</option>
            <option value="ar">العربية</option>
          </select>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={f.approve} onChange={(e) => f.setApprove(e.target.checked)} />
            Review the plan first
          </label>
          <button type="submit" className="e-btn primary" disabled={f.pending}>Start research</button>
        </div>
      </Tilt>
      <p className="e-soft mt-14 text-center">A {f.depth} run usually costs {ESTIMATE[f.depth]}.</p>
    </form>
  )
}

function Plan() {
  const { runId = '' } = useParams()
  const p = usePlanEditor(runId, BASE)
  if (!p.run) return <Wait error={p.error} />
  return (
    <div className="e-wrap max-w-[880px]!">
      <span className={`e-tag ${p.run.status}`}>{STATUS_LABEL[p.run.status]}</span>
      <h1 className="e-title mt-3">{p.run.question}</h1>
      <p className="e-soft mt-2 mb-7">The question rests on these layers. Change any of them before research starts.</p>
      <ol className="e-plan">
        <AnimatePresence>
          {p.items.map((q, i) => (
            <motion.li layout key={q.id} className="e-sheet" style={{ zIndex: 10 - i }} initial={{ opacity: 0, y: -50, rotateX: 35 }} animate={{ opacity: 1, y: 0, rotateX: 0 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ delay: i * 0.08 }} whileHover={{ y: -6 }}>
              <b className="display mt-1 text-2xl text-[var(--violet)]">{i + 1}</b>
              <div className="min-w-0 flex-1">
                <textarea aria-label={`Sub-question ${i + 1}`} rows={1} dir="auto" value={q.text} placeholder="Write a sub-question" onChange={(e) => p.update(q.id, e.target.value)} />
                <p className="e-soft px-0.5">{q.rationale}</p>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-start">
                <button type="button" className="e-icon" disabled={i === 0} onClick={() => p.move(i, i - 1)} aria-label={`Move sub-question ${i + 1} up`}><ArrowUp size={17} /></button>
                <button type="button" className="e-icon" disabled={i === p.items.length - 1} onClick={() => p.move(i, i + 1)} aria-label={`Move sub-question ${i + 1} down`}><ArrowDown size={17} /></button>
                <button type="button" className="e-icon" onClick={() => p.remove(q.id)} aria-label={`Remove sub-question ${i + 1}`}><Trash2 size={17} /></button>
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ol>
      <div className="mt-7 flex flex-wrap justify-between gap-3">
        <button type="button" className="e-btn" onClick={p.add} disabled={p.full}>Add sub-question</button>
        {p.waiting ? (
          <button type="button" className="e-btn primary" onClick={p.approve} disabled={!p.ready || p.approving}>Approve and start research</button>
        ) : (
          <Link className="e-btn" to={`${BASE}/runs/${runId}/live`}>Open the run</Link>
        )}
      </div>
    </div>
  )
}

function Live({ intervalMs }: { intervalMs: number }) {
  const { runId = '' } = useParams()
  const l = useLiveRun(runId, intervalMs)
  if (!l.run) return <Wait error={l.error} />
  const { run, progress: p } = l
  const research: NodeStatus = p.researchers.includes('running') ? 'running' : p.researchers.every((s) => s === 'done') ? 'done' : 'idle'
  const slabs: [string, NodeStatus, string][] = [
    ['Research', research, `${l.stored} sets of passages`],
    ['Claims', p.writer, l.stage.drafted ? '22 claims drafted' : 'waiting'],
    ['Checks', p.critic, p.criticRounds ? `round ${p.criticRounds}` : 'waiting'],
    ['Report', l.status === 'completed' ? 'done' : 'idle', l.status === 'completed' ? 'ready to read' : 'not yet'],
  ]
  return (
    <div className="e-wrap">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-[760px]">
          <span className={`e-tag ${l.status}`} role="status">{STATUS_LABEL[l.status]}</span>
          <h1 className="e-title mt-3">{run.question}</h1>
        </div>
        {l.status === 'completed'
          ? <Link className="e-btn primary" to={`${BASE}/runs/${runId}/report`}>Open report</Link>
          : <button type="button" className="e-btn" onClick={l.stop} disabled={l.finished}>Stop run</button>}
      </div>
      <div className="e-split mt-4">
        <div className="e-stage" role="img" aria-label={slabs.map(([n, s]) => `${n}: ${s}`).join(', ')}>
          <div className="e-tower">
            {slabs.map(([name, status, note], i) => (
              <motion.div key={name} className={`e-slab ${status}`} initial={{ opacity: 0, z: 400 }} animate={{ opacity: status === 'idle' ? 0.6 : 1, z: i * 118 - 180 + (status === 'running' ? 20 : 0) }} transition={{ type: 'spring', stiffness: 90, damping: 15, delay: i * 0.08 }}>
                {i === 0 && <div className="e-dots">{p.researchers.map((s, k) => <i key={k} className={s} title={TOPICS[k]} />)}</div>}
                <b>{name}</b>
                <span className="e-soft">{note}</span>
              </motion.div>
            ))}
          </div>
        </div>
        <div className="space-y-5">
          <section className="e-sheet space-y-4 p-5" aria-label="Budget">
            {([['Dollars', p.usd / run.budget_usd, `${money(p.usd)} of ${money(run.budget_usd)}`], ['Tokens', p.tokens / run.budget_tokens, `${Math.round(p.tokens / 1000)}k of ${run.budget_tokens / 1000}k`], ['Time', p.seconds / run.budget_seconds, `${clock(p.seconds)} of ${clock(run.budget_seconds)}`]] as const).map(([label, share, text]) => (
              <div key={label}>
                <p className="flex justify-between"><span className="e-soft">{label}</span><b className="tabular-nums">{text}</b></p>
                <div className="e-meter" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)}>
                  <motion.div className="h-full" animate={{ width: `${Math.min(share, 1) * 100}%` }} style={{ background: share >= 0.8 ? 'var(--coral)' : 'var(--violet)' }} />
                </div>
              </div>
            ))}
          </section>
          <section className="e-sheet p-5">
            <h2 className="text-lg font-semibold">Activity</h2>
            {!l.events.length && <p className="e-soft mt-2">{l.finished ? 'This run ended early and has no stored events to show.' : 'Waiting for the first agent step.'}</p>}
            {l.status === 'cancelled' && <p className="mt-2">You stopped this run. Everything collected so far is kept.</p>}
            <ul className="mt-2 max-h-[300px] overflow-y-auto">
              {[...l.events].reverse().map((e) => (
                <motion.li key={e.seq} className="border-t border-black/5 py-2" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
                  <b className="capitalize">{e.agent}</b> <span className="e-soft">{e.payload.summary}</span>
                </motion.li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  )
}

function Passage({ source }: { source: Source }) {
  const [before, after] = source.context.split(source.passage)
  return <p dir="auto" className="mt-2 text-lg">{before}<mark>{source.passage}</mark>{after}</p>
}

const layer = (i: number) => ({
  initial: { opacity: 0, rotateX: -55, y: -70 * i },
  animate: { opacity: 1, rotateX: 0, y: 0 },
  transition: { delay: 0.12 * i, type: 'spring' as const, stiffness: 110, damping: 16 },
})

function Report() {
  const { runId = '' } = useParams()
  const r = useReport(runId)
  if (!r.report) return <Wait error={r.error} />
  const t = TEXT[r.language]
  const report = r.report
  return (
    <div className="e-wrap max-w-[920px]!">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="e-seg" role="group" aria-label="Report language">
          {(['en', 'ar'] as Language[]).map((l) => <button key={l} type="button" aria-pressed={r.language === l} onClick={() => r.setLanguage(l)}>{l === 'en' ? 'English' : 'العربية'}</button>)}
        </div>
        <button type="button" className="e-btn" onClick={() => download(`atlas-report-${r.language}.md`, toMarkdown(report))}>Download Markdown</button>
      </div>
      <article dir={r.dir} lang={r.language}>
        <h1 className="e-huge !text-[clamp(32px,5vw,58px)]">{report.title}</h1>
        <p className="e-soft mt-3">{t.note}</p>
        <ul className="my-7 grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-3" aria-label={t.coverage}>
          {report.coverage.map((c) => (
            <li key={c.label}>
              <Tilt className="e-sheet h-full p-4" strength={16}>
                <p className="display text-4xl font-semibold" style={{ color: c.thin ? 'var(--coral)' : 'var(--violet)' }}>{c.sources}</p>
                <p className="font-semibold">{c.label}</p>
                <p className="e-soft text-sm">{c.claims} {t.claims}{c.thin && `, ${t.thin}`}</p>
              </Tilt>
            </li>
          ))}
        </ul>
        {report.sections.map((section) => (
          <section key={section.heading} className="mt-8">
            <h2 className="mb-3 text-2xl font-semibold">{section.heading}</h2>
            {section.claims.map((c) => (
              <div key={c.id} className={`e-sheet e-claim ${c.verdict === 'unsupported' ? 'gone' : ''}`}>
                <span className="text">{c.text}</span>{' '}
                {c.citations.map((n) => <button key={n} type="button" className="e-cite" onClick={() => r.setOpenClaim(c.id)} aria-label={`${t.show} ${n}: ${c.text}`}>{n}</button>)}{' '}
                {c.verdict !== 'supported' && <span className={`e-tag ${c.verdict} text-sm`}>{VERDICT_LABEL[c.verdict as Verdict][r.language]}</span>}
              </div>
            ))}
          </section>
        ))}
        <section className="e-sheet mt-8 p-6">
          <h2 className="text-2xl font-semibold text-[var(--coral)]">{t.risks}</h2>
          <ul className="mt-2 list-disc ps-5">{report.risks.map((x) => <li key={x}>{x}</li>)}</ul>
        </section>
      </article>

      <AnimatePresence>
        {r.openClaim && r.detail && (
          <motion.div className="e-scrim" dir={r.dir} lang={r.language} role="dialog" aria-modal="true" aria-label={t.evidence} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="e-explode">
              <div className="mb-5 flex items-center justify-between gap-3">
                <h2 className="text-3xl font-semibold">{t.evidence} {r.detail.claim.citations.map((n) => `[${n}]`).join('')}</h2>
                <button type="button" className="e-btn" autoFocus onClick={() => r.setOpenClaim(null)} aria-label={t.close}><X size={18} /></button>
              </div>
              <motion.div className="e-sheet e-layer" {...layer(0)}>
                <p className="e-soft">{t.claim}</p>
                <p className="display mt-1 text-2xl font-semibold leading-snug">{r.detail.claim.text}</p>
              </motion.div>
              {r.detail.sources.map((s, i) => (
                <motion.div key={s.number} className="e-sheet e-layer" {...layer(i + 1)}>
                  <h3 dir="auto" className="text-lg font-semibold">{s.title}</h3>
                  <p className="e-soft text-sm">[{s.number}] <bdi>{s.publisher}</bdi>, {t.retrieved} {s.retrieved}</p>
                  <Passage source={s} />
                </motion.div>
              ))}
              <motion.div className="e-sheet e-layer" {...layer(r.detail.sources.length + 1)}>
                <h3 className="text-lg font-semibold">{t.verdicts}</h3>
                {r.detail.rounds.map((x) => (
                  <div key={x.round} className="mt-3">
                    <span className={`e-tag ${x.verdict} text-sm`}>{t.round} {x.round}: {VERDICT_LABEL[x.verdict][r.language]}</span>
                    <p className="e-soft mt-1.5">{x.note}</p>
                  </div>
                ))}
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function History() {
  const h = useHistory()
  if (!h.runs) return <Wait error={h.error} />
  return (
    <div className="e-wrap">
      <h1 className="e-huge !text-[clamp(32px,5vw,56px)]">Earlier research</h1>
      <p className="e-soft mt-2 mb-7">Tick two to compare them.</p>
      {h.compared.length === 2 && (
        <motion.div className="mb-7 grid gap-5 md:grid-cols-2" initial={{ opacity: 0, y: -24 }} animate={{ opacity: 1, y: 0 }}>
          {h.compared.map((r, i) => (
            <section key={r.id} className="e-sheet p-5" aria-label={`Run ${i ? 'B' : 'A'}`}>
              <h2 className="text-xl font-semibold">Run {i ? 'B' : 'A'}, {r.model}</h2>
              {METRICS.map(([label, value]) => <p key={label} className="mt-1.5 flex justify-between"><span className="e-soft">{label}</span><b className="tabular-nums">{value(r)}</b></p>)}
            </section>
          ))}
        </motion.div>
      )}
      <ul className="e-cards">
        {h.runs.map((r, i) => (
          <motion.li key={r.id} initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}>
            <Tilt className={`e-sheet e-card h-full ${h.picked.includes(r.id) ? 'on' : ''}`}>
              <div className="flex items-center justify-between">
                <span className={`e-tag ${r.status} text-sm`}>{STATUS_LABEL[r.status]}</span>
                <input type="checkbox" checked={h.picked.includes(r.id)} onChange={() => h.pick(r.id)} aria-label={`Compare: ${r.question} (${r.model})`} />
              </div>
              <Link to={runPage(BASE, r)} className="display text-lg font-semibold leading-snug hover:underline">{r.question}</Link>
              <p className="e-soft mt-auto">{r.model}, {money(r.spent_usd)}, {r.created_at}</p>
              <div className="e-meter" title="Share of claims supported">
                <div className="h-full bg-[var(--teal)]" style={{ width: `${r.claims_total ? (r.claims_supported / r.claims_total) * 100 : 0}%` }} />
              </div>
            </Tilt>
          </motion.li>
        ))}
      </ul>
    </div>
  )
}

export default function Strata({ intervalMs }: { intervalMs: number }) {
  return (
    <div className="e">
      <nav className="e-nav" aria-label="Strata">
        <strong>atlas</strong>
        <NavLink to={BASE} end>New</NavLink>
        <NavLink to={`${BASE}/runs/demo/live`}>Live run</NavLink>
        <NavLink to={`${BASE}/runs/demo/report`}>Report</NavLink>
        <NavLink to={`${BASE}/history`}>History</NavLink>
        <Link to="/designs">All designs</Link>
      </nav>
      <Routes>
        <Route index element={<New />} />
        <Route path="runs/:runId/plan" element={<Plan />} />
        <Route path="runs/:runId/live" element={<Live intervalMs={intervalMs} />} />
        <Route path="runs/:runId/report" element={<Report />} />
        <Route path="history" element={<History />} />
      </Routes>
    </div>
  )
}
