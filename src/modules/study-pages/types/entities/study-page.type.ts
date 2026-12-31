import type { Localized } from '@/modules/content/types'

export type StudyPageContentLanguage = 'vi'

type StudyPageMenuEntryBase = {
  title: Localized
  description: Localized
  order: number
  contentLanguage?: StudyPageContentLanguage
}

export type StaticStudyPageMenuEntry = StudyPageMenuEntryBase & {
  kind: 'static'
  path: `/page/${string}.html`
}

export type VueStudyPageMenuEntry = StudyPageMenuEntryBase & {
  kind: 'vue'
  path: `/study-pages/${string}`
}

export type StudyPageMenuEntry = StaticStudyPageMenuEntry | VueStudyPageMenuEntry
