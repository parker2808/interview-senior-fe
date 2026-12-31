import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as Vue from 'vue'
import { compileScript, parse } from 'vue/compiler-sfc'
import { renderToString } from 'vue/server-renderer'
import * as pickLocale from '@/modules/content/utils/pick-locale.util'
import * as searchText from '@/modules/knowledge-base/utils/search-text.util'
import * as studyClass from '@/modules/study-pages/utils/study-class.util'
import * as storage from '@/modules/study-pages/utils/study-checklist-storage.util'
import * as markdown from '@/modules/study-pages/utils/study-markdown.util'
import * as mapping from '@/modules/study-pages/utils/study-pack-mapping.util'
import * as reveal from '@/modules/study-pages/utils/study-reveal.util'
import * as tocModel from '@/modules/study-pages/utils/study-toc-model.util'
import { issueEditToken } from '../server/utils/editAuth'
import { issueInterviewToken } from '../server/utils/interviewAuth'

// Real .vue files with Nuxt's auto-imports stubbed. All pack text is fictional.
const PAGE = 'pages/study-pages/[slug].vue'
const VIEW = 'src/modules/study-pages/views/StudyPackView.vue'
const GATE = 'src/modules/interview-qa/components/InterviewPinGate/InterviewPinGate.vue'
const SECTION = 'src/modules/study-pages/components/StudyCollapsibleSection/StudyCollapsibleSection.vue'
const TOC = 'src/modules/study-pages/components/StudyToc/StudyToc.vue'
const SUMMARY = 'src/modules/study-pages/components/StudyJdSummary/StudyJdSummary.vue'
const LESSON = 'src/modules/study-pages/components/StudySection/StudySection.vue'
const POINTS = 'src/modules/study-pages/components/KeyPoints/KeyPoints.vue'
const MISTAKES = 'src/modules/study-pages/components/CommonMistakes/CommonMistakes.vue'
const TABLE = 'src/modules/study-pages/components/StudyTable/StudyTable.vue'
const CODE = 'src/modules/study-pages/components/CodeExample/CodeExample.vue'
const CHECK = 'src/modules/study-pages/components/SelfCheck/SelfCheck.vue'
const CARD = 'src/modules/study-pages/components/InterviewQuestion/InterviewQuestion.vue'
const CLOSING_BLOCKS = 'src/modules/study-pages/components/StudyClosing/StudyClosing.vue'
const CHECKLIST = 'src/modules/study-pages/components/StudyChecklist/StudyChecklist.vue'
const vue = (component: unknown) => ({ __esModule: true, default: component })

/** `import.meta` cannot run here, so the two flags become the `__server__` global. */
function load(file: string, modules: Record<string, unknown> = {}): Vue.Component {
  const source = readFileSync(file, 'utf8')
    .replaceAll('import.meta.server', '__server__').replaceAll('import.meta.client', '!__server__')
  const tracked = file === VIEW ? source.replaceAll('= computed(', '= __viewComputed__(') : source
  const script = compileScript(parse(tracked).descriptor, { id: file, inlineTemplate: true }).content
  const options = { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }
  const module = { exports: {} as { default: Vue.Component } }
  const need = (name: string) => {
    if (name === 'vue') return Vue
    if (name in modules) return modules[name]
    throw new Error(`unexpected import ${name}`)
  }
  new Function('require', 'module', 'exports', ts.transpileModule(script, options).outputText)(need, module, module.exports)
  return module.exports.default
}

/** The real view and its components around the given loader; the shell is a stand-in. */
function loadView(loader: unknown) {
  const shell: Vue.FunctionalComponent = (_, { attrs, slots }) => Vue.h('shell', attrs, slots.default?.())
  shell.inheritAttrs = false
  const section = vue(load(SECTION, { '@/modules/study-pages/utils/study-reveal.util': reveal }))
  return load(VIEW, {
    '@/modules/study-pages/components/StudyClosing/StudyClosing.vue': vue(load(CLOSING_BLOCKS, {
      '@/modules/study-pages/components/StudyCollapsibleSection/StudyCollapsibleSection.vue': section,
      '@/modules/study-pages/utils/study-toc-model.util': tocModel,
    })),
    '@/modules/study-pages/components/StudyChecklist/StudyChecklist.vue':
      vue(load(CHECKLIST, { '@/modules/study-pages/utils/study-checklist-storage.util': storage })),
    '@/modules/content/utils/pick-locale.util': pickLocale,
    '@/modules/interview-qa/components/InterviewPinGate/InterviewPinGate.vue': vue(load(GATE)),
    '@/modules/study-pages/components/StudyCollapsibleSection/StudyCollapsibleSection.vue': section,
    '@/modules/study-pages/components/StudyJdSummary/StudyJdSummary.vue': vue(load(SUMMARY, {
      '@/modules/study-pages/components/StudyCollapsibleSection/StudyCollapsibleSection.vue': section,
      '@/modules/study-pages/utils/study-class.util': studyClass,
      '@/modules/study-pages/utils/study-markdown.util': markdown,
    })),
    '@/modules/study-pages/utils/study-pack-mapping.util': mapping,
    '@/modules/study-pages/components/InterviewQuestion/InterviewQuestion.vue': vue(load(CARD, {
      '@/modules/knowledge-base/utils/search-text.util': searchText,
      '@/modules/study-pages/utils/study-markdown.util': markdown,
    })),
    '@/modules/study-pages/components/StudySection/StudySection.vue': vue(load(LESSON, {
      '@/modules/study-pages/utils/study-class.util': studyClass,
      '@/modules/study-pages/utils/study-markdown.util': markdown,
      '@/modules/study-pages/components/KeyPoints/KeyPoints.vue':
        vue(load(POINTS, { '@/modules/study-pages/utils/study-markdown.util': markdown })),
      '@/modules/study-pages/components/CommonMistakes/CommonMistakes.vue':
        vue(load(MISTAKES, { '@/modules/study-pages/utils/study-markdown.util': markdown })),
      '@/modules/study-pages/components/StudyTable/StudyTable.vue': vue(load(TABLE)),
      '@/modules/study-pages/components/CodeExample/CodeExample.vue': vue(load(CODE)),
      '@/modules/study-pages/components/SelfCheck/SelfCheck.vue':
        vue(load(CHECK, { '@/modules/study-pages/utils/study-markdown.util': markdown })),
    })),
    '@/modules/study-pages/components/StudyShell/StudyShell.vue': vue(shell),
    '@/modules/study-pages/components/StudyToc/StudyToc.vue':
      vue(load(TOC, { '@/modules/study-pages/utils/study-reveal.util': reveal })),
    '@/modules/study-pages/composables/use-study-pack.composable': loader,
    '@/modules/study-pages/utils/study-reveal.util': reveal,
    '@/modules/study-pages/utils/study-toc-model.util': tocModel,
  })
}

// A tree just large enough for Vue to mount into.
class Node {
  children: Node[] = []
  parentElement: Node | null = null
  props: Record<string, any> = {}
  open = false
  scrollIntoView = vi.fn()
  focus = vi.fn()
  top = 0
  getBoundingClientRect() { return { top: this.top } }
  querySelector() { return null }
  constructor(public tagName: string, public text = '') {}
  hasAttribute(name: string) { return name in this.props }
  contains(other: Node | null): boolean { return !!other && (other === this || this.contains(other.parentElement)) }
  all(): Node[] { return [this, ...this.children.flatMap((child) => child.all())] }
}
function detach(node: Node) {
  node.parentElement?.children.splice(node.parentElement.children.indexOf(node), 1)
  node.parentElement = null
}
const renderer = (teleports: Node) => Vue.createRenderer<Node, Node>({
  createElement: (tag) => new Node(tag.toUpperCase()),
  createText: (text) => new Node('#text', text),
  createComment: () => new Node('#comment'),
  setText: (node, text) => { node.text = text },
  setElementText: (node, text) => { node.children = []; node.text = text },
  insert: (node, parent, anchor) => {
    detach(node)
    parent.children.splice(anchor ? parent.children.indexOf(anchor) : parent.children.length, 0, node)
    node.parentElement = parent
  },
  remove: detach,
  patchProp: (node, key, _, value) => { node.props[key] = value },
  parentNode: (node) => node.parentElement,
  nextSibling: (node) => node.parentElement?.children[node.parentElement.children.indexOf(node) + 1] ?? null,
  querySelector: () => teleports,
})

