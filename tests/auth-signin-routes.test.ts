import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const PIN_INTERVIEW = '314159'
const PIN_EDIT = '271828'
const WRONG = ['100001', '100002', '100003', '100004', '100005'] as const
const IP_SHARED = '10.0.0.1'

type RouteLoader = () => Promise<{ default: (event: TestEvent) => Promise<unknown> }>

type TestEvent = {
  method: string
  body?: unknown
  out: Record<string, string>
  status?: number
  node: { req: { headers: Record<string, string> }; res: { setHeader: ReturnType<typeof vi.fn> } }
}

const store = new Map<string, unknown>()
let jar: Map<string, string>
let getSpy: number

function baseHeaders(extra: Record<string, string> = {}): Record<string, string> {
  return { 'sec-fetch-site': 'same-origin', 'x-real-ip': IP_SHARED, ...extra }
}

function makeEvent(method: string, body?: unknown, headers: Record<string, string> = baseHeaders()): TestEvent {
  return { method, body, out: {}, node: { req: { headers }, res: { setHeader: vi.fn() } } }
}

async function post(loader: RouteLoader, passcode: string, headers = baseHeaders()) {
  const handler = (await loader()).default
  const event = makeEvent('POST', { passcode }, headers)
  try {
    const result = await handler(event)
    return { status: event.status ?? 200, jar, result, event }
  } catch (err: unknown) {
    const error = err as { statusCode?: number }
    return { status: error.statusCode ?? 500, jar, error, event }
  }
}

beforeEach(() => {
  store.clear()
  jar = new Map()
  getSpy = 0
  vi.stubEnv('INTERVIEW_PASSCODE', PIN_INTERVIEW)
  vi.stubEnv('EDIT_PASSCODE', PIN_EDIT)
  vi.stubGlobal('createError', (input: { statusCode?: number; statusMessage: string; data?: unknown }) =>
    Object.assign(new Error(input.statusMessage), input),
  )
  vi.stubGlobal('useStorage', () => ({
    getItem: async (key: string) => {
      getSpy++
      return store.get(key)
    },
    setItem: async (key: string, value: unknown) => {
      store.set(key, value)
    },
  }))
  vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
  vi.stubGlobal('setResponseHeaders', (e: TestEvent, headers: Record<string, string>) => {
    Object.assign(e.out, headers)
  })
  vi.stubGlobal('setResponseStatus', (e: TestEvent, code: number) => {
    e.status = code
  })
  vi.stubGlobal('readBody', async (e: TestEvent) => e.body)
  vi.stubGlobal('setCookie', (_: unknown, name: string, value: string) => jar.set(name, value))
  vi.stubGlobal('getRequestProtocol', () => 'https')
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.resetModules()
})

const loadInterview = () => import('../server/api/auth/interview')
const loadEdit = () => import('../server/api/auth/edit')
const interviewCookie = 'sf_interview_session'
const editCookie = 'sf_edit_session'

async function fiveWrong(loader: RouteLoader) {
  for (const value of WRONG) {
    const r = await post(loader, value)
    expect(r.status).toBe(401)
  }
}

describe('interview sign-in route', () => {
  it('refuses a sixth POST with the configured passcode and sets no cookie', async () => {
    await fiveWrong(loadInterview)
    const r = await post(loadInterview, PIN_INTERVIEW)
    expect(r.status).toBe(429)
    expect(jar.has(interviewCookie)).toBe(false)
  })

  it('sets the session cookie when the passcode is accepted under the limit', async () => {
    const r = await post(loadInterview, PIN_INTERVIEW)
    expect(r.status).toBe(200)
    expect(jar.has(interviewCookie)).toBe(true)
  })
})

describe('edit sign-in route', () => {
  it('refuses a sixth POST with the configured passcode and sets no cookie', async () => {
    await fiveWrong(loadEdit)
    const r = await post(loadEdit, PIN_EDIT)
    expect(r.status).toBe(429)
    expect(jar.has(editCookie)).toBe(false)
  })

  it('sets the session cookie when the passcode is accepted under the limit', async () => {
    const r = await post(loadEdit, PIN_EDIT)
    expect(r.status).toBe(200)
    expect(jar.has(editCookie)).toBe(true)
  })
})

describe('shared sign-in routes', () => {
  it('uses one budget across interview and edit', async () => {
    for (const value of WRONG.slice(0, 3)) {
      expect((await post(loadInterview, value)).status).toBe(401)
    }
    for (const value of WRONG.slice(3, 5)) {
      expect((await post(loadEdit, value)).status).toBe(401)
    }
    expect((await post(loadInterview, PIN_INTERVIEW)).status).toBe(429)
    expect((await post(loadEdit, PIN_EDIT)).status).toBe(429)
  })

  it('does not apply the check to OPTIONS or GET', async () => {
    const handler = (await loadInterview()).default
    const before = getSpy
    for (let i = 0; i < 10; i++) {
      await handler(makeEvent('OPTIONS'))
      await handler(makeEvent('GET')).catch(() => {})
    }
    expect(getSpy).toBe(before)
    const r = await post(loadInterview, PIN_INTERVIEW)
    expect(r.status).toBe(200)
    expect(jar.has(interviewCookie)).toBe(true)
  })

  it('refuses cross-site POST with 403 and no cookie', async () => {
    const r = await post(loadInterview, PIN_INTERVIEW, baseHeaders({ 'sec-fetch-site': 'cross-site' }))
    expect(r.status).toBe(403)
    expect(jar.has(interviewCookie)).toBe(false)
    const r2 = await post(loadEdit, PIN_EDIT, baseHeaders({ 'sec-fetch-site': 'cross-site' }))
    expect(r2.status).toBe(403)
    expect(jar.has(editCookie)).toBe(false)
  })
})