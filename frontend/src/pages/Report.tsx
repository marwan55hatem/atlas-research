import { motion } from 'motion/react'
import { Printer, X } from 'lucide-react'
import { useState } from 'react'
import { useParams } from 'react-router-dom'
import type { Language, Source, Verdict } from '../api/types'
import { PAPER, Wait, WHO } from '../components/common'
import { download, TEXT, toMarkdown, VERDICT_LABEL } from '../report'
import { useReport } from '../shared'

function Passage({ source }: { source: Source }) {
  const [before, after] = source.context.split(source.passage)
  return <p dir="auto" className="mt-2 font-normal">{before}<mark>{source.passage}</mark>{after}</p>
}

export function Report() {
  const { runId = '' } = useParams()
  const r = useReport(runId)
  const [hide, setHide] = useState(false)
  if (!r.report) return <Wait error={r.error} />
  const t = TEXT[r.language]
  const report = r.report
  return (
    <div className="cv-wrap">
      <div className="cv-noprint mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="cv-seg" role="group" aria-label="Report language">
          {(['en', 'ar'] as Language[]).map((l) => <button key={l} type="button" aria-pressed={r.language === l} onClick={() => r.setLanguage(l)}>{l === 'en' ? 'English' : 'العربية'}</button>)}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={hide} onChange={(e) => setHide(e.target.checked)} />
            Hide unsupported claims
          </label>
          <button type="button" className="cv-btn" onClick={() => window.print()}>
            <Printer aria-hidden size={16} /> Print or save PDF
          </button>
          <button type="button" className="cv-btn primary" onClick={() => download(`atlas-report-${r.language}.md`, toMarkdown(report))}>Download Markdown</button>
        </div>
      </div>
      <div className="cv-doc" dir={r.dir} lang={r.language}>
        <motion.article className="cv-card p-6 sm:p-10" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="cv-huge !text-[clamp(28px,4vw,46px)]">{report.title}</h1>
          <p className="cv-soft mt-2">{t.note}</p>
          <ul className="my-5 flex flex-wrap gap-2" aria-label={t.coverage}>
            {report.coverage.map((c, i) => (
              <li key={c.label} className="cv-note !p-2.5" style={{ background: PAPER[i % 5], rotate: `${i % 2 ? 1.5 : -1.5}deg` }}>
                <b>{c.label}</b>
                <br />
                {c.claims} {t.claims}, {c.sources} {t.sourceCount}{c.thin && `, ${t.thin}`}
              </li>
            ))}
          </ul>
          {report.sections.filter((s) => !hide || s.claims.some((c) => c.verdict !== 'unsupported')).map((section) => (
            <section key={section.heading} className="mt-6">
              <h2 className="mb-1 text-2xl">{section.heading}</h2>
              {section.claims.filter((c) => !hide || c.verdict !== 'unsupported').map((c) => (
                <p key={c.id} className={`cv-claim ${r.openClaim === c.id ? 'on' : ''} ${c.verdict === 'unsupported' ? 'gone' : ''}`}>
                  <span className="text">{c.text}</span>{' '}
                  {c.citations.map((n) => <button key={n} type="button" className="cv-cite" onClick={() => r.setOpenClaim(c.id)} aria-label={`${t.show} ${n}: ${c.text}`}>{n}</button>)}{' '}
                  {c.verdict !== 'supported' && <span className={`cv-tag ${c.verdict} text-sm`}>{VERDICT_LABEL[c.verdict as Verdict][r.language]}</span>}
                </p>
              ))}
            </section>
          ))}
          <section className="cv-note mt-7" style={{ background: PAPER[0] }}>
            <h2 className="text-xl">{t.risks}</h2>
            <ul className="mt-1 list-disc ps-5 text-base">{report.risks.map((x) => <li key={x}>{x}</li>)}</ul>
          </section>
        </motion.article>

        <aside className={`cv-comments ${r.openClaim ? 'open' : ''}`} aria-label={r.openClaim ? t.evidence : t.sources}>
          {!r.openClaim && (
            <div className="cv-card p-4">
              <h2 className="text-lg">{t.sources}</h2>
              <ol className="mt-2 space-y-1.5">{report.sources.map((s) => <li key={s.number}>[{s.number}] <bdi>{s.publisher}</bdi></li>)}</ol>
            </div>
          )}
          {r.openClaim && (
            <>
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="text-xl">{t.evidence} {r.detail?.claim.citations.map((n) => `[${n}]`).join('')}</h2>
                <button type="button" className="cv-btn" onClick={() => r.setOpenClaim(null)} aria-label={t.close}><X size={16} /></button>
              </div>
              {/* The Critic's verdicts read as a comment thread on the claim. */}
              {r.detail?.rounds.map((x, i) => (
                <motion.div key={`${r.openClaim}-${x.round}`} className="cv-card mb-3 flex gap-3 p-3" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.12 * i }}>
                  <span className="cv-avatar" style={{ background: WHO.critic }} aria-hidden>C</span>
                  <div>
                    <span className={`cv-tag ${x.verdict} text-sm`}>{t.round} {x.round}: {VERDICT_LABEL[x.verdict][r.language]}</span>
                    <p className="mt-1 font-normal">{x.note}</p>
                  </div>
                </motion.div>
              ))}
              {r.detail?.sources.map((s, i) => (
                <motion.div key={`${r.openClaim}-${s.number}`} className="cv-card mb-3 p-4" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + 0.12 * i }}>
                  <p className="cv-soft text-sm">[{s.number}] <bdi>{s.publisher}</bdi>, {t.retrieved} {s.retrieved}</p>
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
