import { describe, expect, it } from 'vitest'
import type { StudyPageMenuEntry } from '@/modules/study-pages/types/entities/study-page.type'
import {
  mergeStudyMenu,
  toPackMenuCards,
  type StudyMenuCard,
} from '@/modules/study-pages/utils/study-pages-merge.util'

const loc = (en: string, vi: string) => ({ en, vi })
const row = (slug: string, over: Record<string, unknown> = {}) => ({
  slug,
  title: loc(`${slug} en`, `${slug} vi`),
  description: loc(`${slug} desc en`, `${slug} desc vi`),
  order: 0,
  ...over,
})
const vuePack = (slug: string, order: number, titleEn = 'x'): StudyMenuCard => ({
  kind: 'vue',
  path: `/study-pages/${slug}`,
  title: loc(titleEn, titleEn),
  description: loc(titleEn, titleEn),
  order,
  locked: true,
})

const staticEntry: StudyPageMenuEntry = {
  kind: 'static',
  path: '/page/fe-interview.html',
  title: loc('static en', 'static vi'),
  description: loc('static d en', 'static d vi'),
  order: 1,
  contentLanguage: 'vi',
}
const fdeEntry: StudyPageMenuEntry = {
  kind: 'vue',
  path: '/study-pages/fde',
  title: loc('fde en', 'fde vi'),
  description: loc('fde d en', 'fde d vi'),
  order: 2,
}

const goodNeighbourCard = {
  kind: 'vue' as const,
  path: '/study-pages/zz-good-neighbour',
  title: { en: 'zz-good-neighbour en', vi: 'zz-good-neighbour vi' },
  description: { en: 'zz-good-neighbour desc en', vi: 'zz-good-neighbour desc vi' },
  order: 0,
  locked: true as const,
}

type LocField = 'title.en' | 'title.vi' | 'description.en' | 'description.vi'
const LOC_FIELDS: LocField[] = ['title.en', 'title.vi', 'description.en', 'description.vi']

function locRow(slug: string, field: LocField, blank: boolean) {
  const isTitle = field.startsWith('title.')
  const root = isTitle ? 'title' : 'description'
  const key = field.slice(isTitle ? 6 : 12)
  const base = row(slug)
  const box = { ...(base[root] as Record<string, string>) }
  if (blank) box[key] = '   '
  else delete box[key]
  return { ...base, [root]: box }
}

describe('toPackMenuCards', () => {
  it.each([
    ['null', null],
    ['undefined', undefined],
    ['object', {}],
    ['string', ''],
    ['html', '<html>'],
    ['number', 1],
  ])('U1 non-list %s → null', (_label, answer) => {
    expect(toPackMenuCards(answer)).toBeNull()
  })

  it('U1 empty list → []', () => {
    expect(toPackMenuCards([])).toEqual([])
  })

  it('U2 maps a good row and drops extras', () => {
    expect(
      toPackMenuCards([
        row('zz-pack-alpha', {
          topicTags: [{ en: 't', vi: 't' }],
          locked: false,
          title: { en: 'title en', vi: 'title vi', extra: 'drop me' },
          description: { en: 'desc en', vi: 'desc vi', extra: 'drop too' },
        }),
        row('zz-negative-order', { order: -3 }),
      ]),
    ).toStrictEqual([
      {
        kind: 'vue',
        path: '/study-pages/zz-pack-alpha',
        title: { en: 'title en', vi: 'title vi' },
        description: { en: 'desc en', vi: 'desc vi' },
        order: 0,
        locked: true,
      },
      {
        kind: 'vue',
        path: '/study-pages/zz-negative-order',
        title: { en: 'zz-negative-order en', vi: 'zz-negative-order vi' },
        description: { en: 'zz-negative-order desc en', vi: 'zz-negative-order desc vi' },
        order: -3,
        locked: true,
      },
    ])
  })

  it('U3 drops invalid rows, keeps good neighbours', () => {
    const rows: unknown[] = [
      null,
      'not-a-row',
      row('zz-no-slug-missing', { slug: undefined }),
      row('zz-bad-slug-dotdot', { slug: '../x' }),
      row('zz-bad-slug-upper', { slug: 'A' }),
      row('zz-bad-slug-double', { slug: 'a--b' }),
      ...LOC_FIELDS.flatMap((field) => [
        locRow(`zz-missing-${field.replace('.', '-')}`, field, false),
        locRow(`zz-blank-${field.replace('.', '-')}`, field, true),
      ]),
      row('zz-title-string', { title: 'text' }),
      row('zz-desc-string', { description: 'text' }),
      row('zz-order-float', { order: 1.5 }),
      row('zz-order-string', { order: '1' }),
      row('zz-order-missing', { order: undefined }),
      row('zz-good-neighbour'),
    ]
    expect(toPackMenuCards(rows)).toStrictEqual([goodNeighbourCard])
  })
})

