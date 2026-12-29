import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { assertSupportedSchema, validateStudyPack } from '../scripts/lib/study-pack-validate.mjs'

const L = (en = 'e', vi = 'v') => ({ en, vi })
const LL = () => [L()]

function validPack(): Record<string, unknown> {
  return {
    schemaVersion: 1, slug: 'pack-one', title: L(), description: L(), topicTags: LL(),
    addedDate: '2024-06-01', order: 1, status: 'draft',
    sections: [{
      id: 'sec-one', title: L(), priority: 'P0', summary: L(), explanation: L(), keyPoints: LL(),
      codeExamples: [{ lang: 'ts', code: L() }], tables: [{ headers: LL(), rows: [LL()] }],
      diagrams: LL(), commonMistakes: LL(), selfCheck: [{ question: L(), answer: L() }],
    }],
    knowledgeBaseRefs: [{ slug: 'kb-one', sectionId: 'sec-a', summary: L() }],
    sharedTopicRefs: ['topic-one'], relatedPages: ['page-one'],
    interviewQuestions: [{ question: L(), shortAnswer: L(), detailedAnswer: L() }],
    questionsToAsk: LL(), checklist: [{ id: 'chk-one', text: L() }],
    sources: [{ title: L(), url: 'https://example.com/a' }],
  }
}

type PackCase = [string, (p: Record<string, unknown>) => unknown, string[]]
const packCases: PackCase[] = [
  ['V1', (p) => p, []],
  ['V2', (p) => { const x = structuredClone(p); delete x.relatedPages; const s = (x.sections as Record<string, unknown>[])[0]!; delete s.tables; delete s.diagrams; delete (x.knowledgeBaseRefs as Record<string, unknown>[])[0]!.summary; return x }, []],
  ['U1', (p) => ({ ...p, public: 1 }), ['$.public: unknown field']],
  ['U2', (p) => { const x = structuredClone(p); (x.sections as Record<string, unknown>[])[0]!.selfCheck = [{ question: L(), answer: L(), hint: 'x' }]; return x }, ['$.sections[0].selfCheck[0].hint: unknown field']],
  ['U3', (p) => ({ ...p, constructor: 1 }), ['$.constructor: unknown field']],
  ['U4', (p) => ({ ...p, title: JSON.parse('{"en":"a","vi":"b","__proto__":1}') }), ['$.title.__proto__: unknown field']],
  ['L1', (p) => { const x = structuredClone(p); delete (x.title as Record<string, string>).vi; return x }, ['$.title.vi: missing required field']],
  ['L2', (p) => { const x = structuredClone(p); const c = ((x.sections as Record<string, unknown>[])[0]!.codeExamples as Record<string, unknown>[])[0]!.code as Record<string, string>; delete c.en; return x }, ['$.sections[0].codeExamples[0].code.en: missing required field']],
  ['L3', (p) => { const x = structuredClone(p); (x.title as Record<string, string>).en = '   '; return x }, ['$.title.en: empty string']],
  ['S1', (p) => ({ ...p, title: 'x' }), ['$.title: expected object']],
  ['S2', (p) => ({ ...p, sections: {} }), ['$.sections: expected array']],
  ['S3', (p) => ({ ...p, order: 1.5 }), ['$.order: expected integer']],
  ['S4', (p) => { const { status, ...rest } = p; return rest }, ['$.status: missing required field']],
  ['S5', (p) => ({ ...p, status: 'live' }), ['$.status: invalid value']],
  ['S6', (p) => ({ ...p, schemaVersion: 2 }), ['$.schemaVersion: invalid value']],
  ['S7', (p) => ({ ...p, slug: 'Bad Slug' }), ['$.slug: invalid value']],
  ['S8', (p) => { const x = structuredClone(p); ((x.sections as Record<string, unknown>[])[0]!.codeExamples as Record<string, unknown>[])[0]!.lang = 5; return x }, ['$.sections[0].codeExamples[0].lang: expected string']],
  ['E1-null', (_p) => null, ['$: expected object']],
  ['E1-arr', (_p) => [], ['$: expected object']],
]

