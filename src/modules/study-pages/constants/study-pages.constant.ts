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
      en: 'Static bilingual prep page at `/page/fiducian-fe-interview.html` (served from `public/page/`; no Vue route).',
      vi: 'Trang ôn tĩnh song ngữ tại `/page/fiducian-fe-interview.html` (phục vụ từ `public/page/`, không qua route Vue).',
    },
    order: 1,
    contentLanguage: 'vi',
  },
]
