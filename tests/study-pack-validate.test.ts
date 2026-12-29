import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { assertSupportedSchema, validateStudyPack } from '../scripts/lib/study-pack-validate.mjs'
import { findStaleKnowledgeBaseRefs } from '../scripts/lib/study-pack-validate.mjs'
import { findStudyPackSetErrors, validateStudyTopic } from '../scripts/lib/study-pack-validate.mjs'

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

describe('knowledge-base refs', () => {
  const alpha = (sectionId: string) => ({ slug: 'kb-alpha', sectionId })

  function kbDocsTree(): Record<string, unknown>[] {
    const P = (en: string, vi: string) => ({ type: 'paragraph', text: { en: 't', vi: 't' }, id: { en, vi } })
    const H = (level: number, en: string, vi: string) => ({ type: 'heading', level, text: { en: 't', vi: 't' }, id: { en, vi } })
    return [
      { slug: 'kb-alpha', sections: [{ id: { en: 'intro', vi: 'mo-dau' }, blocks: [P('x', 'y')] }, { id: { en: 'part-one', vi: 'phan-mot' }, blocks: [H(2, 'part-one', 'phan-mot'), H(3, 'detail-one', 'chi-tiet-mot'), P('not-a-heading', 'khong-phai-tieu-de')] }] },
      { slug: 'kb-beta', sections: [{ blocks: [H(2, 'part-two', 'phan-hai')] }] },
      { slug: 'kb-alpha', sections: [{ blocks: [H(2, 'part-three', 'phan-ba')] }] },
    ]
  }

  type KbCase = [string, Record<string, unknown> | null, unknown[] | undefined, string[]]
  const kbCases: KbCase[] = [
    ['K1', { knowledgeBaseRefs: [alpha('part-one'), alpha('detail-one'), { slug: 'kb-beta', sectionId: 'part-two' }, alpha('part-three')] }, kbDocsTree(), []],
    ['K2', { knowledgeBaseRefs: [{ slug: 'kb-gone', sectionId: 'part-one' }] }, kbDocsTree(), ['$.knowledgeBaseRefs[0].slug: unknown knowledge-base doc']],
    ['K3', { knowledgeBaseRefs: [alpha('gone')] }, kbDocsTree(), ['$.knowledgeBaseRefs[0].sectionId: unknown knowledge-base heading']],
    ['K4', { knowledgeBaseRefs: [alpha('phan-mot')] }, kbDocsTree(), ['$.knowledgeBaseRefs[0].sectionId: unknown knowledge-base heading']],
    ['K5', { knowledgeBaseRefs: [alpha('intro')] }, kbDocsTree(), ['$.knowledgeBaseRefs[0].sectionId: unknown knowledge-base heading']],
    ['K6', { knowledgeBaseRefs: [alpha('not-a-heading')] }, kbDocsTree(), ['$.knowledgeBaseRefs[0].sectionId: unknown knowledge-base heading']],
    ['K7', { knowledgeBaseRefs: [alpha('part-two')] }, kbDocsTree(), ['$.knowledgeBaseRefs[0].sectionId: unknown knowledge-base heading']],
    ['K8', { knowledgeBaseRefs: [{ slug: 'constructor', sectionId: 'part-one' }] }, kbDocsTree(), ['$.knowledgeBaseRefs[0].slug: unknown knowledge-base doc']],
    ['K9', { knowledgeBaseRefs: [alpha('part-one'), alpha('gone'), { slug: 'kb-gone', sectionId: 'part-one' }] }, kbDocsTree(), ['$.knowledgeBaseRefs[1].sectionId: unknown knowledge-base heading', '$.knowledgeBaseRefs[2].slug: unknown knowledge-base doc']],
  ]

  it.each(kbCases)('%s', (_id, pack, docs, expected) => {
    expect(findStaleKnowledgeBaseRefs(pack, docs)).toEqual(expected)
  })

  it.each([
    ['null', null],
    ['empty object', {}],
    ['knowledgeBaseRefs string', { knowledgeBaseRefs: 'x' }],
    ['non-string slug', { knowledgeBaseRefs: [null, { slug: 5, sectionId: 'part-one' }, { slug: 'kb-alpha' }] }],
  ] as const)('K10 %s', (_label, pack) => {
    expect(findStaleKnowledgeBaseRefs(pack, kbDocsTree())).toEqual([])
  })

  it('K11 omits docs', () => {
    expect(findStaleKnowledgeBaseRefs({ knowledgeBaseRefs: [alpha('part-one')] })).toEqual(['$.knowledgeBaseRefs[0].slug: unknown knowledge-base doc'])
  })

  it('K12 malformed tree', () => {
    const docs = [null, { slug: 'kb-alpha', sections: [null, { blocks: [null, { type: 'heading' }] }] }, { slug: 'kb-alpha', sections: 5 }]
    expect(findStaleKnowledgeBaseRefs({ knowledgeBaseRefs: [alpha('part-one')] }, docs)).toEqual(['$.knowledgeBaseRefs[0].sectionId: unknown knowledge-base heading'])
  })
})

