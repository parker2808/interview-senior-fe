import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// key: [en, vi]
const CLOSED = {
  toc: ['Contents', 'Mục lục'],
  currentSection: ['Current section', 'Mục đang đọc'],
  openToc: ['Open contents', 'Mở mục lục'],
  summary: ['Summary', 'Tóm tắt'],
  explanation: ['Explanation', 'Giải thích'],
  keyPoints: ['Key points', 'Điểm chính'],
  commonMistakes: ['Common mistakes', 'Lỗi thường gặp'],
  interviewQuestions: ['Interview questions', 'Câu hỏi phỏng vấn'],
  askInterviewer: ['Questions to ask the interviewer', 'Câu hỏi hỏi lại người phỏng vấn'],
  checklist: ['Study checklist', 'Checklist ôn tập'],
  sources: ['Sources', 'Nguồn'],
}

function studyPages(locale: 'en' | 'vi'): Record<string, unknown> {
  const path = join(process.cwd(), 'i18n/locales', `${locale}.json`)
  return (JSON.parse(readFileSync(path, 'utf8')) as { studyPages: Record<string, unknown> }).studyPages
}

describe('study renderer locale keys', () => {
  for (const [index, locale] of (['en', 'vi'] as const).entries()) {
    it(`${locale}.json has the renderer labels with exact copy`, () => {
      const block = studyPages(locale)
      const found = Object.fromEntries(Object.keys(CLOSED).map((key) => [key, block[key]]))
      expect(found).toEqual(Object.fromEntries(Object.entries(CLOSED).map(([key, copy]) => [key, copy[index]])))
    })
  }

  it('has the same studyPages keys in both languages', () => {
    expect(Object.keys(studyPages('vi')).sort()).toEqual(Object.keys(studyPages('en')).sort())
  })
})
