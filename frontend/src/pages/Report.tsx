import { useQuery } from '@tanstack/react-query'
import { Download, Printer, TriangleAlert, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { api } from '../api/client'
import type { Language, Report as ReportData, Source } from '../api/types'
import { Button, cx, Loading, Panel, Segmented, Toggle, VerdictBadge, VERDICT_LABEL } from '../components/ui'

export const TEXT = {
  en: { risks: 'Risks and open questions', sources: 'Sources', hide: 'Hide unsupported claims', evidence: 'Evidence for', claim: 'Claim', verdicts: 'Critic verdicts', round: 'Round', retrieved: 'retrieved', close: 'Close evidence', open: 'Open source page', show: 'Show evidence', claims: 'claims', sourceCount: 'sources', thin: 'thin evidence', note: 'AI-generated and checked against its sources. Not guaranteed correct.', coverage: 'Coverage by sub-question' },
  ar: { risks: 'المخاطر والأسئلة المفتوحة', sources: 'المصادر', hide: 'إخفاء الادعاءات غير المدعومة', evidence: 'الأدلة على', claim: 'الادعاء', verdicts: 'أحكام المدقق', round: 'الجولة', retrieved: 'تاريخ الجلب', close: 'إغلاق الأدلة', open: 'فتح صفحة المصدر', show: 'عرض الدليل', claims: 'ادعاءات', sourceCount: 'مصادر', thin: 'أدلة قليلة', note: 'أُنشئ بالذكاء الاصطناعي ودُقق مقابل مصادره، دون ضمان للصحة.', coverage: 'التغطية حسب السؤال الفرعي' },
}

export function toMarkdown(report: ReportData): string {
  const t = TEXT[report.language]
  return [
    `# ${report.title}`,
    ...report.sections.flatMap((section) => {
      // Unsupported claims never go into the exported body.
      const kept = section.claims.filter((c) => c.verdict !== 'unsupported')
      if (!kept.length) return []
      return [`## ${section.heading}`, kept.map((c) => `${c.text} ${c.citations.map((n) => `[${n}]`).join('')}`).join('\n\n')]
    }),
    `## ${t.risks}`,
    report.risks.map((r) => `- ${r}`).join('\n'),
    `## ${t.sources}`,
    report.sources.map((s) => `[${s.number}] ${s.publisher}, "${s.title}", ${t.retrieved} ${s.retrieved}. ${s.url}`).join('\n'),
  ].join('\n\n')
}

export const download = (name: string, text: string) => {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  URL.revokeObjectURL(url)
}

/** The cited passage, highlighted where it sits in the page text. */
function Passage({ source }: { source: Source }) {
  const start = source.context.indexOf(source.passage)
  const end = start + source.passage.length
  return (
    <p dir="auto" className="mt-2 text-ink-2">
      {source.context.slice(0, start)}
      <mark className="rounded-sm bg-accent-soft px-0.5 text-ink">{source.passage}</mark>
      {source.context.slice(end)}
    </p>
  )
}

function Evidence({ runId, claimId, language, onClose }: { runId: string; claimId: string; language: Language; onClose: () => void }) {
  const t = TEXT[language]
  const detail = useQuery({ queryKey: ['claim', runId, claimId, language], queryFn: () => api.getClaim(runId, claimId, language) })

  const closeButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    closeButton.current?.focus({ preventScroll: true })
    return () => opener?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <aside
      aria-label={`${t.evidence} ${detail.data?.claim.citations.map((n) => `[${n}]`).join('') ?? ''}`}
      className="fixed inset-x-0 bottom-0 z-20 max-h-[70dvh] overflow-y-auto border-t border-line bg-surface p-5 shadow-2xl lg:sticky lg:inset-auto lg:top-0 lg:h-dvh lg:max-h-none lg:w-[380px] lg:shrink-0 lg:border-s lg:border-t-0 lg:shadow-none print:hidden"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[17px] font-semibold">
          {t.evidence} {detail.data?.claim.citations.map((n) => `[${n}]`).join('')}
        </h2>
        <button ref={closeButton} type="button" onClick={onClose} aria-label={t.close} className="rounded-md p-1 text-ink-3 hover:bg-subtle">
          <X className="size-[18px]" />
        </button>
      </div>
      {!detail.data ? (
        <Loading error={detail.error} />
      ) : (
        <div className="mt-4 space-y-4">
          <blockquote className="rounded-[10px] bg-subtle p-3.5 font-medium">{detail.data.claim.text}</blockquote>
          {detail.data.sources.map((s) => (
            <article key={s.number} className="rounded-[10px] border border-line p-4">
              <p className="text-xs text-ink-3">
                <span className="font-medium text-ink-2">
                  [{s.number}] {s.publisher}
                </span>
                , {t.retrieved} {s.retrieved}
              </p>
              <h3 dir="auto" className="mt-1 font-semibold">
                {s.title}
              </h3>
              <Passage source={s} />
              <a href={s.url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-accent underline-offset-4 hover:underline">
                {t.open}
              </a>
            </article>
          ))}
          <div>
            <h3 className="font-semibold">{t.verdicts}</h3>
            <ol className="mt-2 space-y-3">
              {detail.data.rounds.map((r) => (
                <li key={r.round}>
                  <p className="flex items-center gap-2 text-xs font-medium">
                    {t.round} {r.round} <VerdictBadge verdict={r.verdict} lang={language} />
                  </p>
                  <p className="mt-1 text-ink-2">{r.note}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </aside>
  )
}

export function Report() {
  const { runId = '' } = useParams()
  const [language, setLanguage] = useState<Language>('en')
  const [hide, setHide] = useState(false)
  const [openClaim, setOpenClaim] = useState<string | null>(null)
  const report = useQuery({ queryKey: ['report', runId, language], queryFn: () => api.getReport(runId, language) })

  if (!report.data) return <Loading error={report.error} />
  const r = report.data
  const t = TEXT[r.language]
  const dir = r.language === 'ar' ? 'rtl' : 'ltr'

  return (
    <div className="flex items-start">
      <div className="min-w-0 flex-1 p-4 md:p-8">
        <div className="mx-auto max-w-[760px]">
          <div className="flex flex-wrap items-center justify-end gap-2 print:hidden">
            <div className="me-auto w-48">
              <Segmented<Language> label="Report language" value={language} onChange={setLanguage} options={[['en', 'English'], ['ar', 'العربية']]} />
            </div>
            <Button onClick={() => window.print()}>
              <Printer aria-hidden className="size-4" /> Print or save PDF
            </Button>
            <Button variant="primary" onClick={() => download(`atlas-report-${r.language}.md`, toMarkdown(r))}>
              <Download aria-hidden className="size-4" /> Download Markdown
            </Button>
          </div>

          <article dir={dir} lang={r.language} className={cx('mt-6', !!openClaim && 'pb-[70dvh] lg:pb-0')}>
            <h1 className={cx('text-[28px] font-semibold leading-tight', r.language === 'en' && 'tracking-tight')}>{r.title}</h1>
            <p className="mt-2 text-xs text-ink-3">{t.note}</p>

            <h2 className="sr-only">{t.coverage}</h2>
            <ul className="mt-5 grid grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-2">
              {r.coverage.map((c) => (
                <li key={c.label} className={cx('rounded-[10px] border bg-surface px-3 py-2', c.thin ? 'border-partial' : 'border-line')}>
                  <p className="text-xs font-medium">{c.label}</p>
                  <p className={cx('text-xs', c.thin ? 'text-partial' : 'text-ink-3')}>
                    {c.claims} {t.claims}, {c.sources} {t.sourceCount}
                    {c.thin && `, ${t.thin}`}
                  </p>
                </li>
              ))}
            </ul>

            <div className="mt-4 flex items-center justify-end gap-2 print:hidden">
              <span className="text-xs font-medium text-ink-2">{t.hide}</span>
              <Toggle checked={hide} onChange={setHide} label={t.hide} />
            </div>

            <Panel className="mt-3 space-y-6" padding="p-5 md:p-7">
              {r.sections.map((section) => {
                const claims = section.claims.filter((c) => !hide || c.verdict !== 'unsupported')
                if (!claims.length) return null
                return (
                  <section key={section.heading}>
                    <h2 className="text-[17px] font-semibold">{section.heading}</h2>
                    <ul className="mt-2 space-y-1">
                      {claims.map((claim) => (
                        <li key={claim.id} className={cx('rounded-md px-2 py-1.5', openClaim === claim.id && 'bg-accent-soft')}>
                          <p className="text-base leading-relaxed">
                            <span className={cx(claim.verdict === 'unsupported' && 'text-ink-3 line-through')}>{claim.text}</span>{' '}
                            {claim.citations.map((n) => (
                              <button
                                key={n}
                                type="button"
                                onClick={() => setOpenClaim(claim.id)}
                                aria-label={`${t.show} ${n}: ${claim.text}`}
                                className={cx(
                                  'mx-0.5 inline-block h-6 min-w-6 rounded-md px-1.5 align-middle text-xs font-semibold',
                                  openClaim === claim.id ? 'bg-accent text-on-accent' : 'bg-accent-soft text-accent hover:bg-accent hover:text-on-accent',
                                )}
                              >
                                {n}
                              </button>
                            ))}{' '}
                            {(claim.verdict !== 'supported' || openClaim === claim.id) && (
                              <span title={VERDICT_LABEL[claim.verdict][r.language]}>
                                <VerdictBadge verdict={claim.verdict} lang={r.language} />
                              </span>
                            )}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </section>
                )
              })}

              <section className="rounded-[10px] bg-partial-bg p-4">
                <h2 className="flex items-center gap-2 font-semibold">
                  <TriangleAlert aria-hidden className="size-[18px] text-partial" />
                  {t.risks}
                </h2>
                <ul className="mt-2 list-disc space-y-1 ps-5">
                  {r.risks.map((risk) => (
                    <li key={risk}>{risk}</li>
                  ))}
                </ul>
              </section>

              <section>
                <h2 className="font-semibold">{t.sources}</h2>
                <ol className="mt-2 space-y-1 text-xs text-ink-2">
                  {r.sources.map((s) => (
                    <li key={s.number}>
                      [{s.number}] <bdi>{s.publisher}</bdi>, <bdi>“{s.title}”</bdi>, {t.retrieved} {s.retrieved}
                    </li>
                  ))}
                </ol>
              </section>
            </Panel>
          </article>
        </div>
      </div>

      {openClaim && (
        <div dir={dir} lang={r.language} className="lg:self-stretch">
          <Evidence runId={runId} claimId={openClaim} language={r.language} onClose={() => setOpenClaim(null)} />
        </div>
      )}
    </div>
  )
}