describe('published pack rules', () => {
  const J = ['$.sections: published pack needs jd-summary as the first section']
  const R = ['$.slug: reserved study pack slug']

  function published(): Record<string, unknown> {
    const p = validPack()
    p.status = 'published'
    ;(p.sections as Record<string, unknown>[])[0]!.id = 'jd-summary'
    return p
  }

  const jdSummarySection = () => structuredClone((published().sections as Record<string, unknown>[])[0]!)
  const K = ['$.sections[0].keyPoints: published pack needs a key point']
  const A = ['$.sections: expected array']

  it.each([
    ['J1', () => published(), []],
    ['J2', () => { const p = published(); (p.sections as Record<string, unknown>[])[0]!.id = 'sec-one'; return p }, J],
    ['J3', () => { const p = published(); const jd = jdSummarySection(); (p.sections as Record<string, unknown>[])[0]!.id = 'sec-one'; p.sections = [(p.sections as Record<string, unknown>[])[0]!, jd]; return p }, J],
    ['J4', () => { const p = published(); p.sections = []; return p }, J],
    ['J5', () => { const p = published(); (p.sections as Record<string, unknown>[])[0]!.keyPoints = []; return p }, K],
    ['J6', () => validPack(), []],
    ['J7', () => { const p = validPack(); (p.sections as Record<string, unknown>[])[0]!.id = 'jd-summary'; (p.sections as Record<string, unknown>[])[0]!.keyPoints = []; return p }, []],
    ['J8', () => { const p = published(); p.sections = {}; return p }, A],
  ] as const)('%s', (_id, input, expected) => {
    expect(validateStudyPack(input())).toEqual(expected)
  })

  it.each([
    ['R1', () => { const p = validPack(); p.slug = 'fde'; return p }, R],
    ['R2', () => { const p = published(); p.slug = 'fde'; return p }, R],
    ['R3', () => { const p = validPack(); p.slug = 'fde-notes'; return p }, []],
    ['R4', () => { const p = published(); p.slug = 'fde-notes'; return p }, []],
    ['R5', () => { const p = validPack(); p.slug = 'my-fde'; return p }, []],
  ] as const)('%s', (_id, input, expected) => {
    expect(validateStudyPack(input())).toEqual(expected)
  })
})

