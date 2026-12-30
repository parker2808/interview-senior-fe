import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as Vue from 'vue'
import { compileScript, parse } from 'vue/compiler-sfc'
import { renderToString } from 'vue/server-renderer'

// Runs the real composables against the real auth and question routes. All values are fictional.
const PIN = '123456'
const QA = '@/modules/interview-qa/composables/use-interview-unlock.composable'
const SESSION = '@/modules/interview-qa/composables/use-interview-session.composable'
const GATE = 'src/modules/interview-qa/components/InterviewPinGate/InterviewPinGate.vue'
const UNLOCK = ['POST /api/auth/interview 200', 'GET /api/auth/session 200']
const LOCK = ['DELETE /api/auth/session?scope=interview 200', 'GET /api/auth/session 200']
const ROUTES: Record<string, () => Promise<any>> = {
  '/api/auth/interview': () => import('../server/api/auth/interview'),
  '/api/auth/session': () => import('../server/api/auth/session'),
  '/api/interview/questions': () => import('../server/api/interview/questions'),
}
const good = () => ({ categories: [], questions: [{ id: 'fictional' }] })
const broken = () => ({ get categories(): never { throw new Error('fictional') } })

let sent: string[], jar: Map<string, string>, stored: Map<string, string>
let states: Map<string, Vue.Ref>, asyncData: Record<string, any>, bank: () => unknown
const mounted = vi.fn()

async function $fetch(url: string, opts: any = {}) {
  const [path, query] = url.split('?')
  const method = opts.method ?? 'GET'
  const headers = Object.fromEntries(Object.entries(opts.headers ?? {}).map(([k, v]) => [k.toLowerCase(), v]))
  const event: any = { method, headers, body: opts.body, query: Object.fromEntries(new URLSearchParams(query)) }
  const route = (await ROUTES[path]()).default
  try {
    const data = await route(event)
    sent.push(`${method} ${url} ${event.status ?? 200}`)
    return data
  } catch (err: any) {
    const status = err.statusCode ?? 500
    sent.push(`${method} ${url} ${status}`)
    throw Object.assign(new Error(url), { status, statusCode: status, data: { data: err.data } })
  }
}

async function useAsyncData(key: string, handler: () => unknown, options: any) {
  const data = Vue.ref(options.default()), error = Vue.ref<unknown>(null)
  const refresh = () => Promise.resolve().then(handler).then(
    (value) => { data.value = value; error.value = null },
    (err) => { data.value = options.default(); error.value = err })
  if (options.immediate !== false) await refresh()
  return (asyncData[key] = { data, error, pending: Vue.ref(false), refresh })
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
async function interview() {
  const qa = await (await import(QA)).useInterviewUnlock()
  await settle()
  sent.length = 0
  return qa
}
const session = async () => (await import(/* @vite-ignore */ SESSION)).useInterviewSession('study-pack')

beforeEach(() => {
  sent = []; jar = new Map(); stored = new Map(); states = new Map(); asyncData = {}; bank = good
  vi.stubEnv('INTERVIEW_PASSCODE', PIN)
  const globals = {
    $fetch, useAsyncData, onMounted: mounted, onUnmounted: mounted, computed: Vue.computed, watch: Vue.watch,
    useI18n: () => ({ t: (key: string) => key }), useRequestFetch: () => $fetch,
    useState: (key: string, init: () => unknown) => states.get(key) ?? states.set(key, Vue.ref(init())).get(key),
    localStorage: {
      getItem: (k: string) => stored.get(k) ?? null, removeItem: (k: string) => stored.delete(k),
      setItem: (k: string, v: string) => stored.set(k, v),
    },
    defineEventHandler: (handler: unknown) => handler,
    createError: (input: { statusMessage: string }) => Object.assign(new Error(input.statusMessage), input),
    useStorage: () => ({ getItem: async () => bank() }),
    readBody: async (e: any) => e.body, getQuery: (e: any) => e.query,
    getHeader: (e: any, name: string) => e.headers[name.toLowerCase()],
    getCookie: (_: unknown, name: string) => jar.get(name),
    setCookie: (_: unknown, name: string, value: string) => jar.set(name, value),
    deleteCookie: (_: unknown, name: string) => jar.delete(name),
    getRequestProtocol: () => 'http', setResponseHeaders: () => {},
    setResponseStatus: (e: any, code: number) => { e.status = code },
  }
  for (const [name, value] of Object.entries(globals)) vi.stubGlobal(name, value)
})
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); mounted.mockClear() })

