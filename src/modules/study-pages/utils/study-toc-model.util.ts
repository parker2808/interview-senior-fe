import { pickLocale } from '@/modules/content/utils/pick-locale.util'
import type { StudyPack } from '@/modules/study-pages/types/entities/study-pack.type'
import type { StudyTocItem } from '@/modules/study-pages/types/entities/study-toc-item.type'

/**
 * Anchor ids of the closing blocks, in page order, keyed by their pack field.
 * A section or shared topic id cannot hold `_`, so none of these can collide with one.
 */
export const STUDY_CLOSING_IDS = {
  interviewQuestions: 'closing_interview_questions',
  questionsToAsk: 'closing_questions_to_ask',
  checklist: 'closing_checklist',
  sources: 'closing_sources',
} as const

export type StudyClosingBlock = keyof typeof STUDY_CLOSING_IDS

/**
 * One item per section, as the pack lists them, then one per closing block that has entries.
 * The caller translates the closing titles.
 */
export function buildStudyToc(
  pack: StudyPack,
  locale: string,
  closingTitles: Record<StudyClosingBlock, string>,
  currentId: string,
): StudyTocItem[] {
  const item = (id: string, title: string) => ({ id, title, current: id === currentId })
  const sections = pack.sections.map((section) =>
    item(section.id, String(pickLocale(section.title, locale))),
  )
  const closing = (Object.keys(STUDY_CLOSING_IDS) as StudyClosingBlock[])
    .filter((block) => pack[block]?.length)
    .map((block) => item(STUDY_CLOSING_IDS[block], closingTitles[block]))
  return [...sections, ...closing]
}
