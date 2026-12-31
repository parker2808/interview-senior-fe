import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as Vue from 'vue'
import { compileScript, parse } from 'vue/compiler-sfc'
import { buildFdeIndex, searchFde } from '../src/modules/fde/utils/fde-search.util'
import type { FdeEntry } from '../src/modules/fde/types/entities/fde-content.type'
import type { FdeSearchHit } from '../src/modules/fde/utils/fde-search.util'
import { toFdeQaItem, toFdeStudySnippet } from '../src/modules/fde/utils/fde-study-view.util'

const makeEntry = (): FdeEntry => ({
  id: 'Q1',
  section: 'concepts',
  jdRequirement: 'sample',
  tags: ['sample'],
  title: {
    en: '**Bold** `code` [guide](/docs/a)',
    vi: '**Đậm** `mã` [tài liệu](/docs/a)',
  },
  shortAnswer: { en: '**short** en', vi: '**short** vi' },
  keyPoints: [
    { en: '`one` en', vi: '`one` vi' },
    { en: 'two en', vi: 'two vi' },
  ],
  detail: { en: '**detail** en', vi: '**detail** vi' },
})

const makeHit = (matchedLang: 'en' | 'vi'): FdeSearchHit => ({
  entry: makeEntry(),
  score: 500,
  snippet: 'raw **text** `x` <b> & "q"',
  matchedLang,
  matchTerm: 'text <&>',
})

const S = { text: 'raw **text** `x` <b> & "q"', term: 'text <&>' }

describe('FDE study view mapping', () => {
  it('A1 maps entry to StudyQaItem with plain question and unchanged other fields', () => {
    expect(toFdeQaItem(makeEntry())).toEqual({
      id: 'Q1',
      question: { en: 'Bold code guide', vi: 'Đậm mã tài liệu' },
      shortAnswer: { en: '**short** en', vi: '**short** vi' },
      keyPoints: [
        { en: '`one` en', vi: '`one` vi' },
        { en: 'two en', vi: 'two vi' },
      ],
      detail: { en: '**detail** en', vi: '**detail** vi' },
    })
  })

  it('A2 does not mutate the entry', () => {
    const entry = makeEntry()
    toFdeQaItem(entry)
    expect(entry).toEqual(makeEntry())
  })

  it('S1 returns snippet without prefix when language matches', () => {
    expect(toFdeStudySnippet(makeHit('en'), 'q', 'en')).toEqual(S)
  })

  it('S2 adds EN prefix when viewing vi and match is en', () => {
    expect(toFdeStudySnippet(makeHit('en'), 'q', 'vi')).toEqual({ ...S, prefix: 'EN: ' })
  })

  it('S3 adds VI prefix when viewing en and match is vi', () => {
    expect(toFdeStudySnippet(makeHit('vi'), 'q', 'en')).toEqual({ ...S, prefix: 'VI: ' })
  })

  it('S4 returns snippet without prefix in both mode', () => {
    expect(toFdeStudySnippet(makeHit('vi'), 'q', 'both')).toEqual(S)
  })

  it('S5 returns undefined for empty query', () => {
    expect(toFdeStudySnippet(makeHit('en'), '', 'en')).toBeUndefined()
  })

  it('S6 returns undefined when score is zero', () => {
    expect(toFdeStudySnippet({ ...makeHit('en'), score: 0 }, 'q', 'en')).toBeUndefined()
  })

  it('S7 maps a real search hit to snippet with cross-language prefix', () => {
    const entry = makeEntry()
    entry.detail = { ...entry.detail, vi: 'zebra only here' }
    const hit = searchFde(buildFdeIndex([entry]), 'zebra')[0]
    expect(toFdeStudySnippet(hit, 'zebra', 'en')).toEqual({
      text: 'zebra only here',
      term: 'zebra',
      prefix: 'VI: ',
    })
  })
})

// The real FDE view and the real shared card, mounted on a small stand-in DOM. All text is invented.
const VIEW = 'src/modules/fde/views/FdeStudy.vue'
const PARTS = '@/modules/study-pages/components'
const utils = import.meta.glob('../src/modules/**/*.util.ts', { eager: true })

function load(file: string, parts: Record<string, unknown> = {}): Vue.Component {
  const script = compileScript(parse(readFileSync(file, 'utf8')).descriptor, { id: file, inlineTemplate: true }).content
  const options = { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }
  const need = (name: string) => {
    const found = name === 'vue' ? Vue : (parts[name] ?? utils[`${name.replace('@/', '../src/')}.ts`])
    if (!found) throw new Error(`unexpected import ${name}`)
    return found
  }
  const module = { exports: {} as { default: Vue.Component } }
  new Function('require', 'module', 'exports', ts.transpileModule(script, options).outputText)(need, module, module.exports)
  return module.exports.default
}

