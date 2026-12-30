import { createHmac, randomBytes } from 'node:crypto'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { StudyPackIndex } from '@/modules/study-pages/types/entities/study-pack.type'
import { issueEditToken } from '../server/utils/editAuth'
import { INTERVIEW_TOKEN_TTL_MS, issueInterviewToken } from '../server/utils/interviewAuth'
import { readContentJsonOptional } from '../server/utils/contentStore'

const L = { en: 'e', vi: 'v' }

const pack = (slug: string, status: 'draft' | 'published', fileSlug = slug) => ({
  schemaVersion: 1 as const,
  slug: fileSlug,
  title: { en: 'zz-sentinel', vi: 'zz-sentinel' },
  description: L,
  topicTags: [L],
  addedDate: '2024-01-01',
  order: 1,
  status,
  sections: [
    {
      id: 'jd-summary',
      title: L,
      priority: 'P0' as const,
      summary: L,
      explanation: L,
      keyPoints: [L],
      codeExamples: [],
      commonMistakes: [],
      selfCheck: [],
    },
  ],
  knowledgeBaseRefs: [],
  sharedTopicRefs: [],
  interviewQuestions: [],
  questionsToAsk: [],
  checklist: [],
  sources: [],
})

const row = (slug: string, status: 'draft' | 'published') => ({
  slug,
  title: L,
  description: L,
  topicTags: [L],
  order: 1,
  status,
})

const INDEX = [
  row('alpha', 'published'),
  row('draft-one', 'draft'),
  { ...row('odd-status', 'published'), status: 'archived' } as StudyPackIndex[number],
  row('Bad_Slug', 'published'),
  row('no-file', 'published'),
  row('stale-draft', 'published'),
  row('wrong-slug', 'published'),
  row('broken', 'published'),
]

const STORE: Record<string, unknown> = {
  'study-packs/index.json': INDEX,
  'study-packs/alpha/pack.json': pack('alpha', 'published'),
  'study-packs/draft-one/pack.json': pack('draft-one', 'published'),
  'study-packs/odd-status/pack.json': pack('odd-status', 'published'),
  'study-packs/Bad_Slug/pack.json': pack('Bad_Slug', 'published'),
  'study-packs/stale-draft/pack.json': pack('stale-draft', 'draft'),
  'study-packs/wrong-slug/pack.json': pack('wrong-slug', 'published', 'other'),
  'study-packs/orphan/pack.json': pack('orphan', 'published'),
}

const ERR_401 = {
  statusCode: 401,
  statusMessage: 'Unauthorized',
  data: { code: 'SESSION_EXPIRED' },
}

const ERR_503 = {
  statusCode: 503,
  statusMessage: 'Passcode is not configured',
  data: { code: 'PASSCODE_NOT_CONFIGURED' },
}

const ERR_404 = { statusCode: 404, statusMessage: 'Study page not found' }

const ERR_500 = { statusCode: 500, statusMessage: 'Study page unavailable' }

const EK = [
  'INTERVIEW_PASSCODE',
  'EDIT_PASSCODE',
  'EDIT_TOKEN_SECRET',
  'INTERVIEW_TOKEN_SECRET',
] as const

const saved: Record<string, string | undefined> = {}

vi.mock('../server/utils/contentStore', () => ({
  readContentJsonOptional: vi.fn(async (rel: string) => {
    if (rel === 'study-packs/broken/pack.json') {
      throw new Error('zz-sentinel')
    }
    if (Object.prototype.hasOwnProperty.call(STORE, rel)) {
      return STORE[rel]
    }
    return null
  }),
}))

type Ev = {
  slug?: string
  cookie?: string
  editCookie?: string
  headers: Record<string, string>
}

let handler: (event: Ev) => Promise<unknown>
let hdrs: Record<string, string>
let responseStatus: { code: number; message?: string }

const ev = (over: Partial<Ev> = {}): Ev => ({ headers: {}, ...over })

const itk = () => issueInterviewToken().token

const envOn = () => {
  process.env.INTERVIEW_PASSCODE = '111111'
  process.env.EDIT_PASSCODE = '222222'
  process.env.EDIT_TOKEN_SECRET = 'edit-secret-fixture'
  delete process.env.INTERVIEW_TOKEN_SECRET
}

const badTok = (secret: string) => {
  const now = Date.now()
  const payload = {
    scope: 'interview',
    iat: now,
    exp: now + INTERVIEW_TOKEN_TTL_MS,
    nonce: randomBytes(8).toString('hex'),
  }
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const sig = createHmac('sha256', secret).update(body).digest('base64url')
  return `${body}.${sig}`
}