const localized = (text: string) => ({ en: text, vi: `${text} (vi)` })
const PACK = () => ({
  title: localized('Pack'),
  sections: ['one', 'two'].map((id) => ({ id, title: localized(`Title ${id}`), summary: localized(`About ${id}`) })),
})
let cached: object[]
// The pack that a `ready` answer carries.
let packed: () => object
const becomes = (state: string) => ({ state, pack: state === 'ready' ? packed() : null })

let data: Vue.Ref<ReturnType<typeof becomes>>, study: ReturnType<typeof standIn>
let root: Node, body: Node, unmount: (() => void) | undefined
let locale: Vue.Ref<string>, asked: string[], reload: ReturnType<typeof vi.fn>
let hash: string, status: number[], payload: { remove: ReturnType<typeof vi.fn> }, held: Record<string, unknown>
let translate: (key: string) => string, lockScroll: ReturnType<typeof vi.fn>
let router: { push: ReturnType<typeof vi.fn>; replace: ReturnType<typeof vi.fn> }, query: Record<string, string>
const WORDS = Object.fromEntries(['en', 'vi'].map((code) => [code, JSON.parse(readFileSync(`i18n/locales/${code}.json`, 'utf8'))]))
const word = (code: string, key: string): string | undefined => key.split('.').reduce((node: any, part) => node?.[part], WORDS[code])

function standIn() {
  return {
    state: Vue.computed(() => data.value.state), pack: Vue.computed(() => data.value.pack),
    unlocking: Vue.ref(false), unlockError: Vue.ref(''), submitPasscode: vi.fn(), askPin: vi.fn(),
  }
}
// Each observer the view makes, so a case can report what is on screen.
class Watcher {
  seen: Node[] = []
  disconnect = vi.fn()
  constructor(public report: (entries: object[]) => void, public options: { rootMargin?: string } = {}) { watchers.push(this) }
  observe(node: Node) { this.seen.push(node) }
}
let watchers: Watcher[]
let screen: { innerHeight: number; scrollY: number; location: object; addEventListener: unknown; removeEventListener: unknown }
let onResize: Set<unknown>
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
const nodes = () => [...root.all(), ...body.all()]
const byTag = (tag: string) => nodes().filter((node) => node.tagName === tag)
const byId = (id: string) => nodes().find((node) => node.props.id === id)
const text = (tag: string) => byTag(tag).map((node) => node.all().map((child) => child.text.trim()).join(''))
const markup = () => nodes().flatMap((node) => node.props.innerHTML ?? [])

const focused = () => nodes().filter((node) => node.focus.mock.calls.length).map((node) => node.props.id)

async function open(state: string, parts: Partial<ReturnType<typeof standIn>> = {}) {
  unmount?.()
  data = Vue.ref(becomes(state))
  study = { ...standIn(), ...parts }
  root = new Node('ROOT'); body = new Node('BODY')
  const view = loadView({ useStudyPack: async (slug: string) => { asked.push(slug); return study } })
  const app = renderer(body).createApp({ render: () => Vue.h(Vue.Suspense, null, { default: () => Vue.h(view, { slug: 'alpha' }) }) })
  app.config.globalProperties.$t = (key: string) => translate(key)
  app.mount(root)
  unmount = () => app.unmount()
  await settle()
}
async function become(state: string) {
  data.value = becomes(state)
  await settle()
}
async function click(label: string) {
  byTag('BUTTON').find((node) => node.text.trim() === label)!.props.onClick()
  await settle()
}

beforeEach(() => {
  packed = PACK
  cached = []
  locale = Vue.ref('en'); asked = []; reload = vi.fn(); hash = ''; status = []; payload = { remove: vi.fn() }
  held = { 'study-pack:alpha': PACK(), other: 1 }
  translate = (key) => key
  lockScroll = vi.fn()
  router = { push: vi.fn(), replace: vi.fn() }; query = {}
  const classList = { toggle: lockScroll, remove() {} }
  watchers = []; onResize = new Set()
  screen = {
    innerHeight: 800, scrollY: 0, location: { reload },
    addEventListener: (name: string, run: unknown) => { if (name === 'resize') onResize.add(run) },
    removeEventListener: (name: string, run: unknown) => { if (name === 'resize') onResize.delete(run) },
  }
  const globals = {
    __server__: false,
    __viewComputed__: (get: () => unknown) => {
      const value = Vue.computed(get)
      cached.push(value)
      return value
    },
    ref: Vue.ref, computed: Vue.computed, watch: Vue.watch, onMounted: Vue.onMounted, onBeforeUnmount: Vue.onBeforeUnmount,
    useI18n: () => ({ t: (key: string) => translate(key), locale }), useRoute: () => ({ hash, query, params: { slug: 'alpha' } }), useRouter: () => router,
    useRequestEvent: () => ({}), useNuxtApp: () => ({ payload: { data: held } }),
    setResponseStatus: (event: { api?: boolean; status?: number }, code: number) => {
      if (event.api) event.status = code // the pack API's answer
      else status.push(code) // the page's own answer
    },
    window: screen,
    IntersectionObserver: Watcher,
    getComputedStyle: () => ({ scrollMarginTop: '113px', scrollPaddingTop: '49px' }),
    document: {
      documentElement: { classList }, body: { classList },
      addEventListener() {}, removeEventListener() {},
      getElementById: (id: string) => (id === '__NUXT_DATA__' ? payload : byId(id) ?? null),
    },
  }
  for (const [name, value] of Object.entries(globals)) vi.stubGlobal(name, value)
})
afterEach(() => { unmount?.(); unmount = undefined; vi.unstubAllGlobals() })

describe('study page screen', () => {
  it('asks for the PIN with the study title and its own heading id, and passes the PIN on', async () => {
    await open('locked')
    expect(asked).toEqual(['alpha'])
    expect(byTag('SHELL')[0]!.props).toMatchObject({ title: 'studyPages.title', 'back-to': '/study-pages', 'back-label': 'studyPages.title' })
    const heading = byId('study-gate-title')
    const words = heading?.all().map((node) => node.text.trim()).join('')
    expect([heading?.tagName, words, byTag('DETAILS')]).toEqual(['H1', 'studyPages.pinTitle', []])
    expect(text('P')).toContain('studyPages.pinHint')
    // Part of the page under the top bar: not moved to `body`, not a dialog, scrolling not locked.
    const dialogs = nodes().filter((node) => node.props.role === 'dialog' || node.props['aria-modal'])
    expect([root.all().filter((node) => node.tagName === 'FORM').length, dialogs, lockScroll.mock.calls]).toEqual([1, [], []])
    byTag('INPUT')[0]!.props.onInput({ target: { value: '123456' } })
    byTag('FORM')[0]!.props.onSubmit({ preventDefault() {} })
    expect(study.submitPasscode).toHaveBeenCalledWith('123456')
    study.unlockError.value = 'auth.wrongCode'
    study.unlocking.value = true
    await settle()
    expect([text('P').includes('studyPages.wrongCode'), byTag('INPUT')[0]!.props.disabled]).toEqual([true, true])
  })

  it('puts focus in a PIN field that is part of the page each time it arrives, not in a modal one', async () => {
    const focusCalls = () => byTag('INPUT')[0]!.focus.mock.calls.length
    await open('locked')
    expect(focusCalls()).toBe(1)
    await become('expired')
    await become('locked')
    expect(focusCalls()).toBe(1) // the new field
    unmount!()
    root = new Node('ROOT'); body = new Node('BODY')
    const app = renderer(body).createApp(load(GATE), { open: true, unlocking: false, error: '' })
    app.config.globalProperties.$t = (key: string) => key
    app.mount(root)
    unmount = () => app.unmount()
    await settle()
    expect(focusCalls()).toBe(0)
  })

  it('shows the pack title and one closed section each, in the chosen language', async () => {
    await open('ready')
    expect([text('H1'), text('H2'), byTag('FORM')]).toEqual([['Pack'], ['Title one', 'Title two'], []])
    expect(byTag('DETAILS').map((node) => node.props.open)).toEqual([undefined, undefined])
    expect([byId('one')?.tagName, byId('two')?.tagName, markup()]).toEqual(['SECTION', 'SECTION', ['<p>About one</p>\n', '<p>About two</p>\n']])
    locale.value = 'vi'
    await settle()
    expect([text('H1'), text('H2')[0], markup()[0]]).toEqual([['Pack (vi)'], 'Title one (vi)', '<p>About one (vi)</p>\n'])
  })

  it('takes the pack off the screen when the session ends, with a way back to the PIN', async () => {
    await open('ready')
    await become('expired')
    expect([byTag('H1'), byTag('DETAILS'), byTag('FORM'), text('P')]).toEqual([[], [], [], ['auth.sessionExpired']])
    await click('interview.unlock')
    expect([study.askPin.mock.calls.length, reload.mock.calls.length]).toEqual([1, 0])
  })

  it('names a missing, unconfigured or failed load, with a retry only for the last', async () => {
    const screen = () => [text('P'), text('BUTTON'), byTag('FORM').length]
    await open('missing')
    expect(screen()).toEqual([['studyPages.notFound'], [], 0])
    await become('unconfigured')
    expect(screen()).toEqual([['auth.notConfigured'], [], 0])
    await become('error')
    expect(screen()).toEqual([['auth.networkError'], ['common.retry'], 0])
    await click('common.retry')
    expect([study.askPin.mock.calls.length, reload.mock.calls.length]).toEqual([0, 1])
  })
})

