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
