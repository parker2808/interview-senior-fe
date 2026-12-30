import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { readContentJsonOptional } from '../server/utils/contentStore'
import { issueInterviewToken } from '../server/utils/interviewAuth'

vi.mock('../server/utils/contentStore', () => ({ readContentJsonOptional: vi.fn() }))

const text = (value: string) => ({ en: value, vi: value })
const menu = (slug: string, order: number) => ({
  slug,
  title: text(`${slug} title`),
  description: text(`${slug} description`),
  topicTags: [text(`${slug} tag`)],
  order,
})
const row = (slug: string, order: number, status = 'published') =>
  ({ ...menu(slug, order), status, sections: ['zz-sentinel'], note: 'zz-sentinel' })
const item = (slug: string, order: number) => ({ ...menu(slug, order), locked: true })

const INDEX = [
  row('beta', 1),
  row('zz-sentinel-draft', 2, 'draft'),
  row('zz-sentinel-archived', 3, 'archived'),
  null,
  row('alpha', 4),
]
const ITEMS = [item('beta', 1), item('alpha', 4)]
const UNREADABLE = { statusCode: 500, statusMessage: 'Study pages unavailable' }

type Ev = { cookie?: string, headers: Record<string, string> }
type Status = [number, string | undefined]
const OK: Status = [200, undefined]
const anonymous = (): Ev => ({ headers: {} })
const withCookie = (): Ev => ({ cookie: issueInterviewToken().token, headers: {} })
const withBearer = (token = issueInterviewToken().token): Ev =>
  ({ headers: { authorization: `Bearer ${token}` } })

let handler: (event: Ev) => Promise<unknown>
let headers: Record<string, string>
let sent: Status

// Every case checks the headers, the single index read, the sent status and the body.
async function answers(index: unknown, status: Status, body: unknown, event = anonymous()) {
  const read = vi.mocked(readContentJsonOptional)
  read.mockReset().mockImplementation(async () => {
    if (index instanceof Error) throw index
    return index
  })
  headers = {}
  sent = OK
  const result = await handler(event)
  expect(headers).toEqual({ 'Cache-Control': 'private, no-store' })
  expect(read.mock.calls).toEqual([['study-packs/index.json']])
  expect(sent).toEqual(status)
  expect(result).toStrictEqual(body)
  expect(JSON.stringify(result)).not.toContain('zz-sentinel')
}

beforeAll(async () => {
  vi.stubGlobal('defineEventHandler', (h: unknown) => h)
  vi.stubGlobal('setHeader', (_: unknown, name: string, value: string) => { headers[name] = value })
  vi.stubGlobal('setResponseStatus', (_: unknown, code: number, message?: string) => { sent = [code, message] })
  vi.stubGlobal('getCookie', (e: Ev) => e.cookie)
  vi.stubGlobal('getHeader', (e: Ev, name: string) => e.headers[name.toLowerCase()])
  handler = (await import('../server/api/study-pages/index.get')).default as typeof handler
})

beforeEach(() => {
  for (const name of ['INTERVIEW_PASSCODE', 'EDIT_PASSCODE', 'INTERVIEW_TOKEN_SECRET', 'EDIT_TOKEN_SECRET']) {
    vi.stubEnv(name, '')
  }
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('study pack list API', () => {
  it.each([
    ['L1 no passcode and no session', '', anonymous],
    ['L2 a passcode and no session', '111111', anonymous],
    ['L3 a passcode that is not six digits', '12345', anonymous],
    ['L4 a session cookie', '111111', withCookie],
    ['L5 a session Bearer token', '111111', withBearer],
    ['L6 a bad token', '111111', () => withBearer('x.y')],
  ])('%s gets the published menu items', async (_name, passcode, event) => {
    vi.stubEnv('INTERVIEW_PASSCODE', passcode)
    await answers(INDEX, OK, ITEMS, event())
  })

  it.each([
    ['missing', null],
    ['not a list', {}],
    ['empty', []],
  ])('E1 answers an empty list when the index is %s', async (_name, index) => {
    await answers(index, OK, [])
  })

  it('E2 is unavailable, with no cause, when the index read throws', async () => {
    await answers(new Error('zz-sentinel'), [500, 'Study pages unavailable'], UNREADABLE)
  })
})