describe('study page screen after the server render', () => {
  it('opens, scrolls to and focuses the section in the fragment, on first load and after unlock', async () => {
    hash = '#two'
    for (const start of ['ready', 'locked']) {
      await open(start)
      await become('ready')
      const target = byId('two')!
      expect([focused(), target.focus.mock.calls], start).toEqual([['two'], [[{ preventScroll: true }]]])
      expect(target.scrollIntoView, start).toHaveBeenCalledWith({ block: 'start' })
      expect(byTag('DETAILS').map((node) => node.open), start).toEqual([false, true])
    }
  })

  it('moves nothing for another fragment, or when an open pack is replaced by a recheck', async () => {
    for (const other of ['', '#three', '#two__title']) {
      hash = other
      await open('ready')
      expect(focused(), other).toEqual([])
    }
    hash = '#one'
    await open('ready')
    await become('ready')
    expect(byId('one')!.focus).toHaveBeenCalledTimes(1)
  })

  it('drops the server payload script and its pack entry once mounted', async () => {
    await open('ready')
    expect(payload.remove).toHaveBeenCalledTimes(1)
    expect(held).toEqual({ other: 1 })
  })
})

describe('study page texts', () => {
  const STUDY = {
    en: ['Enter PIN', 'This page uses the same session as Interview Q&A. Enter the 6-digit code to open it.', 'Incorrect PIN.', 'Study page not found'],
    vi: ['Nhập mã PIN', 'Trang này dùng cùng phiên với Interview Q&A. Nhập mã 6 số để mở.', 'Mã PIN không đúng.', 'Không tìm thấy trang ôn tập'],
  }
  const INTERVIEW = {
    en: ['Enter PIN to view Interview Q&A', 'Incorrect code. You can still view.'],
    vi: ['Nhập mã để xem Interview Q&A', 'Mã không đúng. Bạn vẫn có thể xem.'],
  }

  it('has the study PIN and not-found texts in both languages and keeps the Interview ones', () => {
    for (const code of ['en', 'vi'] as const) {
      expect(['pinTitle', 'pinHint', 'wrongCode', 'notFound'].map((key) => word(code, `studyPages.${key}`)), code).toEqual(STUDY[code])
      expect([word(code, 'interview.pinTitle'), word(code, 'auth.wrongCode')], code).toEqual(INTERVIEW[code])
    }
  })

  it('has every key that the study screen and its PIN gate ask for, in both languages', () => {
    const source = readFileSync(VIEW, 'utf8') + readFileSync(GATE, 'utf8')
    const keys = [...source.matchAll(/'((?:studyPages|interview|auth|common)\.\w+)'/g)].map((match) => match[1]!)
    expect(keys).toContain('studyPages.wrongCode')
    for (const code of ['en', 'vi']) expect(keys.filter((key) => !word(code, key)), code).toEqual([])
  })

  it('words a wrong PIN from the shared PIN session for a study page, in the language shown', async () => {
    let answer = { status: 401, code: 'INVALID_PASSCODE' }
    translate = (key) => word(locale.value, key) ?? key
    vi.stubGlobal('useState', (_: string, init: () => unknown) => Vue.ref(init()))
    vi.stubGlobal('useRequestFetch', () => async () => ({}))
    vi.stubGlobal('$fetch', async () => {
      throw { statusCode: answer.status, data: { data: { code: answer.code } } }
    })
    const { useInterviewSession } = await import('@/modules/interview-qa/composables/use-interview-session.composable')
    const session = useInterviewSession('study-texts')
    await open('locked', { unlockError: session.unlockError, submitPasscode: vi.fn((pin: string) => session.submitPasscode(pin, async () => {})) })
    const alerts = () => byTag('P').filter((node) => node.props.role === 'alert').map((node) => node.text.trim())
    const enter = async () => {
      byTag('INPUT')[0]!.props.onInput({ target: { value: '000000' } })
      byTag('FORM')[0]!.props.onSubmit({ preventDefault() {} })
      await settle()
    }
    await enter()
    expect([alerts(), session.unlockError.value]).toEqual([[STUDY.en[2]], INTERVIEW.en[1]])
    locale.value = 'vi'
    await settle()
    expect(alerts()).toEqual([STUDY.vi[2]])
    await enter()
    expect(alerts()).toEqual([STUDY.vi[2]])
    answer = { status: 503, code: 'PASSCODE_NOT_CONFIGURED' }
    await enter()
    expect(alerts()).toEqual([word('vi', 'auth.notConfigured')])
  })
})

describe('study page contents', () => {
  const CLOSING = { interviewQuestions: [{}], questionsToAsk: [{}], checklist: [{}], sources: [{}] }
  const links = () => byTag('A').map((a) => [a.props.href, a.all().map((node) => node.text.trim()).join(''), a.props['aria-current']])
  const current = () => byTag('A').filter((a) => a.props['aria-current']).map((a) => a.props.href)
  const choose = async (index: number) => {
    byTag('A')[index]!.props.onClick({ button: 0, preventDefault: vi.fn() })
    await settle()
  }
  async function openWithClosingLists() {
    await open('ready')
    data.value = { state: 'ready', pack: { ...PACK(), ...CLOSING } }
    await settle()
  }

  it('lists the sections, then every closing block with entries, the first marked, in the chosen language', async () => {
    await openWithClosingLists()
    const closing = [['interview_questions', 'interviewQuestions'], ['questions_to_ask', 'askInterviewer'], ['checklist', 'checklist'], ['sources', 'sources']]
    expect(links()).toEqual([['#one', 'Title one', 'true'], ['#two', 'Title two', undefined],
      ...closing.map(([id, key]) => [`#closing_${id}`, `studyPages.${key}`, undefined])])
    locale.value = 'vi'
    await settle()
    expect(links().slice(0, 2).map((link) => link[1])).toEqual(['Title one (vi)', 'Title two (vi)'])
  })

  it('puts the sections after the list, in a grid from md, with nothing focusable around the list', async () => {
    await open('ready')
    const nav = byTag('NAV')[0]!
    const siblings = nav.parentElement!.children.filter((node) => node.tagName !== '#comment' && node.tagName !== '#text')
    expect(siblings.map((node) => node.tagName)).toEqual(['NAV', 'DIV'])
    expect(siblings[1]!.all().filter((node) => node.tagName === 'SECTION').map((node) => node.props.id)).toEqual(['one', 'two'])
    expect(String(nav.parentElement!.props.class)).toContain('md:grid md:grid-cols-[14rem_minmax(0,1fr)] md:items-start')
    expect(String(nav.parentElement!.props.class).split(' ')).toContain('print:block')
    for (let node: Node | null = nav; node; node = node.parentElement) expect(node.props.tabindex).toBeUndefined()
  })

  it('has no list and no title of a section when the pack is not on screen', async () => {
    for (const state of ['locked', 'expired', 'missing', 'unconfigured', 'error']) {
      await open('ready')
      await become(state)
      expect([byTag('NAV'), byTag('A'), JSON.stringify(nodes().map((node) => node.text)).includes('Title ')], state).toEqual([[], [], false])
    }
  })

  it('marks the chosen entry and names it in the address, replacing the history entry', async () => {
    query = { from: 'menu' }
    await open('ready')
    await choose(1)
    expect([current(), focused()]).toEqual([['#two'], ['two']])
    expect(router.replace.mock.calls).toEqual([[{ query: { from: 'menu' }, hash: '#two' }]])
    expect(router.push).not.toHaveBeenCalled()
  })

  it('marks the section the address names, and ignores a closing block that is not there', async () => {
    hash = '#two'
    await open('ready')
    expect(current()).toEqual(['#two'])
    hash = '#closing_sources'
    await open('ready')
    expect([current(), focused(), router.replace.mock.calls]).toEqual([['#one'], [], []])
  })
})

