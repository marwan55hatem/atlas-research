import { ArrowDown, ArrowUp, Trash2, X } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Link, NavLink, Route, Routes, useParams } from 'react-router-dom'
import type { Depth, Language, Source, Verdict } from '../../api/types'
import type { NodeStatus, RunProgress } from '../../hooks/useRunEvents'
import { VERDICT_LABEL } from '../../components/ui'
import { TEXT, toMarkdown, download } from '../../pages/Report'
import { clock, ESTIMATE, EXAMPLE, METRICS, money, runPage, STATUS_LABEL, TOPICS, useHistory, useLiveRun, useNewRun, usePlanEditor, useReport } from '../shared'
import '@fontsource-variable/space-grotesk'
import './a.css'

const BASE = '/designs/a'

function Nav() {
  return (
    <nav className="a-nav" aria-label="Constellation">
      <NavLink to={BASE} end>New</NavLink>
      <NavLink to={`${BASE}/runs/demo/live`}>Live run</NavLink>
      <NavLink to={`${BASE}/runs/demo/report`}>Report</NavLink>
      <NavLink to={`${BASE}/history`}>History</NavLink>
      <Link to="/designs">All designs</Link>
    </nav>
  )
}

const Wait = ({ error }: { error?: Error | null }) => <p className="a-wrap a-muted" role={error ? 'alert' : 'status'}>{error ? error.message : 'Loading…'}</p>

/* ---------- The agent network ---------- */

const SPOT = {
  planner: [130, 300],
  r0: [430, 70],
  r1: [520, 180],
  r2: [555, 300],
  r3: [520, 420],
  r4: [430, 530],
  writer: [790, 190],
  critic: [810, 420],
} as const
type Id = keyof typeof SPOT

const curve = (from: Id, to: Id, bend = 0.5) => {
  const [x1, y1] = SPOT[from]
  const [x2, y2] = SPOT[to]
  const mx = x1 + (x2 - x1) * bend
  return `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`
}

const TONE: Record<NodeStatus, string> = { idle: '#56649e', running: '#4de2ff', done: '#5cf2b4', failed: '#ff7a98' }

function Edge({ d, live, used, color = '#4de2ff', dashed }: { d: string; live: boolean; used: boolean; color?: string; dashed?: boolean }) {
  const still = useReducedMotion()
  return (
    <g>
      <path d={d} fill="none" stroke={used || live ? color : '#3a4780'} strokeOpacity={live ? 0.9 : used ? 0.4 : 0.5} strokeWidth={live ? 2 : 1.2} strokeDasharray={dashed ? '6 8' : undefined} />
      {live && !still && [0, 0.6, 1.2].map((delay) => (
        <circle key={delay} r="4" fill={color} filter="url(#a-glow)">
          <animateMotion dur="1.8s" begin={`${delay}s`} repeatCount="indefinite" path={d} />
        </circle>
      ))}
    </g>
  )
}

function Node({ id, name, sub, status, r = 26 }: { id: Id; name: string; sub: string; status: NodeStatus; r?: number }) {
  const [x, y] = SPOT[id]
  const color = TONE[status]
  return (
    <g transform={`translate(${x},${y})`}>
      {status !== 'idle' && <circle r={r * 1.9} fill={color} opacity="0.13" filter="url(#a-glow)" />}
      <circle r={r} fill="#101749" stroke={color} strokeWidth="2.5" />
      {status === 'running' && (
        <circle r={r + 9} fill="none" stroke={color} strokeWidth="2" strokeDasharray="18 30">
          <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="2.4s" repeatCount="indefinite" />
        </circle>
      )}
      <circle r={r * 0.34} fill={color} />
      <text y={r + 25} textAnchor="middle">{name}</text>
      <text y={r + 43} textAnchor="middle" className="sub">{sub}</text>
    </g>
  )
}

