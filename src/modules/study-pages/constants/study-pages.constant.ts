import type { StudyPageMenuEntry } from '@/modules/study-pages/types/entities/study-page.type'

export const STUDY_PAGE_MENU_ENTRIES: readonly StudyPageMenuEntry[] = [
  {
    kind: 'static',
    path: '/page/fiducian-fe-interview.html',
    title: {
      en: 'Ôn phỏng vấn FE: React hoặc Angular, dự án tài chính',
      vi: 'Ôn phỏng vấn FE: React hoặc Angular, dự án tài chính',
    },
    description: {
      en: 'Prep for React or Angular, state, performance, TypeScript, and a finance-project frontend.',
      vi: 'Ôn React hoặc Angular, state, hiệu năng, TypeScript và giao diện dự án tài chính.',
    },
    order: 1,
    contentLanguage: 'vi',
  },
]
