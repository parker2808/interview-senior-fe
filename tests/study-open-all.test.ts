import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as Vue from 'vue'
import { compileScript, parse } from 'vue/compiler-sfc'
import * as pickLocale from '@/modules/content/utils/pick-locale.util'
import * as mapping from '@/modules/study-pages/utils/study-pack-mapping.util'
import * as reveal from '@/modules/study-pages/utils/study-reveal.util'
import * as studyClass from '@/modules/study-pages/utils/study-class.util'
import * as markdown from '@/modules/study-pages/utils/study-markdown.util'
import * as tocModel from '@/modules/study-pages/utils/study-toc-model.util'

// The real view, collapsible section, role summary and closing blocks; the rest are stand-ins. Pack text is fictional.
const VIEW = 'src/modules/study-pages/views/StudyPackView.vue'
const PART = 'src/modules/study-pages/components'
const vue = (component: unknown) => ({ __esModule: true, default: component })
const stub = (draw: (attrs: Record<string, unknown>, slot?: () => unknown) => Vue.VNode) =>
  vue(Vue.defineComponent({ inheritAttrs: false, setup: (_, { attrs, slots }) => () => draw(attrs, slots.default) }))

function load(file: string, modules: Record<string, unknown>): Vue.Component {
  const source = readFileSync(file, 'utf8').replaceAll('import.meta.server', 'false')
  const script = compileScript(parse(source).descriptor, { id: file, inlineTemplate: true }).content
  const options = { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }
  const module = { exports: {} as { default: Vue.Component } }
  const need = (name: string) => (name === 'vue' ? Vue : (modules[name] ?? stub((attrs, slot) => Vue.h('stub', attrs, slot?.() as Vue.VNode[]))))
  new Function('require', 'module', 'exports', ts.transpileModule(script, options).outputText)(need, module, module.exports)
  return module.exports.default
}

// A tree just large enough for Vue to mount into. It answers the one selector the reveal util asks for.
class Node {
  children: Node[] = []
  parentElement: Node | null = null
  props: Record<string, any> = {}
  open = false
  constructor(public tagName: string, public text = '') {}
  all(): Node[] { return [this, ...this.children.flatMap((child) => child.all())] }
  querySelectorAll(selector: string) {
    expect(selector).toBe('details[data-study-section]')
    return this.all().filter((node) => node.tagName === 'DETAILS' && 'data-study-section' in node.props)
  }
}
const detach = (node: Node) => {
  node.parentElement?.children.splice(node.parentElement.children.indexOf(node), 1)
  node.parentElement = null
}
const renderer = Vue.createRenderer<Node, Node>({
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
})

const localized = (text: string) => ({ en: text, vi: `${text} (vi)` })
const PACK = {
  title: localized('Pack'),
  sections: ['jd-summary', 'one', 'two'].map((id) => ({ id, title: localized(`Title ${id}`), summary: localized(`About ${id}`) })),
  interviewQuestions: [{ question: localized('Ask'), shortAnswer: localized('Short'), detailedAnswer: localized('Long') }],
  questionsToAsk: [localized('Why')],
  checklist: [{ id: 'reel', text: localized('Reel') }],
  sources: [{ title: localized('Guide'), url: 'https://example.com/guide' }],
}
const words = (code: string) => JSON.parse(readFileSync(`i18n/locales/${code}.json`, 'utf8')).studyPages

let root: Node, unmount: () => void, ready: Vue.Ref<boolean>, scrollBy: ReturnType<typeof vi.fn>
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
const sections = () => root.querySelectorAll('details[data-study-section]')
const openIds = () => sections().filter((node) => node.open).map((node) => node.parentElement!.props.id)
const buttons = () => root.all().filter((node) => node.tagName === 'BUTTON')
const text = (node: Node) => node.all().map((child) => child.text.trim()).join('')
/** Presses a button that the page moves from `from` to `to` px below the top of the screen. */
async function press(label: string, from = 0, to = 0) {
  const tops = [from, to]
  const button = buttons().find((node) => text(node) === label)!
  button.props.onClick({ currentTarget: { getBoundingClientRect: () => ({ top: tops.shift() }) } })
  await settle()
}

