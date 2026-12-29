import type { Localized } from '@/modules/content/types'

type CodeExample = {
  lang: string
  code: Localized
}

type Table = {
  headers: Localized[]
  rows: Localized[][]
}

type SelfCheckItem = {
  question: Localized
  answer: Localized
}

export type StudySection = {
  id: string
  title: Localized
  priority: 'P0' | 'P1' | 'P2'
  summary: Localized
  explanation: Localized
  keyPoints: Localized[]
  codeExamples: CodeExample[]
  tables?: Table[]
  diagrams?: Localized[]
  commonMistakes: Localized[]
  selfCheck: SelfCheckItem[]
}

type KnowledgeBaseRef = {
  slug: string
  sectionId: string
  summary?: Localized
}

type InterviewQuestion = {
  question: Localized
  shortAnswer: Localized
  detailedAnswer: Localized
}

type ChecklistItem = {
  id: string
  text: Localized
}

type Source = {
  title: Localized
  url: string
}

export type StudyPack = {
  schemaVersion: 1
  slug: string
  title: Localized
  description: Localized
  topicTags: Localized[]
  addedDate: string
  order: number
  status: 'draft' | 'published'
  sections: StudySection[]
  knowledgeBaseRefs: KnowledgeBaseRef[]
  sharedTopicRefs: string[]
  relatedPages?: string[]
  interviewQuestions: InterviewQuestion[]
  questionsToAsk: Localized[]
  checklist: ChecklistItem[]
  sources: Source[]
}

export type StudyPackIndex = Array<Pick<StudyPack, 'slug' | 'title' | 'description' | 'topicTags' | 'order' | 'status'>>