import { describe, expect, it } from 'vitest'
import type { StudyPageMenuEntry } from '@/modules/study-pages/types/entities/study-page.type'
import {
  mergeStudyMenu,
  toPackMenuCards,
  type StudyMenuCard,
} from '@/modules/study-pages/utils/study-pages-merge.util'

const loc = (en: string, vi: string) => ({ en, vi })

function goodRow(
  slug: string,
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    slug,
    title: loc(`${slug} en`, `${slug} vi`),
    description: loc(`${slug} desc en`, `${slug} desc vi`),
    order: 0,
    ...overrides,
  }
}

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

describe('toPackMenuCards', () => {
  it.each([
    ['null', null],
    ['undefined', undefined],
    ['empty object', {}],
    ['empty string', ''],
    ['html string', '<html>'],
    ['number', 1],
  ])('U1 returns null for %s', (_name, answer) => {
    expect(toPackMenuCards(answer)).toBeNull()
  })

  it('U1 returns an empty array for an empty list', () => {
    expect(toPackMenuCards([])).toEqual([])
  })

  it('U2 maps a good row to the card shape and ignores extras', () => {
    const row = goodRow('zz-pack-alpha', {
      topicTags: [{ en: 't', vi: 't' }],
      locked: false,
      title: { en: 'title en', vi: 'title vi', extra: 'drop me' },
    })
    expect(toPackMenuCards([row])).toStrictEqual([
      {
        kind: 'vue',
        path: '/study-pages/zz-pack-alpha',
        title: { en: 'title en', vi: 'title vi' },
        description: {
          en: 'zz-pack-alpha desc en',
          vi: 'zz-pack-alpha desc vi',
        },
        order: 0,
        locked: true,
      },
    ])
  })

  it('U3 drops invalid rows and keeps good neighbours', () => {
    const good = goodRow('zz-good-neighbour')
    const blank = (field: 'title.en' | 'title.vi' | 'description.en' | 'description.vi') => {
      const [root, key] =
        field === 'title.en' || field === 'title.vi'
          ? ['title', field.slice(6)] as const
          : ['description', field.slice(12)] as const
      const base = goodRow(`zz-blank-${field.replace('.', '-')}`)
      const container = { ...(base[root] as object) } as Record<string, string>
      container[key] = '   '
      return { ...base, [root]: container }
    }
    const missing = (field: 'title.en' | 'title.vi' | 'description.en' | 'description.vi') => {
      const [root, key] =
        field === 'title.en' || field === 'title.vi'
          ? ['title', field.slice(6)] as const
          : ['description', field.slice(12)] as const
      const base = goodRow(`zz-missing-${field.replace('.', '-')}`)
      const container = { ...(base[root] as object) } as Record<string, string>
      delete container[key]
      return { ...base, [root]: container }
    }
    const rows: unknown[] = [
      null,
      'not-a-row',
      goodRow('zz-no-slug-missing', { slug: undefined }),
      goodRow('zz-bad-slug-dotdot', { slug: '../x' }),
      goodRow('zz-bad-slug-upper', { slug: 'A' }),
      goodRow('zz-bad-slug-double', { slug: 'a--b' }),
      ...(
        [
          'title.en',
          'title.vi',
          'description.en',
          'description.vi',
        ] as const
      ).flatMap((field) => [missing(field), blank(field)]),
      goodRow('zz-title-string', { title: 'text' }),
      goodRow('zz-desc-string', { description: 'text' }),
      goodRow('zz-order-float', { order: 1.5 }),
      goodRow('zz-order-string', { order: '1' }),
      goodRow('zz-order-missing', { order: undefined }),
      good,
    ]
    expect(toPackMenuCards(rows)).toStrictEqual([
      {
        kind: 'vue',
        path: '/study-pages/zz-good-neighbour',
        title: { en: 'zz-good-neighbour en', vi: 'zz-good-neighbour vi' },
        description: {
          en: 'zz-good-neighbour desc en',
          vi: 'zz-good-neighbour desc vi',
        },
        order: 0,
        locked: true,
      },
    ])
  })
})

