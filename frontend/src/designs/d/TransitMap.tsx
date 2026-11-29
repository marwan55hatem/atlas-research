import '@fontsource-variable/overpass'
import { ArrowDown, ArrowUp, Trash2, X } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import type { CSSProperties } from 'react'
import { Link, NavLink, Route, Routes, useParams } from 'react-router-dom'
import type { Depth, Language, Source, Verdict } from '../../api/types'
import { VERDICT_LABEL } from '../../components/ui'
import type { NodeStatus, RunProgress } from '../../hooks/useRunEvents'
import { download, TEXT, toMarkdown } from '../../pages/Report'
import { clock, ESTIMATE, EXAMPLE, METRICS, money, runPage, STATUS_LABEL, TOPICS, useHistory, useLiveRun, useNewRun, usePlanEditor, useReport } from '../shared'
import './d.css'

const BASE = '/designs/d'
const LINES = ['var(--l0)', 'var(--l1)', 'var(--l2)', 'var(--l3)', 'var(--l4)']
const line = (i: number) => ({ '--c': LINES[i % LINES.length] }) as CSSProperties

const Wait = ({ error }: { error?: Error | null }) => <p className="d-wrap d-soft" role={error ? 'alert' : 'status'}>{error ? error.message : 'Loading…'}</p>

const ZONE: Record<Depth, string> = { quick: 'Few stops', standard: 'The usual route', deep: 'Every station' }

function New() {
  const f = useNewRun(BASE)
  return (
    <form className="d-wrap" onSubmit={f.submit} noValidate>
      <motion.h1 className="d-huge" initial={{ opacity: 0, x: -40 }} animate={{ opacity: 1, x: 0 }}>
        Where should the research go?
      </motion.h1>
      {/* Five parallel lines that change level together, ending at a terminus. */}
      <motion.svg viewBox="0 0 1000 76" className="mt-6 w-full" aria-hidden style={{ originX: 0 }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 1, ease: 'easeOut' }}>
        {LINES.map((c, i) => (
          <path key={c} d={`M0 ${6 + i * 8}H${420 - i * 8}l26 26H984`} fill="none" stroke={c} strokeWidth="7" />
        ))}
        <rect x="972" y="27" width="22" height="44" rx="11" fill="#fff" stroke="#101114" strokeWidth="5" />
      </motion.svg>
      <label className="mt-6 block font-extrabold">
        Research question
        <textarea className="d-field" dir="auto" value={f.question} onChange={(e) => f.setQuestion(e.target.value)} placeholder={EXAMPLE} />
      </label>
      {f.error && <p role="alert" className="d-error mt-2">{f.error}</p>}
      <div className="d-zones mt-5" role="group" aria-label="Depth">
        {(['quick', 'standard', 'deep'] as Depth[]).map((d) => (
          <button key={d} type="button" className="d-zone" aria-pressed={f.depth === d} onClick={() => f.setDepth(d)}>
            <b>{d}</b>
            {ZONE[d]}, {ESTIMATE[d]}
          </button>
        ))}
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-4">
        <label className="flex flex-wrap items-center gap-3">
          Maximum fare <b className="text-2xl tabular-nums">{money(f.budget)}</b>
          <input type="range" min={0.25} max={3} step={0.25} value={f.budget} onChange={(e) => f.setBudget(Number(e.target.value))} aria-label="Budget cap in dollars" />
        </label>
        <select aria-label="Language" value={f.language} onChange={(e) => f.setLanguage(e.target.value as Language | 'auto')}>
          <option value="auto">Auto language</option>
          <option value="en">English</option>
          <option value="ar">العربية</option>
        </select>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={f.approve} onChange={(e) => f.setApprove(e.target.checked)} />
          Check the route first
        </label>
        <button type="submit" className="d-btn primary ms-auto" disabled={f.pending}>Start research</button>
      </div>
    </form>
  )
}

