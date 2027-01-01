import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const PIN_INTERVIEW = '314159'
const PIN_EDIT = '271828'

const EXPECTED_HEADERS = { 'Cache-Control': 'no-store' }

type RouteLoader = () => Promise<{ default: (event: TestEvent) => Promise<unknown> }>

type TestEvent = {
  method: string
  body?: unknown
  out: Record<string, string>
  status?: number
}

async function invoke(loader: RouteLoader, method: string, body?: unknown) {
  const handler = (await loader()).default
  const event: TestEvent = { method, body, out: {} }
  try {
    const result = await handler(event)
    return { status: event.status ?? 200, out: event.out, result }
  } catch (err: unknown) {
    const error = err as { statusCode?: number }
    return { status: error.statusCode ?? 500, out: event.out, error }
  }
}

beforeEach(() => {
  vi.stubEnv('INTERVIEW_PASSCODE', PIN_INTERVIEW)
  vi.stubEnv('EDIT_PASSCODE', PIN_EDIT)
  const globals = {
    defineEventHandler: (handler: unknown) => handler,
    setResponseHeaders: (e: TestEvent, headers: Record<string, string>) => {
      Object.assign(e.out, headers)
    },
    setResponseStatus: (e: TestEvent, code: number) => {
      e.status = code
    },
    readBody: async (e: TestEvent) => e.body,
    createError: (input: { statusCode?: number; statusMessage: string; data?: unknown }) =>
      Object.assign(new Error(input.statusMessage), input),
    setCookie: vi.fn(),
    getRequestProtocol: () => 'https',
  }
  for (const [name, value] of Object.entries(globals)) {
    vi.stubGlobal(name, value)
  }
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.resetModules()
})

const loadInterview = () => import('../server/api/auth/interview')
const loadEdit = () => import('../server/api/auth/edit')

describe('interview sign-in handler', () => {
  it('handles OPTIONS', async () => {
    const { status, out, result } = await invoke(loadInterview, 'OPTIONS')
    expect(status).toBe(204)
    expect(result).toBeNull()
    expect(out).toEqual(EXPECTED_HEADERS)
  })

  it('rejects GET', async () => {
    const { status, out } = await invoke(loadInterview, 'GET')
    expect(status).toBe(405)
    expect(out).toEqual(EXPECTED_HEADERS)
  })

  it('rejects POST with a short passcode', async () => {
    const { status, out } = await invoke(loadInterview, 'POST', { passcode: '12345' })
    expect(status).toBe(401)
    expect(out).toEqual(EXPECTED_HEADERS)
  })

  it('accepts POST with the configured passcode', async () => {
    const { status, out, result } = await invoke(loadInterview, 'POST', {
      passcode: PIN_INTERVIEW,
    })
    expect(status).toBe(200)
    expect(out).toEqual(EXPECTED_HEADERS)
    expect(result).toMatchObject({
      ok: true,
      token: expect.any(String),
      expiresAt: expect.any(String),
    })
  })
})

describe('edit sign-in handler', () => {
  it('handles OPTIONS', async () => {
    const { status, out, result } = await invoke(loadEdit, 'OPTIONS')
    expect(status).toBe(204)
    expect(result).toBeNull()
    expect(out).toEqual(EXPECTED_HEADERS)
  })

  it('rejects GET', async () => {
    const { status, out } = await invoke(loadEdit, 'GET')
    expect(status).toBe(405)
    expect(out).toEqual(EXPECTED_HEADERS)
  })

  it('rejects POST with a short passcode', async () => {
    const { status, out } = await invoke(loadEdit, 'POST', { passcode: '12345' })
    expect(status).toBe(401)
    expect(out).toEqual(EXPECTED_HEADERS)
  })

  it('accepts POST with the configured passcode', async () => {
    const { status, out, result } = await invoke(loadEdit, 'POST', { passcode: PIN_EDIT })
    expect(status).toBe(200)
    expect(out).toEqual(EXPECTED_HEADERS)
    expect(result).toMatchObject({
      ok: true,
      token: expect.any(String),
      expiresAt: expect.any(String),
    })
  })
})