describe('study page current section', () => {
  const current = () => byTag('A').filter((a) => a.props['aria-current']).map((a) => a.props.href)
  const live = () => watchers.filter((watcher) => !watcher.disconnect.mock.calls.length)
  const atLine = () => live()[0]!
  const see = async (...seen: [string, boolean][]) => {
    atLine().report(seen.map(([id, isIntersecting]) => ({ target: { id }, isIntersecting })))
    await settle()
    return current()[0]
  }
  const atEnd = async (isIntersecting: boolean, scrollY: number) => {
    screen.scrollY = scrollY
    live()[1]!.report([{ isIntersecting }])
    await settle()
    return current()[0]
  }

  it('watches the listed sections down to a line under where a chosen one lands, and the end of the page', async () => {
    await open('ready')
    expect(live().length).toBe(2)
    expect(atLine().seen.map((node) => node.props.id)).toEqual(['one', 'two'])
    // 113 + 49 + 16 = 178 px from the top of an 800 px window.
    expect(atLine().options.rootMargin).toBe('0px 0px -622px 0px')
    const [marker] = live()[1]!.seen
    const elements = marker!.parentElement!.children.filter((node) => !node.tagName.startsWith('#'))
    expect([marker!.props['aria-hidden'], elements.map((node) => node.props.id ?? 'end')]).toEqual(['true', ['one', 'two', 'end']])
    screen.innerHeight = 150
    ;[...onResize].forEach((run) => (run as () => void)())
    expect([live().length, atLine().options.rootMargin, watchers.length]).toEqual([2, '0px 0px 0px 0px', 4])
  })

  it('marks the last section that reaches the line, and the first when none does', async () => {
    await open('ready')
    expect([await see(['two', true], ['one', true]), await see(['two', false]), await see(['two', true]),
      await see(['one', false], ['two', false])]).toEqual(['#two', '#one', '#two', '#one'])
    expect(router.replace).not.toHaveBeenCalled()
  })

  it('marks the last section at the end of a scrolled page, not of one that has not scrolled', async () => {
    await open('ready')
    await see(['one', true])
    expect([await atEnd(true, 0), await atEnd(true, 40), await atEnd(false, 40)]).toEqual(['#one', '#two', '#one'])
  })

  it.each([['chosen in the list', 24], ['named by the address', -24]])('keeps a section %s until it moves 24 px on screen', async (how, moved) => {
    hash = how === 'named by the address' ? '#two' : ''
    await open('ready')
    if (!hash) {
      byId('two')!.top = 0
      byTag('A')[1]!.props.onClick({ button: 0, preventDefault: vi.fn() })
      await settle()
    }
    expect(await see(['one', true])).toBe('#two')
    byId('two')!.top = moved - Math.sign(moved)
    expect(await see(['one', true])).toBe('#two')
    byId('two')!.top = moved
    expect(await see(['one', true])).toBe('#one')
    byId('two')!.top = 0
    expect(await see(['two', true])).toBe('#two') // released: back at its old place, it does not hold again
    expect(await see(['two', false])).toBe('#one')
  })

  it('stops watching when the pack leaves the screen or the page goes, and starts again with the pack', async () => {
    await open('ready')
    await become('ready')
    expect(watchers.length).toBe(2) // the same sections again
    await become('expired')
    expect([live(), watchers.length]).toEqual([[], 2])
    await become('ready')
    expect([live().length, onResize.size]).toEqual([2, 1])
    unmount!(); unmount = undefined
    expect([live(), onResize.size]).toEqual([[], 0])
  })
})

describe('study page role summary', () => {
  const JD = { id: 'jd-summary', title: localized('Job'), summary: localized('Aim **high**'), explanation: localized('The role'), keyPoints: [localized('Need')] }
  const ids = () => byTag('SECTION').map((node) => node.props.id)
  beforeEach(() => { packed = () => ({ ...PACK(), sections: [JD, ...PACK().sections] }) })

  it('draws a first jd-summary section as the role summary, above the list and the lessons', async () => {
    await open('ready')
    expect([ids(), byTag('DETAILS').map((node) => node.props.open)]).toEqual([['jd-summary', 'one', 'two'], [undefined, undefined, undefined]])
    const order = root.all()
    expect(order.indexOf(byTag('H1')[0]!)).toBeLessThan(order.indexOf(byId('jd-summary')!))
    expect(order.indexOf(byId('jd-summary')!)).toBeLessThan(order.indexOf(byTag('NAV')[0]!))
    expect(text('H2')).toEqual(['studyPages.roleNeeds', 'studyPages.pagePurpose', 'Title one', 'Title two'])
    expect(markup().slice(0, 3)).toEqual(['<p>The role</p>\n', '<p>Need</p>\n', '<p>Aim <strong>high</strong></p>\n'])
    expect(text('A')[0]).toBe('Job') // the contents list still names the section
    locale.value = 'vi'
    await settle()
    expect(markup()).toEqual(['<p>The role (vi)</p>\n', '<p>Need (vi)</p>\n', '<p>Aim <strong>high</strong> (vi)</p>\n', '<p>About one (vi)</p>\n', '<p>About two (vi)</p>\n'])
  })

  it('leaves a jd-summary that is not first as a lesson, with no summary', async () => {
    packed = () => ({ ...PACK(), sections: [...PACK().sections, JD] })
    await open('ready')
    expect([ids(), text('H2'), markup().length]).toEqual([['one', 'two', 'jd-summary'], ['Title one', 'Title two', 'Job'], 5])
  })

  it('opens and focuses the summary from the list and from the address, and watches it', async () => {
    await open('ready')
    expect(watchers[0]!.seen.map((node) => node.props.id)).toEqual(['jd-summary', 'one', 'two'])
    byTag('A')[0]!.props.onClick({ button: 0, preventDefault: vi.fn() })
    await settle()
    expect([focused(), byTag('DETAILS')[0]!.open]).toEqual([['jd-summary'], true])
    hash = '#jd-summary'
    for (const start of ['ready', 'locked']) {
      await open(start)
      await become('ready')
      expect([focused(), byTag('DETAILS')[0]!.open], start).toEqual([['jd-summary'], true])
    }
  })

  it('keeps no copy of pack text once the pack has left', async () => {
    // `_value` is what a computed holds now; reading `value` would rebuild it first.
    const kept = () => JSON.stringify(cached.map((value) => (value as { _value?: unknown })._value))
    await open('ready')
    expect(kept()).toContain('The role')
    await become('expired')
    expect(kept()).not.toMatch(/The role|Need|Aim|About|Title|Job|Pack/)
  })

  it('takes the summary off the page with the pack', async () => {
    for (const state of ['locked', 'expired', 'missing', 'unconfigured', 'error']) {
      await open('ready')
      await become(state)
      expect([Boolean(byId('jd-summary')), markup()], state).toEqual([false, []])
    }
  })
})