function Plan() {
  const { runId = '' } = useParams()
  const p = usePlanEditor(runId, BASE)
  if (!p.run) return <Wait error={p.error} />
  return (
    <div className="d-wrap max-w-[880px]!">
      <span className={`d-sign ${p.run.status}`}>{STATUS_LABEL[p.run.status]}</span>
      <h1 className="d-title mt-3">{p.run.question}</h1>
      <p className="d-soft mt-2 mb-5">Each sub-question gets its own line. The searches are its first stops. Change the network before trains run.</p>
      <ol>
        {p.items.map((q, i) => (
          <motion.li layout key={q.id} className="d-line" style={line(i)} initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.07 }}>
            <span className="d-stop">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <textarea aria-label={`Sub-question ${i + 1}`} rows={1} dir="auto" value={q.text} placeholder="Write a sub-question" onChange={(e) => p.update(q.id, e.target.value)} />
              <p className="d-soft">{q.rationale}</p>
              <p>{q.queries.map((x) => <span key={x} className="d-via">{x}</span>)}</p>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-start">
              <button type="button" className="d-icon" disabled={i === 0} onClick={() => p.move(i, i - 1)} aria-label={`Move sub-question ${i + 1} up`}><ArrowUp size={18} /></button>
              <button type="button" className="d-icon" disabled={i === p.items.length - 1} onClick={() => p.move(i, i + 1)} aria-label={`Move sub-question ${i + 1} down`}><ArrowDown size={18} /></button>
              <button type="button" className="d-icon" onClick={() => p.remove(q.id)} aria-label={`Remove sub-question ${i + 1}`}><Trash2 size={18} /></button>
            </div>
          </motion.li>
        ))}
      </ol>
      <div className="mt-6 flex flex-wrap justify-between gap-3">
        <button type="button" className="d-btn" onClick={p.add} disabled={p.full}>Add sub-question</button>
        {p.waiting ? (
          <button type="button" className="d-btn primary" onClick={p.approve} disabled={!p.ready || p.approving}>Approve and start research</button>
        ) : (
          <Link className="d-btn" to={`${BASE}/runs/${runId}/live`}>Open the run</Link>
        )}
      </div>
    </div>
  )
}

/* ---------- The map ---------- */

const Y = [60, 125, 190, 255, 320]
/** Each research line leaves the Planner, runs level, then merges into the Writer at 45 degrees. */
const route = (i: number) => {
  const y = Y[i]
  const dy = y - 190
  const bend = Math.abs(dy)
  return `M90 ${190 + i * 8 - 16}H${150}L${150 + bend} ${y}H${560 - bend}L560 ${190 + i * 8 - 16}H640`
}

function Train({ path, color, delay = 0 }: { path: string; color: string; delay?: number }) {
  if (useReducedMotion()) return null
  return (
    <g>
      <rect x="-17" y="-8" width="34" height="16" rx="6" fill={color} stroke="#101114" strokeWidth="3" />
      <animateMotion dur="2.6s" begin={`${delay}s`} repeatCount="indefinite" rotate="auto" path={path} />
    </g>
  )
}

function Interchange({ x, label, status }: { x: number; label: string; status: NodeStatus }) {
  return (
    <g>
      <rect x={x - 16} y="152" width="32" height="76" rx="16" fill="#fff" stroke="#101114" strokeWidth="6" />
      {status !== 'idle' && <motion.circle cx={x} cy="190" r="8" fill={status === 'running' ? '#f0a400' : '#007a37'} animate={status === 'running' ? { opacity: [1, 0.2, 1] } : { opacity: 1 }} transition={{ repeat: Infinity, duration: 0.9 }} />}
      <text x={x} y="140" textAnchor="middle">{label}</text>
    </g>
  )
}