describe('published pack learning content', () => {
  const E = ['$.sections: published pack needs learning content beyond jd-summary']

  function bare(): Record<string, unknown> {
    const p = validPack()
    p.status = 'published'
    ;(p.sections as Record<string, unknown>[])[0]!.id = 'jd-summary'
    p.knowledgeBaseRefs = []
    p.sharedTopicRefs = []
    return p
  }

  const s = () => structuredClone((bare().sections as Record<string, unknown>[])[0]!)

  it.each([
    ['B1', (p: Record<string, unknown>) => p, E],
    ['B2', (p: Record<string, unknown>) => { const sec = s(); p.sections = [sec, { ...structuredClone(sec), id: 'sec-two' }]; return p }, []],
    ['B3', (p: Record<string, unknown>) => { p.sharedTopicRefs = ['topic-one']; return p }, []],
    ['B4', (p: Record<string, unknown>) => { p.knowledgeBaseRefs = [{ slug: 'kb-one', sectionId: 'sec-a' }]; return p }, []],
    ['B5', (p: Record<string, unknown>) => { p.status = 'draft'; return p }, []],
    ['B6', (p: Record<string, unknown>) => { p.status = 'live'; return p }, ['$.status: invalid value']],
    ['B7', (p: Record<string, unknown>) => { p.knowledgeBaseRefs = [null, []]; p.sharedTopicRefs = [5]; return p }, ['$.knowledgeBaseRefs[0]: expected object', '$.knowledgeBaseRefs[1]: expected object', '$.sharedTopicRefs[0]: expected string', '$.sections: published pack needs learning content beyond jd-summary']],
    ['B8', (p: Record<string, unknown>) => { const sec = s(); p.sections = [sec, { ...structuredClone(sec), id: 5 }]; return p }, ['$.sections[1].id: expected string', '$.sections: published pack needs learning content beyond jd-summary']],
    ['B9', (p: Record<string, unknown>) => { p.sections = []; return p }, ['$.sections: published pack needs jd-summary as the first section', '$.sections: published pack needs learning content beyond jd-summary']],
    ['B10', (p: Record<string, unknown>) => { p.sections = {}; return p }, ['$.sections: expected array']],
    ['B11', (p: Record<string, unknown>) => { const sec = s(); p.sections = [sec, structuredClone(sec)]; return p }, ['$.sections: published pack needs learning content beyond jd-summary', '$.sections[1].id: duplicate id']],
    ['B12', (p: Record<string, unknown>) => { p.sharedTopicRefs = 'topic-one'; p.knowledgeBaseRefs = {}; return p }, ['$.knowledgeBaseRefs: expected array', '$.sharedTopicRefs: expected array', '$.sections: published pack needs learning content beyond jd-summary']],
    ['B13', (p: Record<string, unknown>) => { const sec = s(); p.sections = [sec, null]; return p }, ['$.sections[1]: expected object', '$.sections: published pack needs learning content beyond jd-summary']],
  ] as const)('%s', (_id, mutate, expected) => {
    expect(validateStudyPack(mutate(bare()))).toEqual(expected)
  })
})

describe('duplicate study pack ids', () => {
  const sec = () => structuredClone((validPack().sections as Record<string, unknown>[])[0]!)

  it.each([
    ['D1', (p: Record<string, unknown>) => { const s = sec(); p.sections = [s, structuredClone(s)]; return p }, ['$.sections[1].id: duplicate id']],
    ['D2', (p: Record<string, unknown>) => { const a = sec(); p.sections = [{ ...structuredClone(a), id: 'aa' }, { ...structuredClone(a), id: 'bb' }, { ...structuredClone(a), id: 'aa' }]; return p }, ['$.sections[2].id: duplicate id']],
    ['D3', (p: Record<string, unknown>) => { p.checklist = [{ id: 'chk-one', text: L() }, { id: 'chk-one', text: L() }]; return p }, ['$.checklist[1].id: duplicate id']],
    ['D4', (p: Record<string, unknown>) => { p.sharedTopicRefs = ['topic-one', 'topic-one']; return p }, ['$.sharedTopicRefs[1]: duplicate id']],
    ['D5', (p: Record<string, unknown>) => { p.sharedTopicRefs = ['sec-one']; return p }, ['$.sharedTopicRefs[0]: duplicate id']],
    ['D6', (p: Record<string, unknown>) => { p.checklist = [{ id: 'sec-one', text: L() }]; return p }, []],
    ['D7', (p: Record<string, unknown>) => { p.sections = [null, null]; p.checklist = 'x'; return p }, ['$.sections[0]: expected object', '$.sections[1]: expected object', '$.checklist: expected array']],
    ['D8', (p: Record<string, unknown>) => { const s = sec(); p.sections = [{ ...structuredClone(s), id: 'constructor' }]; return p }, []],
  ] as const)('%s', (_id, mutate, expected) => {
    expect(validateStudyPack(mutate(validPack()))).toEqual(expected)
  })
})

function loadDraftFixture(): Record<string, unknown> {
  return JSON.parse(readFileSync(new URL('./fixtures/study-packs/draft/pack.json', import.meta.url), 'utf8'))
}

function loadTopicFixture(): Record<string, unknown> {
  return JSON.parse(readFileSync(new URL('./fixtures/study-packs/study-topics/topic.json', import.meta.url), 'utf8'))
}

