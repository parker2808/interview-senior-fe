import type { StudyPageMenuEntry } from '@/modules/study-pages/types/entities/study-page.type'

export const STUDY_PAGE_MENU_ENTRIES: readonly StudyPageMenuEntry[] = [
  {
    kind: 'static',
    path: '/page/fe-interview.html',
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
  {
    kind: 'vue',
    path: '/study-pages/fde',
    title: {
      en: 'FDE interview prep',
      vi: 'Ôn phỏng vấn FDE',
    },
    description: {
      en: 'Find a speakable answer first, then expand the explanation.',
      vi: 'Xem câu trả lời ngắn trước, mở giải thích khi cần.',
    },
    order: 2,
  },
]
