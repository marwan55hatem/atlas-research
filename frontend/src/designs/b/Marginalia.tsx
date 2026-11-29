import { ArrowDown, ArrowUp, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink, Route, Routes, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '../../api/client'
import type { Depth, Language, Source, Verdict } from '../../api/types'
import { download, TEXT, toMarkdown } from '../../pages/Report'
import { clock, ESTIMATE, EXAMPLE, METRICS, money, runPage, STATUS_LABEL, useHistory, useLiveRun, useNewRun, usePlanEditor, useReport } from '../shared'
import '@fontsource-variable/newsreader'
import '@fontsource-variable/newsreader/wght-italic.css'
import '@fontsource/noto-naskh-arabic/400.css'
import '@fontsource/noto-naskh-arabic/600.css'
import './b.css'

const BASE = '/designs/b'

/** Proofreader's wording for each verdict. */
const MARK: Record<Verdict, { en: string; ar: string; sign: string }> = {
  supported: { en: 'holds', ar: 'ثابت', sign: '✓' },
  partial: { en: 'narrowed', ar: 'ضُيّق', sign: '^' },
  unsupported: { en: 'struck out', ar: 'محذوف', sign: '✗' },
  contradicted: { en: 'disputed', ar: 'مختلف فيه', sign: '≠' },
}

const Stamp = ({ verdict, lang }: { verdict: Verdict; lang: Language }) => (
  <span className={`b-stamp ${verdict}`}>
    <span aria-hidden>{MARK[verdict].sign} </span>
    {MARK[verdict][lang]}
  </span>
)

const Wait = ({ error }: { error?: Error | null }) => <p className="b-wrap b-pencil" role={error ? 'alert' : 'status'}>{error ? error.message : 'Loading…'}</p>

function New() {
  const f = useNewRun(BASE)
  return (
    <form className="b-wrap b-narrow" onSubmit={f.submit} noValidate>
      <motion.h1 className="b-headline" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        Write your question. We will show our sources.
      </motion.h1>
      <textarea className="b-write" aria-label="Research question" dir="auto" value={f.question} onChange={(e) => f.setQuestion(e.target.value)} placeholder={EXAMPLE} />
      {f.error && <p role="alert" className="b-red serif italic text-lg">{f.error}</p>}
      <div className="b-sentence">
        Research at
        <select aria-label="Depth" value={f.depth} onChange={(e) => f.setDepth(e.target.value as Depth)}>
          <option value="quick">quick</option>
          <option value="standard">standard</option>
          <option value="deep">deep</option>
        </select>
        depth, write in
        <select aria-label="Language" value={f.language} onChange={(e) => f.setLanguage(e.target.value as Language | 'auto')}>
          <option value="auto">the language I asked in</option>
          <option value="en">English</option>
          <option value="ar">العربية</option>
        </select>
        , spend at most
        <select aria-label="Budget cap in dollars" value={f.budget} onChange={(e) => f.setBudget(Number(e.target.value))}>
          {[0.25, 0.5, 1, 1.5, 2, 3].map((v) => <option key={v} value={v}>{money(v)}</option>)}
        </select>
        , and
        <select aria-label="Plan review" value={f.approve ? 'yes' : 'no'} onChange={(e) => f.setApprove(e.target.value === 'yes')}>
          <option value="yes">let me check the plan first</option>
          <option value="no">start straight away</option>
        </select>
        .
      </div>
      <div className="mt-8 flex flex-wrap items-center gap-4">
        <button type="submit" className="b-btn primary" disabled={f.pending}>Start research</button>
        <p className="b-pencil">A {f.depth} run usually costs {ESTIMATE[f.depth]}.</p>
      </div>
    </form>
  )
}

function Plan() {
  const { runId = '' } = useParams()
  const p = usePlanEditor(runId, BASE)
  if (!p.run) return <Wait error={p.error} />
  return (
    <div className="b-wrap b-narrow">
      <span className={`b-stamp ${p.run.status}`}>{STATUS_LABEL[p.run.status]}</span>
      <h1 className="b-title mt-4">{p.run.question}</h1>
      <p className="b-pencil mt-2">This is the proposed table of contents. Rewrite, reorder or strike out any line before research starts.</p>
      <ol className="b-toc">
        <AnimatePresence>
          {p.items.map((q, i) => (
            <motion.li layout key={q.id} initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: i * 0.08 } }} exit={{ opacity: 0, x: -30 }}>
              <span className="num" aria-hidden>{i + 1}.</span>
              <div className="min-w-0">
                <textarea aria-label={`Sub-question ${i + 1}`} rows={1} dir="auto" value={q.text} placeholder="Write a sub-question" onChange={(e) => p.update(q.id, e.target.value)} />
                <p className="b-pencil">{q.rationale}</p>
                {q.queries.length > 0 && <p className="serif italic">Will search for {q.queries.map((x) => `“${x}”`).join(' and ')}.</p>}
              </div>
              <div className="flex items-start">
                <button type="button" className="b-icon" disabled={i === 0} onClick={() => p.move(i, i - 1)} aria-label={`Move sub-question ${i + 1} up`}><ArrowUp size={16} /></button>
                <button type="button" className="b-icon" disabled={i === p.items.length - 1} onClick={() => p.move(i, i + 1)} aria-label={`Move sub-question ${i + 1} down`}><ArrowDown size={16} /></button>
                <button type="button" className="b-icon" onClick={() => p.remove(q.id)} aria-label={`Remove sub-question ${i + 1}`}><X size={16} /></button>
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ol>
      <div className="flex flex-wrap justify-between gap-3 border-t border-[var(--ink)] pt-5">
        <button type="button" className="b-btn" onClick={p.add} disabled={p.full}>Add sub-question</button>
        {p.waiting ? (
          <button type="button" className="b-btn primary" onClick={p.approve} disabled={!p.ready || p.approving}>Approve and start research</button>
        ) : (
          <Link className="b-btn" to={`${BASE}/runs/${runId}/live`}>Open the run</Link>
        )}
      </div>
    </div>
  )
}

/** The live run is the draft writing itself, with the event log as notes in the margin. */
function Live({ intervalMs }: { intervalMs: number }) {
  const { runId = '' } = useParams()
  const l = useLiveRun(runId, intervalMs)
  const report = useQuery({ queryKey: ['report', runId, 'en'], queryFn: () => api.getReport(runId, 'en'), enabled: !!l.run })
  if (!l.run) return <Wait error={l.error} />
  const { run, progress: p, stage } = l
  return (
    <div className="b-wrap">
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-[760px]">
          <span className={`b-stamp ${l.status}`} role="status">{STATUS_LABEL[l.status]}</span>
          <h1 className="b-title mt-3">{run.question}</h1>
          <p className="b-pencil mt-2">
            {money(p.usd)} of {money(run.budget_usd)} spent, {Math.round(p.tokens / 1000)}k of {run.budget_tokens / 1000}k tokens, {clock(p.seconds)} of {clock(run.budget_seconds)}.
          </p>
        </div>
        {l.status === 'completed'
          ? <Link className="b-btn primary" to={`${BASE}/runs/${runId}/report`}>Open report</Link>
          : <button type="button" className="b-btn" onClick={l.stop} disabled={l.finished}>Stop run</button>}
      </div>
      <div className="b-page">
        <div className="b-draft">
          <h2 className="text-2xl font-semibold italic">Draft</h2>
          {l.status === 'cancelled' && <p className="b-red mt-2">You stopped this run. Everything collected so far is kept.</p>}
          {!stage.drafted && !l.finished && (
            <div aria-label="Researchers are still reading sources">
              <p className="b-pencil serif mt-2 text-lg italic">{l.stored ? `${l.stored} sets of passages filed so far.` : 'The Researchers are reading.'}</p>
              {[92, 100, 76, 88, 64, 95, 54].map((w, i) => <div key={i} className="b-line" style={{ width: `${w}%`, animationDelay: `${i * 0.15}s` }} />)}
            </div>
          )}
          {stage.drafted && report.data?.sections.map((section) => (
            <section key={section.heading} className="mt-5">
              <h3 className="text-xl font-semibold">{section.heading}</h3>
              {section.claims.map((c, i) => (
                <motion.p key={c.id} className={`b-claim ${stage.judged && c.verdict === 'unsupported' ? 'gone' : ''}`} initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.18 }}>
                  <span className="body">{c.text}</span>{' '}
                  {stage.judged && (
                    <motion.span className="inline-block" initial={{ scale: 2.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.2 + i * 0.2, type: 'spring', stiffness: 320, damping: 18 }}>
                      <Stamp verdict={c.verdict} lang="en" />
                    </motion.span>
                  )}
                </motion.p>
              ))}
            </section>
          ))}
          {l.finished && !l.events.length && <p className="b-pencil mt-3">This run ended early and has no stored events to show.</p>}
        </div>
        <aside className="b-margin" aria-label="Research notes">
          <h2 className="text-xl font-semibold italic">Notes in the margin</h2>
          <ul className="b-log mt-2 max-h-[560px] overflow-y-auto">
            {[...l.events].reverse().map((e) => (
                <motion.li key={e.seq} initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }}>
                  <span aria-hidden className={e.payload.phase === 'failed' ? 'b-red' : 'b-pencil'}>{e.payload.phase === 'failed' ? '✗' : '✎'}</span>
                  <span><b className="capitalize not-italic">{e.agent}:</b> {e.payload.summary}</span>
                </motion.li>
              ))}
          </ul>
        </aside>
      </div>
    </div>
  )
}

