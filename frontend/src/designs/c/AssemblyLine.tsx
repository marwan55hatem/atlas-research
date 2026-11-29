import { useQuery } from '@tanstack/react-query'
import { ArrowDown, ArrowUp, GripVertical, Trash2, X } from 'lucide-react'
import { AnimatePresence, LayoutGroup, motion, Reorder } from 'motion/react'
import { useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes, useParams } from 'react-router-dom'
import { api } from '../../api/client'
import type { Claim, Depth, Language, Source, Verdict } from '../../api/types'
import { VERDICT_LABEL } from '../../components/ui'
import { download, TEXT, toMarkdown } from '../../pages/Report'
import { clock, ESTIMATE, EXAMPLE, METRICS, money, runPage, STATUS_LABEL, useHistory, useLiveRun, useNewRun, usePlanEditor, useReport } from '../shared'
import '@fontsource-variable/bricolage-grotesque'
import './c.css'

const BASE = '/designs/c'
const COLORS = ['var(--mint)', 'var(--lemon)', 'var(--pink)', 'var(--lilac)', '#bfe3ff']

const Wait = ({ error }: { error?: Error | null }) => <p className="c-wrap" role={error ? 'alert' : 'status'}>{error ? error.message : 'Loading…'}</p>

const DEPTH_NOTE: Record<Depth, string> = { quick: 'A fast first look', standard: 'Balanced, the default', deep: 'More sources, more checking' }

function New() {
  const f = useNewRun(BASE)
  return (
    <form className="c-wrap" onSubmit={f.submit} noValidate>
      <motion.div className="c-box c-hero" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', bounce: 0.35 }}>
        <h1>Big questions in. Proven claims out.</h1>
        <textarea className="c-box" aria-label="Research question" dir="auto" value={f.question} onChange={(e) => f.setQuestion(e.target.value)} placeholder={EXAMPLE} />
        {f.error && <p role="alert" className="c-tag unsupported mt-4 !whitespace-normal text-[var(--ink)]">{f.error}</p>}
      </motion.div>
      <div className="c-tiles" role="group" aria-label="Depth">
        {(['quick', 'standard', 'deep'] as Depth[]).map((d, i) => (
          <motion.button key={d} type="button" className="c-box c-tile" aria-pressed={f.depth === d} onClick={() => f.setDepth(d)} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.08, type: 'spring' }}>
            <b>{d}</b>
            {DEPTH_NOTE[d]}
            <span className="block normal-case">{ESTIMATE[d]}</span>
          </motion.button>
        ))}
      </div>
      <div className="c-box mt-5 flex flex-wrap items-center gap-x-8 gap-y-4 p-5" style={{ background: 'var(--mint)' }}>
        <label className="flex flex-wrap items-center gap-3">
          Spend up to <b className="big text-3xl tabular-nums">{money(f.budget)}</b>
          <input type="range" min={0.25} max={3} step={0.25} value={f.budget} onChange={(e) => f.setBudget(Number(e.target.value))} aria-label="Budget cap in dollars" />
        </label>
        <select aria-label="Language" value={f.language} onChange={(e) => f.setLanguage(e.target.value as Language | 'auto')}>
          <option value="auto">Auto language</option>
          <option value="en">English</option>
          <option value="ar">العربية</option>
        </select>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={f.approve} onChange={(e) => f.setApprove(e.target.checked)} />
          Show me the plan first
        </label>
        <button type="submit" className="c-btn primary ms-auto text-lg" disabled={f.pending}>Start research</button>
      </div>
    </form>
  )
}

