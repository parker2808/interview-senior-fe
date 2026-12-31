import type { StudySection } from './study-pack.type'

/** One section in one language. Every text is the pack's source text, not HTML. */
export type StudySectionView = {
  id: string
  priority: StudySection['priority']
  title: string
  summary: string
  explanation: string
  keyPoints: string[]
  commonMistakes: string[]
  tables: { headers: string[]; rows: string[][] }[]
  diagrams: string[]
  codeExamples: { lang: string; code: string }[]
  selfCheck: { question: string; answer: string }[]
}

/** The closing lists in one language. A source with no `href` is one the page does not link. */
export type StudyClosingView = {
  questionsToAsk: string[]
  checklist: { id: string; text: string }[]
  sources: { title: string; href?: string }[]
}