function Network({ progress }: { progress: RunProgress }) {
  const { planner, researchers, writer, critic, gapsSent } = progress
  const ids = ['r0', 'r1', 'r2', 'r3', 'r4'] as const
  const label = `Agent network. Planner ${planner}, ${researchers.map((s, i) => `Researcher ${i + 1} ${s}`).join(', ')}, Writer ${writer}, Critic ${critic}.`
  return (
    <svg viewBox="0 0 940 610" role="img" aria-label={label}>
      <defs>
        <filter id="a-glow" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="7" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      {ids.map((id, i) => (
        <g key={id}>
          <Edge d={curve('planner', id)} live={researchers[i] === 'running'} used={researchers[i] !== 'idle'} />
          <Edge d={curve(id, 'writer')} live={writer === 'running' && researchers[i] === 'done'} used={writer !== 'idle'} color="#5cf2b4" />
        </g>
      ))}
      <Edge d={curve('writer', 'critic', 0.9)} live={critic === 'running'} used={critic !== 'idle'} color="#b9a2ff" />
      {gapsSent && <Edge d={curve('critic', 'r4', 0.4)} live={progress.status !== 'completed'} used color="#ffc857" dashed />}
      {/* Every stored passage becomes a small star around its Researcher. */}
      {ids.map((id, i) => researchers[i] === 'done' && Array.from({ length: 7 }, (_, k) => {
        const angle = Math.PI * (0.92 + (k / 6) * 1.16)
        return <motion.circle key={`${id}-${k}`} initial={{ opacity: 0, r: 0 }} animate={{ opacity: 0.9, r: 3 }} transition={{ delay: k * 0.07 }} cx={SPOT[id][0] + Math.cos(angle) * (40 + (i % 2) * 4)} cy={SPOT[id][1] + Math.sin(angle) * (40 + (i % 2) * 4)} fill="#eef2ff" />
      }))}
      <Node id="planner" name="Planner" sub="splits the question" status={planner} r={38} />
      {ids.map((id, i) => <Node key={id} id={id} name={TOPICS[i]} sub={`Researcher ${i + 1}`} status={researchers[i]} r={22} />)}
      <Node id="writer" name="Writer" sub="one claim at a time" status={writer} r={36} />
      <Node id="critic" name="Critic" sub="checks every claim" status={critic} r={36} />
      {gapsSent && <text x="650" y="555" style={{ fill: '#ffc857' }}>Gaps sent back for more research</text>}
    </svg>
  )
}

function Gauge({ label, share, value, color }: { label: string; share: number; value: string; color: string }) {
  const length = 2 * Math.PI * 42
  const tone = share >= 0.8 ? '#ffc857' : color
  return (
    <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)}>
      <svg viewBox="0 0 100 100" aria-hidden>
        <circle cx="50" cy="50" r="42" fill="none" stroke="rgb(255 255 255 / 0.1)" strokeWidth="8" />
        <motion.circle cx="50" cy="50" r="42" fill="none" stroke={tone} strokeWidth="8" strokeLinecap="round" strokeDasharray={length} initial={{ strokeDashoffset: length }} animate={{ strokeDashoffset: length * (1 - Math.min(share, 1)) }} style={{ filter: `drop-shadow(0 0 6px ${tone})` }} />
      </svg>
      <p className="display text-[19px] font-semibold tabular-nums">{value}</p>
      <p className="a-muted text-xs">{label}</p>
    </div>
  )
}

/* ---------- Screens ---------- */

function New() {
  const f = useNewRun(BASE)
  return (
    <div className="a-clip">
      <div className="a-wrap">
        <form className="a-hero" onSubmit={f.submit} noValidate>
          <div className="a-orbit" aria-hidden><i /><i /></div>
          <motion.h1 initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
            Ask once. Watch every claim get proven.
          </motion.h1>
          <p className="a-muted relative mt-4 text-lg">A team of agents researches your question in the open, and nothing reaches the report without a source passage behind it.</p>
          <motion.div className="a-glass a-ask" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
            <textarea aria-label="Research question" dir="auto" value={f.question} onChange={(e) => f.setQuestion(e.target.value)} placeholder={EXAMPLE} />
            <div className="a-row">
              <div className="a-seg" role="group" aria-label="Depth">
                {(['quick', 'standard', 'deep'] as Depth[]).map((d) => <button key={d} type="button" aria-pressed={f.depth === d} onClick={() => f.setDepth(d)}>{d}</button>)}
              </div>
              <select aria-label="Language" value={f.language} onChange={(e) => f.setLanguage(e.target.value as Language | 'auto')}>
                <option value="auto">Auto language</option>
                <option value="en">English</option>
                <option value="ar">العربية</option>
              </select>
              <label className="flex items-center gap-2">
                <span className="a-muted">Budget</span>
                <input type="range" min={0.25} max={3} step={0.25} value={f.budget} onChange={(e) => f.setBudget(Number(e.target.value))} aria-label="Budget cap in dollars" />
                <b className="tabular-nums">{money(f.budget)}</b>
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={f.approve} onChange={(e) => f.setApprove(e.target.checked)} />
                Review the plan first
              </label>
              <button type="submit" className="a-btn primary ms-auto" disabled={f.pending}>Start research</button>
            </div>
          </motion.div>
          {f.error && <p role="alert" className="a-error mt-3">{f.error}</p>}
          <p className="a-muted relative mt-3 text-sm">A {f.depth} run usually costs {ESTIMATE[f.depth]}.</p>
        </form>
      </div>
    </div>
  )
}