function Plan() {
  const { runId = '' } = useParams()
  const p = usePlanEditor(runId, BASE)
  if (!p.run) return <Wait error={p.error} />
  return (
    <div className="c-wrap max-w-[860px]!">
      <span className={`c-tag ${p.run.status}`}>{STATUS_LABEL[p.run.status]}</span>
      <h1 className="c-title mt-4 !text-[clamp(24px,3vw,36px)]">{p.run.question}</h1>
      <p className="mt-2 mb-6 text-[var(--soft)]">Drag the tickets into the order you want. Edit or bin any of them before the line starts.</p>
      <Reorder.Group axis="y" values={p.items} onReorder={p.setItems} as="ol">
        <AnimatePresence>
          {p.items.map((q, i) => (
            <Reorder.Item key={q.id} value={q} className="c-box c-ticket" style={{ background: COLORS[i % COLORS.length] }} whileDrag={{ scale: 1.03, rotate: 1.2 }} initial={{ opacity: 0, x: -40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, rotate: 8, y: 60 }}>
              <GripVertical aria-hidden className="mt-1 shrink-0" />
              <div className="min-w-0 flex-1">
                <textarea aria-label={`Sub-question ${i + 1}`} rows={1} dir="auto" value={q.text} placeholder="Write a sub-question" onChange={(e) => p.update(q.id, e.target.value)} onPointerDown={(e) => e.stopPropagation()} />
                <p className="px-1 text-[var(--soft)]">{q.rationale}</p>
              </div>
              <div className="flex flex-col sm:flex-row">
                <button type="button" className="c-icon" disabled={i === 0} onClick={() => p.move(i, i - 1)} aria-label={`Move sub-question ${i + 1} up`}><ArrowUp size={18} /></button>
                <button type="button" className="c-icon" disabled={i === p.items.length - 1} onClick={() => p.move(i, i + 1)} aria-label={`Move sub-question ${i + 1} down`}><ArrowDown size={18} /></button>
                <button type="button" className="c-icon" onClick={() => p.remove(q.id)} aria-label={`Remove sub-question ${i + 1}`}><Trash2 size={18} /></button>
              </div>
            </Reorder.Item>
          ))}
        </AnimatePresence>
      </Reorder.Group>
      <div className="mt-2 flex flex-wrap justify-between gap-4">
        <button type="button" className="c-btn" onClick={p.add} disabled={p.full}>Add sub-question</button>
        {p.waiting ? (
          <button type="button" className="c-btn primary" onClick={p.approve} disabled={!p.ready || p.approving}>Approve and start research</button>
        ) : (
          <Link className="c-btn" to={`${BASE}/runs/${runId}/live`}>Open the run</Link>
        )}
      </div>
    </div>
  )
}

const STATIONS = ['Research', 'Draft', 'Critic', 'Report'] as const
const STATION_COLOR = ['var(--mint)', 'var(--lemon)', 'var(--pink)', 'var(--lilac)']

/** Claims ride from Draft to the Critic, get stamped one by one, then move on to the Report. */
function useBelt(claims: Claim[], drafted: boolean, judged: boolean, done: boolean, stepMs: number) {
  const [stamped, setStamped] = useState(0)
  useEffect(() => {
    if (!judged || stamped >= claims.length) return
    const timer = setTimeout(() => setStamped((n) => n + 1), stepMs)
    return () => clearTimeout(timer)
  }, [judged, stamped, claims.length, stepMs])

  return claims.map((claim, i) => {
    let station = drafted ? 1 : -1
    const checked = i < stamped
    if (judged) station = 2
    if (checked && done && claim.verdict !== 'unsupported') station = 3
    return { claim, station, checked }
  }).filter((x) => x.station >= 0)
}

function Live({ intervalMs }: { intervalMs: number }) {
  const { runId = '' } = useParams()
  const l = useLiveRun(runId, intervalMs)
  const report = useQuery({ queryKey: ['report', runId, 'en'], queryFn: () => api.getReport(runId, 'en'), enabled: !!l.run })
  const claims = report.data?.sections.flatMap((s) => s.claims) ?? []
  const cards = useBelt(claims, l.stage.drafted, l.stage.judged, l.stage.done, intervalMs)
  if (!l.run) return <Wait error={l.error} />
  const { run, progress: p } = l
  const active = l.status === 'drafting' ? 1 : l.status === 'verifying' ? 2 : l.status === 'completed' ? 3 : 0
  const moving = !l.finished
  return (
    <div className="c-wrap">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-[820px]">
          <span className={`c-tag ${l.status}`} role="status">{STATUS_LABEL[l.status]}</span>
          <h1 className="c-title mt-3 !text-[clamp(24px,2.8vw,34px)]">{run.question}</h1>
        </div>
        {l.status === 'completed'
          ? <Link className="c-btn primary" to={`${BASE}/runs/${runId}/report`}>Open report</Link>
          : <button type="button" className="c-btn" onClick={l.stop} disabled={l.finished}>Stop run</button>}
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {[['Dollars', p.usd / run.budget_usd, `${money(p.usd)} of ${money(run.budget_usd)}`], ['Tokens', p.tokens / run.budget_tokens, `${Math.round(p.tokens / 1000)}k of ${run.budget_tokens / 1000}k`], ['Time', p.seconds / run.budget_seconds, `${clock(p.seconds)} of ${clock(run.budget_seconds)}`]].map(([label, share, text], i) => (
          <div key={label as string}>
            <p className="mb-1 flex justify-between"><span>{label}</span><b className="tabular-nums">{text}</b></p>
            <div className="c-bar" role="meter" aria-label={label as string} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((share as number) * 100)}>
              <motion.div animate={{ width: `${Math.min(share as number, 1) * 100}%` }} style={{ background: (share as number) >= 0.8 ? 'var(--tang)' : STATION_COLOR[i] }} />
            </div>
          </div>
        ))}
      </div>

      <LayoutGroup>
        <div className="c-belt">
          {STATIONS.map((name, i) => (
            <section key={name} className={`c-box c-station ${active === i && moving ? 'live' : ''}`} style={{ background: STATION_COLOR[i] }} aria-label={`${name} station`}>
              <h2>{name}</h2>
              {i === 0 && p.researchers.map((s, k) => (
                <motion.div key={k} className="c-card flex justify-between gap-2" animate={s === 'running' ? { x: [0, 5, 0] } : { x: 0 }} transition={s === 'running' ? { repeat: Infinity, duration: 0.9 } : undefined} style={{ opacity: s === 'idle' ? 0.5 : 1 }}>
                  <span>Researcher {k + 1}</span>
                  <b>{s === 'running' ? 'reading' : s === 'idle' ? 'waiting' : s}</b>
                </motion.div>
              ))}
              {cards.filter((c) => c.station === i).map((c) => (
                <motion.div layout layoutId={`claim-${c.claim.id}`} key={c.claim.id} className="c-card" initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 24 }}>
                  <p>{c.claim.text}</p>
                  {c.checked && (
                    <motion.span className={`c-tag ${c.claim.verdict} mt-2`} initial={{ scale: 3, rotate: -30, opacity: 0 }} animate={{ scale: 1, rotate: -4, opacity: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 17 }}>
                      {VERDICT_LABEL[c.claim.verdict].en}
                    </motion.span>
                  )}
                </motion.div>
              ))}
            </section>
          ))}
        </div>
      </LayoutGroup>
      <div className={`c-conveyor ${moving ? 'moving' : ''}`} aria-hidden />

      <section className="c-box mt-7 p-5">
        <h2 className="text-2xl font-extrabold">Shift log</h2>
        {!l.events.length && <p className="mt-2">{l.finished ? 'This run ended early and has no stored events to show.' : 'Waiting for the first agent step.'}</p>}
        {l.status === 'cancelled' && <p className="mt-2">You stopped this run. Everything collected so far is kept.</p>}
        <ul className="c-log mt-2 max-h-[280px] overflow-y-auto">
          {[...l.events].reverse().map((e) => <li key={e.seq}><b className="capitalize">{e.agent}</b><span>{e.payload.summary}</span></li>)}
        </ul>
      </section>
    </div>
  )
}