function RouteMap({ progress }: { progress: RunProgress }) {
  const { researchers, planner, writer, critic, gapsSent, status } = progress
  const done = status === 'completed'
  const back = 'M780 228V360L740 390H420L380 352V320'
  const label = `Route map. Planner ${planner}, ${researchers.map((s, i) => `Researcher ${i + 1} ${s}`).join(', ')}, Writer ${writer}, Critic ${critic}.`
  return (
    <svg viewBox="0 0 960 420" role="img" aria-label={label}>
      {researchers.map((s, i) => (
        <g key={i}>
          <path d={route(i)} fill="none" stroke={LINES[i]} strokeWidth="9" strokeLinejoin="round" opacity={s === 'idle' ? 0.25 : 1} />
          {[0.36, 0.5, 0.64].map((f, k) => (
            <motion.circle key={k} cx={90 + 550 * f} cy={Y[i]} r="7" stroke="#101114" strokeWidth="3" animate={{ fill: s === 'done' || (s === 'running' && k === 0) ? '#101114' : '#ffffff' }} transition={{ delay: k * 0.15 }} />
          ))}
          <text x={90 + 550 * 0.5} y={Y[i] - 15} textAnchor="middle">{TOPICS[i]}{s === 'failed' ? ': delayed' : ''}</text>
          {s === 'running' && <Train path={route(i)} color={LINES[i]} delay={i * 0.25} />}
          {s === 'failed' && <text x={90 + 550 * 0.36} y={Y[i] + 7} textAnchor="middle" style={{ fill: '#d6002a', fontSize: 30 }}>×</text>}
        </g>
      ))}
      <path d="M640 190H780" stroke="#101114" strokeWidth="9" opacity={writer === 'idle' ? 0.25 : 1} />
      <path d="M780 190H900" stroke="#101114" strokeWidth="9" opacity={done ? 1 : 0.2} />
      {(writer === 'running' || critic === 'running') && <Train path="M640 190H780" color="#fff" />}
      {gapsSent && (
        <g>
          <path d={back} fill="none" stroke="#d6002a" strokeWidth="6" strokeDasharray="14 9" />
          {!done && <Train path={back} color="#d6002a" />}
          <text x="600" y="414" textAnchor="middle" style={{ fill: '#d6002a' }}>Return track: gaps go back for more evidence</text>
        </g>
      )}
      <Interchange x={90} label="Planner" status={planner} />
      <Interchange x={640} label="Writer" status={writer} />
      <Interchange x={780} label="Critic" status={critic} />
      <circle cx="900" cy="190" r="20" fill={done ? '#007a37' : '#fff'} stroke="#101114" strokeWidth="7" />
      <text x="900" y="140" textAnchor="middle">Report</text>
    </svg>
  )
}