function Plan() {
  const { runId = '' } = useParams()
  const p = usePlanEditor(runId, BASE)
  if (!p.run) return <Wait error={p.error} />
  return (
    <div className="a-wrap max-w-[900px]!">
      <div className="a-head">
        <div>
          <h1 className="a-title">{p.run.question}</h1>
          <p className="a-muted mt-1">The Planner charted these sub-questions. Change anything before research starts.</p>
        </div>
        <span className={`a-chip ${p.run.status}`}>{STATUS_LABEL[p.run.status]}</span>
      </div>
      <ol className="a-plan">
        <AnimatePresence>
          {p.items.map((q, i) => (
            <motion.li layout key={q.id} className="a-glass" initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0, transition: { delay: i * 0.07 } }} exit={{ opacity: 0, x: 40 }}>
              <span className="star">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <textarea aria-label={`Sub-question ${i + 1}`} rows={1} dir="auto" value={q.text} placeholder="Write a sub-question" onChange={(e) => p.update(q.id, e.target.value)} />
                <p className="a-muted px-1.5 text-sm">{q.rationale}</p>
              </div>
              <div className="flex flex-col sm:flex-row">
                <button type="button" className="a-icon" disabled={i === 0} onClick={() => p.move(i, i - 1)} aria-label={`Move sub-question ${i + 1} up`}><ArrowUp size={16} /></button>
                <button type="button" className="a-icon" disabled={i === p.items.length - 1} onClick={() => p.move(i, i + 1)} aria-label={`Move sub-question ${i + 1} down`}><ArrowDown size={16} /></button>
                <button type="button" className="a-icon" onClick={() => p.remove(q.id)} aria-label={`Remove sub-question ${i + 1}`}><Trash2 size={16} /></button>
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ol>
      <div className="mt-4 flex flex-wrap justify-between gap-3">
        <button type="button" className="a-btn" onClick={p.add} disabled={p.full}>Add sub-question</button>
        {p.waiting ? (
          <button type="button" className="a-btn primary" onClick={p.approve} disabled={!p.ready || p.approving}>Approve and start research</button>
        ) : (
          <Link className="a-btn" to={`${BASE}/runs/${runId}/live`}>Open the run</Link>
        )}
      </div>
    </div>
  )
}

function Live({ intervalMs }: { intervalMs: number }) {
  const { runId = '' } = useParams()
  const l = useLiveRun(runId, intervalMs)
  if (!l.run) return <Wait error={l.error} />
  const { progress: p, run } = l
  return (
    <div className="a-wrap">
      <div className="a-head">
        <h1 className="a-title max-w-[760px]">{run.question}</h1>
        <div className="flex flex-wrap items-center gap-3">
          <span className={`a-chip ${l.status}`} role="status">{STATUS_LABEL[l.status]}</span>
          {l.status === 'completed'
            ? <Link className="a-btn primary" to={`${BASE}/runs/${runId}/report`}>Open report</Link>
            : <button type="button" className="a-btn" onClick={l.stop} disabled={l.finished}>Stop run</button>}
        </div>
      </div>
      <div className="a-glass a-sky"><Network progress={p} /></div>
      <div className="a-split">
        <section className="a-glass">
          <h2 className="px-5 pt-4 text-lg font-semibold">What is happening</h2>
          {!l.events.length && <p className="a-muted px-5 py-4">{l.finished ? 'This run ended early and has no stored events to show.' : 'Waiting for the first agent step.'}</p>}
          <ul className="a-ticker">
            {[...l.events].reverse().map((e) => (
              <motion.li key={e.seq} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }}>
                <b>{e.agent}</b>
                <span>{e.payload.summary}</span>
              </motion.li>
            ))}
          </ul>
        </section>
        <section className="a-glass self-start" aria-label="Budget">
          <div className="a-gauges">
            <Gauge label="Dollars" share={p.usd / run.budget_usd} value={money(p.usd)} color="#4de2ff" />
            <Gauge label="Tokens" share={p.tokens / run.budget_tokens} value={`${Math.round(p.tokens / 1000)}k`} color="#5cf2b4" />
            <Gauge label="Time" share={p.seconds / run.budget_seconds} value={clock(p.seconds)} color="#b9a2ff" />
          </div>
          <p className="a-muted px-5 pb-4 text-center text-sm">Caps: {money(run.budget_usd)}, {run.budget_tokens / 1000}k tokens, {clock(run.budget_seconds)}</p>
          {l.status === 'cancelled' && <p className="px-5 pb-4 text-center">You stopped this run. Everything collected so far is kept.</p>}
        </section>
      </div>
    </div>
  )
}