function setDocs(): Record<string, unknown>[] {
  const H = (en: string, vi: string) => ({ type: 'heading', level: 2, text: { en: 't', vi: 't' }, id: { en, vi } })
  const P = (en: string, vi: string) => ({ type: 'paragraph', text: { en: 't', vi: 't' }, id: { en, vi } })
  return [
    { slug: 'kb-alpha', sections: [{ blocks: [H('part-one', 'phan-mot'), P('not-a-heading', 'khong-phai-tieu-de')] }] },
    { slug: 'kb-alpha', sections: [{ blocks: [H('part-three', 'phan-ba')] }] },
  ]
}

describe('study pack set fixtures', () => {
  it('F-D', () => {
    const draft = loadDraftFixture()
    const topic = loadTopicFixture()
    const validShape = loadValidShapeFixture()
    expect(validateStudyPack(draft)).toEqual([])
    expect(validateStudyTopic(topic)).toEqual([])
    expect(findStaleKnowledgeBaseRefs(draft, setDocs())).toEqual([])
    expect(findStudyPackSetErrors(draft, { packs: [draft, validShape], topics: [topic], docs: setDocs() })).toEqual([])
  })
})

describe('validateStudyTopic', () => {
  const topic = () => structuredClone(loadTopicFixture())

  it.each([
    ['T1', (t: Record<string, unknown>) => t, []],
    ['T2', (t: Record<string, unknown>) => ({ ...t, public: 1 }), ['$.public: unknown field']],
    ['T3', (t: Record<string, unknown>) => { delete t.keyPoints; return t }, ['$.keyPoints: missing required field']],
    ['T4', (t: Record<string, unknown>) => { delete (t.title as Record<string, string>).vi; return t }, ['$.title.vi: missing required field']],
    ['T5', (_t: Record<string, unknown>) => null, ['$: expected object']],
  ] as const)('%s', (_id, input, expected) => {
    expect(validateStudyTopic(typeof input === 'function' ? input(topic()) : input)).toEqual(expected)
  })
})