function Live({ intervalMs }: { intervalMs: number }) {
  const { runId = '' } = useParams()
  const l = useLiveRun(runId, intervalMs)
  if (!l.run) return <Wait error={l.error} />
  const { run, progress: p } = l
  return (
    <div className="d-wrap">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-[760px]">
          <span className={`d-sign ${l.status}`} role="status">{STATUS_LABEL[l.status]}</span>
          <h1 className="d-title mt-3">{run.question}</h1>
        </div>
        {l.status === 'completed'
          ? <Link className="d-btn primary" to={`${BASE}/runs/${runId}/report`}>Open report</Link>
          : <button type="button" className="d-btn" onClick={l.stop} disabled={l.finished}>Stop run</button>}
      </div>
      <div className="d-map"><RouteMap progress={p} /></div>
      <div className="my-5 grid gap-5 sm:grid-cols-3">
        {([['Fare', p.usd / run.budget_usd, `${money(p.usd)} of ${money(run.budget_usd)}`], ['Tokens', p.tokens / run.budget_tokens, `${Math.round(p.tokens / 1000)}k of ${run.budget_tokens / 1000}k`], ['Journey time', p.seconds / run.budget_seconds, `${clock(p.seconds)} of ${clock(run.budget_seconds)}`]] as const).map(([label, share, text], i) => (
          <div key={label}>
            <p className="flex justify-between"><span>{label}</span><b className="tabular-nums">{text}</b></p>
            <div className="d-fare" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)}>
              <motion.div className="h-full" animate={{ width: `${Math.min(share, 1) * 100}%` }} style={{ background: share >= 0.8 ? 'var(--l0)' : LINES[i + 1] }} />
            </div>
          </div>
        ))}
      </div>
      <section className="d-board">
        <h2 className="text-2xl">Departures</h2>
        {!l.events.length && <p className="py-3">{l.finished ? 'This run ended early and has no stored events to show.' : 'Waiting for the first agent step.'}</p>}
        {l.status === 'cancelled' && <p className="py-2">You stopped this run. Everything collected so far is kept.</p>}
        <ul className="mt-2 max-h-[300px] overflow-y-auto">
          {[...l.events].reverse().map((e) => (
            <motion.li key={e.seq} initial={{ rotateX: -90, opacity: 0 }} animate={{ rotateX: 0, opacity: 1 }}>
              <span>{e.ts.slice(11, 19)}</span>
              <b className="capitalize">{e.agent}</b>
              <span>{e.payload.summary}</span>
            </motion.li>
          ))}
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
    <div className={`d-wrap ${r.openClaim ? 'd-aside-open' : 'max-w-[900px]!'}`} dir={r.dir}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2" role="group" aria-label="Report language">
          {(['en', 'ar'] as Language[]).map((l) => <button key={l} type="button" aria-pressed={r.language === l} className={`d-btn ${r.language === l ? 'primary' : ''}`} onClick={() => r.setLanguage(l)}>{l === 'en' ? 'English' : 'العربية'}</button>)}
        </div>
        <button type="button" className="d-btn" onClick={() => download(`atlas-report-${r.language}.md`, toMarkdown(report))}>Download Markdown</button>
      </div>
      <article dir={r.dir} lang={r.language}>
        <h1 className="d-huge !text-[clamp(32px,5vw,60px)]">{report.title}</h1>
        <p className="d-soft mt-2">{t.note}</p>
        <ul className="my-6 flex flex-wrap gap-2" aria-label={t.coverage}>
          {report.coverage.map((c, i) => (
            <li key={c.label} className="flex items-center gap-2 rounded-lg border-[3px] px-3 py-2" style={{ borderColor: LINES[i], borderStyle: c.thin ? 'dashed' : 'solid' }}>
              <b className="text-2xl">{c.sources}</b>
              <span>{c.label}: {c.claims} {t.claims}{c.thin && `, ${t.thin}`}</span>
            </li>
          ))}
        </ul>
        {report.sections.map((section, s) => (
          <section key={section.heading} style={line(s)} className="mt-6">
            <h2 className="inline-block rounded-lg px-4 py-1 text-2xl text-white" style={{ background: s === 3 ? 'var(--ink)' : LINES[s] }}>{section.heading}</h2>
            {section.claims.map((c, i) => (
              <motion.div key={c.id} className={`d-claim ${r.openClaim === c.id ? 'on' : ''} ${c.verdict === 'unsupported' ? 'gone' : ''}`} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: (s + i) * 0.08 }}>
                <span className="text">{c.text}</span>{' '}
                {c.citations.map((n) => <button key={n} type="button" className="d-cite" onClick={() => r.setOpenClaim(c.id)} aria-label={`${t.show} ${n}: ${c.text}`}>{n}</button>)}{' '}
                {c.verdict !== 'supported' && <span className={`d-sign ${c.verdict} text-sm`}>{VERDICT_LABEL[c.verdict as Verdict][r.language]}</span>}
              </motion.div>
            ))}
          </section>
        ))}
        <section className="mt-8 rounded-xl border-4 border-[var(--l3)] p-5">
          <h2 className="text-2xl">{t.risks}</h2>
          <ul className="mt-2 list-disc ps-5">{report.risks.map((x) => <li key={x}>{x}</li>)}</ul>
        </section>
      </article>
      {r.openClaim && (
        <motion.aside className="d-panel" dir={r.dir} lang={r.language} aria-label={t.evidence} initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }}>
          <div className="flex items-center justify-between gap-3 bg-[var(--ink)] px-5 py-4 text-white">
            <h2 className="text-2xl">{t.evidence} {r.detail?.claim.citations.map((n) => `[${n}]`).join('')}</h2>
            <button type="button" className="d-btn text-[var(--ink)]" autoFocus onClick={() => r.setOpenClaim(null)} aria-label={t.close}><X size={18} /></button>
          </div>
          <div className="p-5">
            {r.detail?.sources.map((s) => (
              <div key={s.number} className="mb-5 border-b-2 border-[var(--rail)] pb-4">
                <p className="d-soft text-sm">[{s.number}] <bdi>{s.publisher}</bdi>, {t.retrieved} {s.retrieved}</p>
                <h3 dir="auto" className="text-xl">{s.title}</h3>
                <Passage source={s} />
              </div>
            ))}
            <h3 className="text-xl">{t.verdicts}</h3>
            {r.detail?.rounds.map((x) => (
              <div key={x.round} className="mt-3">
                <span className={`d-sign ${x.verdict} text-sm`}>{t.round} {x.round}: {VERDICT_LABEL[x.verdict][r.language]}</span>
                <p className="mt-1">{x.note}</p>
              </div>
            ))}
          </div>
        </motion.aside>
      )}
    </div>
  )
}