describe('/interview unlock', () => {
  it('keeps the wrong-PIN and not-configured messages, then unlocks and loads the bank', async () => {
    const qa = await interview()
    expect(await qa.submitPasscode('000000')).toBe(false)
    expect([sent.splice(0), qa.unlockError.value]).toEqual([['POST /api/auth/interview 401'], 'auth.wrongCode'])
    qa.loadError.value = 'stale'
    expect(await qa.submitPasscode('12345')).toBe(false)
    expect([sent, qa.unlockError.value, qa.loadError.value]).toEqual([[], 'auth.mustBeSixDigits', ''])
    vi.stubEnv('INTERVIEW_PASSCODE', 'abc')
    expect(await qa.submitPasscode(PIN)).toBe(false)
    expect([sent.splice(0), qa.unlockError.value]).toEqual([['POST /api/auth/interview 503'], 'auth.notConfigured'])
    vi.stubEnv('INTERVIEW_PASSCODE', PIN)
    let busy: boolean | undefined
    bank = () => { busy = qa.unlocking.value; return good() }
    expect(await qa.submitPasscode(PIN)).toBe(true)
    expect(sent).toEqual([...UNLOCK, 'GET /api/interview/questions 200'])
    expect([states.get('interview-unlocked')?.value, busy, qa.unlocking.value]).toEqual([true, true, false])
    expect([qa.unlockError.value, qa.questions.value.length]).toEqual(['', 1])
  })

  it('stays locked when the bank fails after a good PIN', async () => {
    const qa = await interview()
    bank = broken
    expect(await qa.submitPasscode(PIN)).toBe(false)
    expect(sent).toEqual([...UNLOCK, 'GET /api/interview/questions 500'])
    expect([qa.unlocked.value, qa.unlocking.value, qa.unlockError.value]).toEqual([false, false, 'auth.genericError'])
  })

  it('locks, drops the bank and clears errors', async () => {
    const qa = await interview()
    await qa.submitPasscode(PIN)
    qa.loadError.value = 'stale'
    sent.length = 0
    await qa.lock()
    expect(sent).toEqual(LOCK)
    expect([qa.unlocked.value, qa.questions.value, qa.loadError.value]).toEqual([false, [], ''])
    expect([stored.size, jar.size]).toEqual([0, 0])
    asyncData['interview-questions'].error.value = new Error('fictional')
    await qa.lock()
    expect(asyncData['interview-questions'].error.value).toBeNull()
  })
})

describe('shared PIN session', () => {
  it('unlocks another screen with only its own content, apart from /interview state', async () => {
    const study = await session()
    expect([sent, mounted.mock.calls]).toEqual([[], []])
    expect(await study.submitPasscode(` ${PIN} `, async () => { sent.push('load') })).toBe(true)
    expect(sent).toEqual([...UNLOCK, 'load'])
    expect([states.get('study-pack-unlocked')?.value, states.has('interview-unlocked')]).toEqual([true, false])
    expect(mounted).not.toHaveBeenCalled()
  })

  it('does not load after a wrong PIN, reports what the load throws, and locks', async () => {
    const study = await session()
    const load = vi.fn(async () => { throw Object.assign(new Error('expired'), { statusCode: 401 }) })
    expect(await study.submitPasscode('000000', load)).toBe(false)
    expect([study.unlockError.value, load.mock.calls.length]).toEqual(['auth.wrongCode', 0])
    study.unlocked.value = true
    expect(await study.submitPasscode(PIN, load)).toBe(false)
    expect([study.unlocked.value, study.unlocking.value, study.unlockError.value]).toEqual([false, false, 'auth.sessionExpired'])
    study.unlocked.value = true
    sent.length = 0
    const clear = vi.fn()
    await study.lock(clear)
    expect(sent).toEqual(LOCK)
    expect([clear.mock.calls.length, study.unlocked.value, study.unlockError.value, stored.size]).toEqual([1, false, '', 0])
  })
})

describe('InterviewPinGate text', () => {
  async function gate(props: Record<string, string>) {
    const { descriptor } = parse(readFileSync(GATE, 'utf8'))
    const { content } = compileScript(descriptor, { id: 'gate', inlineTemplate: true })
    const code = ts.transpileModule(content.replaceAll('import.meta.client', 'false'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText
    const module = { exports: {} as { default: Vue.Component } }
    new Function('require', 'module', 'exports', 'ref', 'watch', 'onBeforeUnmount', code)(
      () => Vue, module, module.exports, Vue.ref, Vue.watch, Vue.onBeforeUnmount)
    const app = Vue.createSSRApp(module.exports.default, { open: true, unlocking: false, error: '', ...props })
    app.config.globalProperties.$t = (key: string) => key
    const context: { teleports?: Record<string, string> } = {}
    await renderToString(app, context)
    return [/<h2[^>]*>(.*?)<\/h2>/s, /<\/h2><p[^>]*>(.*?)<\/p>/s, /aria-labelledby="([^"]*)"/, /<h2 id="([^"]*)"/]
      .map((pattern) => context.teleports!.body.match(pattern)![1].trim())
  }
  const heading = ['interview-gate-title', 'interview-gate-title']

  it('keeps the Interview texts and heading id by default and takes optional ones', async () => {
    const defaults = ['interview.pinTitle', 'interview.pinHint', ...heading]
    expect(await gate({})).toEqual(defaults)
    expect(await gate({ title: '', hint: '', titleId: '' })).toEqual(defaults)
    expect(await gate({ title: 'Fictional title', hint: 'Fictional hint' })).toEqual(['Fictional title', 'Fictional hint', ...heading])
    expect((await gate({ titleId: 'fictional-id' })).slice(2)).toEqual(['fictional-id', 'fictional-id'])
  })
})