function Passage({ source }: { source: Source }) {
  const [before, after] = source.context.split(source.passage)
  return <p dir="auto" className="a-muted mt-2">{before}<mark>{source.passage}</mark>{after}</p>
}

function Report() {
  const { runId = '' } = useParams()
  const r = useReport(runId)
  if (!r.report) return <Wait error={r.error} />
  const t = TEXT[r.language]
  const report = r.report
  return (
    <div className={`a-wrap ${r.openClaim ? 'a-aside-open' : 'max-w-[880px]!'}`} dir={r.dir}>
      <div className="a-head">
        <div className="a-seg" role="group" aria-label="Report language">
          {(['en', 'ar'] as Language[]).map((l) => <button key={l} type="button" aria-pressed={r.language === l} onClick={() => r.setLanguage(l)}>{l === 'en' ? 'English' : 'العربية'}</button>)}
        </div>
        <button type="button" className="a-btn" onClick={() => download(`atlas-report-${r.language}.md`, toMarkdown(report))}>Download Markdown</button>
      </div>
      <article dir={r.dir} lang={r.language}>
        <h1 className="text-[clamp(30px,4.5vw,48px)] font-semibold leading-tight">{report.title}</h1>
        <p className="a-muted mt-2">{t.note}</p>
        <ul className="my-6 flex flex-wrap gap-3" aria-label={t.coverage}>
          {report.coverage.map((c) => (
            <li key={c.label} className="a-glass min-w-[140px] flex-1 px-4 py-3" style={c.thin ? { borderColor: 'var(--amber)' } : undefined}>
              <p className="display text-2xl font-semibold" style={{ color: c.thin ? 'var(--amber)' : 'var(--cyan)' }}>{c.sources}</p>
              <p className="text-sm">{c.label}</p>
              <p className="a-muted text-xs">{c.claims} {t.claims}{c.thin && `, ${t.thin}`}</p>
            </li>
          ))}
        </ul>
        {report.sections.map((section, s) => (
          <motion.section key={section.heading} className="a-glass mb-4 p-4 sm:p-6" initial={{ opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: s * 0.12 }}>
            <h2 className="mb-2 px-4 text-xl font-semibold">{section.heading}</h2>
            {section.claims.map((c) => (
              <p key={c.id} className={`a-claim ${r.openClaim === c.id ? 'on' : ''} ${c.verdict === 'unsupported' ? 'gone' : ''}`}>
                <span>{c.text}</span>{' '}
                {c.citations.map((n) => <button key={n} type="button" className="a-cite" onClick={() => r.setOpenClaim(c.id)} aria-label={`${t.show} ${n}: ${c.text}`}>{n}</button>)}{' '}
                {c.verdict !== 'supported' && <span className={`a-chip ${c.verdict} text-xs`}>{VERDICT_LABEL[c.verdict as Verdict][r.language]}</span>}
              </p>
            ))}
          </motion.section>
        ))}
        <section className="a-glass p-6" style={{ borderColor: 'var(--amber)' }}>
          <h2 className="text-xl font-semibold" style={{ color: 'var(--amber)' }}>{t.risks}</h2>
          <ul className="mt-2 list-disc ps-5">{report.risks.map((x) => <li key={x}>{x}</li>)}</ul>
        </section>
      </article>
      <AnimatePresence>
        {r.openClaim && (
          <motion.aside className="a-panel" dir={r.dir} lang={r.language} aria-label={t.evidence} initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 40 }}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl font-semibold">{t.evidence} {r.detail?.claim.citations.map((n) => `[${n}]`).join('')}</h2>
              <button type="button" className="a-icon" autoFocus onClick={() => r.setOpenClaim(null)} aria-label={t.close}><X size={18} /></button>
            </div>
            {r.detail?.sources.map((s) => (
              <div key={s.number} className="a-glass mt-4 p-4">
                <p className="a-muted text-sm">[{s.number}] <bdi>{s.publisher}</bdi>, {t.retrieved} {s.retrieved}</p>
                <h3 dir="auto" className="mt-1 font-semibold">{s.title}</h3>
                <Passage source={s} />
              </div>
            ))}
            <h3 className="mt-5 font-semibold">{t.verdicts}</h3>
            {r.detail?.rounds.map((x) => (
              <div key={x.round} className="mt-3">
                <span className={`a-chip ${x.verdict} text-xs`}>{t.round} {x.round}: {VERDICT_LABEL[x.verdict][r.language]}</span>
                <p className="a-muted mt-1.5">{x.note}</p>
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
  const measured = h.runs.filter((r) => r.citation_precision !== null)
  const px = (usd: number) => 90 + (usd / 1.6) * 790
  const py = (precision: number) => 330 - ((precision - 0.75) / 0.25) * 290
  return (
    <div className="a-wrap">
      <h1 className="a-title">Every run, mapped</h1>
      <p className="a-muted mb-4">Further left is cheaper, higher is more accurate. Pick two stars to compare them.</p>
      <div className="a-glass a-sky">
        <svg viewBox="0 0 940 390" role="group" aria-label="Runs by cost and citation precision">
          {[0.8, 0.9, 1].map((v) => <g key={v}><line x1="90" x2="900" y1={py(v)} y2={py(v)} stroke="rgb(160 178 255 / 0.16)" /><text className="sub" x="40" y={py(v) + 4}>{v * 100}%</text></g>)}
          {[0, 0.4, 0.8, 1.2, 1.6].map((v) => <text key={v} className="sub" x={px(v)} y="365" textAnchor="middle">{money(v)}</text>)}
          {measured.map((r, i) => {
            const on = h.picked.includes(r.id)
            return (
              <motion.circle key={r.id} cx={px(r.spent_usd)} cy={py(r.citation_precision!)} initial={{ r: 0 }} animate={{ r: 6 + r.claims_total / 3 }} transition={{ delay: i * 0.1, type: 'spring' }} fill={on ? '#4de2ff' : 'rgb(185 162 255 / 0.7)'} stroke="#eef2ff" strokeWidth={on ? 3 : 0} style={{ cursor: 'pointer', filter: 'drop-shadow(0 0 10px #b9a2ff)' }} onClick={() => h.pick(r.id)}>
                <title>{`${r.question}, ${r.model}: ${money(r.spent_usd)}, ${Math.round(r.citation_precision! * 100)}%`}</title>
              </motion.circle>
            )
          })}
        </svg>
      </div>
      <div className="a-glass mt-4 overflow-x-auto">
        <table className="min-w-[640px]">
          <thead><tr className="a-muted text-sm"><th><span className="sr-only">Compare</span></th><th>Question</th><th>Status</th><th>Cost</th><th>Date</th></tr></thead>
          <tbody>
            {h.runs.map((r) => (
              <tr key={r.id}>
                <td><input type="checkbox" checked={h.picked.includes(r.id)} onChange={() => h.pick(r.id)} aria-label={`Compare: ${r.question} (${r.model})`} /></td>
                <td><Link to={runPage(BASE, r)} className="font-semibold hover:underline">{r.question}</Link><p className="a-muted text-sm">{r.model}</p></td>
                <td><span className={`a-chip ${r.status} text-xs`}>{STATUS_LABEL[r.status]}</span></td>
                <td className="tabular-nums">{money(r.spent_usd)}</td>
                <td className="a-muted whitespace-nowrap">{r.created_at}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {h.compared.length === 2 && (
        <motion.div className="mt-4 grid gap-4 md:grid-cols-2" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          {h.compared.map((r, i) => (
            <section key={r.id} className="a-glass p-5" aria-label={`Run ${i ? 'B' : 'A'}`}>
              <h2 className="text-lg font-semibold">Run {i ? 'B' : 'A'}, {r.model}</h2>
              {METRICS.map(([label, value]) => <p key={label} className="mt-1 flex justify-between"><span className="a-muted">{label}</span><b className="tabular-nums">{value(r)}</b></p>)}
            </section>
          ))}
        </motion.div>
      )}
    </div>
  )
}

export default function Constellation({ intervalMs }: { intervalMs: number }) {
  return (
    <div className="a">
      <div className="h-3" />
      <Nav />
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