class Node {
  children: Node[] = []
  parent: Node | null = null
  props: Record<string, any> = {}
  listeners: Record<string, (event: object) => void> = {}
  value = ''
  constructor(readonly tag: string, public own = '') {}
  addEventListener(type: string, listener: (event: object) => void) { this.listeners[type] = listener }
  all(): Node[] { return [this, ...this.children.flatMap((child) => child.all())] }
  find(tag: string) { return this.all().filter((node) => node.tag === tag) }
  text(): string { return this.own + this.children.map((child) => child.text()).join('') }
}
const detach = (node: Node) => {
  node.parent?.children.splice(node.parent.children.indexOf(node), 1)
  node.parent = null
}
const renderer = Vue.createRenderer<Node, Node>({
  createElement: (tag) => new Node(tag),
  createText: (text) => new Node('#text', text),
  createComment: () => new Node('#comment'),
  setText: (node, text) => { node.own = text },
  setElementText: (node, text) => { node.children = []; node.own = text },
  insert: (node, parent, anchor) => {
    detach(node)
    parent.children.splice(anchor ? parent.children.indexOf(anchor) : parent.children.length, 0, node)
    node.parent = parent
  },
  remove: detach,
  patchProp: (node, key, _, value) => { node.props[key] = value },
  parentNode: (node) => node.parent,
  nextSibling: (node) => node.parent?.children[node.parent.children.indexOf(node) + 1] ?? null,
})

const IMG = '<img src=x onerror=alert(1)>'
const HOSTILE = [
  `${IMG} <script>alert(2)</script>`,
  '[a](javascript:alert(3)) ![b](javascript:alert(4)) <javascript:alert(5)> <a href="javascript:alert(6)">c</a>',
  '`<pre>` <svg onload=alert(7)>',
  '```"><script>\n</code></pre><iframe src=x>\n```',
  '</div></article><img src=y onerror=alert(8)>',
].join('\n\n')
// Every tag the safe renderer and the highlighter write here. Any other "<" is pack text read as markup.
const SAFE = /<\/?(?:p|code)>|<\/(?:pre|mark)>|<pre class="max-w-full overflow-x-auto whitespace-pre">|<mark class="rounded bg-accent-soft px-0\.5 text-accent-ink">/g

const both = (text: string) => ({ en: text, vi: `${text} (vi)` })
const listed = (id: string, over: Partial<FdeEntry> = {}): FdeEntry => ({
  id, section: 'concepts', jdRequirement: 'r1', tags: [],
  title: both(`**Title** ${id}`), shortAnswer: both(`Short \`answer\` ${id}`),
  keyPoints: [both(`**Point** ${id}`)], detail: both(`Detail ${id}`), ...over,
})
const ENTRIES = [
  listed('E1', {
    title: both(`Title ${IMG}`), shortAnswer: both(`Short ${IMG}`), keyPoints: [both(`Point ${IMG}`)],
    detail: { en: HOSTILE, vi: `zqcheo ${HOSTILE}` },
  }),
  listed('E2', { keyPoints: [] }),
  listed('E3'),
  ...Array.from({ length: 30 }, (_, index) => listed(`F${index}`)),
]

let root: Node, unmount: () => void
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
const card = (id: string) => root.find('article').find((node) => node.props.id === id)!
const button = (within: Node, label: string) => within.find('button').find((node) => node.text().trim() === label)!
const htmlIn = (within: Node) => within.all().flatMap((node) => ('innerHTML' in node.props ? [String(node.props.innerHTML)] : []))
async function click(node: Node) {
  node.props.onClick()
  await settle()
}