function Note({ source, open, lang }: { source: Source; open: boolean; lang: Language }) {
  const t = TEXT[lang]
  const [before, after] = source.context.split(source.passage)
  return (
    <article data-source={source.number} className={`b-note ${open ? '' : 'b-pencil'}`}>
      <p className="b-pencil">[{source.number}] <bdi>{source.publisher}</bdi></p>
      <h3 dir="auto">{source.title}</h3>
      {open && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <p dir="auto" className="serif mt-2 text-[17px]">{before}<mark>{source.passage}</mark>{after}</p>
          <p className="b-pencil mt-1">{t.retrieved} {source.retrieved}. <a className="b-link" href={source.url} target="_blank" rel="noreferrer">{t.open}</a></p>
        </motion.div>
      )}
    </article>
  )
}

function Report() {
  const { runId = '' } = useParams()
  const r = useReport(runId)
  const page = useRef<HTMLDivElement>(null)
  const [thread, setThread] = useState<string[]>([])
  const cited = r.detail?.claim.citations

  // Draw ink threads from the selected claim to each of its source notes.
  const draw = () => {
    const root = page.current
    if (!root || !r.openClaim || !cited) return setThread([])
    const base = root.getBoundingClientRect()
    const claim = root.querySelector(`[data-claim="${r.openClaim}"]`)?.getBoundingClientRect()
    if (!claim) return setThread([])
    const rtl = r.dir === 'rtl'
    setThread(cited.flatMap((n) => {
      const note = root.querySelector(`[data-source="${n}"]`)?.getBoundingClientRect()
      if (!note) return []
      const x1 = (rtl ? claim.left : claim.right) - base.left
      const y1 = claim.top + claim.height / 2 - base.top
      const x2 = (rtl ? note.right + 8 : note.left - 8) - base.left
      const y2 = note.top + 30 - base.top
      return [`M${x1},${y1} C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2},${y2}`]
    }))
  }
  useLayoutEffect(draw, [r.openClaim, cited, r.dir])
  useEffect(() => {
    window.addEventListener('resize', draw)
    return () => window.removeEventListener('resize', draw)
  })

  if (!r.report) return <Wait error={r.error} />
  const t = TEXT[r.language]
  const report = r.report
  // With a claim open, its sources move to the top of the margin.
  const notes = [...report.sources].sort((a, b) => Number(cited?.includes(b.number) ?? false) - Number(cited?.includes(a.number) ?? false))

  return (
    <div className="b-wrap">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-5" role="group" aria-label="Report language">
          {(['en', 'ar'] as Language[]).map((l) => <button key={l} type="button" aria-pressed={r.language === l} onClick={() => r.setLanguage(l)} className={r.language === l ? 'border-b-2 border-[var(--blue)] font-semibold' : 'b-pencil'}>{l === 'en' ? 'English' : 'العربية'}</button>)}
        </div>
        <button type="button" className="b-btn" onClick={() => download(`atlas-report-${r.language}.md`, toMarkdown(report))}>Download Markdown</button>
      </div>
      <div ref={page} className="b-page" dir={r.dir} lang={r.language}>
        <article>
          <h1 className="b-headline">{report.title}</h1>
          <p className="b-pencil mt-3 border-b border-[var(--rule)] pb-4">{t.note}</p>
          {report.sections.map((section) => (
            <section key={section.heading} className="mt-8">
              <h2 className="text-[27px] font-semibold italic">{section.heading}</h2>
              {section.claims.map((c) => (
                <p key={c.id} className={`b-claim ${r.openClaim === c.id ? 'on' : ''} ${c.verdict === 'unsupported' ? 'gone' : ''}`}>
                  <span data-claim={c.id} className="body">{c.text}</span>
                  {c.citations.map((n) => <button key={n} type="button" className="b-cite" onClick={() => r.setOpenClaim(c.id)} aria-label={`${t.show} ${n}: ${c.text}`}>{n}</button>)}{' '}
                  {c.verdict !== 'supported' && <Stamp verdict={c.verdict} lang={r.language} />}
                </p>
              ))}
            </section>
          ))}
          <section className="mt-10 border-y-2 border-[var(--red)] py-4">
            <h2 className="b-red text-2xl font-semibold italic">{t.risks}</h2>
            <ul className="serif mt-2 list-disc ps-5 text-lg">{report.risks.map((x) => <li key={x}>{x}</li>)}</ul>
          </section>
          <p className="b-pencil mt-5">{report.coverage.map((c) => `${c.label}: ${c.sources} ${t.sourceCount}${c.thin ? ` (${t.thin})` : ''}`).join(', ')}.</p>
        </article>

        <aside className="b-margin" aria-label={r.openClaim ? t.evidence : t.sources}>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-2xl font-semibold italic">{r.openClaim ? `${t.evidence} ${cited?.map((n) => `[${n}]`).join('') ?? ''}` : t.sources}</h2>
            {r.openClaim && <button type="button" className="b-icon" onClick={() => r.setOpenClaim(null)} aria-label={t.close}><X size={18} /></button>}
          </div>
          {notes.map((s) => (
            <motion.div layout="position" key={s.number} onLayoutAnimationComplete={draw} className={r.openClaim && !cited?.includes(s.number) ? 'b-note dim !mb-0' : ''}>
              <Note source={s} open={!!cited?.includes(s.number)} lang={r.language} />
            </motion.div>
          ))}
          {r.detail && (
            <div className="mt-2 border-t border-[var(--ink)] pt-3">
              <h3 className="text-xl font-semibold italic">{t.verdicts}</h3>
              {r.detail.rounds.map((x) => (
                <div key={x.round} className="mt-3">
                  <p className="mb-1">{t.round} {x.round} <Stamp verdict={x.verdict} lang={r.language} /></p>
                  <p className="serif text-[17px] italic">{x.note}</p>
                </div>
              ))}
            </div>
          )}
        </aside>

        <svg className="b-thread" aria-hidden>
          {thread.map((d) => (
            <motion.path key={`${r.openClaim}-${d}`} d={d} fill="none" stroke="var(--blue)" strokeWidth="1.6" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.7, ease: 'easeInOut' }} />
          ))}
        </svg>
      </div>
    </div>
  )
}

