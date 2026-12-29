import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { HUB_MODULES } from '@/modules/hub/constants/hub-modules.constant'

const EXPECTED_ORDER = [
  'knowledge-base',
  'study-plan',
  'practice',
  'interview-qa',
  'study-pages',
  'fde',
] as const

const CLOSED: Record<
  'en' | 'vi',
  { studyPagesTitle: string; studyPagesDesc: string; studyPagesCta: string }
> = {
  en: {
    studyPagesTitle: 'Study pages',
    studyPagesDesc:
      'Standalone study pages, including the existing static prep page.',
    studyPagesCta: 'Open',
  },
  vi: {
    studyPagesTitle: 'Trang ôn tập',
    studyPagesDesc: 'Các trang ôn độc lập, gồm trang tĩnh hiện có.',
    studyPagesCta: 'Mở',
  },
}

function loadLocale(locale: 'en' | 'vi'): unknown {
  const path = join(process.cwd(), 'i18n/locales', `${locale}.json`)
  return JSON.parse(readFileSync(path, 'utf8'))
}

function hubBlock(root: unknown): Record<string, unknown> | undefined {
  if (root === null || typeof root !== 'object') {
    return undefined
  }
  const block = (root as Record<string, unknown>).hub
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

function readSource(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), 'utf8')
}

describe('hub study-pages card', () => {
  it('HUB_MODULES contains exactly one study-pages card in the closed order', () => {
    expect(HUB_MODULES).toHaveLength(6)
    expect(HUB_MODULES.map((m) => m.id)).toEqual([...EXPECTED_ORDER])

    const studyCards = HUB_MODULES.filter((m) => m.id === 'study-pages')
    expect(studyCards).toHaveLength(1)

    const card = studyCards[0]!
    expect(card.to).toBe('/study-pages')
    expect(card.titleKey).toBe('hub.studyPagesTitle')
    expect(card.descKey).toBe('hub.studyPagesDesc')
    expect(card.ctaKey).toBe('hub.studyPagesCta')
    expect(card).not.toHaveProperty('requires')

    const interviewIndex = HUB_MODULES.findIndex((m) => m.id === 'interview-qa')
    const studyIndex = HUB_MODULES.findIndex((m) => m.id === 'study-pages')
    expect(studyIndex).toBe(interviewIndex + 1)
    expect(HUB_MODULES[studyIndex + 1]?.id).toBe('fde')
  })

  it('H1 the fde card opens /study-pages/fde and keeps its copy keys and requirement', () => {
    expect(HUB_MODULES.filter((m) => m.id === 'fde')).toEqual([
      {
        id: 'fde',
        to: '/study-pages/fde',
        titleKey: 'fde.title',
        descKey: 'fde.subtitle',
        ctaKey: 'fde.open',
        requires: 'fde',
      },
    ])
  })

  for (const locale of ['en', 'vi'] as const) {
    it(`${locale}.json hub.studyPages* keys match closed copy`, () => {
      const root = loadLocale(locale)
      const hub = hubBlock(root)
      expect(hub, `${locale}.json hub object`).toBeDefined()

      for (const key of [
        'studyPagesTitle',
        'studyPagesDesc',
        'studyPagesCta',
      ] as const) {
        const value = hub![key]
        expect(
          isEmptyValue(value),
          `${locale}.json hub.${key} must be a non-empty string`,
        ).toBe(false)
        expect(value, `${locale}.json hub.${key}`).toBe(CLOSED[locale][key])
      }
    })
  }

  it('HubHome.vue wires HUB_MODULES through NuxtLink :to', () => {
    const source = readSource('src/modules/hub/views/HubHome.vue')
    expect(source).toContain('HUB_MODULES')
    expect(source).toContain(':to="mod.to"')
  })

  it('AppTopBar.vue does not link to /study-pages', () => {
    const source = readSource('src/modules/core/components/AppTopBar/AppTopBar.vue')
    expect(source).not.toContain('/study-pages')
  })
})