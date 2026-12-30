import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as Vue from 'vue'
import { useStudyPack } from '@/modules/study-pages/composables/use-study-pack.composable'

// Runs the real composable against the real auth and study pack routes. All values are fictional.
const PIN = '123456'
const content = vi.hoisted(() => ({ broken: false }))
vi.mock('../server/utils/contentStore', () => ({
  readContentJsonOptional: async (rel: string) => {
    if (content.broken) throw new Error('fictional')
    const row = (slug: string) => ({ slug, status: slug === 'draft' ? 'draft' : 'published' })
    return rel === 'study-packs/index.json' ? ['alpha', 'beta', 'draft'].map(row) : row(rel.split('/')[1]!)
  },
}))
const ROUTES: [string, () => Promise<any>][] = [
  ['/api/auth/interview', () => import('../server/api/auth/interview')],
  ['/api/auth/session', () => import('../server/api/auth/session')],
  ['/api/study-pages/', () => import('../server/api/study-pages/[slug].get')],
]

let sent: string[], jar: Map<string, string>, stored: Map<string, string>, states: Map<string, Vue.Ref>
let mounted: Array<() => unknown>, crossed: boolean, held: Promise<void> | undefined

async function $fetch(url: string, opts: any = {}) {
  const method = opts.method ?? 'GET'
  const headers = Object.fromEntries(Object.entries(opts.headers ?? {}).map(([k, v]) => [k.toLowerCase(), v]))
  const event: any = { method, headers, body: opts.body, slug: url.split('/')[3], query: {} }
  const route = (await ROUTES.find(([prefix]) => url.startsWith(prefix))![1]()).default
  const wait = held
  let body: any
  try {
    body = await route(event)
  } catch (err: any) {
    event.status = err.statusCode
    body = { data: err.data }
  }
  sent.push(`${method} ${url} ${event.status ?? 200}`)
  await wait
  if (event.status >= 400) throw Object.assign(new Error(url), { statusCode: event.status, data: body })
  return body
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
function start(slug = 'alpha') {
  crossed = false
  const pending = useStudyPack(slug)
  crossed = true
  return pending
}
async function mount() {
  for (const hook of mounted.splice(0)) hook()
  await settle()
}
async function open(slug?: string) {
  const study = await start(slug)
  await mount()
  return study
}
const shown = (study: Awaited<ReturnType<typeof start>>) => [study.state.value, study.pack.value?.slug ?? null]
async function signIn() {
  const data: any = await $fetch('/api/auth/interview', { method: 'POST', body: { passcode: PIN } })
  stored.set('sf_interview_token', data.token)
  sent.length = 0
}

beforeEach(() => {
  sent = []; jar = new Map(); stored = new Map(); states = new Map(); mounted = []; held = undefined
  content.broken = false
  vi.stubEnv('INTERVIEW_PASSCODE', PIN)
  const globals = {
    $fetch, computed: Vue.computed, useRequestFetch: () => $fetch, useI18n: () => ({ t: (key: string) => key }),
    useState: (key: string, init: () => unknown) => states.get(key) ?? states.set(key, Vue.ref(init())).get(key),
    // A hook counts only when it is registered before the first await.
    onMounted: (hook: () => unknown) => { if (!crossed) mounted.push(hook) },
    useAsyncData: async (_: string, handler: () => Promise<unknown>) => {
      await null
      crossed = true
      return { data: Vue.ref(await handler()) }
    },
    localStorage: {
      getItem: (k: string) => stored.get(k) ?? null, removeItem: (k: string) => stored.delete(k),
      setItem: (k: string, v: string) => stored.set(k, v),
    },
    defineEventHandler: (handler: unknown) => handler,
    createError: (input: { statusMessage: string }) => Object.assign(new Error(input.statusMessage), input),
    readBody: async (e: any) => e.body, getQuery: (e: any) => e.query, getRouterParam: (e: any) => e.slug,
    getHeader: (e: any, name: string) => e.headers[name.toLowerCase()],
    getCookie: (_: unknown, name: string) => jar.get(name),
    setCookie: (_: unknown, name: string, value: string) => jar.set(name, value),
    getRequestProtocol: () => 'http', setResponseHeaders: () => {}, setHeader: () => {},
    setResponseStatus: (e: any, code: number) => { e.status = code },
  }
  for (const [name, value] of Object.entries(globals)) vi.stubGlobal(name, value)
})
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })

