import type { LocaleCode, Localized } from '@/modules/content/types'

export type StudyTextFormat = 'plain' | 'markdown'
export type StudyJdSummaryModel = {
  role?: Localized
  requirements: Localized[]
  purpose: Localized
}
export type StudyQaItem = {
  id: string
  question: Localized
  shortAnswer: Localized
  keyPoints: Localized[]
  detail: Localized
}
export type StudySnippet = {
  text: string
  term: string
  prefix?: string
}