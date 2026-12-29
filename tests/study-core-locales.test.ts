import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const CLOSED = {
  en: {
    roleNeeds: 'What the role needs',
    pagePurpose: 'Purpose of this page',
  },
  vi: {
    roleNeeds: 'Vị trí cần gì',
    pagePurpose: 'Mục đích ôn tập',
  },
} as const

function studyPagesBlock(locale: keyof typeof CLOSED): unknown {
  const path = join(process.cwd(), 'i18n/locales', `${locale}.json`)
  const root = JSON.parse(readFileSync(path, 'utf8')) as { studyPages?: unknown }
  return root.studyPages
}

describe('study pages core summary labels', () => {
  for (const locale of ['en', 'vi'] as const) {
    it(`${locale}.json has the summary labels with exact copy`, () => {
      expect(studyPagesBlock(locale)).toMatchObject(CLOSED[locale])
    })
  }
})