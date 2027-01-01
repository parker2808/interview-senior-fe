import { createHash } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const fail401 = () => ({ ok: false, status: 401 as const })
const ok = () => ({ ok: true })
const fail503 = () => ({ ok: false, status: 503 as const })
const store = new Map<string, unknown>()
let getImpl: (key: string) => Promise<unknown>
let setImpl: (key: string, value: unknown, opts?: { ttl: number }) => Promise<void>
let getSpy = 0
let setSpy = 0
let warnSpy: ReturnType<typeof vi.spyOn> | undefined
let randomSpy: ReturnType<typeof vi.spyOn> | undefined
type Ev = { node: { req: { headers: Record<string, string> }; res: { setHeader: ReturnType<typeof vi.fn> } } }
const event = (headers: Record<string, string> = {}): Ev => ({ node: { req: { headers }, res: { setHeader: vi.fn() } } })
const loadCheck = async () => (await import('../server/utils/signInCheck')).checkSignIn
const run = async <R,>(e: Ev, verify: () => R) => (await loadCheck())(e, verify)
const reject429 = async (e: Ev, verify: () => { ok: boolean; status?: number }) => {
  await expect(run(e, verify)).rejects.toMatchObject({ statusCode: 429 })
}
const fails = async (
  n: number,
  h: Record<string, string> = {},
  v: () => { ok: boolean; status?: number } = fail401,
) => {
  const e = event(h)
  for (let i = 0; i < n; i++) await run(e, v)
  return e
}
const keyFor = (ip: string) => createHash('sha256').update(ip).digest('hex')
const privIp = (second: number, i: number) => `10.${second}.${i >> 8}.${i & 255}`
const denyStore = () => {
  const bust = async () => { throw new Error('x') }
  getImpl = bust
  setImpl = bust
}
const burst = async (n: number, second: number) => {
  for (let i = 0; i < n; i++) await run(event({ 'x-real-ip': privIp(second, i) }), fail401)
}
const restubError = () => {
  vi.unstubAllGlobals()
  vi.stubGlobal('createError', (input: { statusCode?: number; statusMessage: string }) =>
    Object.assign(new Error(input.statusMessage), input),
  )
}

beforeEach(() => {
  vi.useRealTimers()
  store.clear()
  getSpy = 0
  setSpy = 0
  getImpl = async (key) => store.get(key)
  setImpl = async (key, value) => { store.set(key, value) }
  vi.stubGlobal('createError', (input: { statusCode?: number; statusMessage: string; data?: unknown }) =>
    Object.assign(new Error(input.statusMessage), input),
  )
  vi.stubGlobal('useStorage', () => ({
    getItem: async (key: string) => { getSpy++; return getImpl(key) },
    setItem: async (key: string, value: unknown, opts?: { ttl: number }) => { setSpy++; return setImpl(key, value, opts) },
  }))
})

afterEach(() => {
  warnSpy?.mockRestore()
  randomSpy?.mockRestore()
  vi.unstubAllGlobals()
  vi.useRealTimers()
  vi.resetModules()
})

