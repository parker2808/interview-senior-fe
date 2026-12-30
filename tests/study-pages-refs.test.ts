import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { issueEditToken } from '../server/utils/editAuth'
import { issueInterviewToken } from '../server/utils/interviewAuth'
import { readContentJsonOptional } from '../server/utils/contentStore'

// All content is fictional.
vi.mock('../server/utils/contentStore', () => ({
  readContentJsonOptional: vi.fn(async (rel: string) => {
    if (rel === 'study-topics/boom.json') throw new Error('zz-sentinel')
    return STORE[rel] ?? null
  }),
}))

const L = { en: 'e', vi: 'v' }
const section = (id: string) => ({
  id, title: L, priority: 'P0', summary: L, explanation: L,
  keyPoints: [L], codeExamples: [], commonMistakes: [], selfCheck: [],
})
const pack = (slug: string, sharedTopicRefs: string[], status = 'published') => ({
  schemaVersion: 1, slug, title: L, description: L, topicTags: [L], addedDate: '2024-01-01', order: 1, status,
  sections: [section('jd-summary'), section('own')],
  knowledgeBaseRefs: [{ slug: 'kb-doc', sectionId: 'kb-heading', summary: L }],
  sharedTopicRefs, interviewQuestions: [], questionsToAsk: [], checklist: [], sources: [],
})

const { sharedTopicRefs: _, ...bare } = pack('bare', [])
const PACKS = [
  pack('two', ['zulu', 'alfa']),
  pack('none', []),
  bare,
  pack('hidden', ['zulu'], 'draft'),
  pack('no-topic', ['zulu', 'nope']),
  pack('other-id', ['renamed']),
  pack('bank-id', ['q-101']),
  pack('path-ref', ['../qna/questions']),
  pack('bad-ref', ['Bad_Topic']),
  pack('broken', ['boom']),
  pack('tail-ref', ['zulu/../alfa']),
  pack('dot-ref', ['zulu.alfa']),
  pack('slash-ref', ['zulu/alfa']),
  pack('case-ref', ['Zulu']),
  pack('line-ref', ['zulu\n']),
]
const INDEX = 'study-packs/index.json'
const packPath = (slug: string) => `study-packs/${slug}/pack.json`
const topicPath = (id: string) => `study-topics/${id}.json`
const STORE: Record<string, unknown> = {
  [INDEX]: PACKS.map(({ slug, title, description, topicTags, order, status }) =>
    ({ slug, title, description, topicTags, order, status })),
  ...Object.fromEntries(PACKS.map((p) => [packPath(p.slug), p])),
  ...Object.fromEntries(['zulu', 'alfa', 'Bad_Topic', '../qna/questions', 'zulu/../alfa', 'zulu.alfa', 'zulu/alfa',
    'Zulu', 'zulu\n'].map((id) => [topicPath(id), section(id)])),
  [topicPath('renamed')]: section('something-else'),
  'qna/questions.json': { questions: [{ ...section('q-101') }] },
}

type Ev = { slug: string, cookie?: string, editCookie?: string, headers: Record<string, string> }

let handler: (event: Ev) => Promise<unknown>
let hdrs: Record<string, string>
let sent: { code: number, message?: string }

const ev = (slug: string, over: Partial<Ev> = {}): Ev => ({ slug, headers: {}, ...over })
const itk = () => issueInterviewToken().token
const withCookie = (slug: string) => ev(slug, { cookie: itk() })
const withBearer = (slug: string, token = itk(), over: Partial<Ev> = {}) =>
  ev(slug, { headers: { authorization: `Bearer ${token}` }, ...over })

/** One request: the header, the sent status, the body and every content read. */
async function answers(event: Ev, status: number, message: string | undefined, body: unknown, reads: string[]) {
  vi.mocked(readContentJsonOptional).mockClear()
  hdrs = {}
  sent = { code: 200 }
  const got = await handler(event)
  expect(hdrs).toEqual({ 'Cache-Control': 'private, no-store' })
  expect([sent.code, sent.message]).toEqual([status, message])
  expect(got).toStrictEqual(body)
  expect(vi.mocked(readContentJsonOptional).mock.calls.map((c) => c[0])).toEqual(reads)
}

const failure = (statusCode: number, statusMessage: string, code?: string) =>
  ({ statusCode, statusMessage, ...(code ? { data: { code } } : {}) })

const resolved = {
  ...pack('two', ['zulu', 'alfa']),
  sections: [section('jd-summary'), section('own'), section('zulu'), section('alfa')],
}
const twoReads = [INDEX, packPath('two'), topicPath('zulu'), topicPath('alfa')]