describe('study page lessons', () => {
  const FULL = { id: 'full', priority: 'P0', title: localized('Full'), summary: localized('In **short**'), explanation: localized('At `length`'), keyPoints: [localized('Keep **one**'), localized('Then `two`')], commonMistakes: [localized('Not **this**'), localized('Nor `that`')] }
  const chips = () => byTag('SPAN').filter((node) => 'data-mark' in node.props)
  beforeEach(() => { packed = () => ({ ...PACK(), sections: [FULL, ...PACK().sections] }) })

  it('shows the priority, then summary, explanation and both lists under their headings, as safe markdown', async () => {
    await open('ready')
    expect(chips().map((node) => [node.text, node.parentElement!.tagName])).toEqual([['P0', 'SUMMARY']])
    expect(text('H2')).toEqual(['Full', 'Title one', 'Title two'])
    expect(text('H3')).toEqual(['studyPages.summary', 'studyPages.explanation', 'studyPages.keyPoints', 'studyPages.commonMistakes', 'studyPages.summary', 'studyPages.summary'])
    expect(markup().slice(0, 2)).toEqual(['<p>In <strong>short</strong></p>\n', '<p>At <code>length</code></p>\n'])
    for (const heading of byTag('H3')) expect(heading.props.class).toBe(studyClass.STUDY_BLOCK_HEADING_CLASS)
    locale.value = 'vi'
    await settle()
    expect(markup()[1]).toBe('<p>At <code>length</code> (vi)</p>\n')
  })

  it('lists key points and mistakes one item each, in the chosen language, and takes them off with the pack', async () => {
    await open('ready')
    const inside = (id: string, tag: string) => byId(id)!.all().filter((node) => node.tagName === tag)
    const points = () => inside('full', 'LI').map((node) => [node.parentElement!.tagName, node.props.innerHTML])
    expect(points()).toEqual([['UL', '<p>Keep <strong>one</strong></p>\n'], ['UL', '<p>Then <code>two</code></p>\n'], ['UL', '<p>Not <strong>this</strong></p>\n'], ['UL', '<p>Nor <code>that</code></p>\n']])
    // A section with neither gets no list.
    expect(inside('one', 'UL')).toEqual([])
    locale.value = 'vi'
    await settle()
    expect([points()[0], points()[2]]).toEqual([['UL', '<p>Keep <strong>one</strong> (vi)</p>\n'], ['UL', '<p>Not <strong>this</strong> (vi)</p>\n']])
    await become('expired')
    expect([byTag('UL'), markup()]).toEqual([[], []])
  })

  it('shows a table of a lesson in the chosen language, and takes it off with the pack', async () => {
    const tables = [{ headers: [localized('Head')], rows: [[localized('Cell')]] }]
    packed = () => ({ ...PACK(), sections: [{ id: 'table', title: localized('Table'), tables }] })
    await open('ready')
    const cells = () => [...text('TH'), ...text('TD')]
    expect(cells()).toEqual(['Head', 'Cell'])
    locale.value = 'vi'
    await settle()
    expect(cells()).toEqual(['Head (vi)', 'Cell (vi)'])
    await become('expired')
    expect([byTag('TABLE'), cells()]).toEqual([[], []])
  })

  it('shows each diagram as preformatted text under the explanation, after the tables, in the chosen language', async () => {
    const diagrams = [localized('keel -> hull\n  |  mast'), localized('**as written**')]
    const tables = [{ headers: [], rows: [[localized('Cell')]] }]
    packed = () => ({ ...PACK(), sections: [
      { id: 'full', title: localized('Full'), explanation: localized('Long'), tables, diagrams, keyPoints: [localized('Point')] },
      { id: 'drawn', title: localized('Drawn'), diagrams: [localized('bow -> stern')] },
      { id: 'blank', title: localized('Blank'), diagrams: [{ en: '', vi: '' }] },
    ] })
    await open('ready')
    const shown = (id: string) => byId(id)!.all().filter((node) => ['H3', 'TABLE', 'PRE', 'UL'].includes(node.tagName))
      .map((node) => node.text || node.tagName)
    expect([shown('full'), shown('drawn'), shown('blank')]).toEqual([
      ['studyPages.explanation', 'TABLE', 'keel -> hull\n  |  mast', '**as written**', 'studyPages.keyPoints', 'UL'],
      ['studyPages.explanation', 'bow -> stern'],
      [],
    ])
    expect(byTag('PRE').map((node) => [node.props.tabindex, node.props.innerHTML])).toEqual(Array(3).fill(['0', undefined]))
    locale.value = 'vi'
    await settle()
    expect(shown('drawn')[1]).toBe('bow -> stern (vi)')
    await become('expired')
    expect(byTag('PRE')).toEqual([])
  })

  it('shows each code example as preformatted text in the chosen language, and takes it off with the pack', async () => {
    const codeExamples = [{ lang: 'ts', code: localized('const keel = 1') }, { lang: 'sh', code: localized('  echo **as written**\n') }]
    packed = () => ({ ...PACK(), sections: [{ id: 'code', title: localized('Code'), codeExamples }] })
    await open('ready')
    const examples = () => byTag('CODE').map((node) => [node.parentElement!.tagName, node.parentElement!.props.tabindex, node.text, node.props.innerHTML])
    expect(examples()).toEqual([['PRE', '0', 'const keel = 1', undefined], ['PRE', '0', '  echo **as written**\n', undefined]])
    locale.value = 'vi'
    await settle()
    expect(examples()[0]![2]).toBe('const keel = 1 (vi)')
    await become('expired')
    expect([byTag('PRE'), byTag('CODE')]).toEqual([[], []])
  })

  it('asks each self-check question after the mistakes, shows an answer only while it is open, and forgets it with the pack', async () => {
    const check = (question: string, answer: string) => ({ question: localized(question), answer: localized(answer) })
    const selfCheck = [check('Which **kite**?', 'The **red** one'), check('Which reel?', 'The `old` one')]
    packed = () => ({ ...PACK(), sections: [{ id: 'quiz', title: localized('Quiz'), commonMistakes: [localized('Only mistake')], selfCheck }] })
    await open('ready')
    const section = () => byId('quiz')!.all()
    const headings = () => section().filter((node) => node.tagName === 'H3').map((node) => node.text)
    const buttons = () => section().filter((node) => node.tagName === 'BUTTON')
    const answers = () => markup().filter((html) => html.includes(' one'))
    const press = async (index: number) => { buttons()[index]!.props.onClick(); await settle() }
    expect(headings()).toEqual(['studyPages.commonMistakes', 'studyPages.selfCheck'])
    // The question is text, as the pack wrote it, and no answer is in the page yet.
    expect([text('P'), buttons().map((node) => node.text), answers()])
      .toEqual([['Which **kite**?', 'Which reel?'], ['studyPages.showAnswer', 'studyPages.showAnswer'], []])
    const [mistakes, asked] = headings().map((label) => {
      const block = section().find((node) => node.text === label)!.parentElement!
      return { block, body: block.children.filter((node) => !node.tagName.startsWith('#'))[1]! }
    })
    // The same gaps and the same look of pack text as the block above, with a gap between the questions.
    expect([asked!.block.props.class, asked!.body.props.class]).toEqual([mistakes!.block.props.class, mistakes!.body.props.class])
    expect(asked!.body.children.find((node) => node.tagName === 'DIV')!.props.class).toBe('[&>*+*]:mt-4')
    await press(0)
    expect([buttons().map((node) => node.text), answers()])
      .toEqual([['studyPages.hideAnswer', 'studyPages.showAnswer'], ['<p>The <strong>red</strong> one</p>\n']])
    locale.value = 'vi'
    await settle()
    expect([text('P'), answers()]).toEqual([['Which **kite**? (vi)', 'Which reel? (vi)'], ['<p>The <strong>red</strong> one (vi)</p>\n']])
    await become('expired')
    expect([byTag('P').filter((node) => node.text.startsWith('Which')), answers()]).toEqual([[], []])
    await become('ready')
    expect([buttons().map((node) => node.text), answers()]).toEqual([['studyPages.showAnswer', 'studyPages.showAnswer'], []])
  })

  it('shows each list under its own heading, and only when it has items', async () => {
    packed = () => ({ ...PACK(), sections: [
      { id: 'points', title: localized('Points'), keyPoints: [localized('Only point')] },
      { id: 'mistakes', title: localized('Mistakes'), commonMistakes: [localized('Only mistake')] },
    ] })
    await open('ready')
    const shown = (id: string) => byId(id)!.all().flatMap((node) =>
      node.tagName === 'H3' ? [node.text] : node.tagName === 'LI' ? [node.props.innerHTML] : [])
    expect([shown('points'), shown('mistakes')]).toEqual([
      ['studyPages.keyPoints', '<p>Only point</p>\n'],
      ['studyPages.commonMistakes', '<p>Only mistake</p>\n'],
    ])
  })

  it('draws no frame around a block, with one gap above its heading and a small one under it', async () => {
    await open('ready')
    for (const heading of byTag('H3')) {
      const block = heading.parentElement!
      const elements = block.children.filter((node) => !node.tagName.startsWith('#'))
      const body = elements[elements.indexOf(heading) + 1]!
      expect([block.props.class, String(body.props.class).split(' ')[0]]).toEqual(['mt-6 first:mt-4', 'mt-1'])
    }
  })

  it('draws no frame around a section, and one small gap above each', async () => {
    await open('ready')
    for (const section of byTag('SECTION')) {
      expect(String(section.props.class)).not.toMatch(/border|bg-|rounded|shadow|ring|(^| )p-/)
      expect(String(section.props.class).split(' ').filter((name) => /^m[tby]-/.test(name))).toEqual(['mt-4'])
    }
  })
})