beforeEach(async () => {
  ready = Vue.ref(true)
  scrollBy = vi.fn()
  const globals = {
    ref: Vue.ref, computed: Vue.computed, watch: Vue.watch, onMounted: Vue.onMounted, onBeforeUnmount: Vue.onBeforeUnmount,
    useI18n: () => ({ t: (key: string) => key, locale: Vue.ref('en') }), useRoute: () => ({ hash: '', query: {} }),
    useRouter: () => ({}), useNuxtApp: () => ({ payload: { data: {} } }),
    window: { scrollBy, addEventListener: vi.fn(), removeEventListener: vi.fn() },
    document: { getElementById: () => null },
  }
  for (const [name, value] of Object.entries(globals)) vi.stubGlobal(name, value)
  const section = vue(load(`${PART}/StudyCollapsibleSection/StudyCollapsibleSection.vue`, { '@/modules/study-pages/utils/study-reveal.util': reveal }))
  const shared = {
    '@/modules/study-pages/components/StudyCollapsibleSection/StudyCollapsibleSection.vue': section,
    '@/modules/study-pages/utils/study-class.util': studyClass,
    '@/modules/study-pages/utils/study-markdown.util': markdown,
    '@/modules/study-pages/utils/study-toc-model.util': tocModel,
  }
  const view = load(VIEW, {
    ...shared,
    '@/modules/content/utils/pick-locale.util': pickLocale,
    '@/modules/study-pages/utils/study-pack-mapping.util': mapping,
    '@/modules/study-pages/utils/study-reveal.util': reveal,
    '@/modules/study-pages/components/StudyShell/StudyShell.vue': stub((_, slot) => Vue.h('shell', slot?.() as Vue.VNode[])),
    '@/modules/study-pages/components/StudyJdSummary/StudyJdSummary.vue': vue(load(`${PART}/StudyJdSummary/StudyJdSummary.vue`, shared)),
    '@/modules/study-pages/components/StudyClosing/StudyClosing.vue': vue(load(`${PART}/StudyClosing/StudyClosing.vue`, shared)),
    '@/modules/study-pages/components/InterviewQuestion/InterviewQuestion.vue': stub((attrs) => Vue.h('card', { open: attrs.open })),
    '@/modules/study-pages/composables/use-study-pack.composable': {
      useStudyPack: async () => ({
        state: Vue.computed(() => (ready.value ? 'ready' : 'expired')), pack: Vue.computed(() => (ready.value ? PACK : null)),
        unlocking: Vue.ref(false), unlockError: Vue.ref(''),
      }),
    },
  })
  root = new Node('ROOT')
  const app = renderer.createApp({ render: () => Vue.h(Vue.Suspense, null, { default: () => Vue.h(view, { slug: 'alpha' }) }) })
  app.mount(root)
  unmount = () => app.unmount()
  await settle()
})
afterEach(() => {
  unmount()
  vi.unstubAllGlobals()
})

const EVERY = ['jd-summary', 'one', 'two', 'closing_interview_questions', 'closing_questions_to_ask', 'closing_checklist', 'closing_sources']

describe('study pack open all and close all', () => {
  it('has the two labels in both languages', () => {
    expect([words('en').openAll, words('en').closeAll, words('vi').openAll, words('vi').closeAll])
      .toEqual(['Open all', 'Close all', 'Mở hết mục', 'Thu gọn hết mục'])
  })

  it('draws the two buttons between the role summary and the first section, only with a pack', async () => {
    expect(buttons().map(text)).toEqual(['studyPages.openAll', 'studyPages.closeAll'])
    expect(buttons().map((node) => node.props.type)).toEqual(['button', 'button'])
    const order = root.all()
    const at = (id: string) => order.findIndex((node) => node.props.id === id)
    for (const button of buttons()) {
      expect(order.indexOf(button)).toBeGreaterThan(at('jd-summary__title'))
      expect(order.indexOf(button)).toBeLessThan(at('one'))
    }
    ready.value = false
    await settle()
    expect(buttons().map(text)).not.toContain('studyPages.openAll')
  })

  it('opens and closes every study section, the role summary and the closing blocks included', async () => {
    expect(openIds()).toEqual([])
    await press('studyPages.openAll')
    expect(openIds()).toEqual(EVERY)
    await press('studyPages.openAll')
    expect(openIds()).toEqual(EVERY)
    await press('studyPages.closeAll')
    expect(openIds()).toEqual([])
  })

  it('opens no answer', async () => {
    await press('studyPages.openAll')
    expect(root.all().filter((node) => node.tagName === 'CARD').map((node) => node.props.open)).toEqual([false])
  })

  it('keeps the pressed button where it was on screen, at once', async () => {
    await press('studyPages.openAll', 300, 940)
    await press('studyPages.closeAll', 300, -340)
    expect(scrollBy.mock.calls).toEqual([[{ top: 640, behavior: 'instant' }], [{ top: -640, behavior: 'instant' }]])
  })

  it('gives each button a 44 px target and keeps both off paper', () => {
    const template = readFileSync(VIEW, 'utf8').split('<template>\n')[1]!
    expect(template).toContain('<div class="mt-4 flex flex-wrap gap-4 print:hidden">')
    expect(template.match(/<button type="button" :class="CONTROL" @click="setAll\(/g)).toHaveLength(2)
    expect(readFileSync(VIEW, 'utf8')).toMatch(/const CONTROL =\n {2}'min-h-11 rounded-lg border border-line /)
  })
})
