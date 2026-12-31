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

describe('study pack view wiring', () => {
  const template = () => readFileSync('src/modules/study-pages/views/StudyPackView.vue', 'utf8').split('<template>\n')[1]!

  it('renders the role summary with its anchor before the lessons', () => {
    expect(template()).toContain('<StudyJdSummary v-if="content.summary" id="jd-summary"')
    expect(template().indexOf('<StudyJdSummary')).toBeLessThan(template().indexOf('<StudyCollapsibleSection'))
    expect(template().indexOf('<StudyJdSummary')).toBeLessThan(template().indexOf('<StudySection '))
  })

  it('draws each lesson with StudySection inside the collapsible section', () => {
    expect(template()).toMatch(/<StudyCollapsibleSection\n\s+v-for[\s\S]*<StudySection :section="section" \/>\n\s+<\/StudyCollapsibleSection>/)
  })

  it('binds lesson text as markup only through the safe renderer, with no second section heading', () => {
    const lesson = readFileSync('src/modules/study-pages/components/StudySection/StudySection.vue', 'utf8')
    expect(lesson.match(/v-html\s*=\s*"[^"]*"/g)).toEqual(['v-html="renderFdeDetail(block.text)"'])
    expect(lesson).not.toMatch(/BlockRenderer|marked|innerHTML|<h[12][\s>]/)
    // Body colour and size, sizes of headings written in pack text, and the frame of a code block.
    const frame = ['rounded-[10px]', 'border ', 'border-line', 'bg-[var(--code-bg)]', 'p-3', 'text-[13px]', 'leading-[1.6]', 'text-[var(--code-fg)]', 'scroll-mt-16']
    for (const rule of frame) expect(lesson).toContain(`[&_pre]:${rule}`)
    // A long word wraps and cannot widen the column.
    expect(lesson).toContain('min-w-0 break-words text-base leading-relaxed text-ink ')
    expect(lesson).toContain('print:[&_pre]:bg-transparent print:[&_pre]:text-ink')
    // Paper cannot scroll, so a long line wraps there.
    expect(lesson).toContain('print:[&_pre]:whitespace-pre-wrap print:[&_pre]:break-words ')
    // A diagram takes the same look as a code block.
    expect(lesson).toContain('<div v-if="block.diagrams.length" :class="CODE_CLASS" ')
    expect(lesson).toContain('tabindex="0" class="max-w-full overflow-x-auto">{{ diagram }}</pre>')
    // Lists written in pack text, and the lists of points and mistakes, keep their marks and indent.
    expect(lesson).toContain(' [&_ul]:list-disc [&_ul]:pl-[22px] [&_ol]:list-decimal [&_ol]:pl-[22px] ')
    for (const rule of ['[&_h1]:text-base', '[&_h2]:text-base', '[&_h3]:text-base', '[&_h4]:text-base', '[&_:is(h1,h2,h3,h4,h5,h6)]:font-bold']) {
      expect(lesson).toContain(rule)
    }
  })

  it.each([['KeyPoints', 'keyPoints'], ['CommonMistakes', 'commonMistakes']])('draws %s in the same markdown look and only through the safe renderer', (name, field) => {
    const lesson = readFileSync('src/modules/study-pages/components/StudySection/StudySection.vue', 'utf8')
    expect(lesson).toContain(`<div :class="MARKDOWN_CLASS"><${name} :items="section.${field}" /></div>`)
    const list = readFileSync(`src/modules/study-pages/components/${name}/${name}.vue`, 'utf8')
    expect(list).toContain("import { renderFdeDetail } from '@/modules/study-pages/utils/study-markdown.util'")
    expect(list.match(/v-html\s*=\s*"[^"]*"/g)).toEqual(['v-html="renderFdeDetail(item)"'])
    // Two parts of one point, such as a sentence and a code block, keep a gap.
    expect(list).toContain('class="[&>*+*]:mt-2"')
    // No frame and no heading of its own: StudySection gives both the heading and the look.
    expect(list).not.toMatch(/BlockRenderer|marked|innerHTML|<h[1-6][\s>]|border|bg-|rounded|shadow|ring-|outline/)
  })

  it('draws each interview question with the shared card, which binds markup only through the safe renderers', () => {
    expect(template().indexOf('<InterviewQuestion')).toBeGreaterThan(template().indexOf('<StudySection '))
    expect(template()).toContain('short-format="markdown"')
    expect(template()).not.toMatch(/v-html|innerHTML|snippet/)
    const card = readFileSync('src/modules/study-pages/components/InterviewQuestion/InterviewQuestion.vue', 'utf8')
    expect(card).toContain('min-h-11')
    expect(card.match(/v-html\s*=\s*"[^"(]*/g)).toEqual(['v-html="highlightSnippet', 'v-html="renderFdeDetail', 'v-html="renderFdeDetail', 'v-html="renderFdeDetail'])
  })

  it('draws a code example in a box that scrolls sideways', () => {
    expect(readFileSync('src/modules/study-pages/components/CodeExample/CodeExample.vue', 'utf8')).toContain('overflow-x-auto')
  })
})