describe('study page interview questions', () => {
  const ID = 'closing_interview_questions'
  const item = (n: number) => ({ question: localized(`Which **kite** ${n}?`), shortAnswer: localized(`The **short** ${n}`), detailedAnswer: localized(`The \`long\` ${n}`) })
  const cards = () => byTag('ARTICLE')
  const reveals = () => cards().map((card) => card.all().find((node) => node.tagName === 'BUTTON')!)
  const shown = () => reveals().map((node) => [node.text.trim(), node.props['aria-expanded']])
  const long = () => markup().filter((html) => html.includes('<code>long</code>'))
  const press = async (index: number) => { reveals()[index]!.props.onClick(); await settle() }
  const CLOSED = ['studyPages.showDetail', false]
  beforeEach(() => { packed = () => ({ ...PACK(), interviewQuestions: [item(1), item(2)] }) })

  it('asks each question after the lessons, in a closed block the contents list names, with only its short answer', async () => {
    await open('ready')
    expect(byTag('SECTION').map((node) => node.props.id)).toEqual(['one', 'two', ID])
    expect([byTag('DETAILS').map((node) => node.props.open), byId(ID)!.all().find((node) => node.tagName === 'H2')!.text]).toEqual([[undefined, undefined, undefined], 'studyPages.interviewQuestions'])
    expect(byTag('A').at(-1)!.props.href).toBe(`#${ID}`)
    // The question is text, as the pack wrote it. The short answer is markdown. No detailed answer is in the page.
    expect([cards().map((node) => node.props.id), text('H3').slice(-2), markup().slice(-2), long(), shown()]).toEqual([
      ['iq_1', 'iq_2'], ['Which **kite** 1?', 'Which **kite** 2?'],
      ['<p>The <strong>short</strong> 1</p>\n', '<p>The <strong>short</strong> 2</p>\n'], [], [CLOSED, CLOSED],
    ])
    // A long word wraps in the card, and no paragraph margin is left under an answer. On paper there is no button,
    // and code wraps with no fill.
    for (const card of cards()) {
      expect(String(card.props.class).split(' ')).toEqual(expect.arrayContaining(['mt-4', 'break-words', '[&_.prose-doc>:last-child]:mb-0', 'print:[&>button]:hidden',
        'print:[&_pre]:whitespace-pre-wrap', 'print:[&_pre_code]:break-words', 'print:[&_pre]:bg-transparent', 'print:[&_pre]:text-ink']))
    }
  })

  it('shows each detailed answer only while it is open, in the chosen language', async () => {
    await open('ready')
    await press(1)
    expect([shown(), long()]).toEqual([[CLOSED, ['studyPages.hideDetail', true]], ['<p>The <code>long</code> 2</p>\n']])
    await press(0)
    locale.value = 'vi'
    await settle()
    expect([text('H3').at(-2), long()]).toEqual(['Which **kite** 1? (vi)', ['<p>The <code>long</code> 1 (vi)</p>\n', '<p>The <code>long</code> 2 (vi)</p>\n']])
    await press(1)
    expect(long()).toEqual(['<p>The <code>long</code> 1 (vi)</p>\n'])
  })

  it('keeps an open answer through a recheck, and forgets it and every question with the pack', async () => {
    await open('ready')
    await press(0)
    await become('ready')
    expect(long()).toHaveLength(1)
    for (const state of ['locked', 'expired', 'missing', 'unconfigured', 'error']) {
      await become(state)
      expect([cards(), markup(), JSON.stringify(nodes().map((node) => node.text)).includes('kite')], state).toEqual([[], [], false])
      expect(JSON.stringify(cached.map((value) => (value as { _value?: unknown })._value)), state).not.toMatch(/kite|short|long/)
      await become('ready')
      expect([shown(), long()], state).toEqual([[CLOSED, CLOSED], []])
      await press(0)
    }
  })

  it('draws no block and no contents entry for a pack with no question', async () => {
    hash = `#${ID}`
    for (const questions of [undefined, []]) {
      packed = () => ({ ...PACK(), interviewQuestions: questions })
      await open('ready')
      expect([byId(ID), cards(), byTag('A').map((node) => node.props.href), focused()]).toEqual([undefined, [], ['#one', '#two'], []])
    }
  })

  it('opens and focuses the block from the list and from the address, and marks it at the end of the page', async () => {
    await open('ready')
    expect(watchers[0]!.seen.map((node) => node.props.id)).toEqual(['one', 'two', ID])
    byTag('A')[2]!.props.onClick({ button: 0, preventDefault: vi.fn() })
    await settle()
    expect([focused(), byTag('DETAILS').map((node) => node.open), router.replace.mock.calls[0]![0].hash]).toEqual([[ID], [false, false, true], `#${ID}`])
    hash = `#${ID}`
    for (const start of ['ready', 'locked']) {
      await open(start)
      await become('ready')
      expect([focused(), byTag('DETAILS')[2]!.open], start).toEqual([[ID], true])
    }
    hash = ''
    await open('ready')
    screen.scrollY = 40
    watchers.at(-1)!.report([{ isIntersecting: true }])
    await settle()
    expect(byTag('A').filter((node) => node.props['aria-current']).map((node) => node.props.href)).toEqual([`#${ID}`])
  })
})