describe('mergeStudyMenu', () => {
  it('U4 constants first; packs by order then slug', () => {
    const packs = (
      [
        ['zz-pack-zulu', 1],
        ['zz-pack-alpha', -1],
        ['zz-pack-bravo', 0],
        ['zz-pack-charlie', 1],
      ] as const
    ).map(([slug, order]) => vuePack(slug, order))
    const paths = mergeStudyMenu(
      [{ ...fdeEntry, order: 2 }, { ...staticEntry, order: 1 }],
      packs,
    ).map((entry) => entry.path)
    expect(paths).toEqual([
      '/page/fe-interview.html',
      '/study-pages/fde',
      '/study-pages/zz-pack-alpha',
      '/study-pages/zz-pack-bravo',
      '/study-pages/zz-pack-charlie',
      '/study-pages/zz-pack-zulu',
    ])
    expect(
      mergeStudyMenu([], [vuePack('zz-pack-zulu', 1), vuePack('zz-pack-charlie', 1)]).map((e) => e.path),
    ).toEqual(['/study-pages/zz-pack-charlie', '/study-pages/zz-pack-zulu'])
    expect(
      mergeStudyMenu([], [vuePack('a1', 0), vuePack('a-b', 0)]).map((e) => e.path),
    ).toEqual(['/study-pages/a-b', '/study-pages/a1'])
    expect(
      mergeStudyMenu([], [vuePack('a-2', 0), vuePack('a-10', 0)]).map((e) => e.path),
    ).toEqual(['/study-pages/a-10', '/study-pages/a-2'])
  })

  it('U5 drops fixed-path collision and duplicate slug paths', () => {
    const merged = mergeStudyMenu([staticEntry, fdeEntry], [
      vuePack('fde', 0),
      vuePack('zz-dup-same', 5, 'high'),
      vuePack('zz-dup-same', 1, 'low'),
    ])
    expect(merged.filter((e) => e.path === '/study-pages/zz-dup-same')).toHaveLength(1)
    expect(merged.find((e) => e.path === '/study-pages/zz-dup-same')?.title.en).toBe('low')
    expect(merged.filter((e) => e.path === '/study-pages/fde')).toEqual([fdeEntry])
  })

  it('U6 does not sort fixed or pack inputs in place', () => {
    const fixedEntries = [
      Object.freeze({ ...fdeEntry, order: 2 }),
      Object.freeze({ ...staticEntry, order: 1 }),
    ]
    const packEntries = [
      Object.freeze(vuePack('zz-frozen-b', 2, 'b')),
      Object.freeze(vuePack('zz-frozen-a', 1, 'a')),
    ]
    const fixed = Object.freeze(fixedEntries) as readonly StudyPageMenuEntry[]
    const packs = Object.freeze(packEntries) as readonly StudyMenuCard[]
    const fixedPaths = fixedEntries.map((entry) => entry.path)
    const packPaths = packEntries.map((entry) => entry.path)
    mergeStudyMenu(fixed, packs)
    expect(fixedEntries.map((entry) => entry.path)).toEqual(fixedPaths)
    expect(packEntries.map((entry) => entry.path)).toEqual(packPaths)
  })
})