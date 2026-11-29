// Report wording, verdict names and Markdown export.
import type { Report as ReportData, Verdict } from './api/types'

export const VERDICT_LABEL: Record<Verdict, { en: string; ar: string }> = {
  supported: { en: 'Supported', ar: 'مدعوم' },
  partial: { en: 'Partial', ar: 'جزئي' },
  unsupported: { en: 'Unsupported', ar: 'غير مدعوم' },
  contradicted: { en: 'Sources disagree', ar: 'المصادر مختلفة' },
}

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