describe('mergeStudyMenu', () => {
  it('U4 keeps constant entries first and sorts packs by order then slug', () => {
    const fixed: StudyPageMenuEntry[] = [
      { ...fdeEntry, order: 2 },
      { ...staticEntry, order: 1 },
    ]
    const packs: StudyMenuCard[] = [
      {
        kind: 'vue',
        path: '/study-pages/zz-pack-zulu',
        title: loc('z', 'z'),
        description: loc('z', 'z'),
        order: 1,
        locked: true,
      },
      {
        kind: 'vue',
        path: '/study-pages/zz-pack-alpha',
        title: loc('a', 'a'),
        description: loc('a', 'a'),
        order: -1,
        locked: true,
      },
      {
        kind: 'vue',
        path: '/study-pages/zz-pack-bravo',
        title: loc('b', 'b'),
        description: loc('b', 'b'),
        order: 0,
        locked: true,
      },
      {
        kind: 'vue',
        path: '/study-pages/zz-pack-charlie',
        title: loc('c', 'c'),
        description: loc('c', 'c'),
        order: 1,
        locked: true,
      },
    ]
    const paths = mergeStudyMenu(fixed, packs).map((entry) => entry.path)
    expect(paths).toEqual([
      '/page/fe-interview.html',
      '/study-pages/fde',
      '/study-pages/zz-pack-alpha',
      '/study-pages/zz-pack-bravo',
      '/study-pages/zz-pack-charlie',
      '/study-pages/zz-pack-zulu',
    ])
  })

  it('U5 drops a pack that collides with a fixed path and de-duplicates by slug', () => {
    const packs: StudyMenuCard[] = [
      {
        kind: 'vue',
        path: '/study-pages/fde',
        title: loc('x', 'x'),
        description: loc('x', 'x'),
        order: 0,
        locked: true,
      },
      {
        kind: 'vue',
        path: '/study-pages/zz-dup-same',
        title: loc('high', 'high'),
        description: loc('high', 'high'),
        order: 5,
        locked: true,
      },
      {
        kind: 'vue',
        path: '/study-pages/zz-dup-same',
        title: loc('low', 'low'),
        description: loc('low', 'low'),
        order: 1,
        locked: true,
      },
    ]
    const merged = mergeStudyMenu([staticEntry, fdeEntry], packs)
    expect(merged.filter((e) => e.path === '/study-pages/zz-dup-same')).toHaveLength(1)
    expect(merged.find((e) => e.path === '/study-pages/zz-dup-same')?.title.en).toBe('low')
    const fdeCards = merged.filter((e) => e.path === '/study-pages/fde')
    expect(fdeCards).toHaveLength(1)
    expect(fdeCards[0]).toEqual(fdeEntry)
  })

  it('U6 does not mutate frozen inputs', () => {
    const fixed = Object.freeze([
      Object.freeze({ ...fdeEntry, order: 2 }),
      Object.freeze({ ...staticEntry, order: 1 }),
    ]) as readonly StudyPageMenuEntry[]
    const packs = Object.freeze([
      Object.freeze({
        kind: 'vue' as const,
        path: '/study-pages/zz-frozen-pack' as const,
        title: Object.freeze(loc('p', 'p')),
        description: Object.freeze(loc('p', 'p')),
        order: 0,
        locked: true as const,
      }),
    ]) as readonly StudyMenuCard[]
    mergeStudyMenu(fixed, packs)
    expect(Object.isFrozen(fixed)).toBe(true)
    expect(Object.isFrozen(packs)).toBe(true)
    expect(Object.isFrozen(fixed[0])).toBe(true)
    expect(Object.isFrozen(packs[0])).toBe(true)
  })
})