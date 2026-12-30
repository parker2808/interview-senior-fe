import { createHmac, randomBytes } from 'node:crypto'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { StudyPackIndex } from '@/modules/study-pages/types/entities/study-pack.type'
import { issueEditToken } from '../server/utils/editAuth'
import { INTERVIEW_TOKEN_TTL_MS, issueInterviewToken } from '../server/utils/interviewAuth'
import { readContentJsonOptional } from '../server/utils/contentStore'

const L = { en: 'e', vi: 'v' }
const pack = (slug: string, status: 'draft' | 'published', fileSlug = slug) => ({
  schemaVersion: 1 as const, slug: fileSlug, title: { en: 'zz-sentinel', vi: 'zz-sentinel' }, description: L, topicTags: [L],
  addedDate: '2024-01-01', order: 1, status, sections: [{ id: 'jd-summary', title: L, priority: 'P0' as const, summary: L, explanation: L, keyPoints: [L], codeExamples: [], commonMistakes: [], selfCheck: [] }],
  knowledgeBaseRefs: [], sharedTopicRefs: [], interviewQuestions: [], questionsToAsk: [], checklist: [], sources: [],
})
const row = (slug: string, status: 'draft' | 'published') => ({ slug, title: L, description: L, topicTags: [L], order: 1, status })
const INDEX = [
  row('alpha', 'published'), row('draft-one', 'draft'),
  { ...row('odd-status', 'published'), status: 'archived' } as StudyPackIndex[number],
  row('Bad_Slug', 'published'), row('no-file', 'published'), row('stale-draft', 'published'), row('wrong-slug', 'published'), row('broken', 'published'),
]
const STORE: Record<string, unknown> = {
  'study-packs/index.json': INDEX, 'study-packs/alpha/pack.json': pack('alpha', 'published'),
  'study-packs/draft-one/pack.json': pack('draft-one', 'published'), 'study-packs/odd-status/pack.json': pack('odd-status', 'published'),
  'study-packs/Bad_Slug/pack.json': pack('Bad_Slug', 'published'), 'study-packs/stale-draft/pack.json': pack('stale-draft', 'draft'),
  'study-packs/wrong-slug/pack.json': pack('wrong-slug', 'published', 'other'), 'study-packs/orphan/pack.json': pack('orphan', 'published'),
}
const NF = { statusCode: 404, statusMessage: 'Study page not found' }
const EK = ['INTERVIEW_PASSCODE', 'EDIT_PASSCODE', 'EDIT_TOKEN_SECRET', 'INTERVIEW_TOKEN_SECRET'] as const
const saved: Record<string, string | undefined> = {}
vi.mock('../server/utils/contentStore', () => ({
  readContentJsonOptional: vi.fn(async (rel: string) => {
    if (rel === 'study-packs/broken/pack.json') throw new Error('zz-sentinel')
    return Object.prototype.hasOwnProperty.call(STORE, rel) ? STORE[rel] : null
  }),
}))
type Ev = { slug?: string; cookie?: string; editCookie?: string; headers: Record<string, string> }
let handler: (event: Ev) => Promise<unknown>, hdrs: Record<string, string>
const ev = (o: Partial<Ev> = {}): Ev => ({ headers: {}, ...o })
const itk = () => issueInterviewToken().token
const envOn = () => { process.env.INTERVIEW_PASSCODE = '111111'; process.env.EDIT_PASSCODE = '222222'; process.env.EDIT_TOKEN_SECRET = 'edit-secret-fixture'; delete process.env.INTERVIEW_TOKEN_SECRET }
const badTok = (secret: string) => {
  const now = Date.now()
  const body = Buffer.from(JSON.stringify({ scope: 'interview', iat: now, exp: now + INTERVIEW_TOKEN_TTL_MS, nonce: randomBytes(8).toString('hex') })).toString('base64url')
  return `${body}.${createHmac('sha256', secret).update(body).digest('base64url')}`
}
async function hit(event: Ev) {
  vi.mocked(readContentJsonOptional).mockClear()
  hdrs = {}
  const body = await handler(event)
  expect(hdrs).toEqual({ 'Cache-Control': 'private, no-store' })
  if ((body as { statusCode?: number }).statusCode && (body as { statusCode: number }).statusCode !== 200) expect(JSON.stringify(body)).not.toContain('zz-sentinel')
  return { body, reads: vi.mocked(readContentJsonOptional).mock.calls.length }
}
const auth = (slug: string) => hit({ ...ev({ cookie: itk() }), slug })

