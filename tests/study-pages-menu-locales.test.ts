import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const KEYS = [
  'title',
  'open',
  'empty',
  'vietnameseOnly',
  'locked',
  'listLoading',
  'listError',
] as const

const CLOSED: Record<'en' | 'vi', Record<(typeof KEYS)[number], string>> = {
  en: {
    title: 'Study pages',
    open: 'Open',
    empty: 'No study pages yet',
    vietnameseOnly: 'Vietnamese only',
    locked: 'Locked',
    listLoading: 'Loading the list…',
    listError: 'Could not load the list.',
  },
  vi: {
    title: 'Trang ôn tập',
    open: 'Mở',
    empty: 'Chưa có trang ôn tập nào',
    vietnameseOnly: 'Chỉ có tiếng Việt',
    locked: 'Đã khóa',
    listLoading: 'Đang tải danh sách…',
    listError: 'Không tải được danh sách.',
  },
}

function loadLocale(locale: 'en' | 'vi'): unknown {
  const path = join(process.cwd(), 'i18n/locales', `${locale}.json`)
  return JSON.parse(readFileSync(path, 'utf8'))
}

function studyPagesBlock(
  locale: 'en' | 'vi',
  root: unknown,
): Record<string, unknown> | undefined {
  if (root === null || typeof root !== 'object') {
    return undefined
  }
  const block = (root as Record<string, unknown>).studyPages
  if (block === null || typeof block !== 'object') {
    return undefined
  }
  return block as Record<string, unknown>
}

function isEmptyValue(value: unknown): boolean {
  if (typeof value !== 'string') {
    return true
  }
  return value.trim() === ''
}

describe('studyPages menu locale keys', () => {
  for (const locale of ['en', 'vi'] as const) {
    it(`${locale}.json studyPages keys match closed copy`, () => {
      const root = loadLocale(locale)
      const block = studyPagesBlock(locale, root)
      expect(block, `${locale}.json studyPages object`).toBeDefined()

      for (const key of KEYS) {
        const value = block![key]
        expect(
          isEmptyValue(value),
          `${locale}.json studyPages.${key} must be a non-empty string`,
        ).toBe(false)
        expect(
          value,
          `${locale}.json studyPages.${key}`,
        ).toBe(CLOSED[locale][key])
      }
    })
  }
})
