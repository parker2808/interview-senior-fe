import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// key: [en, vi]
const CLOSED = {
  selfCheck: ['Self-check', 'Tự kiểm tra'],
  showAnswer: ['Show answer', 'Hiện đáp án'],
  hideAnswer: ['Hide answer', 'Ẩn đáp án'],
  showDetail: ['Show detailed answer', 'Hiện câu trả lời chi tiết'],
  hideDetail: ['Hide detailed answer', 'Ẩn câu trả lời chi tiết'],
  resetChecklist: ['Reset checklist', 'Đặt lại checklist'],
  resetConfirm: ['Reset checklist?', 'Đặt lại checklist?'],
  resetWarning: [
    'Your progress on this device will be cleared. You can undo this right after.',
    'Tiến độ trên máy này sẽ xóa. Có thể hoàn tác ngay sau đó.',
  ],
  resetDone: ['Checklist reset', 'Đã đặt lại checklist'],
  resetCancel: ['Cancel', 'Hủy'],
  resetUndo: ['Undo', 'Hoàn tác'],
}

function studyPages(locale: 'en' | 'vi'): Record<string, unknown> {
  const path = join(process.cwd(), 'i18n/locales', `${locale}.json`)
  return (JSON.parse(readFileSync(path, 'utf8')) as { studyPages: Record<string, unknown> }).studyPages
}

describe('study component locale keys', () => {
  for (const [index, locale] of (['en', 'vi'] as const).entries()) {
    it(`${locale}.json has the component labels with exact copy`, () => {
      const block = studyPages(locale)
      const found = Object.fromEntries(Object.keys(CLOSED).map((key) => [key, block[key]]))
      expect(found).toEqual(Object.fromEntries(Object.entries(CLOSED).map(([key, copy]) => [key, copy[index]])))
    })
  }
})
