import { describe, expect, it } from 'vitest'
import { buildFdeIndex, searchFde } from '../src/modules/fde/utils/fde-search.util'
import type { FdeEntry } from '../src/modules/fde/types/entities/fde-content.type'
import type { FdeSearchHit } from '../src/modules/fde/utils/fde-search.util'
import { toFdeQaItem, toFdeStudySnippet } from '../src/modules/fde/utils/fde-study-view.util'

const makeEntry = (): FdeEntry => ({
  id: 'Q1',
  section: 'concepts',
  jdRequirement: 'sample',
  tags: ['sample'],
  title: {
    en: '**Bold** `code` [guide](/docs/a)',
    vi: '**Đậm** `mã` [tài liệu](/docs/a)',
  },
  shortAnswer: { en: '**short** en', vi: '**short** vi' },
  keyPoints: [
    { en: '`one` en', vi: '`one` vi' },
    { en: 'two en', vi: 'two vi' },
  ],
  detail: { en: '**detail** en', vi: '**detail** vi' },
})

const makeHit = (matchedLang: 'en' | 'vi'): FdeSearchHit => ({
  entry: makeEntry(),
  score: 500,
  snippet: 'raw **text** `x` <b> & "q"',
  matchedLang,
  matchTerm: 'text <&>',
})

const S = { text: 'raw **text** `x` <b> & "q"', term: 'text <&>' }

describe('FDE study view mapping', () => {
  it('A1 maps entry to StudyQaItem with plain question and unchanged other fields', () => {
    expect(toFdeQaItem(makeEntry())).toEqual({
      id: 'Q1',
      question: { en: 'Bold code guide', vi: 'Đậm mã tài liệu' },
      shortAnswer: { en: '**short** en', vi: '**short** vi' },
      keyPoints: [
        { en: '`one` en', vi: '`one` vi' },
        { en: 'two en', vi: 'two vi' },
      ],
      detail: { en: '**detail** en', vi: '**detail** vi' },
    })
  })

  it('A2 does not mutate the entry', () => {
    const entry = makeEntry()
    toFdeQaItem(entry)
    expect(entry).toEqual(makeEntry())
  })

  it('S1 returns snippet without prefix when language matches', () => {
    expect(toFdeStudySnippet(makeHit('en'), 'q', 'en')).toEqual(S)
  })

  it('S2 adds EN prefix when viewing vi and match is en', () => {
    expect(toFdeStudySnippet(makeHit('en'), 'q', 'vi')).toEqual({ ...S, prefix: 'EN: ' })
  })

  it('S3 adds VI prefix when viewing en and match is vi', () => {
    expect(toFdeStudySnippet(makeHit('vi'), 'q', 'en')).toEqual({ ...S, prefix: 'VI: ' })
  })

  it('S4 returns snippet without prefix in both mode', () => {
    expect(toFdeStudySnippet(makeHit('vi'), 'q', 'both')).toEqual(S)
  })

  it('S5 returns undefined for empty query', () => {
    expect(toFdeStudySnippet(makeHit('en'), '', 'en')).toBeUndefined()
  })

  it('S6 returns undefined when score is zero', () => {
    expect(toFdeStudySnippet({ ...makeHit('en'), score: 0 }, 'q', 'en')).toBeUndefined()
  })

  it('S7 maps a real search hit to snippet with cross-language prefix', () => {
    const entry = makeEntry()
    entry.detail = { ...entry.detail, vi: 'zebra only here' }
    const hit = searchFde(buildFdeIndex([entry]), 'zebra')[0]
    expect(toFdeStudySnippet(hit, 'zebra', 'en')).toEqual({
      text: 'zebra only here',
      term: 'zebra',
      prefix: 'VI: ',
    })
  })
})
