import { describe, expect, it } from 'vitest'
import schema from '../schema/study-pack.schema.json'
import type { StudyPack } from '@/modules/study-pages/types/entities/study-pack.type'
import {
  buildStudyToc,
  STUDY_CLOSING_IDS,
} from '@/modules/study-pages/utils/study-toc-model.util'

const TITLES = {
  interviewQuestions: 'Questions',
  questionsToAsk: 'Ask them',
  checklist: 'Checklist',
  sources: 'Sources',
}

const section = (id: string) => ({ id, title: { en: `${id} en`, vi: `${id} vi` } })

// Own sections first, then shared topics in ref order, as the detail API returns them.
const IDS = ['jd-summary', 'own-two', 'zulu-topic', 'alfa-topic']

function pack(fields: Record<string, unknown> = {}): StudyPack {
  return {
    sections: IDS.map(section),
    interviewQuestions: [{}],
    questionsToAsk: [{}],
    checklist: [{}],
    sources: [{}],
    ...fields,
  } as unknown as StudyPack
}

const NO_CLOSING = { interviewQuestions: [], questionsToAsk: [], checklist: [], sources: [] }

const sections = (lang: 'en' | 'vi', ids = IDS) =>
  ids.map((id) => [id, `${id} ${lang}`] as const)

const CLOSING = [
  ['closing_interview_questions', 'Questions'],
  ['closing_questions_to_ask', 'Ask them'],
  ['closing_checklist', 'Checklist'],
  ['closing_sources', 'Sources'],
] as const

type Case = {
  name: string
  fields?: Record<string, unknown>
  locale?: string
  currentId: string
  rows: ReadonlyArray<readonly [string, string]>
  current: string[]
}

const only = (block: string, row: number): Case => ({
  name: `lists only ${block} when the other closing lists are empty`,
  fields: { ...NO_CLOSING, [block]: [{}] },
  currentId: '',
  rows: [...sections('en'), CLOSING[row]!],
  current: [],
})

const CASES: Case[] = [
  {
    name: 'lists sections in pack order, then the four closing blocks',
    currentId: 'own-two',
    rows: [...sections('en'), ...CLOSING],
    current: ['own-two'],
  },
  {
    name: 'picks the Vietnamese section titles',
    locale: 'vi',
    currentId: 'jd-summary',
    rows: [...sections('vi'), ...CLOSING],
    current: ['jd-summary'],
  },
  {
    name: 'marks a closing block as current',
    currentId: 'closing_checklist',
    rows: [...sections('en'), ...CLOSING],
    current: ['closing_checklist'],
  },
  {
    name: 'marks nothing when no item has the current id',
    currentId: 'gone',
    rows: [...sections('en'), ...CLOSING],
    current: [],
  },
  {
    name: 'leaves out every empty closing list',
    fields: NO_CLOSING,
    currentId: '',
    rows: sections('en'),
    current: [],
  },
  {
    name: 'treats a missing closing list as empty',
    fields: {
      interviewQuestions: undefined,
      questionsToAsk: undefined,
      checklist: undefined,
      sources: undefined,
    },
    currentId: '',
    rows: sections('en'),
    current: [],
  },
  only('interviewQuestions', 0),
  only('questionsToAsk', 1),
  only('checklist', 2),
  only('sources', 3),
  {
    name: 'keeps sections named like closing blocks apart from them',
    fields: { sections: ['sources', 'closing-sources'].map(section) },
    currentId: 'sources',
    rows: [...sections('en', ['sources', 'closing-sources']), ...CLOSING],
    current: ['sources'],
  },
]

describe('buildStudyToc', () => {
  it.each(CASES)('$name', ({ fields, locale = 'en', currentId, rows, current }) => {
    expect(buildStudyToc(pack(fields), locale, TITLES, currentId)).toStrictEqual(
      rows.map(([id, title]) => ({ id, title, current: current.includes(id) })),
    )
  })

  it('leaves the pack as it was', () => {
    const input = pack()
    buildStudyToc(input, 'en', TITLES, 'own-two')
    expect(input).toStrictEqual(pack())
  })

  it.each(Object.values(STUDY_CLOSING_IDS))('%s cannot be a section or topic id', (id) => {
    expect(id).toContain('_')
    expect(id).not.toMatch(new RegExp(schema.$defs.slug.pattern, 'u'))
  })
})