describe('validateStudyPack', () => {
  it.each(packCases)('%s', (_id, input, expected) => {
    const pack = typeof input === 'function' ? input(validPack()) : input
    expect(validateStudyPack(pack)).toEqual(expected)
  })

  it('E2 combines L1 and U1 errors', () => {
    let p = validPack()
    delete (p.title as Record<string, string>).vi
    p = { ...p, public: 1 }
    expect(validateStudyPack(p).sort()).toEqual(['$.public: unknown field', '$.title.vi: missing required field'].sort())
  })

  const unsafe = ['javascript:alert(1)', 'data:text/html,x', 'http://example.com', '//example.com', 'docs/en/react', '/page/x.html', '/docs/../page', '/docs/%2e%2e/page', 'https:example.com', 'https://', 'HTTPS://example.com', ' https://example.com', 'https://exa\tmple.com', '/docs/a b', 'https://example.com\\a', 'javascript:/docs/a', '//example.com/docs/a', 'javascript://https://example.com', 'https://example.com/a\x01b', 'https://example.com/a\x7Fb', 'https://trusted.example@other.example', 'https://:x@other.example']
  const safe = ['https://example.com/a', '/docs/en/react#hooks', 'https://developer.mozilla.org/en-US/docs/Web', '/docs/en/react#useEffect', 'https://example.com/a_b']

  it.each(unsafe.map((url) => [url, ['$.sources[0].url: unsafe link']] as const))('unsafe %s', (url, expected) => {
    const p = validPack()
    ;(p.sources as Record<string, string>[])[0]!.url = url
    expect(validateStudyPack(p)).toEqual([...expected])
  })

  it.each(safe.map((url) => [url, []] as const))('safe %s', (url, expected) => {
    const p = validPack()
    ;(p.sources as Record<string, string>[])[0]!.url = url
    expect(validateStudyPack(p)).toEqual(expected)
  })

  const g1: unknown[] = [
    { type: 'array', minItems: 1 },
    { type: 'array', items: { type: 'string', maxLength: 1 } },
    { type: 'object', properties: {} },
    { type: 'number' },
    { type: 'object', additionalProperties: false, properties: { a: { type: 'string', format: 'uri' } } },
    { type: 'string', $defs: { a: { type: 'boolean' } } },
    { $ref: '#/$defs/a', minLength: 1 },
    { minLength: 1 },
    { type: 'object', additionalProperties: true, properties: {} },
    { type: 'string', additionalProperties: true },
    { type: 'array', items: false },
    { type: 'object', additionalProperties: false, properties: { a: true } },
  ]

  it.each(g1.map((s, i) => [i + 1, s]))('G1 schema %i', (_n, s) => {
    expect(() => assertSupportedSchema(s)).toThrow(/^unsupported schema/)
  })

  it('P1 imports in plain Node', () => {
    const code = `import { validateStudyPack } from './scripts/lib/study-pack-validate.mjs';process.stdout.write(JSON.stringify(validateStudyPack(null)))`
    const out = execFileSync(process.execPath, ['--input-type=module', '-e', code], { cwd: process.cwd(), encoding: 'utf8' })
    expect(out).toBe('["$: expected object"]')
  })
})

function loadValidShapeFixture(): Record<string, unknown> {
  return JSON.parse(
    readFileSync(new URL('./fixtures/study-packs/valid-shape/pack.json', import.meta.url), 'utf8'),
  )
}

describe('valid-shape fixture', () => {
  it('F-V', () => {
    expect(validateStudyPack(loadValidShapeFixture())).toEqual([])
  })

  it.each([
    ['F-L1', (p: Record<string, unknown>) => { delete (p.title as Record<string, string>).vi; return p }, ['$.title.vi: missing required field']],
    ['F-L2', (p: Record<string, unknown>) => { delete ((p.sections as Record<string, unknown>[])[0]!.explanation as Record<string, string>).en; return p }, ['$.sections[0].explanation.en: missing required field']],
    ['F-S1', (p: Record<string, unknown>) => { (p.sources as Record<string, string>[])[0]!.url = 'javascript:alert(1)'; return p }, ['$.sources[0].url: unsafe link']],
    ['F-S2', (p: Record<string, unknown>) => { (p.sources as Record<string, string>[])[1]!.url = 'http://example.com'; return p }, ['$.sources[1].url: unsafe link']],
    ['F-S3', (p: Record<string, unknown>) => { (p.sources as Record<string, string>[])[0]!.url = 'data:text/html,x'; return p }, ['$.sources[0].url: unsafe link']],
  ])('%s', (_id, mutate, expected) => {
    const pack = mutate(structuredClone(loadValidShapeFixture()))
    expect(validateStudyPack(pack)).toEqual(expected)
  })
})
