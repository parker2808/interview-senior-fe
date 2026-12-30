import { setMaxListeners } from 'node:events'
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
let unmounted: Array<() => unknown>, doc: EventTarget & { visibilityState: string }, win: EventTarget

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
const signOut = () => { jar.clear(); stored.clear() }
async function fire(target: EventTarget, type: string, detail: object = {}) {
  target.dispatchEvent(Object.assign(new Event(type), detail))
  await settle()
}
const comeBack = () => fire(doc, 'visibilitychange')
const storageChange = (newValue: string | null, key = 'sf_interview_token') => fire(win, 'storage', { key, newValue })
function unmount() {
  for (const hook of unmounted.splice(0)) hook()
}
function hold() {
  let release!: () => void
  held = new Promise((resolve) => { release = resolve })
  return async () => { release(); await settle() }
}
async function signIn() {
  const data: any = await $fetch('/api/auth/interview', { method: 'POST', body: { passcode: PIN } })
  stored.set('sf_interview_token', data.token)
  sent.length = 0
}

beforeEach(() => {
  sent = []; jar = new Map(); stored = new Map(); states = new Map(); mounted = []; held = undefined
  content.broken = false; unmounted = []
  doc = Object.assign(new EventTarget(), { visibilityState: 'visible' }); win = new EventTarget()
  setMaxListeners(0, doc, win) // many cases open packs and never unmount them
  vi.stubEnv('INTERVIEW_PASSCODE', PIN)
  const globals = {
    $fetch, computed: Vue.computed, useRequestFetch: () => $fetch, useI18n: () => ({ t: (key: string) => key }),
    useState: (key: string, init: () => unknown) => states.get(key) ?? states.set(key, Vue.ref(init())).get(key),
    // A hook counts only when it is registered before the first await.
    onMounted: (hook: () => unknown) => { if (!crossed) mounted.push(hook) },
    onUnmounted: (hook: () => unknown) => { if (!crossed) unmounted.push(hook) },
    document: doc, window: win,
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

describe('study pack session end', () => {
  it('drops the pack when a return to the page finds no session, until the PIN is asked for', async () => {
    for (const back of [comeBack, () => fire(win, 'pageshow', { persisted: true })]) {
      await signIn()
      const study = await open()
      signOut()
      sent.length = 0
      doc.visibilityState = 'hidden'
      await comeBack()
      await fire(win, 'pageshow', { persisted: false })
      await storageChange(null, 'other')
      expect([sent, ...shown(study)]).toEqual([[], 'ready', 'alpha'])
      doc.visibilityState = 'visible'
      await back()
      expect([sent, ...shown(study)]).toEqual([['GET /api/study-pages/alpha 401'], 'expired', null])
      await back()
      expect(shown(study)).toEqual(['expired', null])
      study.askPin()
      expect(shown(study)).toEqual(['locked', null])
      unmount()
    }
  })

  it('hides the pack at once when the stored token is removed, without asking the server', async () => {
    await signIn()
    const study = await open()
    sent.length = 0
    await storageChange('fictional')
    expect([sent, ...shown(study)]).toEqual([[], 'ready', 'alpha'])
    stored.clear()
    await storageChange(null)
    expect([sent, ...shown(study), jar.size]).toEqual([[], 'expired', null, 1])
    await comeBack()
    expect(shown(study)).toEqual(['expired', null])
  })

  it('stays ended while no token is stored, and opens again after an unlock elsewhere', async () => {
    const study = await open()
    await signIn()
    stored.clear()
    await comeBack()
    expect(shown(study)).toEqual(['ready', 'alpha'])
    await storageChange(null)
    sent.length = 0
    await comeBack()
    await fire(win, 'pageshow', { persisted: true })
    expect([sent, ...shown(study)]).toEqual([Array(2).fill('GET /api/study-pages/alpha 200'), 'expired', null])
    await signIn()
    await comeBack()
    expect(shown(study)).toEqual(['ready', 'alpha'])
    stored.clear()
    await storageChange(null)
    vi.stubEnv('INTERVIEW_PASSCODE', 'abc')
    await comeBack()
    expect(shown(study)).toEqual(['unconfigured', null])
  })

  it('leaves a screen without a pack as it is when the token is removed', async () => {
    await signIn()
    const missing = await open('nope')
    content.broken = true
    const failed = await open()
    content.broken = false
    vi.stubEnv('INTERVIEW_PASSCODE', 'abc')
    const unset = await open()
    await storageChange(null)
    expect([missing, failed, unset].map((study) => study.state.value)).toEqual(['missing', 'error', 'unconfigured'])
  })

  it('keeps what is shown when a recheck fails, and follows the answers it gets', async () => {
    const study = await open()
    expect(await study.submitPasscode('000000')).toBe(false)
    await comeBack()
    await storageChange(null)
    expect([study.unlockError.value, ...shown(study)]).toEqual(['auth.wrongCode', 'locked', null])
    await signIn()
    await comeBack()
    expect(shown(study)).toEqual(['ready', 'alpha'])
    content.broken = true
    await comeBack()
    expect(shown(study)).toEqual(['ready', 'alpha'])
    content.broken = false
    signOut()
    await comeBack()
    study.askPin()
    expect([study.unlockError.value, ...shown(study)]).toEqual(['', 'locked', null])
    await signIn()
    await comeBack()
    vi.stubEnv('INTERVIEW_PASSCODE', 'abc')
    await comeBack()
    expect(shown(study)).toEqual(['unconfigured', null])
  })

  it('drops an older answer after a newer one, a removed token or an unlock', async () => {
    await signIn()
    const study = await open()
    let release = hold()
    await comeBack()
    held = undefined
    jar.clear()
    stored.set('sf_interview_token', 'stale') // ran out, and still stored
    await comeBack()
    await release()
    expect(shown(study)).toEqual(['expired', null])
    await signIn()
    await comeBack()
    release = hold()
    await comeBack()
    held = undefined
    signOut()
    await storageChange(null)
    await release()
    expect(shown(study)).toEqual(['expired', null])
    study.askPin()
    release = hold()
    await comeBack()
    held = undefined
    await study.submitPasscode(PIN)
    await release()
    expect(shown(study)).toEqual(['ready', 'alpha'])
    signOut()
    const gated = await open()
    await signIn()
    release = hold()
    await comeBack()
    held = undefined
    stored.clear()
    await storageChange(null)
    await release()
    expect(shown(gated)).toEqual(['locked', null])
  })

  it('takes no answer and sends no request after unmount', async () => {
    await signIn()
    const study = await open()
    signOut()
    const release = hold()
    await comeBack()
    held = undefined
    unmount()
    await release()
    sent.length = 0
    await comeBack()
    await fire(win, 'pageshow', { persisted: true })
    await storageChange(null)
    expect([sent, ...shown(study)]).toEqual([[], 'ready', 'alpha'])
  })
})