describe('study page closing blocks', () => {
  const IDS = ['closing_questions_to_ask', 'closing_checklist', 'closing_sources']
  const HOSTILE = '<img src=x onerror=alert(1)> **bold** [link](javascript:alert(2))'
  const lists = () => ({
    questionsToAsk: [localized('Which **kite**?'), localized(HOSTILE)],
    checklist: [{ id: 'reel', text: localized('Pack the reel') }, { id: 'bad', text: localized(HOSTILE) }],
    sources: [{ title: localized('Guide'), url: 'https://example.com/guide' }, { title: localized(HOSTILE), url: '/docs/en/kite#tail' }],
  })
  const withLists = (more: object) => () => ({ ...PACK(), ...more })
  const block = (id: string) => byId(id)!.all()
  const items = (id: string) => block(id).filter((node) => node.tagName === 'LI').map((li) => li.all().map((node) => node.text.trim()).join(''))
  const anchors = () => block('closing_sources').filter((node) => node.tagName === 'A')
  const listed = () => byTag('A').map((a) => a.props.href).filter((href) => href.startsWith('#closing_'))
  beforeEach(() => { packed = withLists(lists()) })

  it('shows the three blocks closed after the interview questions, with all pack text as text', async () => {
    packed = withLists({ ...lists(), interviewQuestions: [{ question: localized('Why?') }] })
    await open('ready')
    expect(byTag('SECTION').map((node) => node.props.id)).toEqual(['one', 'two', 'closing_interview_questions', ...IDS])
    expect(byTag('DETAILS').slice(-3).map((node) => node.props.open)).toEqual([undefined, undefined, undefined])
    // The third name is the title of the closed reset dialog.
    expect(text('H2').slice(-4)).toEqual(['studyPages.askInterviewer', 'studyPages.checklist', 'studyPages.resetConfirm', 'studyPages.sources'])
    expect(IDS.map(items)).toEqual([['Which **kite**?', HOSTILE], ['Pack the reel', HOSTILE], ['Guide↗', `${HOSTILE}↗`]])
    expect(IDS.flatMap((id) => block(id).flatMap((node) => node.props.innerHTML ?? []))).toEqual([])
    expect(IDS.flatMap(block).filter((node) => ['IMG', 'H3'].includes(node.tagName))).toEqual([])
    // Only the checklist has controls: one box for each item.
    expect(IDS.map((id) => block(id).filter((node) => node.tagName === 'INPUT').length)).toEqual([0, 2, 0])
    // One gap above each block, long words wrap, and only the two plain lists have bullets.
    const classes = (node: Node) => String(node.props.class).split(' ')
    for (const id of ['closing_interview_questions', ...IDS]) expect(classes(byId(id)!), id).toContain('mt-4')
    // The end-of-page marker stays after the last block.
    expect(byId(IDS[2]!)!.parentElement!.children.filter((node) => !node.tagName.startsWith('#')).at(-1)!.props['aria-hidden']).toBe('true')
    expect(IDS.flatMap(block).filter((node) => node.tagName === 'UL').map((ul) => [classes(ul).includes('break-words'), classes(ul).includes('list-disc')]))
      .toEqual([[true, true], [true, false], [true, false]])
    // The arrow is for the eye only.
    expect(anchors().map((a) => a.all().find((node) => node.tagName === 'SPAN')!.props['aria-hidden'])).toEqual(['true', 'true'])
    locale.value = 'vi'
    await settle()
    expect(IDS.map((id) => items(id)[0])).toEqual(['Which **kite**? (vi)', 'Pack the reel (vi)', 'Guide (vi)↗'])
  })

  it('links a source only for an https: address or a path under /docs/, in a new tab that learns nothing of this one', async () => {
    const urls = ['https://example.com/a', 'javascript:alert(1)', 'data:text/html,x', 'vbscript:x', 'http://example.com', '//example.com', '/docs/../api/study-pages', '/docs/en/kite']
    packed = withLists({ sources: urls.map((url, index) => ({ title: localized(`Source ${index}`), url })) })
    await open('ready')
    expect(anchors().map((a) => [a.props.href, a.props.target, a.props.rel]))
      .toEqual(['https://example.com/a', '/docs/en/kite'].map((href) => [href, '_blank', 'noopener noreferrer']))
    // A refused address leaves its title, and is in the page nowhere.
    expect(items('closing_sources')).toEqual(urls.map((_, index) => `Source ${index}${[0, 7].includes(index) ? '↗' : ''}`))
    expect(JSON.stringify(block('closing_sources').map((node) => [node.text, node.props.href]))).not.toMatch(/javascript|data:|vbscript|http:|api/)
  })

  it('draws a block and its contents entry only for a list with entries', async () => {
    for (const [field, id] of [['questionsToAsk', IDS[0]], ['checklist', IDS[1]], ['sources', IDS[2]]] as const) {
      packed = withLists({ questionsToAsk: [], checklist: [], sources: [], [field]: lists()[field] })
      await open('ready')
      expect([byTag('SECTION').map((node) => node.props.id), listed()], field).toEqual([['one', 'two', id], [`#${id}`]])
    }
    for (const empty of [{}, { questionsToAsk: [], checklist: [], sources: [] }]) {
      packed = withLists(empty)
      await open('ready')
      expect([byTag('SECTION').map((node) => node.props.id), listed(), byTag('LI').length]).toEqual([['one', 'two'], [], 2])
    }
  })

  it('opens and focuses each block from the list and from the address, and takes all of it off with the pack', async () => {
    await open('ready')
    for (const [index, id] of IDS.entries()) {
      byTag('A')[2 + index]!.props.onClick({ button: 0, preventDefault: vi.fn() })
      await settle()
      expect([focused().includes(id), byId(id)!.all().find((node) => node.tagName === 'DETAILS')!.open], id).toEqual([true, true])
    }
    hash = `#${IDS[2]}`
    for (const start of ['ready', 'locked']) {
      await open(start)
      await become('ready')
      expect(focused(), start).toEqual([IDS[2]])
    }
    // One screen from here, so no computed of an earlier one is read below.
    cached = []
    await open('ready')
    for (const state of ['locked', 'expired', 'missing', 'unconfigured', 'error']) {
      await become(state)
      expect([IDS.filter(byId), byTag('LI')], state).toEqual([[], []])
      expect(JSON.stringify(cached.map((value) => (value as { _value?: unknown })._value)), state).not.toMatch(/kite|reel|Guide|example|docs/)
      await become('ready')
    }
  })

  it('keeps the ticks under the pack of the address, and shows none once the session ends', async () => {
    const saved = new Map([['study-checklist:alpha', '{"v":1,"checked":["bad"]}']])
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => void saved.set(key, value),
    })
    const boxes = () => byTag('INPUT').map((box) => box.props.checked)
    await open('ready')
    expect(boxes()).toEqual([false, true])
    byTag('INPUT')[0]!.props.onChange()
    await become('expired')
    expect(boxes()).toEqual([])
    expect([...saved]).toEqual([['study-checklist:alpha', '{"v":1,"checked":["reel","bad"]}']])
    await become('ready')
    expect(boxes()).toEqual([true, true])
  })

  it('lets the checklist slot replace the plain list, with the items', async () => {
    const section = vue(load(SECTION, { '@/modules/study-pages/utils/study-reveal.util': reveal }))
    const closing = load(CLOSING_BLOCKS, {
      '@/modules/study-pages/components/StudyCollapsibleSection/StudyCollapsibleSection.vue': section,
      '@/modules/study-pages/utils/study-toc-model.util': tocModel,
    })
    unmount?.()
    root = new Node('ROOT'); body = new Node('BODY')
    const app = renderer(body).createApp({ render: () => Vue.h(closing,
      { questionsToAsk: [], sources: [], checklist: [{ id: 'reel', text: 'Pack the reel' }] },
      { checklist: ({ items }: { items: { id: string }[] }) => Vue.h('boxes', items.map((item) => item.id).join()) }) })
    app.mount(root)
    unmount = () => app.unmount()
    expect([text('BOXES'), byTag('LI')]).toEqual([['reel'], []])
  })
})

