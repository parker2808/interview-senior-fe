import { createHmac, randomBytes } from 'node:crypto'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { issueEditToken } from '../server/utils/editAuth'
import { INTERVIEW_TOKEN_TTL_MS, issueInterviewToken } from '../server/utils/interviewAuth'
import { readContentJsonOptional } from '../server/utils/contentStore'

vi.mock('../server/utils/contentStore', () => ({
  readContentJsonOptional: vi.fn(async (rel: string) => {
    if (rel === 'study-packs/broken/pack.json') throw new Error('zz-sentinel')
    return STORE[rel] ?? null
  }),
}))

const L = { en: 'e', vi: 'v' }
const marked = { en: 'zz-sentinel', vi: 'zz-sentinel' }
const section = {
  id: 'jd-summary', title: L, priority: 'P0', summary: L, explanation: L,
  keyPoints: [L], codeExamples: [], commonMistakes: [], selfCheck: [],
}
const pack = (slug: string, status = 'published') => ({
  schemaVersion: 1, slug, title: marked, description: L, topicTags: [L], addedDate: '2024-01-01', order: 1,
  status, sections: [section], knowledgeBaseRefs: [], sharedTopicRefs: [], interviewQuestions: [],
  questionsToAsk: [], checklist: [], sources: [],
})
const row = (slug: string, status = 'published') =>
  ({ slug, title: L, description: L, topicTags: [L], order: 1, status })
const INDEX = [
  row('alpha'), row('draft-one', 'draft'), row('odd-status', 'archived'), row('Bad_Slug'),
  row('no-file'), row('stale-draft'), row('wrong-slug'), row('broken'),
]
const STORE: Record<string, unknown> = {
  'study-packs/alpha/pack.json': pack('alpha'),
  'study-packs/draft-one/pack.json': pack('draft-one'),
  'study-packs/odd-status/pack.json': pack('odd-status'),
  'study-packs/Bad_Slug/pack.json': pack('Bad_Slug'),
  'study-packs/stale-draft/pack.json': pack('stale-draft', 'draft'),
  'study-packs/wrong-slug/pack.json': pack('other'),
  'study-packs/orphan/pack.json': pack('orphan'),
}

const failure = (statusCode: number, statusMessage: string, code?: string) =>
  ({ statusCode, statusMessage, ...(code ? { data: { code } } : {}) })
const ERR_401 = failure(401, 'Unauthorized', 'SESSION_EXPIRED')
const ERR_503 = failure(503, 'Passcode is not configured', 'PASSCODE_NOT_CONFIGURED')
const ERR_404 = failure(404, 'Study page not found')
const ERR_500 = failure(500, 'Study page unavailable')

type Ev = { slug?: string, cookie?: string, editCookie?: string, headers: Record<string, string> }

let handler: (event: Ev) => Promise<unknown>
let hdrs: Record<string, string>
let sent: { code: number, message?: string }

const ev = (over: Partial<Ev> = {}): Ev => ({ slug: 'alpha', headers: {}, ...over })
const itk = () => issueInterviewToken().token
const bearer = (token: string, over: Partial<Ev> = {}) =>
  ev({ headers: { authorization: `Bearer ${token}` }, ...over })

async function call(event: Ev) {
  vi.mocked(readContentJsonOptional).mockClear()
  hdrs = {}
  sent = { code: 200 }
  const body = await handler(event)
  expect(hdrs).toEqual({ 'Cache-Control': 'private, no-store' })
  return { body, paths: vi.mocked(readContentJsonOptional).mock.calls.map((c) => c[0]), ...sent }
}
const authed = (slug: string) => call(ev({ slug, cookie: itk() }))

type Result = Awaited<ReturnType<typeof call>>
function refused(result: Result, error: ReturnType<typeof failure>, reads?: number) {
  expect([result.code, result.message]).toEqual([error.statusCode, error.statusMessage])
  expect(result.body).toStrictEqual(error)
  expect(JSON.stringify(result.body)).not.toContain('zz-sentinel')
  if (reads !== undefined) expect(result.paths).toHaveLength(reads)
}
function served(result: Result) {
  expect(result.code).toBe(200)
  expect(result.body).toStrictEqual(STORE['study-packs/alpha/pack.json'])
}