describe('checkSignIn', () => {
  it('C1 sixth request is refused without calling verify', async () => {
    let n = 0
    const verify = () => { n++; return n <= 5 ? fail401() : ok() }
    const e = event()
    for (let i = 0; i < 5; i++) expect(await run(e, verify)).toEqual(fail401())
    expect(n).toBe(5)
    await reject429(e, verify)
    expect(n).toBe(5)
    expect(e.node.res.setHeader).toHaveBeenCalledWith('Retry-After', expect.any(Number))
  })
  it('C2 twenty successes then five 401 all pass', async () => {
    let n = 0
    const verify = () => { n++; return n <= 20 ? ok() : fail401() }
    await fails(25, {}, verify)
    expect(n).toBe(25)
  })
  it('C3 old stamps expire', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(1_000_000)
    const e = await fails(5)
    await reject429(e, fail401)
    vi.advanceTimersByTime(599_999)
    await reject429(e, fail401)
    vi.advanceTimersByTime(1)
    await run(e, fail401)
  })
  it('C4 other IP, header priority, x-forwarded-for ignored', async () => {
    const e1 = event({ 'x-vercel-forwarded-for': '203.0.113.1', 'x-real-ip': '203.0.113.9' })
    for (let i = 0; i < 5; i++) expect(await run(e1, fail401)).toEqual(fail401())
    await reject429(e1, fail401)
    expect(await run(event({ 'x-real-ip': '203.0.113.2' }), ok)).toEqual({ ok: true })
    await reject429(event({ 'x-real-ip': '203.0.113.1', 'x-forwarded-for': '198.51.100.1' }), fail401)
    expect(await run(event({ 'x-forwarded-for': '203.0.113.99' }), ok)).toEqual({ ok: true })
    const unknownFull = await fails(5)
    await reject429(unknownFull, fail401)
    expect(await run(event({ 'x-vercel-forwarded-for': '203.0.113.3, 203.0.113.4' }), ok)).toEqual({ ok: true })
    await reject429(event({ 'x-vercel-forwarded-for': '203.0.113.1, 203.0.113.2' }), fail401)
  })
  it('C5 same store new module instance still refused', async () => {
    await fails(5, { 'x-real-ip': '203.0.113.3' })
    vi.resetModules()
    await reject429(event({ 'x-real-ip': '203.0.113.3' }), fail401)
  })
  it('C6 store throws and still refuses when useStorage is gone', async () => {
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    denyStore()
    const e = await fails(5)
    await reject429(e, fail401)
    expect(warnSpy).toHaveBeenCalledOnce()
    expect(warnSpy.mock.calls[0]![0]).toBe('auth: shared sign-in store unavailable')
    restubError()
    const e6 = event({ 'x-real-ip': '10.0.0.60' })
    for (let i = 0; i < 5; i++) expect(await run(e6, fail401)).toEqual(fail401())
    await reject429(e6, fail401)
  })
  it('C7 store get and set never settle continues after 500 ms', async () => {
    getImpl = () => new Promise(() => {})
    setImpl = () => new Promise(() => {})
    await run(event(), fail401)
  }, 2500)
  it('C8 bad stored shapes, old times, far future, near edge and huge list', async () => {
    vi.useFakeTimers()
    const now = 5_000_000
    vi.setSystemTime(now)
    const key = keyFor('unknown')
    store.set(key, { a: 1 })
    await run(event(), fail401)
    store.set(key, 'text')
    vi.resetModules()
    await run(event(), fail401)
    store.set(key, [now - 700_000, now + 120_000, now - 100])
    vi.resetModules()
    const eFar = event()
    expect(await run(eFar, fail401)).toEqual(fail401())
    store.set(key, [now + 600_000])
    vi.resetModules()
    const eBoundary = event()
    for (let i = 0; i < 5; i++) expect(await run(eBoundary, fail401)).toEqual(fail401())
    await reject429(eBoundary, fail401)
    store.set(key, [now + 59_500])
    vi.resetModules()
    const eCap = event()
    await run(eCap, fail401)
    const added = ((store.get(key) as number[]) ?? []).find((t) => Math.floor(t) !== now + 59_500)
    expect(Math.floor(added!)).toBeLessThanOrEqual(now + 59_000 + 2)
    for (let i = 0; i < 3; i++) {
      vi.advanceTimersByTime(1)
      await run(eCap, fail401)
    }
    await reject429(eCap, fail401)
    store.set(key, [])
    vi.resetModules()
    const e = await fails(5)
    await reject429(e, fail401)
    store.set(key, Array.from({ length: 10_000 }, (_, i) => now - 700_000 - i))
    vi.resetModules()
    await fails(5)
  })
  it('C9 parallel requests share one list', async () => {
    let v = 0
    const verify = () => { v++; return fail401() }
    getImpl = () => new Promise((r) => setTimeout(() => r(undefined), 20))
    const e = event()
    const out = await Promise.allSettled(Array.from({ length: 20 }, () => run(e, verify)))
    expect(v).toBe(5)
    expect(out.filter((r) => r.status === 'rejected' && (r.reason as { statusCode?: number }).statusCode === 429)).toHaveLength(15)
  })
  it('C10 sec-fetch-site cross-site and same-site forbid without store', async () => {
    let v = 0
    const verify = () => { v++; return fail401() }
    for (const site of ['cross-site', 'same-site']) {
      await expect(run(event({ 'sec-fetch-site': site }), verify)).rejects.toMatchObject({ statusCode: 403 })
    }
    expect(v).toBe(0)
    expect(getSpy).toBe(0)
    expect(setSpy).toBe(0)
    const crossIp = { 'sec-fetch-site': 'cross-site', 'x-real-ip': '10.0.0.50' }
    for (let i = 0; i < 6; i++) await expect(run(event(crossIp), fail401)).rejects.toMatchObject({ statusCode: 403 })
    const e50 = event({ 'x-real-ip': '10.0.0.50' })
    for (let i = 0; i < 5; i++) expect(await run(e50, fail401)).toEqual(fail401())
    await reject429(e50, fail401)
    v = 0
    const okHdr = { 'x-real-ip': '10.0.0.51' }
    for (const site of ['same-origin', 'none', '']) {
      await run(event({ ...(site ? { 'sec-fetch-site': site } : {}), ...okHdr }), () => { v++; return fail401() })
    }
    expect(v).toBe(3)
  })
  it('C11 503 ten times never 429', async () => {
    await fails(10, {}, fail503)
  })
  it('C12 already refused locally skips store get and set', async () => {
    const e = await fails(5)
    getSpy = 0
    setSpy = 0
    await reject429(e, fail401)
    expect(getSpy).toBe(0)
    expect(setSpy).toBe(0)
  })
  it('C13 write ttl 600 and key is 64 hex not raw IP', async () => {
    let wrote: { key?: string; ttl?: number } = {}
    setImpl = async (key, value, opts) => { wrote = { key, ttl: opts?.ttl }; store.set(key, value) }
    await run(event({ 'x-real-ip': '203.0.113.4' }), fail401)
    expect(wrote.ttl).toBe(600)
    expect(wrote.key).toMatch(/^[a-f0-9]{64}$/)
  })
  it('C14 union merge local and stored windows', async () => {
    vi.useFakeTimers()
    const t0 = 10_000_000
    const hdr = { 'x-real-ip': '203.0.113.5' }
    const key = keyFor('203.0.113.5')
    denyStore()
    vi.setSystemTime(t0 + 300_000)
    for (let i = 0; i < 4; i++) await run(event(hdr), fail401)
    store.set(key, [t0, t0 + 1, t0 + 2, t0 + 3, t0 + 4])
    getImpl = async (k) => store.get(k)
    await reject429(event(hdr), fail401)
    vi.setSystemTime(t0 + 601_000)
    denyStore()
    await run(event(hdr), fail401)
    await reject429(event(hdr), fail401)
  })
  it('C15 same millisecond distinct stamps with store overlap', async () => {
    vi.useFakeTimers()
    const t = 30_000_000
    vi.setSystemTime(t)
    const key = keyFor('unknown')
    let n = 0
    const bump = () => { n++; return fail401() }
    store.set(key, [t + 0.25, t + 0.5])
    await fails(2, {}, bump)
    await run(event(), bump)
    await reject429(event(), fail401)
    expect(n).toBe(3)
    expect(new Set((store.get(key) as number[]) ?? []).size).toBe(5)
    vi.resetModules()
    vi.setSystemTime(20_000_000)
    const e = await fails(5)
    await reject429(e, fail401)
  })
  it('C16 store accepts writes but always returns empty', async () => {
    getImpl = async () => undefined
    const e = await fails(5)
    await reject429(e, fail401)
  })
  it('C17 new instance store has five both 429 second skips store', async () => {
    vi.useFakeTimers()
    const now = 60_000_000
    vi.setSystemTime(now)
    const h = { 'x-real-ip': '203.0.113.6' }
    store.set(keyFor('203.0.113.6'), [now + 1, now + 2, now + 3, now + 4, now + 5])
    vi.resetModules()
    getSpy = 0
    setSpy = 0
    await reject429(event(h), fail401)
    expect(getSpy).toBe(1)
    getSpy = 0
    await reject429(event(h), fail401)
    expect(getSpy).toBe(0)
    expect(setSpy).toBe(0)
  })
  it('C18 oldest key is dropped', async () => {
    const hdrA = { 'x-real-ip': '203.0.113.7' }
    denyStore()
    await fails(5, hdrA)
    await burst(1000, 1)
    await run(event(hdrA), fail401)
    vi.resetModules()
    denyStore()
    await fails(5, hdrA)
    await burst(999, 9)
    await reject429(event(hdrA), fail401)
  })
  it('C19 Retry-After 600 then 599', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(40_000_000)
    const e = await fails(5)
    await reject429(e, fail401)
    expect(e.node.res.setHeader).toHaveBeenLastCalledWith('Retry-After', 600)
    vi.advanceTimersByTime(1500)
    const e2 = event()
    await reject429(e2, fail401)
    expect(e2.node.res.setHeader).toHaveBeenLastCalledWith('Retry-After', 599)
  })
  it('C20 IPv6 /64 grouping and mapped IPv4', async () => {
    vi.resetModules()
    await fails(5, { 'x-real-ip': '2001:db8::1' })
    await reject429(event({ 'x-real-ip': '2001:0DB8:0000:0000:0000:0000:0000:0002' }), fail401)
    await reject429(event({ 'x-real-ip': '2001:DB8::AAAA' }), fail401)
    await run(event({ 'x-real-ip': '2001:db8:1::1' }), ok)
    vi.resetModules()
    await fails(5, { 'x-real-ip': '::ffff:203.0.113.8' })
    await reject429(event({ 'x-real-ip': '203.0.113.8' }), fail401)
  })
  it('C21 two instances keeps both stamps at the same millisecond', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(50_000_000)
    randomSpy = vi.spyOn(Math, 'random').mockReturnValueOnce(0.001).mockReturnValue(0.5)
    await run(event(), fail401)
    vi.resetModules()
    let inst2 = 0
    getImpl = async (k) => (inst2++ === 0 ? Promise.reject(new Error('x')) : store.get(k))
    setImpl = async (k, v) => (inst2 <= 1 ? Promise.reject(new Error('x')) : store.set(k, v))
    await run(event(), fail401)
    getImpl = async (k) => store.get(k)
    setImpl = async (k, v) => { store.set(k, v) }
    for (let i = 0; i < 3; i++) await run(event(), fail401)
    await reject429(event(), fail401)
  })
})
