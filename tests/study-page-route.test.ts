import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as Vue from 'vue'
import { compileScript, parse } from 'vue/compiler-sfc'
import * as pickLocale from '@/modules/content/utils/pick-locale.util'
import * as reveal from '@/modules/study-pages/utils/study-reveal.util'

// Real .vue files with Nuxt's auto-imports stubbed. All pack text is fictional.
const VIEW = 'src/modules/study-pages/views/StudyPackView.vue'
const GATE = 'src/modules/interview-qa/components/InterviewPinGate/InterviewPinGate.vue'
const SECTION = 'src/modules/study-pages/components/StudyCollapsibleSection/StudyCollapsibleSection.vue'

/** `import.meta` cannot run here, so the two flags become the `__server__` global. */
function load(file: string, modules: Record<string, unknown> = {}): Vue.Component {
  const source = readFileSync(file, 'utf8')
    .replaceAll('import.meta.server', '__server__').replaceAll('import.meta.client', '!__server__')
  const script = compileScript(parse(source).descriptor, { id: file, inlineTemplate: true }).content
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

/** The real view, gate and section around the given loader; the shell is a stand-in. */
function loadView(loader: unknown) {
  const vue = (component: unknown) => ({ __esModule: true, default: component })
  const shell: Vue.FunctionalComponent = (_, { attrs, slots }) => Vue.h('shell', attrs, slots.default?.())
  shell.inheritAttrs = false
  return load(VIEW, {
    '@/modules/content/utils/pick-locale.util': pickLocale,
    '@/modules/interview-qa/components/InterviewPinGate/InterviewPinGate.vue': vue(load(GATE)),
    '@/modules/study-pages/components/StudyCollapsibleSection/StudyCollapsibleSection.vue':
      vue(load(SECTION, { '@/modules/study-pages/utils/study-reveal.util': reveal })),
    '@/modules/study-pages/components/StudyShell/StudyShell.vue': vue(shell),
    '@/modules/study-pages/composables/use-study-pack.composable': loader,
  })
}

// A tree just large enough for Vue to mount into.
class Node {
  children: Node[] = []
  parentElement: Node | null = null
  props: Record<string, any> = {}
  open = false
  constructor(public tagName: string, public text = '') {}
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
const becomes = (state: string) => ({ state, pack: state === 'ready' ? PACK() : null })

let data: Vue.Ref<ReturnType<typeof becomes>>, study: ReturnType<typeof standIn>
let root: Node, body: Node, unmount: (() => void) | undefined
let locale: Vue.Ref<string>, asked: string[], reload: ReturnType<typeof vi.fn>

function standIn() {
  return {
    state: Vue.computed(() => data.value.state), pack: Vue.computed(() => data.value.pack),
    unlocking: Vue.ref(false), unlockError: Vue.ref(''), submitPasscode: vi.fn(), askPin: vi.fn(),
  }
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
const nodes = () => [...root.all(), ...body.all()]
const byTag = (tag: string) => nodes().filter((node) => node.tagName === tag)
const byId = (id: string) => nodes().find((node) => node.props.id === id)
const text = (tag: string) => byTag(tag).map((node) => node.all().map((child) => child.text.trim()).join(''))

async function open(state: string) {
  unmount?.()
  data = Vue.ref(becomes(state))
  study = standIn()
  root = new Node('ROOT'); body = new Node('BODY')
  const view = loadView({ useStudyPack: async (slug: string) => { asked.push(slug); return study } })
  const app = renderer(body).createApp({ render: () => Vue.h(Vue.Suspense, null, { default: () => Vue.h(view, { slug: 'alpha' }) }) })
  app.config.globalProperties.$t = (key: string) => key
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
  locale = Vue.ref('en'); asked = []; reload = vi.fn()
  const classList = { toggle() {}, remove() {} }
  const globals = {
    __server__: false,
    ref: Vue.ref, computed: Vue.computed, watch: Vue.watch, onMounted: Vue.onMounted, onBeforeUnmount: Vue.onBeforeUnmount,
    useI18n: () => ({ t: (key: string) => key, locale }), useRoute: () => ({ hash: '' }),
    window: { location: { reload } },
    document: { documentElement: { classList }, body: { classList } },
  }
  for (const [name, value] of Object.entries(globals)) vi.stubGlobal(name, value)
})
afterEach(() => { unmount?.(); unmount = undefined; vi.unstubAllGlobals() })

describe('study page screen', () => {
  it('asks for the PIN with the study title and its own heading id, and passes the PIN on', async () => {
    await open('locked')
    expect(asked).toEqual(['alpha'])
    expect(byTag('SHELL')[0]!.props).toMatchObject({ title: 'studyPages.title', 'back-to': '/study-pages', 'back-label': 'studyPages.title' })
    expect([byId('study-gate-title')?.text.trim(), byTag('H1'), byTag('DETAILS')]).toEqual(['studyPages.title', [], []])
    byTag('INPUT')[0]!.props.onInput({ target: { value: '123456' } })
    byTag('FORM')[0]!.props.onSubmit({ preventDefault() {} })
    expect(study.submitPasscode).toHaveBeenCalledWith('123456')
    study.unlockError.value = 'auth.wrongCode'
    study.unlocking.value = true
    await settle()
    expect([text('P').includes('auth.wrongCode'), byTag('INPUT')[0]!.props.disabled]).toEqual([true, true])
  })

  it('shows the pack title and one closed section each, in the chosen language', async () => {
    await open('ready')
    expect([text('H1'), text('H2'), byTag('FORM')]).toEqual([['Pack'], ['Title one', 'Title two'], []])
    expect(byTag('DETAILS').map((node) => node.props.open)).toEqual([undefined, undefined])
    expect([byId('one')?.tagName, byId('two')?.tagName, text('P')]).toEqual(['SECTION', 'SECTION', ['About one', 'About two']])
    locale.value = 'vi'
    await settle()
    expect([text('H1'), text('H2')[0], text('P')[0]]).toEqual([['Pack (vi)'], 'Title one (vi)', 'About one (vi)'])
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
    expect(screen()).toEqual([['docs.notFound'], [], 0])
    await become('unconfigured')
    expect(screen()).toEqual([['auth.notConfigured'], [], 0])
    await become('error')
    expect(screen()).toEqual([['auth.networkError'], ['common.retry'], 0])
    await click('common.retry')
    expect([study.askPin.mock.calls.length, reload.mock.calls.length]).toEqual([0, 1])
  })
})