// The real page, view, loader and pack API, rendered as the server renders them.
describe('study page route', () => {
  const PIN = '123456'
  const MARK = 'FICTIONAL-PACK-TEXT'
  const REPLY = 'FICTIONAL-ANSWER'
  // Made-up attempts to get an element, a handler or a link out of pack text.
  const HOSTILE = [
    '<img src=x onerror=alert(1)>', '<script>alert(2)</script>', '<a href="javascript:alert(3)">a</a>',
    '[b](javascript:alert(4)) ![c](javascript:alert(5)) <javascript:alert(6)>', '[d]: javascript:alert(7)\n\n[d]',
    '`<pre>` <svg onload=alert(8)>', '```"><script>\n</code></pre><iframe src=x>\n```',
    'a <kbd> b <img src=y onerror=alert(9) c',
    '</li></ul><img src=z onerror=alert(11)>',
    '![<img src=y onerror=alert(10)>](y)', '| a |\n| - |\n| b |',
  ].join('\n\n')
  // Every element this page may hold once a pack is open.
  const ALLOWED = 'a article br button code details dialog div em h1 h2 h3 input label li main nav ol p pre section shell span strong summary table tbody td th thead tr ul'.split(' ')
  let written: string, rendered: string, addresses: string[]
  let cookies: Record<string, string>, sent: string[], broken: boolean
  let headers: Record<string, string>, head: any, states: Map<string, Vue.Ref>, loaded: unknown[]

  beforeEach(() => {
    broken = false
    written = MARK
    addresses = ['https://example.com/guide', '/docs/en/example#intro']
    vi.stubEnv('INTERVIEW_PASSCODE', PIN)
    const globals = {
      __server__: true, onUnmounted: Vue.onUnmounted,
      useState: (key: string, init: () => unknown) => states.get(key) ?? states.set(key, Vue.ref(init())).get(key),
      useAsyncData: async (_: string, handler: () => Promise<unknown>) => {
        const data = Vue.ref(await handler())
        loaded.push(data.value)
        return { data }
      },
      useRequestFetch: () => async (url: string) => {
        sent.push(url)
        const handler = (await import('../server/api/study-pages/[slug].get')).default as (event: unknown) => unknown
        const event = { api: true, status: 200, slug: url.split('/')[3] }
        const body = await handler(event)
        const code = broken ? 500 : event.status
        if (code >= 400) throw Object.assign(new Error(url), { statusCode: code })
        return body
      },
      useResponseHeader: (name: string) => ({ set value(value: string) { headers[name] = value } }),
      useHead: (input: unknown) => { head = input },
      useStorage: () => ({ getItem: async (rel: string) => (rel === 'study-packs/index.json'
        ? [{ slug: 'alpha', status: 'published' }, { slug: 'draft', status: 'draft' }]
        : { slug: rel.split('/')[1], status: 'published', title: localized(written), sections: ['jd-summary', 'one'].map((id) => ({
          id, priority: written, title: localized(written), summary: localized(written), explanation: localized(written), keyPoints: [localized(written)], commonMistakes: [localized(written)],
          tables: [{ headers: [localized(written)], rows: [[localized(written)]] }], diagrams: [localized(written)],
          codeExamples: [{ lang: written, code: localized(written) }],
          selfCheck: [{ question: localized(written), answer: localized(`${REPLY} ${written}`) }],
        })), interviewQuestions: [{ question: localized(written), shortAnswer: localized(written), detailedAnswer: localized(`${REPLY} ${written}`) }],
            questionsToAsk: [localized(written)], checklist: [{ id: 'todo', text: localized(written) }],
            sources: addresses.map((url) => ({ title: localized(written), url })) }) }),
      defineEventHandler: (handler: unknown) => handler,
      getRouterParam: (event: { slug: string }) => event.slug,
      getHeader: () => undefined, setHeader: () => {},
      getCookie: (_: unknown, name: string) => cookies[name],
    }
    for (const [name, value] of Object.entries(globals)) vi.stubGlobal(name, value)
  })
  afterEach(() => vi.unstubAllEnvs())

  /** Everything the response carries: HTML, teleported HTML and the payload values. */
  async function visit(jar: Record<string, string> = {}, slug = 'alpha') {
    cookies = jar; sent = []; headers = {}; status = []; states = new Map(); loaded = []
    vi.stubGlobal('useRoute', () => ({ hash: '', params: { slug } }))
    const view = loadView(await import('@/modules/study-pages/composables/use-study-pack.composable'))
    const page = load(PAGE, { '@/modules/study-pages/views/StudyPackView.vue': vue(view) })
    const app = Vue.createSSRApp(page)
    app.config.globalProperties.$t = (key: string) => key
    const context: { teleports?: Record<string, string> } = {}
    const html = await renderToString(app, context)
    rendered = html + (context.teleports?.body ?? '')
    return rendered + JSON.stringify([loaded, [...states].map(([, value]) => value.value)])
  }
  const session = () => ({ sf_interview_session: issueInterviewToken().token })

  it('renders the PIN gate and no pack text without a valid interview session', async () => {
    const visitors: Record<string, string>[] = [
      {},
      { sf_interview_session: issueInterviewToken(Date.now() - 13 * 3600_000).token },
      { sf_interview_session: 'forged.token' },
      { sf_edit_session: issueEditToken().token },
    ]
    for (const jar of visitors) {
      const out = await visit(jar)
      expect([out.includes('id="study-gate-title"'), out.includes(MARK), status, sent])
        .toEqual([true, false, [], ['/api/study-pages/alpha']])
      expect(out).not.toContain('data-study-toc')
      expect(out).not.toMatch(/role="dialog"|aria-modal/)
    }
    const unlocked = await visit(session())
    expect([unlocked.includes(MARK), unlocked.includes('data-study-toc'), unlocked.includes('href="#one"')]).toEqual([true, true, true])
    expect(rendered.indexOf('id="jd-summary"')).toBeGreaterThan(-1)
  })

  it('turns no pack text into an element, a handler or a link', async () => {
    written = HOSTILE
    // A source address that stays inside its attribute, one that is refused, and one of hostile text.
    addresses = ['https://example.com/"onmouseover="alert(13)', 'javascript:alert(14)', 'data:text/html,<script>alert(15)</script>', HOSTILE]
    await visit(session())
    const tags = rendered.match(/<[^>]*>/g)!
    expect(tags.filter((tag) => /^<(script|img|svg|iframe|object|embed|style|link|meta|base)\b|\son\w+=|javascript:/i.test(tag))).toEqual([])
    // The contents list, and the one source address that may be linked, encoded.
    expect(tags.filter((tag) => /^<a\b/.test(tag) && !/href="#(jd-summary|one|closing_(interview_questions|questions_to_ask|checklist|sources))"/.test(tag)))
      .toEqual([expect.stringMatching(/^<a href="https:\/\/example\.com\/%22onmouseover=%22alert\(13\)" target="_blank" rel="noopener noreferrer" /)])
    expect(tags.filter((tag) => /^<[a-z]/i.test(tag) && !ALLOWED.includes(/^<([a-z0-9-]+)/i.exec(tag)![1]!))).toEqual([])
    expect(rendered).toContain('&lt;img src=x onerror=alert(1)&gt;')
    // Both lists were drawn, so the checks above cover them.
    const [points, mistakes] = rendered.split('studyPages.keyPoints</h3>')[1]!.split('studyPages.commonMistakes</h3>')
    expect(points).toContain('&lt;img src=z onerror=alert(11)&gt;')
    expect(mistakes).toContain('&lt;img src=z onerror=alert(11)&gt;')
    // So were the table, the diagram and the code example.
    for (const cell of ['th', 'td', 'pre', 'code']) expect(rendered).toMatch(new RegExp(`<${cell} [^>]*>[^<]*&lt;img src=z onerror=alert\\(11\\)&gt;`))
    // So was the self-check question, as text.
    expect(rendered.split('studyPages.selfCheck</h3>')[1]).toContain('&lt;img src=z onerror=alert(11)&gt;')
    // So were the interview question, as text, and its short answer, as safe markdown.
    // Cut at the end of the card, so a block after it cannot stand in for the short answer.
    const [question, short] = rendered.split('id="iq_1"')[1]!.split('</article>')[0]!.split('</h3>')
    expect(question).toContain('&lt;img src=z onerror=alert(11)&gt;')
    expect(short).toContain('&lt;img src=z onerror=alert(11)&gt;')
    // So were the closing blocks: each question, checklist item and source title, as text.
    const [asked, todo, sources] = rendered.split(/<section id="closing_(?:questions_to_ask|checklist|sources)"/).slice(1)
    for (const block of [asked, todo, sources]) expect(block).toContain('&lt;img src=z onerror=alert(11)&gt;')
    expect(sources!.match(/<li\b/g)).toHaveLength(addresses.length)
  })

  it('turns no pack text into markup in a detailed answer opened in the browser', async () => {
    vi.stubGlobal('__server__', false)
    packed = () => ({ ...PACK(), interviewQuestions: [{ question: localized(HOSTILE), shortAnswer: localized(HOSTILE), detailedAnswer: localized(`${REPLY} ${HOSTILE}`) }] })
    await open('ready')
    byTag('ARTICLE')[0]!.all().find((node) => node.tagName === 'BUTTON')!.props.onClick()
    await settle()
    const detail = markup().filter((html) => html.includes(REPLY))
    expect(detail).toHaveLength(1)
    const tags = markup().join('').match(/<[^>]*>/g)!
    expect(tags.filter((tag) => /^<(script|img|svg|iframe|object|embed|style|link|meta|base|a)\b|\son\w+=|javascript:/i.test(tag))).toEqual([])
    expect(detail[0]).toContain('&lt;img src=z onerror=alert(11)&gt;')
  })

  it('leaves every self-check answer and detailed answer out of the page as drawn, and sends them only with a session', async () => {
    expect(await visit()).not.toContain(REPLY)
    // The data sent for the browser to start from holds the whole pack. The view removes it once it is mounted.
    expect(await visit(session())).toContain(REPLY)
    expect(rendered).toContain('studyPages.showAnswer')
    expect(rendered).toContain('studyPages.showDetail')
    expect(rendered).not.toContain(REPLY)
  })

  it('answers 404 after a session for an unknown, draft or malformed slug, and shows the gate without one', async () => {
    for (const slug of ['nope', 'draft', 'Not a slug']) {
      expect([(await visit({}, slug)).includes('study-gate-title'), status], slug).toEqual([true, []])
      expect([(await visit(session(), slug)).includes('studyPages.notFound'), status], slug).toEqual([true, [404]])
    }
  })

  it('shows not-configured even with a valid token', async () => {
    const jar = session()
    vi.stubEnv('INTERVIEW_PASSCODE', 'abc')
    const out = await visit(jar)
    expect([out.includes('auth.notConfigured'), out.includes(MARK), status]).toEqual([true, false, []])
  })

  it('forbids storing the HTML in every state, and takes title and meta from the app', async () => {
    const check = async (expected: string, visiting: () => Promise<string>) => {
      expect((await visiting()).includes(expected), expected).toBe(true)
      expect(headers, expected).toEqual({ 'cache-control': 'private, no-store' })
    }
    await check('study-gate-title', () => visit())
    await check(MARK, () => visit(session()))
    await check('studyPages.notFound', () => visit(session(), 'nope'))
    expect([head.title(), head.meta]).toEqual(['studyPages.title', [{ name: 'robots', content: 'noindex, nofollow' }]])
    expect(JSON.stringify(head)).not.toContain(MARK)
    broken = true
    await check('auth.networkError', () => visit())
    broken = false
    vi.stubEnv('INTERVIEW_PASSCODE', 'abc')
    await check('auth.notConfigured', () => visit())
  })
})
