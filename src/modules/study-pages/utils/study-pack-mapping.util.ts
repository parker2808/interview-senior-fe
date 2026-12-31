import type { Localized } from '@/modules/content/types'
import { pickLocale } from '@/modules/content/utils/pick-locale.util'
import type { StudyPack } from '@/modules/study-pages/types/entities/study-pack.type'
import type { StudyClosingView, StudySectionView } from '@/modules/study-pages/types/entities/study-section-view.type'
import type { StudyJdSummaryModel, StudyQaItem } from '@/modules/study-pages/types/entities/study-view.type'

// As the first section, this id is the role summary and not a lesson.
const SUMMARY_ID = 'jd-summary'
const noText = (): Localized => ({ en: '', vi: '' })

// A browser drops or rewrites spaces, backslashes and control characters before it follows an address.
const ALTERED = /[\s\\\x00-\x1F\x7F]/

// Pack text is shown only behind the PIN: nothing here keeps it or renders HTML.

/** The lessons in one language, in pack order. A list or text a section does not have is empty. */
export function buildStudySections(pack: StudyPack, locale: string): StudySectionView[] {
  const text = (value: Localized) => pickLocale(value, locale)
  const list = (values: Localized[] = []) => values.map(text)
  const lessons = pack.sections.filter((section, index) => index > 0 || section.id !== SUMMARY_ID)
  return lessons.map((section) => ({
    id: section.id,
    priority: section.priority,
    title: text(section.title),
    summary: text(section.summary),
    explanation: text(section.explanation),
    keyPoints: list(section.keyPoints),
    commonMistakes: list(section.commonMistakes),
    tables: (section.tables ?? []).map((table) => ({
      headers: list(table.headers),
      rows: table.rows.map(list),
    })),
    diagrams: list(section.diagrams),
    codeExamples: (section.codeExamples ?? []).map(({ lang, code }) => ({ lang, code: text(code) })),
    selfCheck: (section.selfCheck ?? []).map(({ question, answer }) => ({
      question: text(question),
      answer: text(answer),
    })),
  }))
}

/** The role summary in both languages, or nothing when the first section is a lesson. */
export function buildStudyJdSummary(pack: StudyPack): StudyJdSummaryModel | undefined {
  const section = pack.sections[0]
  if (section?.id !== SUMMARY_ID) return undefined
  return {
    role: section.explanation,
    requirements: section.keyPoints ?? [],
    purpose: section.summary ?? noText(),
  }
}

/** The interview questions as question cards, in both languages. `_` keeps the ids off section ids. */
export function buildStudyQaItems(pack: StudyPack): StudyQaItem[] {
  return (pack.interviewQuestions ?? []).map((item, index) => ({
    id: `iq_${index + 1}`,
    question: item.question ?? noText(),
    shortAnswer: item.shortAnswer ?? noText(),
    keyPoints: [],
    detail: item.detailedAnswer ?? noText(),
  }))
}

/**
 * The address a source links to, written as the browser reads it, or nothing. Only `https:` with no user name
 * or password, and paths that stay under `/docs/`, are linked. The pack validator has the same rule; the page
 * does not rely on it having run.
 */
export function studySourceHref(url: unknown): string | undefined {
  if (typeof url !== 'string' || ALTERED.test(url)) return undefined
  const external = url.startsWith('https://')
  if (!external && !url.startsWith('/docs/')) return undefined
  let parsed: URL
  try {
    parsed = new URL(url, 'https://x.invalid')
  } catch {
    return undefined
  }
  if (external) return parsed.username || parsed.password ? undefined : parsed.href
  // Read after `..` is resolved, so a path cannot climb out, or start with `//` and name another host.
  return parsed.pathname.startsWith('/docs/') ? parsed.pathname + parsed.search + parsed.hash : undefined
}

/** The three lists after the interview questions, in one language, in pack order. An absent list is empty. */
export function buildStudyClosing(pack: StudyPack, locale: string): StudyClosingView {
  const text = (value: Localized = noText()) => pickLocale(value, locale)
  return {
    questionsToAsk: (pack.questionsToAsk ?? []).map((item) => text(item)),
    checklist: (pack.checklist ?? []).map((item) => ({ id: item.id, text: text(item.text) })),
    sources: (pack.sources ?? []).map((item) => ({ title: text(item.title), href: studySourceHref(item.url) })),
  }
}