function History() {
  const h = useHistory()
  if (!h.runs) return <Wait error={h.error} />
  return (
    <div className="b-wrap">
      <h1 className="b-headline">The archive</h1>
      <p className="b-pencil mt-2">Tick two entries to set them side by side.</p>
      <div className="mt-6 overflow-x-auto">
        <table className="b-table min-w-[680px]">
          <thead><tr><th><span className="sr-only">Compare</span></th><th>Question</th><th>Outcome</th><th>Claims that held</th><th>Cost</th><th>Date</th></tr></thead>
          <tbody>
            {h.runs.map((r, i) => (
              <motion.tr key={r.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.07 }}>
                <td><input type="checkbox" checked={h.picked.includes(r.id)} onChange={() => h.pick(r.id)} aria-label={`Compare: ${r.question} (${r.model})`} /></td>
                <td><Link to={runPage(BASE, r)} className="serif text-[20px] hover:underline">{r.question}</Link><p className="b-pencil">{r.model}, {r.depth} depth</p></td>
                <td><span className={`b-stamp ${r.status}`}>{STATUS_LABEL[r.status]}</span></td>
                <td>{r.claims_total ? `${r.claims_supported} of ${r.claims_total}` : 'none'}</td>
                <td className="tabular-nums">{money(r.spent_usd)}</td>
                <td className="b-pencil whitespace-nowrap">{r.created_at}</td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>
      {h.compared.length === 2 && (
        <motion.div className="mt-10 grid gap-8 md:grid-cols-2 md:divide-x md:divide-[var(--ink)]" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          {h.compared.map((r, i) => (
            <section key={r.id} className={i ? 'md:ps-8' : ''} aria-label={`Run ${i ? 'B' : 'A'}`}>
              <h2 className="text-2xl font-semibold italic">Run {i ? 'B' : 'A'}, {r.model}</h2>
              {METRICS.map(([label, value]) => <p key={label} className="serif flex justify-between border-b border-[var(--rule)] py-2 text-lg"><span>{label}</span><b>{value(r)}</b></p>)}
            </section>
          ))}
        </motion.div>
      )}
    </div>
  )
}

export default function Marginalia({ intervalMs }: { intervalMs: number }) {
  return (
    <div className="b">
      <nav className="b-nav" aria-label="Marginalia">
        <strong>Atlas</strong>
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