async function call(event: Ev) {
  vi.mocked(readContentJsonOptional).mockClear()
  hdrs = {}
  responseStatus = { code: 200 }
  const body = await handler(event)
  expect(hdrs).toEqual({ 'Cache-Control': 'private, no-store' })
  const reads = vi.mocked(readContentJsonOptional).mock.calls.length
  const readPaths = vi.mocked(readContentJsonOptional).mock.calls.map((c) => c[0])
  if (
    (body as { statusCode?: number }).statusCode
    && (body as { statusCode: number }).statusCode !== 200
  ) {
    expect(JSON.stringify(body)).not.toContain('zz-sentinel')
  }
  return { body, reads, readPaths, status: responseStatus.code, message: responseStatus.message }
}

const authed = (slug: string) => call({ ...ev({ cookie: itk() }), slug })

beforeAll(async () => {
  vi.stubGlobal('defineEventHandler', (h: unknown) => h)
  vi.stubGlobal('setHeader', (_: unknown, name: string, value: string) => {
    hdrs[name] = value
  })
  vi.stubGlobal('setResponseStatus', (_: unknown, code: number, message?: string) => {
    responseStatus = { code, message }
  })
  vi.stubGlobal('getRouterParam', (e: Ev) => e.slug)
  vi.stubGlobal('getCookie', (e: Ev, name: string) => {
    if (name === 'sf_interview_session') {
      return e.cookie
    }
    if (name === 'sf_edit_session') {
      return e.editCookie
    }
    return undefined
  })
  vi.stubGlobal('getHeader', (e: Ev, name: string) => {
    return e.headers[name.toLowerCase()] ?? e.headers[name]
  })
  handler = (await import('../server/api/study-pages/[slug].get')).default as typeof handler
})

beforeEach(() => {
  for (const k of EK) {
    saved[k] = process.env[k]
  }
  envOn()
  STORE['study-packs/index.json'] = INDEX
  STORE['study-packs/broken/pack.json'] = pack('broken', 'published')
})

afterEach(() => {
  for (const k of EK) {
    if (saved[k] === undefined) {
      delete process.env[k]
    } else {
      process.env[k] = saved[k]
    }
  }
})