function Passage({ source }: { source: Source }) {
  const [before, after] = source.context.split(source.passage)
  return <p dir="auto" className="mt-2">{before}<mark>{source.passage}</mark>{after}</p>
}

function Report() {
  const { runId = '' } = useParams()
  const r = useReport(runId)
  if (!r.report) return <Wait error={r.error} />
  const t = TEXT[r.language]
  const report = r.report
  return (
    <div className={`c-wrap ${r.openClaim ? 'c-aside-open' : 'max-w-[920px]!'}`} dir={r.dir}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-3" role="group" aria-label="Report language">
          {(['en', 'ar'] as Language[]).map((l) => <button key={l} type="button" aria-pressed={r.language === l} className="c-btn" style={r.language === l ? { background: 'var(--lemon)' } : undefined} onClick={() => r.setLanguage(l)}>{l === 'en' ? 'English' : 'العربية'}</button>)}
        </div>
        <button type="button" className="c-btn primary" onClick={() => download(`atlas-report-${r.language}.md`, toMarkdown(report))}>Download Markdown</button>
      </div>
      <article dir={r.dir} lang={r.language}>
        <div className="c-box c-hero">
          <h1 className="!text-[clamp(32px,5vw,62px)]">{report.title}</h1>
          <p className="mt-3">{t.note}</p>
        </div>
        <ul className="my-6 grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-4" aria-label={t.coverage}>
          {report.coverage.map((c, i) => (
            <motion.li key={c.label} className="c-box p-3" style={{ background: c.thin ? 'var(--tang)' : COLORS[i % COLORS.length] }} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}>
              <p className="big text-4xl font-extrabold">{c.sources}</p>
              <p className="font-bold">{c.label}</p>
              <p className="text-xs">{c.claims} {t.claims}{c.thin && `, ${t.thin}`}</p>
            </motion.li>
          ))}
        </ul>
        {report.sections.map((section) => (
          <section key={section.heading} className="mt-8">
            <h2 className="mb-3 text-3xl font-extrabold">{section.heading}</h2>
            {section.claims.map((c) => (
              <motion.div key={c.id} className={`c-box c-claim ${r.openClaim === c.id ? 'on' : ''} ${c.verdict === 'unsupported' ? 'gone' : ''}`} initial={{ opacity: 0, x: -24 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }}>
                <p className="text">{c.text}</p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <span>{c.citations.map((n) => <button key={n} type="button" className="c-cite" onClick={() => r.setOpenClaim(c.id)} aria-label={`${t.show} ${n}: ${c.text}`}>{n}</button>)}</span>
                  <span className={`c-tag ${c.verdict} text-sm`}>{VERDICT_LABEL[c.verdict as Verdict][r.language]}</span>
                </div>
              </motion.div>
            ))}
          </section>
        ))}
        <section className="c-box mt-8 p-6" style={{ background: 'var(--lemon)' }}>
          <h2 className="text-3xl font-extrabold">{t.risks}</h2>
          <ul className="mt-2 list-disc ps-5 text-lg">{report.risks.map((x) => <li key={x}>{x}</li>)}</ul>
        </section>
      </article>
      <AnimatePresence>
        {r.openClaim && (
          <motion.aside className="c-box c-drawer" dir={r.dir} lang={r.language} aria-label={t.evidence} initial={{ opacity: 0, y: 80, rotate: 2 }} animate={{ opacity: 1, y: 0, rotate: 0 }} exit={{ opacity: 0, y: 80 }} transition={{ type: 'spring', bounce: 0.25 }}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-3xl font-extrabold">{t.evidence} {r.detail?.claim.citations.map((n) => `[${n}]`).join('')}</h2>
              <button type="button" className="c-btn text-[var(--ink)]" autoFocus onClick={() => r.setOpenClaim(null)} aria-label={t.close}><X size={18} /></button>
            </div>
            {r.detail?.sources.map((s) => (
              <div key={s.number} className="c-flat">
                <p className="text-sm">[{s.number}] <bdi>{s.publisher}</bdi>, {t.retrieved} {s.retrieved}</p>
                <h3 dir="auto" className="text-xl font-extrabold">{s.title}</h3>
                <Passage source={s} />
              </div>
            ))}
            {r.detail?.rounds.map((x) => (
              <div key={x.round} className="c-flat">
                <span className={`c-tag ${x.verdict} text-sm`}>{t.round} {x.round}: {VERDICT_LABEL[x.verdict][r.language]}</span>
                <p className="mt-2">{x.note}</p>
              </div>
            ))}
          </motion.aside>
        )}
      </AnimatePresence>
    </div>
  )
}