beforeAll(async () => {
  vi.stubGlobal('defineEventHandler', (h: unknown) => h)
  vi.stubGlobal('setHeader', (_: unknown, n: string, v: string) => { hdrs[n] = v })
  vi.stubGlobal('setResponseStatus', () => {})
  vi.stubGlobal('getRouterParam', (e: Ev) => e.slug)
  vi.stubGlobal('getCookie', (e: Ev, n: string) => (n === 'sf_interview_session' ? e.cookie : n === 'sf_edit_session' ? e.editCookie : undefined))
  vi.stubGlobal('getHeader', (e: Ev, n: string) => e.headers[n.toLowerCase()] ?? e.headers[n])
  handler = (await import('../server/api/study-pages/[slug].get')).default as typeof handler
})
beforeEach(() => { for (const k of EK) saved[k] = process.env[k]; envOn(); STORE['study-packs/index.json'] = INDEX; STORE['study-packs/broken/pack.json'] = pack('broken', 'published') })
afterEach(() => { for (const k of EK) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k] } })

describe('study pack detail API', () => {
  it('P1', async () => { const t = itk(); delete process.env.INTERVIEW_PASSCODE; delete process.env.EDIT_PASSCODE; const r = await hit({ ...ev({ cookie: t }), slug: 'alpha' }); expect(r.reads).toBe(0); expect(r.body).toMatchObject({ statusCode: 503, data: { code: 'PASSCODE_NOT_CONFIGURED' } }) })
  it.each([['12345'], ['abcdef']])('P2 %s', async (bad) => { process.env.INTERVIEW_PASSCODE = bad; const r = await auth('alpha'); expect(r.reads).toBe(0); expect(r.body).toMatchObject({ statusCode: 503, data: { code: 'PASSCODE_NOT_CONFIGURED' } }) })
  it('P3', async () => { delete process.env.INTERVIEW_PASSCODE; delete process.env.EDIT_PASSCODE; const r = await hit(ev({ slug: 'alpha' })); expect(r.reads).toBe(0); expect(r.body).toMatchObject({ statusCode: 503, data: { code: 'PASSCODE_NOT_CONFIGURED' } }) })
  it('P4', async () => { delete process.env.INTERVIEW_PASSCODE; const r = await auth('alpha'); expect(r.reads).toBeGreaterThan(0); expect(r.body).toStrictEqual(STORE['study-packs/alpha/pack.json']) })
  it('S1', async () => { const r = await hit(ev({ slug: 'alpha' })); expect(r.reads).toBe(0); expect(r.body).toMatchObject({ statusCode: 401, data: { code: 'SESSION_EXPIRED' } }) })
  it('S2', async () => { const r = await hit({ ...ev({ slug: 'alpha' }), headers: { authorization: 'Bearer x.y' } }); expect(r.reads).toBe(0); expect(r.body).toMatchObject({ statusCode: 401, data: { code: 'SESSION_EXPIRED' } }) })
  it('S3', async () => { const r = await hit({ ...ev({ cookie: `${itk().slice(0, -1)}x` }), slug: 'alpha' }); expect(r.reads).toBe(0); expect(r.body).toMatchObject({ statusCode: 401, data: { code: 'SESSION_EXPIRED' } }) })
  it('S4', async () => { const r = await hit({ ...ev({ cookie: issueInterviewToken(Date.now() - INTERVIEW_TOKEN_TTL_MS - 1000).token }), slug: 'alpha' }); expect(r.reads).toBe(0); expect(r.body).toMatchObject({ statusCode: 401, data: { code: 'SESSION_EXPIRED' } }) })
  it('S5', async () => { const r = await hit({ ...ev({ cookie: badTok('other-secret-fixture-value') }), slug: 'alpha' }); expect(r.reads).toBe(0); expect(r.body).toMatchObject({ statusCode: 401, data: { code: 'SESSION_EXPIRED' } }) })
  it.each([['editCookie'], ['header'], ['bearer'], ['interviewCookie']] as const)('S6 %s', async (mode) => {
    const t = issueEditToken().token
    const e = mode === 'bearer' ? ev({ slug: 'alpha', headers: { authorization: `Bearer ${t}` } }) : mode === 'header' ? ev({ slug: 'alpha', headers: { 'x-edit-token': t } }) : mode === 'editCookie' ? ev({ slug: 'alpha', editCookie: t }) : ev({ slug: 'alpha', cookie: t })
    const r = await hit(e); expect(r.reads).toBe(0); expect(r.body).toMatchObject({ statusCode: 401, data: { code: 'SESSION_EXPIRED' } })
  })
  it('S7', async () => { const r = await hit({ ...ev({ cookie: itk() }), headers: { authorization: 'Bearer x.y' }, slug: 'alpha' }); expect(r.body).toMatchObject({ statusCode: 401, data: { code: 'SESSION_EXPIRED' } }) })
  it('S8', async () => {
    const rs = await Promise.all(['alpha', 'draft-one', 'nope', 'Bad_Slug', '../x', ''].map((slug) => hit(ev({ slug }))))
    rs.forEach((r) => expect(r.reads).toBe(0)); rs.forEach((r) => expect(r.body).toEqual(rs[0].body))
  })
  it('V1', async () => { expect((await auth('alpha')).body).toStrictEqual(STORE['study-packs/alpha/pack.json']) })
  it('V2', async () => { const t = itk(); expect((await hit({ ...ev(), headers: { authorization: `Bearer ${t}` }, slug: 'alpha' })).body).toStrictEqual(STORE['study-packs/alpha/pack.json']) })
  it.each(['nope', 'draft-one', 'odd-status', 'orphan'])('N1 %s', async (slug) => { const r = await auth(slug); expect(r.body).toStrictEqual(NF); expect(r.reads).toBe(1) })
  it.each(['Bad_Slug', '../alpha', 'alpha/', '%2e%2e', 'a--b', '-a', 'ALPHA', ''])('N2 %s', async (slug) => { const r = await auth(slug); expect(r.body).toStrictEqual(NF); expect(r.reads).toBe(0) })
  it.each(['no-file', 'stale-draft', 'wrong-slug'])('N3 %s', async (slug) => { expect((await auth(slug)).body).toStrictEqual(NF) })
  it('N4', async () => {
    STORE['study-packs/index.json'] = null as unknown as typeof INDEX
    expect((await auth('alpha')).body).toStrictEqual(NF)
    STORE['study-packs/index.json'] = {} as unknown as typeof INDEX
    expect((await auth('alpha')).body).toStrictEqual(NF)
  })
  it('N5', async () => {
    expect((await auth('broken')).body).toStrictEqual({ statusCode: 500, statusMessage: 'Study page unavailable' })
    vi.mocked(readContentJsonOptional).mockImplementationOnce(async (rel) => { if (rel === 'study-packs/index.json') throw new Error('zz-sentinel'); return STORE[rel] ?? null })
    const r = await auth('alpha'); expect(r.body).toStrictEqual({ statusCode: 500, statusMessage: 'Study page unavailable' }); expect(JSON.stringify(r.body)).not.toContain('zz-sentinel')
  })
})