const KEYS = ['INTERVIEW_PASSCODE', 'EDIT_PASSCODE', 'EDIT_TOKEN_SECRET', 'INTERVIEW_TOKEN_SECRET']
const saved: Record<string, string | undefined> = {}

beforeAll(async () => {
  vi.stubGlobal('defineEventHandler', (h: unknown) => h)
  vi.stubGlobal('setHeader', (_: unknown, name: string, value: string) => { hdrs[name] = value })
  vi.stubGlobal('setResponseStatus', (_: unknown, code: number, message?: string) => { sent = { code, message } })
  vi.stubGlobal('getRouterParam', (e: Ev) => e.slug)
  vi.stubGlobal('getCookie', (e: Ev, name: string) =>
    ({ sf_interview_session: e.cookie, sf_edit_session: e.editCookie })[name])
  vi.stubGlobal('getHeader', (e: Ev, name: string) => e.headers[name.toLowerCase()] ?? e.headers[name])
  handler = (await import('../server/api/study-pages/[slug].get')).default as typeof handler
})

beforeEach(() => {
  for (const k of KEYS) saved[k] = process.env[k]
  Object.assign(process.env, {
    INTERVIEW_PASSCODE: '111111', EDIT_PASSCODE: '222222', EDIT_TOKEN_SECRET: 'edit-secret-fixture',
  })
  delete process.env.INTERVIEW_TOKEN_SECRET
})

afterEach(() => {
  for (const k of KEYS) {
    if (saved[k] === undefined) delete process.env[k]
    else process.env[k] = saved[k]
  }
})

describe('study pack references', () => {
  it.each([
    ['R1 appends shared topics in ref order for a cookie', () => withCookie('two'), resolved, twoReads],
    ['R2 appends shared topics for a Bearer token', () => withBearer('two'), resolved, twoReads],
    ['R3 returns a pack with no shared topic as it is', () => withCookie('none'),
      pack('none', []), [INDEX, packPath('none')]],
    ['R5 returns a pack with no ref field as it is', () => withCookie('bare'), bare, [INDEX, packPath('bare')]],
  ])('%s', async (_name, event, body, reads) => {
    await answers(event(), 200, undefined, body, reads)
  })

  it('R4 leaves the stored pack unchanged', async () => {
    await answers(withCookie('two'), 200, undefined, resolved, twoReads)
    expect(STORE[packPath('two')]).toStrictEqual(pack('two', ['zulu', 'alfa']))
  })

  const ERR_401 = failure(401, 'Unauthorized', 'SESSION_EXPIRED')
  it.each([
    ['G1 no session', () => ev('two'), ERR_401, []],
    ['G2 bad Bearer beside a good cookie', () => withBearer('two', 'x.y', { cookie: itk() }), ERR_401, []],
    ['G3 edit token', () => withBearer('two', issueEditToken().token), ERR_401, []],
    ['G4 draft pack', () => withCookie('hidden'), failure(404, 'Study page not found'), [INDEX]],
    ['G5 unknown pack', () => withCookie('nowhere'), failure(404, 'Study page not found'), [INDEX]],
  ])('%s reads no shared topic', async (_name, event, body, reads) => {
    await answers(event(), body.statusCode, body.statusMessage, body, reads)
  })

  it('G6 reads nothing without a configured passcode', async () => {
    const event = withCookie('two')
    delete process.env.INTERVIEW_PASSCODE
    delete process.env.EDIT_PASSCODE
    const body = failure(503, 'Passcode is not configured', 'PASSCODE_NOT_CONFIGURED')
    await answers(event, 503, body.statusMessage, body, [])
  })

  it.each([
    ['B1 a missing topic', 'no-topic', ['zulu', 'nope']],
    ['B2 a topic stored under another id', 'other-id', ['renamed']],
    ['B3 a Q&A bank id', 'bank-id', ['q-101']],
    ['B4 a path as a ref', 'path-ref', []],
    ['B5 a malformed ref', 'bad-ref', []],
    ['B6 a topic read that throws', 'broken', ['boom']],
    ['B7 a slug followed by a path', 'tail-ref', []],
    ['B8 a ref with a dot', 'dot-ref', []],
    ['B9 a ref with a slash', 'slash-ref', []],
    ['B10 an upper-case ref', 'case-ref', []],
    ['B11 a ref with a line break', 'line-ref', []],
  ])('%s is unavailable', async (_name, slug, topics) => {
    const body = failure(500, 'Study page unavailable')
    const reads = [INDEX, packPath(slug), ...topics.map(topicPath)]
    await answers(withCookie(slug), 500, body.statusMessage, body, reads)
  })
})