function foreignToken() {
  const now = Date.now()
  const claims = { scope: 'interview', iat: now, exp: now + INTERVIEW_TOKEN_TTL_MS }
  const body = Buffer.from(JSON.stringify({ ...claims, nonce: randomBytes(8).toString('hex') })).toString('base64url')
  return `${body}.${createHmac('sha256', 'other-secret-fixture').update(body).digest('base64url')}`
}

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
  STORE['study-packs/index.json'] = INDEX
})

afterEach(() => {
  for (const k of KEYS) {
    if (saved[k] === undefined) delete process.env[k]
    else process.env[k] = saved[k]
  }
})

describe('study pack detail API', () => {
  it('P1 refuses a valid token once the passcodes are cleared', async () => {
    const token = itk()
    delete process.env.INTERVIEW_PASSCODE
    delete process.env.EDIT_PASSCODE
    refused(await call(ev({ cookie: token })), ERR_503, 0)
  })

  it.each(['12345', 'abcdef'])('P2 refuses a passcode that is not six digits: %s', async (value) => {
    process.env.INTERVIEW_PASSCODE = value
    refused(await authed('alpha'), ERR_503, 0)
  })

  it('P3 answers 503 with no passcode and no token', async () => {
    delete process.env.INTERVIEW_PASSCODE
    delete process.env.EDIT_PASSCODE
    refused(await call(ev()), ERR_503, 0)
  })

  it('P4 falls back to EDIT_PASSCODE', async () => {
    delete process.env.INTERVIEW_PASSCODE
    served(await authed('alpha'))
  })

  it.each([
    ['S1 no session', () => ev()],
    ['S2 bad Bearer token', () => bearer('x.y')],
    ['S3 tampered cookie', () => ev({ cookie: `${itk().slice(0, -1)}x` })],
    ['S4 expired token', () => ev({ cookie: issueInterviewToken(Date.now() - INTERVIEW_TOKEN_TTL_MS - 1000).token })],
    ['S5 foreign secret', () => ev({ cookie: foreignToken() })],
    ['S6 edit token as edit cookie', () => ev({ editCookie: issueEditToken().token })],
    ['S6 edit token as x-edit-token', () => ev({ headers: { 'x-edit-token': issueEditToken().token } })],
    ['S6 edit token as Bearer', () => bearer(issueEditToken().token)],
    ['S6 edit token as interview cookie', () => ev({ cookie: issueEditToken().token })],
    ['S7 bad Bearer beside a good cookie', () => bearer('x.y', { cookie: itk() })],
  ])('%s is refused without a read', async (_name, event) => {
    refused(await call(event()), ERR_401, 0)
  })

  it('S8 gives the same session error for every slug without a read', async () => {
    for (const slug of ['alpha', 'draft-one', 'nope', 'Bad_Slug', '../x', '']) {
      refused(await call(ev({ slug })), ERR_401, 0)
    }
  })

  it('V1 returns the published pack for a cookie', async () => {
    served(await authed('alpha'))
  })

  it('V2 returns the published pack for a Bearer token', async () => {
    served(await call(bearer(itk())))
  })

  it.each(['nope', 'draft-one', 'odd-status', 'orphan'])('N1 %s is not found after the index read', async (slug) => {
    const result = await authed(slug)
    refused(result, ERR_404)
    expect(result.paths).toEqual(['study-packs/index.json'])
  })

  it.each(['Bad_Slug', '../alpha', 'alpha/', '%2e%2e', 'a--b', '-a', 'ALPHA', ''])(
    'N2 malformed slug %s is not found without a read',
    async (slug) => {
      refused(await authed(slug), ERR_404, 0)
    },
  )

  it.each(['no-file', 'stale-draft', 'wrong-slug'])('N3 %s is not found', async (slug) => {
    refused(await authed(slug), ERR_404)
  })

  it('N4 is not found when the index is missing or not a list', async () => {
    for (const index of [null, {}]) {
      STORE['study-packs/index.json'] = index
      refused(await authed('alpha'), ERR_404)
    }
  })

  it('N5 is unavailable when a pack or index read throws', async () => {
    refused(await authed('broken'), ERR_500)
    vi.mocked(readContentJsonOptional).mockImplementationOnce(async () => {
      throw new Error('zz-sentinel')
    })
    refused(await authed('alpha'), ERR_500)
  })
})