describe('findStudyPackSetErrors', () => {
  const UT = '$.sharedTopicRefs[0]: unknown shared topic'
  const UP = '$.relatedPages[0]: unknown study page'
  const SL = '$.sources[0].url: stale internal link'
  const NP = '$.relatedPages[0]: unpublished study page'

  function basePack(): Record<string, unknown> {
    return { slug: 'pack-a', status: 'draft', sharedTopicRefs: ['topic-alpha'], relatedPages: ['pack-b'], sources: [{ url: '/docs/en/kb-alpha#part-one' }] }
  }

  function baseContext(pack: Record<string, unknown>) {
    return { packs: [pack, { slug: 'pack-b', status: 'draft' }], topics: [{ id: 'topic-alpha' }], docs: setDocs() }
  }

  type SetCase = [string, (pack: Record<string, unknown>, ctx: ReturnType<typeof baseContext>) => { pack: Record<string, unknown>, ctx: ReturnType<typeof baseContext> }, string[]]
  const setCases: SetCase[] = [
    ['X1', (p, c) => ({ pack: p, ctx: c }), []],
    ['X2', (p, c) => { p.sharedTopicRefs = ['topic-gone']; return { pack: p, ctx: c } }, [UT]],
    ['X3', (p, c) => { c.topics = [{ id: 'topic-alpha' }, { id: 'topic-alpha' }]; return { pack: p, ctx: c } }, ['$.sharedTopicRefs[0]: duplicate shared topic']],
    ['X4', (p, c) => { p.relatedPages = ['pack-gone']; return { pack: p, ctx: c } }, [UP]],
    ['X5', (p, c) => { p.status = 'published'; return { pack: p, ctx: c } }, [NP]],
    ['X6', (p, c) => { p.status = 'published'; c.packs = [p, { slug: 'pack-b', status: 'published' }]; return { pack: p, ctx: c } }, []],
    ['X7', (p, c) => { c.packs = [p, { slug: 'pack-b', status: 'draft' }, { slug: 'pack-a' }]; return { pack: p, ctx: c } }, ['$.slug: duplicate study pack slug']],
    ['X8', (p, c) => { (p.sources as Record<string, string>[])[0]!.url = '/docs/en/kb-gone'; return { pack: p, ctx: c } }, [SL]],
    ['X9a', (p, c) => { (p.sources as Record<string, string>[])[0]!.url = '/docs/fr/kb-alpha'; return { pack: p, ctx: c } }, [SL]],
    ['X9b', (p, c) => { (p.sources as Record<string, string>[])[0]!.url = '/docs/en/kb-alpha/'; return { pack: p, ctx: c } }, [SL]],
    ['X9c', (p, c) => { (p.sources as Record<string, string>[])[0]!.url = '/docs/kb-alpha'; return { pack: p, ctx: c } }, [SL]],
    ['X10', (p, c) => { (p.sources as Record<string, string>[])[0]!.url = '/docs/en/kb-alpha#phan-mot'; return { pack: p, ctx: c } }, [SL]],
    ['X11', (p, c) => { (p.sources as Record<string, string>[])[0]!.url = '/docs/vi/kb-alpha#phan-mot'; return { pack: p, ctx: c } }, []],
    ['X12a', (p, c) => { (p.sources as Record<string, string>[])[0]!.url = '/docs/en/kb-alpha'; return { pack: p, ctx: c } }, []],
    ['X12b', (p, c) => { (p.sources as Record<string, string>[])[0]!.url = '/docs/en/kb-alpha#part-three'; return { pack: p, ctx: c } }, []],
    ['X12c', (p, c) => { (p.sources as Record<string, string>[])[0]!.url = '/docs/en/kb-alpha?x=1#part-one'; return { pack: p, ctx: c } }, []],
    ['X13', (p, c) => { (p.sources as Record<string, string>[])[0]!.url = '/docs/en/kb-alpha#not-a-heading'; return { pack: p, ctx: c } }, [SL]],
    ['X14a', (p, c) => { (p.sources as Record<string, string>[])[0]!.url = 'https://example.com/docs/en/kb-gone'; return { pack: p, ctx: c } }, []],
    ['X14b', (p, c) => { (p.sources as Record<string, string>[])[0]!.url = '/page/x.html'; return { pack: p, ctx: c } }, []],
    ['X18', (p, c) => { p.relatedPages = ['pack-gone', 'pack-b', 'pack-lost']; return { pack: p, ctx: c } }, ['$.relatedPages[0]: unknown study page', '$.relatedPages[2]: unknown study page']],
    ['X19', (_p, _c) => ({ pack: {}, ctx: { packs: [{}, {}], topics: [{ id: 'topic-alpha' }], docs: setDocs() } }), []],
    ['X20', (p, c) => { p.status = 'live'; return { pack: p, ctx: c } }, []],
    ['X21', (p, c) => { p.status = 'published'; c.packs = [p, { slug: 'pack-b', status: 'live' }]; return { pack: p, ctx: c } }, [NP]],
  ]

  it.each(setCases)('%s', (_id, mutate, expected) => {
    const pack = basePack()
    const ctx = baseContext(pack)
    const { pack: finalPack, ctx: finalCtx } = mutate(pack, ctx)
    expect(findStudyPackSetErrors(finalPack, finalCtx)).toEqual(expected)
  })

  it('X15', () => {
    expect(findStudyPackSetErrors(basePack())).toEqual([UT, UP, SL])
  })

  it.each([
    ['X16 null pack', null],
    ['X16 empty object', {}],
    ['X16 string lists', { sharedTopicRefs: 'x', relatedPages: 'x', sources: 'x' }],
    ['X16 bad list items', { sharedTopicRefs: [null, 5], relatedPages: [null, 5], sources: [null, { url: 5 }] }],
  ] as const)('%s', (_id, pack) => {
    expect(findStudyPackSetErrors(pack, baseContext(basePack()))).toEqual([])
  })

  it('X17', () => {
    const ctx = {
      packs: [null],
      topics: [null],
      docs: [null, { slug: 'kb-alpha', sections: [null, { blocks: [null, { type: 'heading' }] }] }, { slug: 'kb-alpha', sections: 5 }],
    }
    expect(findStudyPackSetErrors(basePack(), ctx)).toEqual([UT, UP, SL])
  })
})
