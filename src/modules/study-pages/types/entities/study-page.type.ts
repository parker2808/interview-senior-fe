import type { Localized } from '@/modules/content/types'

export type StudyPageContentLanguage = 'vi'

export type StaticStudyPageMenuEntry = {
  kind: 'static'
  path: `/page/${string}.html`
  title: Localized
  description: Localized
  order: number
  contentLanguage?: StudyPageContentLanguage
}

export type StudyPageMenuEntry = StaticStudyPageMenuEntry