function History() {
  const h = useHistory()
  if (!h.runs) return <Wait error={h.error} />
  const top = Math.max(...h.runs.map((r) => r.spent_usd), 0.01)
  return (
    <div className="c-wrap">
      <h1 className="c-title">Past shifts</h1>
      <p className="mt-2 mb-6 text-[var(--soft)]">Bar height is what each run cost. Press two bars to compare them.</p>
      <div className="c-box flex items-end gap-4 overflow-x-auto px-5 pt-6 pb-4">
        {h.runs.map((r, i) => (
          <div key={r.id} className="c-col">
            <b className="tabular-nums">{money(r.spent_usd)}</b>
            <motion.button type="button" aria-pressed={h.picked.includes(r.id)} aria-label={`Compare: ${r.question} (${r.model})`} onClick={() => h.pick(r.id)} style={{ background: h.picked.includes(r.id) ? 'var(--cobalt)' : COLORS[i % COLORS.length] }} initial={{ height: 0 }} animate={{ height: Math.max(14, (r.spent_usd / top) * 170) }} transition={{ delay: i * 0.08, type: 'spring' }} />
            <span className="text-xs">{r.created_at.slice(5)}</span>
          </div>
        ))}
      </div>
      {h.compared.length === 2 && (
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          {h.compared.map((r, i) => (
            <motion.section key={r.id} className="c-box p-5" style={{ background: i ? 'var(--pink)' : 'var(--mint)' }} aria-label={`Run ${i ? 'B' : 'A'}`} initial={{ opacity: 0, y: 30, rotate: i ? 2 : -2 }} animate={{ opacity: 1, y: 0, rotate: 0 }}>
              <h2 className="text-2xl font-extrabold">Run {i ? 'B' : 'A'}, {r.model}</h2>
              {METRICS.map(([label, value]) => <p key={label} className="mt-2 flex justify-between"><span>{label}</span><b className="tabular-nums">{value(r)}</b></p>)}
            </motion.section>
          ))}
        </div>
      )}
      <ul className="mt-7 grid gap-5 md:grid-cols-2">
        {h.runs.map((r) => (
          <li key={r.id} className="c-box p-4">
            <span className={`c-tag ${r.status} text-sm`}>{STATUS_LABEL[r.status]}</span>
            <Link to={runPage(BASE, r)} className="big mt-2 block text-xl font-extrabold hover:underline">{r.question}</Link>
            <p className="text-[var(--soft)]">{r.model}, {r.depth} depth, {r.claims_total ? `${r.claims_supported} of ${r.claims_total} claims held` : 'no claims'}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function AssemblyLine({ intervalMs }: { intervalMs: number }) {
  return (
    <div className="c">
      <nav className="c-nav" aria-label="Assembly line">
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
