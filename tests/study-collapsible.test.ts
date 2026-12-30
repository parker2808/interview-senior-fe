import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as Vue from 'vue'
import { compileScript, parse } from 'vue/compiler-sfc'
import { renderToString } from 'vue/server-renderer'

// Runs the real util, and hydrates the real component's server markup, on a small fake DOM.
const FILE = 'src/modules/study-pages/components/StudyCollapsibleSection/StudyCollapsibleSection.vue'
const UTIL = '@/modules/study-pages/utils/study-reveal.util'
const reveal = () => import('@/modules/study-pages/utils/study-reveal.util')
const descriptor = () => parse(readFileSync(join(process.cwd(), FILE), 'utf8')).descriptor

async function load(route: { hash: string }): Promise<Vue.Component> {
  const options = { id: 'k1', inlineTemplate: true, templateOptions: { compilerOptions: { hoistStatic: false } } }
  const code = ts.transpileModule(compileScript(descriptor(), options).content, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const util = await reveal()
  const need = (name: string) => {
    if (name === 'vue') return Vue
    if (name === UTIL) return util
    throw new Error(`unexpected import ${name}`)
  }
  const auto = { ref: Vue.ref, watch: Vue.watch, onMounted: Vue.onMounted, useRoute: () => route }
  const module = { exports: {} as { default: Vue.Component } }
  new Function('require', 'module', 'exports', ...Object.keys(auto), code)(need, module, module.exports, ...Object.values(auto))
  return module.exports.default
}

interface Fake {
  tagName: string
  props: Record<string, any>
  open: boolean
  children: Fake[]
  parentElement: Fake | null
  scrolled: unknown[]
  contains(other: Fake): boolean
  hasAttribute(name: string): boolean
  scrollIntoView(options: unknown): void
}

function element(tag: string): Fake {
  return Vue.markRaw<Fake>({
    tagName: tag.toUpperCase(),
    props: {},
    open: false,
    children: [],
    parentElement: null,
    scrolled: [],
    contains(other) {
      return other === this || this.children.some((child) => child.contains(other))
    },
    hasAttribute(name) {
      return name in this.props
    },
    scrollIntoView(options) {
      this.scrolled.push(options)
    },
  })
}

function tree(tag: string, props: Record<string, string>, ...children: Fake[]): Fake {
  const made = element(tag)
  made.props = props
  for (const child of children) child.parentElement = made
  made.children = children
  return made
}

const walk = (from: Fake): Fake[] => [from, ...from.children.flatMap(walk)]
const byId = (roots: Fake[]) => (id: string) => roots.flatMap(walk).find((node) => node.props.id === id) ?? null
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
const SECTION = { 'data-study-section': '' }
let unmount = () => {}

// The DOM members Vue hydration touches, on top of a fake element.
function serverNode(tag: string, data = ''): any {
  const node: any = element(tag)
  return Object.defineProperties(node, {
    nodeType: { value: tag === '#text' ? 3 : tag === '#comment' ? 8 : 1 },
    data: { value: data },
    namespaceURI: { value: 'http://www.w3.org/1999/xhtml' },
    listeners: { value: {} },
    parentNode: { get: () => node.parentElement },
    firstChild: { get: () => node.children[0] ?? null },
    nextSibling: { get: () => node.parentElement?.children[node.parentElement.children.indexOf(node) + 1] ?? null },
    textContent: { get: (): string => data + node.children.map((child: any) => child.textContent).join('') },
    hasChildNodes: { value: () => node.children.length > 0 },
    removeChild: { value: (child: any) => node.children.splice(node.children.indexOf(child), 1) },
    getAttribute: { value: (name: string) => node.props[name] ?? null },
    setAttribute: { value: (name: string, value: string) => (node.props[name] = value) },
    removeAttribute: { value: (name: string) => delete node.props[name] },
    addEventListener: { value: (type: string, listener: (event: object) => void) => (node.listeners[type] = listener) },
  })
}

function parseServer(html: string): Fake {
  const host = serverNode('main')
  let parent = host
  const tokens = /<!--(.*?)-->|<\/[\w-]+>|<([\w-]+)((?:\s+[\w-]+(?:="[^"]*")?)*)>|([^<]+)/g
  for (const [token, comment, tag, attributes, text] of html.matchAll(tokens)) {
    if (token.startsWith('</')) {
      parent = parent.parentElement
      continue
    }
    const node = tag ? serverNode(tag) : comment === undefined ? serverNode('#text', text) : serverNode('#comment', comment)
    for (const [, name, value] of (attributes ?? '').matchAll(/([\w-]+)(?:="([^"]*)")?/g)) node.props[name!] = (value ?? '').replaceAll('&gt;', '>').replaceAll('&amp;', '&')
    node.open = 'open' in node.props
    node.parentElement = parent
    parent.children.push(node)
    if (tag) parent = node
  }
  return host
}

// Server render, let `before` act as the browser does before hydration, then hydrate.
async function hydrate({ hash = '', defaultOpen = undefined as boolean | undefined, before = (_details: Fake) => {} } = {}) {
  const route = Vue.reactive({ hash })
  const view = await load(route)
  const render = () => Vue.h(view, { id: 'block', title: 'Fictional title', defaultOpen }, { default: () => Vue.h('p', { id: 'inside' }) })
  const host = parseServer(await renderToString(Vue.createSSRApp({ render })))
  const details: any = walk(host).find((node) => node.tagName === 'DETAILS')!
  before(details)
  // every change of `open` from here on
  const writes: boolean[] = []
  let open: boolean = details.open
  Object.defineProperty(details, 'open', { get: () => open, set: (next: boolean) => writes.push((open = next)) })
  const outside = tree('details', { id: 'elsewhere' })
  const messages: unknown[] = []
  vi.stubGlobal('window', {})
  vi.stubGlobal('HTMLElement', class {})
  vi.stubGlobal('SVGElement', class {})
  vi.stubGlobal('document', { getElementById: byId([host, outside]) })
  vi.spyOn(console, 'warn').mockImplementation((message) => messages.push(message))
  vi.spyOn(console, 'error').mockImplementation((message) => messages.push(message))
  const app = Vue.createSSRApp({ render })
  app.config.errorHandler = (error) => messages.push(error)
  app.mount(host as unknown as Element)
  unmount = () => app.unmount()
  await settle()
  const scrolled = () => [...walk(host), outside].flatMap((node) => node.scrolled)
  return { route, details, writes, outside, messages, scrolled }
}

// What a reader or a fragment does to a details element before the app is running.
const toggled = (open: boolean) => (details: Fake) => {
  details.open = open
  if (open) details.props.open = ''
  else delete details.props.open
}

async function markup(props: Record<string, unknown> = {}) {
  const view = await load({ hash: '' })
  return renderToString(Vue.createSSRApp(view, { id: 'block', title: 'Fictional title', ...props }))
}

const BOX = /^(border|bg-|shadow|rounded|ring|outline|p-|px-|py-|pt-|pb-|pl-|pr-)/

describe('study collapsible section', () => {
  afterEach(() => {
    unmount()
    unmount = () => {}
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('S1 is a named, focusable section around a closed native disclosure', async () => {
    const html = await markup()
    expect(html).toMatch(/^<section id="block" tabindex="-1" aria-labelledby="block__title"/)
    expect(html).toMatch(/<details data-study-section class="group\/section"><summary/)
    expect(html).toContain('<h2 id="block__title"')
    expect(html).not.toMatch(/aria-expanded|role=|<button/)
  })

  it('S2 applies defaultOpen, titleClass and titleLang', async () => {
    const html = await markup({ defaultOpen: true, titleClass: 'x-title', titleLang: 'vi' })
    expect(html).toMatch(/<details data-study-section class="group\/section" open>/)
    expect(html).toContain('lang="vi"')
    expect(html).toContain('x-title')
    expect(html).not.toContain('text-lg')
  })

  it('S3 adds no box, keeps the 44 px layer and sets the scroll margin', async () => {
    const html = await markup()
    for (const tag of ['section', 'details', 'summary']) {
      const classes = html.match(new RegExp(`<${tag}[^>]*?class="([^"]*)"`))![1]!.split(/\s+/)
      expect(classes.filter((token) => BOX.test(token.replace(/^.*:/, '')))).toEqual([])
    }
    expect(html).toContain('before:min-h-11')
    expect(html).toContain('scroll-mt-[calc(var(--app-header-h)+4rem)]')
  })

  it('S4 prints closed content with a rule of its own', () => {
    expect(descriptor().styles.map((style) => style.content.replace(/\s+/g, ' ').trim())).toEqual([
      '@media print { [data-study-section]::details-content { content-visibility: visible; display: block; } }',
    ])
  })

  it('S5 declares the closed default so callers can rely on it', () => {
    const script = compileScript(descriptor(), { id: 'k1' }).content
    expect(script).toMatch(/defaultOpen:\s*\{[^}]*default: false[^}]*\}/)
    expect(script).not.toContain('mergeDefaults')
  })

  it.each(['#block', '#inside'])('C1 first load on %s opens without scrolling', async (hash) => {
    const view = await hydrate({ hash })
    expect([view.details.open, view.scrolled(), view.messages]).toEqual([true, [], []])
  })

  it.each(['', '#elsewhere', '#missing', '#%'])('C2 hash "%s" changes nothing', async (hash) => {
    const view = await hydrate({ hash })
    expect([view.details.open, view.outside.open, view.scrolled(), view.messages]).toEqual([false, false, [], []])
  })

  it('C3 opens for a later hash and reads a toggle back', async () => {
    const view = await hydrate()
    view.route.hash = '#inside'
    await settle()
    expect(view.details.open).toBe(true)
    view.writes.length = 0
    view.details.listeners.toggle?.({})
    await settle()
    expect(view.writes).toEqual([true])
  })

  it('H1 keeps a section opened before hydration and reads it back, without a mismatch', async () => {
    const view = await hydrate({ before: toggled(true) })
    expect([view.details.open, view.writes, view.messages]).toEqual([true, [true], []])
  })

  it('H2 keeps a default-open section closed by the reader before hydration', async () => {
    const view = await hydrate({ defaultOpen: true, before: toggled(false) })
    expect([view.details.open, view.writes]).toEqual([false, [false]])
  })

  it.each([false, true])('H3 leaves an untouched section with defaultOpen %s alone', async (defaultOpen) => {
    const view = await hydrate({ defaultOpen })
    expect([view.details.open, view.writes, view.messages]).toEqual([defaultOpen, [], []])
  })

  it('U1 openStudyTarget opens ancestors, itself and only the direct child section', async () => {
    const deep = tree('details', SECTION)
    const direct = tree('details', SECTION)
    const plain = tree('details', {})
    const target = tree('details', {}, direct, plain, tree('div', {}, deep))
    const outer = tree('details', {}, tree('div', {}, target))
    ;(await reveal()).openStudyTarget(target as unknown as Element)
    expect([outer, target, direct, plain, deep].map((node) => node.open)).toEqual([true, true, true, false, false])
  })

  it('U2 revealStudyTarget opens, scrolls to the start and returns the target', async () => {
    const target = tree('p', { id: 'here' })
    const holder = tree('details', {}, target)
    vi.stubGlobal('document', { getElementById: byId([holder]) })
    const { revealStudyTarget } = await reveal()
    expect(revealStudyTarget('here')).toBe(target)
    expect([holder.open, target.scrolled]).toEqual([true, [{ block: 'start' }]])
    expect(revealStudyTarget('missing')).toBeNull()
  })

  it('U3 setStudySectionsOpen changes study sections only', async () => {
    const sections = [tree('details', SECTION), tree('details', SECTION)]
    const answer = tree('details', {})
    const root = {
      querySelectorAll: (selector: string) =>
        [...sections, answer].filter((node) => selector === 'details' || (selector === 'details[data-study-section]' && node.hasAttribute('data-study-section'))),
    } as unknown as ParentNode
    const { setStudySectionsOpen } = await reveal()
    setStudySectionsOpen(root, true)
    expect([...sections, answer].map((node) => node.open)).toEqual([true, true, false])
    setStudySectionsOpen(root, false)
    expect(sections.map((node) => node.open)).toEqual([false, false])
  })
})