describe('study pack load', () => {
  it('is locked without a session, also after the retry on mount', async () => {
    expect(shown(await open())).toEqual(['locked', null])
    expect(sent).toEqual(Array(2).fill('GET /api/study-pages/alpha 401'))
  })

  it('asks once with a cookie, and again with the Bearer backup when the first answer is locked', async () => {
    await signIn()
    expect(shown(await open())).toEqual(['ready', 'alpha'])
    expect(sent.splice(0)).toEqual(['GET /api/study-pages/alpha 200'])
    jar.clear()
    const token = stored.get('sf_interview_token')!
    stored.clear()
    const study = await start()
    stored.set('sf_interview_token', token)
    await mount()
    expect(shown(study)).toEqual(['ready', 'alpha'])
    expect(sent).toEqual(['GET /api/study-pages/alpha 401', 'GET /api/study-pages/alpha 200'])
  })

  it('reports missing, not-configured and failed loads, and keeps 401 first', async () => {
    expect(shown(await open('Not/a slug'))).toEqual(['locked', null])
    await signIn()
    for (const slug of ['nope', 'draft']) expect(shown(await open(slug))).toEqual(['missing', null])
    for (const slug of ['Not', 'a/b', 'a b', 'a.b', '..', '']) {
      expect(shown(await open(slug))).toEqual(['missing', null])
      expect(sent.at(-1)).toBe('GET /api/study-pages/_ 404')
    }
    content.broken = true
    expect(shown(await open())).toEqual(['error', null])
    vi.stubEnv('INTERVIEW_PASSCODE', 'abc')
    expect(shown(await open())).toEqual(['unconfigured', null])
  })
})

describe('study pack unlock', () => {
  it('unlocks with only the pack request, under a state scope of its own', async () => {
    const study = await open()
    expect(await study.submitPasscode('000000')).toBe(false)
    expect([study.unlockError.value, ...shown(study)]).toEqual(['auth.wrongCode', 'locked', null])
    sent.length = 0
    expect(await study.submitPasscode(PIN)).toBe(true)
    expect(shown(study)).toEqual(['ready', 'alpha'])
    expect(sent).toEqual(['POST /api/auth/interview 200', 'GET /api/auth/session 200', 'GET /api/study-pages/alpha 200'])
    expect([states.get('study-pack-alpha-unlocked')?.value, states.has('interview-unlocked')]).toEqual([true, false])
  })

  it('closes the gate on a missing pack and keeps it on a failed request', async () => {
    const missing = await open('nope')
    expect([await missing.submitPasscode(PIN), ...shown(missing)]).toEqual([true, 'missing', null])
    jar.clear(); stored.clear()
    const study = await open()
    content.broken = true
    expect(await study.submitPasscode(PIN)).toBe(false)
    expect([study.unlockError.value, study.unlocking.value, ...shown(study)]).toEqual(['auth.genericError', false, 'locked', null])
  })

  it('keeps the gate when the browser holds neither the cookie nor the token', async () => {
    vi.stubGlobal('setCookie', () => {})
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} })
    const study = await open()
    expect(await study.submitPasscode(PIN)).toBe(false)
    expect([study.unlockError.value, ...shown(study)]).toEqual(['auth.sessionExpired', 'locked', null])
  })

  it('ignores a slower retry answer once the PIN is accepted', async () => {
    let release!: () => void
    const study = await start()
    held = new Promise((resolve) => { release = resolve })
    await mount()
    held = undefined
    await study.submitPasscode(PIN)
    release()
    await settle()
    expect(shown(study)).toEqual(['ready', 'alpha'])
  })

  it('keeps the PIN error of one pack away from another, and clears a stale one', async () => {
    const alpha = await open()
    const beta = await open('beta')
    await alpha.submitPasscode('000000')
    expect([alpha.unlockError.value, beta.unlockError.value]).toEqual(['auth.wrongCode', ''])
    expect((await open()).unlockError.value).toBe('')
  })
})
