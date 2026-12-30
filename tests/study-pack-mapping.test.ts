import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { StudyPack } from '@/modules/study-pages/types/entities/study-pack.type'
import {
  buildStudyJdSummary,
  buildStudyQaItems,
  buildStudySections,
} from '@/modules/study-pages/utils/study-pack-mapping.util'
import { validateStudyPack } from '../scripts/lib/study-pack-validate.mjs'

// A fictional pack. Each Vietnamese value is the English one plus " (vi)".
const FIXTURE = new URL('./fixtures/study-packs/second-pack/pack.json', import.meta.url)
const secondPack = (): StudyPack => JSON.parse(readFileSync(FIXTURE, 'utf8'))
const both = (en: string) => ({ en, vi: `${en} (vi)` })
const EMPTY = { en: '', vi: '' }
const packOf = (fields: object) => fields as unknown as StudyPack

const lessons = (t: (text: string) => string) => [
  {
    id: 'fog-signals',
    priority: 'P2',
    title: t('Fog signals'),
    summary: t('Sound the horn in fog'),
    explanation: t('Listen for `ships` nearby'),
    keyPoints: [t('One long blast'), t('Then wait two minutes')],
    commonMistakes: [t('Leaving the horn off'), t('Sounding it at noon')],
    tables: [
      {
        headers: [t('Weather'), t('Signal')],
        rows: [
          [t('Fog'), t('Horn')],
          [t('Clear'), t('None')],
        ],
      },
      { headers: [t('Hour')], rows: [[t('Midnight')]] },
    ],
    diagrams: [t('lamp -> lens -> sea'), t('horn -> ship')],
    codeExamples: [
      { lang: 'ts', code: t('const blasts = 1') },
      { lang: 'sh', code: t('echo blast') },
    ],
    selfCheck: [
      { question: t('When does the horn sound?'), answer: t('Only in fog') },
      { question: t('How long is the wait?'), answer: t('Two minutes') },
    ],
  },
  {
    id: 'anchor-watch',
    priority: 'P1',
    title: t('Anchor watch'),
    summary: t('Check the anchor hourly'),
    explanation: t('Note the bearing'),
    keyPoints: [],
    commonMistakes: [],
    tables: [],
    diagrams: [],
    codeExamples: [],
    selfCheck: [],
  },
]

const english = (text: string) => text
const vietnamese = (text: string) => `${text} (vi)`

describe('study pack mapping', () => {
  it('uses a second pack that passes the pack validator', () => {
    expect(validateStudyPack(secondPack())).toEqual([])
  })

  it.each([
    ['en', english],
    ['vi', vietnamese],
    ['fr', vietnamese],
  ])('maps the lessons for locale %s, in pack order and without the role summary', (locale, t) => {
    expect(buildStudySections(secondPack(), locale)).toStrictEqual(lessons(t))
  })

  it('makes the role summary from a first jd-summary section', () => {
    expect(buildStudyJdSummary(secondPack())).toStrictEqual({
      role: both('The keeper **trims** the wick'),
      requirements: [both('Climb the tower at dusk'), both('Stay awake')],
      purpose: both('Keep the lamp lit all night'),
    })
  })

  it('treats a jd-summary section that is not first as a lesson', () => {
    const [summary, lesson] = secondPack().sections
    const pack = packOf({ sections: [lesson, summary] })
    expect(buildStudyJdSummary(pack)).toBeUndefined()
    expect(buildStudySections(pack, 'en').map((view) => view.id)).toEqual(['fog-signals', 'jd-summary'])
  })

  it('makes question items numbered from 1', () => {
    expect(buildStudyQaItems(secondPack())).toStrictEqual([
      {
        id: 'iq_1',
        question: both('Why trim the wick?'),
        shortAnswer: both('For a clean flame'),
        keyPoints: [],
        detail: both('A long wick **smokes** the lens'),
      },
      {
        id: 'iq_2',
        question: both('Who logs the fog?'),
        shortAnswer: both('The keeper on watch'),
        keyPoints: [],
        detail: both('Each entry has the `hour`'),
      },
    ])
  })

  it('gives every absent section list and text as empty, and leaves an absent priority out', () => {
    const bare = { id: 'bare', title: both('Bare') }
    expect(buildStudySections(packOf({ sections: [bare] }), 'en')).toStrictEqual([
      {
        id: 'bare',
        priority: undefined,
        title: 'Bare',
        summary: '',
        explanation: '',
        keyPoints: [],
        commonMistakes: [],
        tables: [],
        diagrams: [],
        codeExamples: [],
        selfCheck: [],
      },
    ])
  })

  it('gives a bare role summary an empty purpose and no role', () => {
    expect(buildStudyJdSummary(packOf({ sections: [{ id: 'jd-summary' }] }))).toStrictEqual({
      role: undefined,
      requirements: [],
      purpose: EMPTY,
    })
  })

  it('gives empty results for a pack with nothing to map', () => {
    const pack = packOf({ sections: [] })
    expect(buildStudySections(pack, 'en')).toEqual([])
    expect(buildStudyJdSummary(pack)).toBeUndefined()
    expect(buildStudyQaItems(pack)).toEqual([])
  })

  it('gives every absent question text as empty', () => {
    expect(buildStudyQaItems(packOf({ interviewQuestions: [{}] }))).toStrictEqual([
      { id: 'iq_1', question: EMPTY, shortAnswer: EMPTY, keyPoints: [], detail: EMPTY },
    ])
  })

  it('leaves the pack as it was', () => {
    const pack = secondPack()
    buildStudySections(pack, 'en')
    buildStudyJdSummary(pack)
    buildStudyQaItems(pack)
    expect(pack).toStrictEqual(secondPack())
  })
})