describe('study pack detail API', () => {
  it('P1 rejects after passcodes cleared despite valid token', async () => {
    const token = itk()
    delete process.env.INTERVIEW_PASSCODE
    delete process.env.EDIT_PASSCODE
    const result = await call({ ...ev({ cookie: token }), slug: 'alpha' })
    expect(result.reads).toBe(0)
    expect(result.status).toBe(503)
    expect(result.message).toBe('Passcode is not configured')
    expect(result.body).toStrictEqual(ERR_503)
  })

  it.each([['12345'], ['abcdef']])(
    'P2 rejects invalid INTERVIEW_PASSCODE %s',
    async (bad) => {
      process.env.INTERVIEW_PASSCODE = bad
      const result = await authed('alpha')
      expect(result.reads).toBe(0)
      expect(result.status).toBe(503)
      expect(result.body).toStrictEqual(ERR_503)
    },
  )

  it('P3 rejects when passcodes unset and no token', async () => {
    delete process.env.INTERVIEW_PASSCODE
    delete process.env.EDIT_PASSCODE
    const result = await call(ev({ slug: 'alpha' }))
    expect(result.reads).toBe(0)
    expect(result.status).toBe(503)
    expect(result.body).toStrictEqual(ERR_503)
  })

  it('P4 accepts EDIT_PASSCODE fallback with valid token', async () => {
    delete process.env.INTERVIEW_PASSCODE
    const result = await authed('alpha')
    expect(result.reads).toBeGreaterThan(0)
    expect(result.status).toBe(200)
    expect(result.body).toStrictEqual(STORE['study-packs/alpha/pack.json'])
  })

  it('S1 rejects missing session', async () => {
    const result = await call(ev({ slug: 'alpha' }))
    expect(result.reads).toBe(0)
    expect(result.status).toBe(401)
    expect(result.body).toStrictEqual(ERR_401)
  })

  it('S2 rejects bad Bearer token', async () => {
    const result = await call({
      ...ev({ slug: 'alpha' }),
      headers: { authorization: 'Bearer x.y' },
    })
    expect(result.reads).toBe(0)
    expect(result.status).toBe(401)
    expect(result.body).toStrictEqual(ERR_401)
  })

  it('S3 rejects tampered interview cookie', async () => {
    const token = `${itk().slice(0, -1)}x`
    const result = await call({ ...ev({ cookie: token }), slug: 'alpha' })
    expect(result.reads).toBe(0)
    expect(result.status).toBe(401)
    expect(result.body).toStrictEqual(ERR_401)
  })

  it('S4 rejects expired interview token', async () => {
    const token = issueInterviewToken(Date.now() - INTERVIEW_TOKEN_TTL_MS - 1000).token
    const result = await call({ ...ev({ cookie: token }), slug: 'alpha' })
    expect(result.reads).toBe(0)
    expect(result.status).toBe(401)
    expect(result.body).toStrictEqual(ERR_401)
  })

  it('S5 rejects token signed with foreign secret', async () => {
    const token = badTok('other-secret-fixture-value')
    const result = await call({ ...ev({ cookie: token }), slug: 'alpha' })
    expect(result.reads).toBe(0)
    expect(result.status).toBe(401)
    expect(result.body).toStrictEqual(ERR_401)
  })

  it.each([
    ['editCookie', 'editCookie'],
    ['header', 'header'],
    ['bearer', 'bearer'],
    ['interviewCookie', 'interviewCookie'],
  ] as const)('S6 rejects edit token via %s', async (_label, mode) => {
    const token = issueEditToken().token
    let event: Ev
    if (mode === 'bearer') {
      event = ev({ slug: 'alpha', headers: { authorization: `Bearer ${token}` } })
    } else if (mode === 'header') {
      event = ev({ slug: 'alpha', headers: { 'x-edit-token': token } })
    } else if (mode === 'editCookie') {
      event = ev({ slug: 'alpha', editCookie: token })
    } else {
      event = ev({ slug: 'alpha', cookie: token })
    }
    const result = await call(event)
    expect(result.reads).toBe(0)
    expect(result.status).toBe(401)
    expect(result.body).toStrictEqual(ERR_401)
  })

  it('S7 prefers Bearer over interview cookie when Bearer invalid', async () => {
    const result = await call({
      ...ev({ cookie: itk() }),
      headers: { authorization: 'Bearer x.y' },
      slug: 'alpha',
    })
    expect(result.status).toBe(401)
    expect(result.body).toStrictEqual(ERR_401)
  })

  it('S8 matches session error per slug without content reads', async () => {
    const slugs = ['alpha', 'draft-one', 'nope', 'Bad_Slug', '../x', '']
    let expected: typeof ERR_401 | undefined
    for (const slug of slugs) {
      const result = await call(ev({ slug }))
      expect(result.reads).toBe(0)
      expect(result.status).toBe(401)
      expect(result.body).toStrictEqual(ERR_401)
      if (expected === undefined) {
        expected = result.body as typeof ERR_401
      } else {
        expect(result.body).toStrictEqual(expected)
      }
    }
  })

  it('V1 returns published pack for valid cookie', async () => {
    const result = await authed('alpha')
    expect(result.status).toBe(200)
    expect(result.body).toStrictEqual(STORE['study-packs/alpha/pack.json'])
  })

  it('V2 returns published pack for valid Bearer', async () => {
    const token = itk()
    const result = await call({
      ...ev(),
      headers: { authorization: `Bearer ${token}` },
      slug: 'alpha',
    })
    expect(result.status).toBe(200)
    expect(result.body).toStrictEqual(STORE['study-packs/alpha/pack.json'])
  })

  it.each(['nope', 'draft-one', 'odd-status', 'orphan'])(
    'N1 returns not found for %s after index read',
    async (slug) => {
      const result = await authed(slug)
      expect(result.status).toBe(404)
      expect(result.body).toStrictEqual(ERR_404)
      expect(result.reads).toBe(1)
      expect(result.readPaths).toEqual(['study-packs/index.json'])
    },
  )

  it.each(['Bad_Slug', '../alpha', 'alpha/', '%2e%2e', 'a--b', '-a', 'ALPHA', ''])(
    'N2 rejects malformed slug %s before any read',
    async (slug) => {
      const result = await authed(slug)
      expect(result.status).toBe(404)
      expect(result.body).toStrictEqual(ERR_404)
      expect(result.reads).toBe(0)
    },
  )

  it.each(['no-file', 'stale-draft', 'wrong-slug'])(
    'N3 returns not found for %s',
    async (slug) => {
      const result = await authed(slug)
      expect(result.status).toBe(404)
      expect(result.body).toStrictEqual(ERR_404)
    },
  )

  it('N4 returns not found when index missing or invalid', async () => {
    STORE['study-packs/index.json'] = null as unknown as typeof INDEX
    let result = await authed('alpha')
    expect(result.status).toBe(404)
    expect(result.body).toStrictEqual(ERR_404)
    STORE['study-packs/index.json'] = {} as unknown as typeof INDEX
    result = await authed('alpha')
    expect(result.status).toBe(404)
    expect(result.body).toStrictEqual(ERR_404)
  })

  it('N5 returns unavailable when pack or index read throws', async () => {
    let result = await authed('broken')
    expect(result.status).toBe(500)
    expect(result.body).toStrictEqual(ERR_500)
    vi.mocked(readContentJsonOptional).mockImplementationOnce(async (rel) => {
      if (rel === 'study-packs/index.json') {
        throw new Error('zz-sentinel')
      }
      return STORE[rel] ?? null
    })
    result = await authed('alpha')
    expect(result.status).toBe(500)
    expect(result.body).toStrictEqual(ERR_500)
    expect(JSON.stringify(result.body)).not.toContain('zz-sentinel')
  })
})