function History() {
  const h = useHistory()
  if (!h.runs) return <Wait error={h.error} />
  return (
    <div className="d-wrap">
      <h1 className="d-huge">Timetable</h1>
      <p className="d-soft mt-2 mb-5">Every past journey. Tick two to compare them.</p>
      <div className="overflow-x-auto">
        <table className="min-w-[700px]">
          <thead><tr className="bg-[var(--ink)] text-white"><th><span className="sr-only">Compare</span></th><th>Destination</th><th>Status</th><th>Fare</th><th>Time</th><th>Date</th></tr></thead>
          <tbody>
            {h.runs.map((r, i) => (
              <motion.tr key={r.id} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.07 }}>
                <td><input type="checkbox" checked={h.picked.includes(r.id)} onChange={() => h.pick(r.id)} aria-label={`Compare: ${r.question} (${r.model})`} /></td>
                <td style={{ borderInlineStart: `10px solid ${LINES[i % LINES.length]}` }}><Link to={runPage(BASE, r)} className="text-lg font-extrabold hover:underline">{r.question}</Link><p className="d-soft">{r.model}</p></td>
                <td><span className={`d-sign ${r.status}`}>{STATUS_LABEL[r.status]}</span></td>
                <td className="font-extrabold tabular-nums">{money(r.spent_usd)}</td>
                <td className="tabular-nums">{clock(r.duration_seconds)}</td>
                <td className="whitespace-nowrap">{r.created_at}</td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>
      {h.compared.length === 2 && (
        <motion.div className="mt-7 grid gap-5 md:grid-cols-2" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}>
          {h.compared.map((r, i) => (
            <section key={r.id} className="overflow-hidden rounded-xl border-[3px] border-[var(--ink)]" aria-label={`Run ${i ? 'B' : 'A'}`}>
              <h2 className="px-4 py-3 text-xl text-white" style={{ background: LINES[i] }}>Run {i ? 'B' : 'A'}, {r.model}</h2>
              <div className="p-4">{METRICS.map(([label, value]) => <p key={label} className="flex justify-between border-b border-[var(--rail)] py-1.5"><span>{label}</span><b className="tabular-nums">{value(r)}</b></p>)}</div>
            </section>
          ))}
        </motion.div>
      )}
    </div>
  )
}

export default function TransitMap({ intervalMs }: { intervalMs: number }) {
  return (
    <div className="d">
      <nav className="d-nav" aria-label="Transit map">
        <strong><span className="d-roundel" aria-hidden /> Atlas</strong>
        <NavLink to={BASE} end>New</NavLink>
        <NavLink to={`${BASE}/runs/demo/live`}>Live run</NavLink>
        <NavLink to={`${BASE}/runs/demo/report`}>Report</NavLink>
        <NavLink to={`${BASE}/history`}>History</NavLink>
        <Link to="/designs">All designs</Link>
      </nav>
      <div className="d-stripe" aria-hidden />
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