describe('FDE study page with the shared card', () => {
  beforeEach(async () => {
    const globals = {
      ref: Vue.ref, computed: Vue.computed, watch: Vue.watch, nextTick: Vue.nextTick,
      onMounted: Vue.onMounted, onUnmounted: Vue.onUnmounted,
      useI18n: () => ({ t: (key: string) => key, locale: Vue.ref('en') }), useRoute: () => ({ hash: '' }),
      useAsyncData: async () => ({
        data: Vue.ref({ entries: ENTRIES, requirements: [{ id: 'r1', title: both(`Need ${IMG}`) }] }),
        error: Vue.ref(null), status: Vue.ref('success'),
      }),
      document: { activeElement: null, addEventListener: () => {}, removeEventListener: () => {} },
    }
    for (const [name, value] of Object.entries(globals)) vi.stubGlobal(name, value)
    const slot = { setup: (_: unknown, { slots }: Vue.SetupContext) => () => Vue.h('div', slots.default?.()) }
    const vue = (component: unknown) => ({ __esModule: true, default: component })
    const view = load(VIEW, {
      [`${PARTS}/InterviewQuestion/InterviewQuestion.vue`]: vue(load('src/modules/study-pages/components/InterviewQuestion/InterviewQuestion.vue')),
      [`${PARTS}/StudyShell/StudyShell.vue`]: vue(slot),
      [`${PARTS}/StudyJdSummary/StudyJdSummary.vue`]: vue({ render: () => null }),
    })
    root = new Node('root')
    const app = renderer.createApp({ render: () => Vue.h(Vue.Suspense, null, { default: () => Vue.h(view) }) })
    app.component('NuxtLink', slot)
    app.mount(root)
    unmount = () => app.unmount()
    await settle()
  })
  afterEach(() => {
    unmount()
    vi.unstubAllGlobals()
  })

  it('P1 draws the list with the shared card and keeps no card markup or raw HTML of its own', () => {
    const source = readFileSync(VIEW, 'utf8')
    expect(source).toContain('<InterviewQuestion')
    expect(source).not.toMatch(/<article|v-html/)
    expect(source).toContain('<StudyShell ')
    expect(source).toContain('<StudyJdSummary id="jd-summary"')
    expect(source).toContain('event.preventDefault()')
  })

  it('P2 keeps each card id, scroll margin, badges, link and reveal', async () => {
    const node = card('E3')
    expect(node.props.class.split(' ')).toEqual(expect.arrayContaining(['scroll-mt-64', 'rounded-2xl']))
    expect(node.find('span').map((span) => span.text())).toEqual(['E3', 'fde.sections.concepts', `Need ${IMG}`])
    expect(node.find('a').map((link) => [link.props.href, link.props['aria-label']])).toEqual([['#E3', 'fde.linkTo']])
    expect(htmlIn(node)).toEqual([])
    const reveal = button(node, 'fde.more')
    expect(reveal.props['aria-expanded']).toBe(false)
    await click(reveal)
    expect([reveal.props['aria-expanded'], reveal.text().trim()]).toEqual([true, 'fde.less'])
    expect(htmlIn(node)).toEqual(['<p>Detail E3</p>\n'])
    await click(reveal)
    expect(htmlIn(node)).toEqual([])
  })

  it('P3 follows the answer language, with marks stripped from the plain text', async () => {
    const shown = () => {
      const node = card('E3')
      const [heading] = node.find('h2')
      return [heading.props.lang, heading.text(), ...[...node.find('p'), ...node.find('li')].map((part) => part.text())]
    }
    expect(shown()).toEqual(['en', 'Title E3', 'Short answer E3', 'Point E3'])
    await click(button(root, 'VI'))
    expect(shown()).toEqual(['vi', 'Title E3 (vi)', 'Short answer E3 (vi)', 'Point E3 (vi)'])
    await click(button(root, 'fde.both'))
    expect(shown()).toEqual(['vi', 'Title E3 (vi)', 'en', 'Short answer E3', 'vi', 'Short answer E3 (vi)', 'Point E3', 'Point E3 (vi)'])
  })

  it('P4 draws no list for an entry without key points', () => {
    expect([card('E2').find('ul').length, card('E3').find('ul').length]).toEqual([0, 1])
  })

  it('P5 draws 30 cards and the rest on demand', async () => {
    expect(root.find('article')).toHaveLength(30)
    await click(button(root, 'fde.loadMore'))
    expect(root.find('article')).toHaveLength(33)
  })

  it('H1 hands hostile detail text to the DOM only as escaped text', async () => {
    await click(button(root, 'fde.both'))
    await click(button(card('E1'), 'fde.more'))
    const html = htmlIn(card('E1'))
    expect(html).toHaveLength(2)
    for (const detail of html) {
      expect(detail).toContain('&lt;img src=x onerror=alert(1)&gt;')
      expect(detail).toContain('&lt;/div&gt;&lt;/article&gt;')
      expect(detail.replace(SAFE, '')).not.toContain('<')
    }
  })

  it('H2 hands a hostile search snippet to the DOM only as escaped text and marks', async () => {
    const input = root.find('input')[0]
    input.value = 'zqcheo onerror'
    input.listeners.input({ target: input })
    await settle()
    const [snippet, ...rest] = htmlIn(card('E1'))
    expect(rest).toEqual([])
    expect(snippet).toContain('>zqcheo</mark> &lt;img src=x <mark ')
    expect(snippet.replace(SAFE, '')).not.toContain('<')
    expect(card('E1').find('span').map((span) => span.text())).toContain('VI: ')
    await click(button(root, 'fde.both'))
    expect(card('E1').find('span').map((span) => span.text())).not.toContain('VI: ')
  })

  it('H3 writes hostile titles, short answers, key points and requirement names as text', () => {
    const node = card('E1')
    const parts = [...node.find('h2'), ...node.find('p'), ...node.find('li'), ...node.find('span')]
    expect(parts.map((part) => part.text())).toEqual(expect.arrayContaining([`Title ${IMG}`, `Short ${IMG}`, `Point ${IMG}`, `Need ${IMG}`]))
    expect(htmlIn(node)).toEqual([])
  })
})
