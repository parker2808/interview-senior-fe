import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as Vue from 'vue'
import { compileScript, parse } from 'vue/compiler-sfc'
import { renderToString } from 'vue/server-renderer'

// Runs the real component and util under the real Vue runtime with a small fake DOM.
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

async function mount({ hash = '', tapped = false } = {}) {
  const route = Vue.reactive({ hash })
  const host = element('main')
  const outside = tree('details', { id: 'elsewhere' })
  const opens: boolean[] = []
  const errors: unknown[] = []
  vi.stubGlobal('document', { getElementById: byId([host, outside]) })
  const remove = (child: Fake) => {
    child.parentElement?.children.splice(child.parentElement.children.indexOf(child), 1)
    child.parentElement = null
  }
  const view = await load(route)
  const app = Vue.createRenderer<Fake, Fake>({
    createElement: element,
    createText: () => element('#text'),
    createComment: () => element('#comment'),
    setText: () => {},
    setElementText: () => {},
    parentNode: (child) => child.parentElement,
    nextSibling: (child) => child.parentElement?.children[child.parentElement.children.indexOf(child) + 1] ?? null,
    insert(child, parent, anchor) {
      remove(child)
      child.parentElement = parent
      parent.children.splice(anchor ? parent.children.indexOf(anchor) : parent.children.length, 0, child)
      // a tap that lands before the component is mounted
      if (tapped && child.tagName === 'DETAILS') child.open = true
    },
    remove,
    patchProp(node, key, _previous, next) {
      node.props[key] = next
      if (key === 'open') opens.push((node.open = next))
    },
  }).createApp({
    render: () => Vue.h(view, { id: 'block', title: 'Fictional title' }, { default: () => Vue.h('p', { id: 'inside' }) }),
  })
  app.config.errorHandler = (error) => errors.push(error)
  app.mount(host)
  unmount = () => app.unmount()
  await settle()
  const details = walk(host).find((node) => node.tagName === 'DETAILS')!
  const scrolled = () => [...walk(host), outside].flatMap((node) => node.scrolled)
  return { route, opens, errors, details, outside, scrolled }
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
    const view = await mount({ hash })
    expect([view.details.open, view.scrolled(), view.errors]).toEqual([true, [], []])
  })

  it.each(['', '#elsewhere', '#missing', '#%'])('C2 hash "%s" changes nothing', async (hash) => {
    const view = await mount({ hash })
    expect([view.details.open, view.outside.open, view.scrolled(), view.errors]).toEqual([false, false, [], []])
  })

  it('C3 opens for a later hash and reads a toggle back', async () => {
    const view = await mount()
    view.route.hash = '#inside'
    await settle()
    expect(view.details.open).toBe(true)
    view.details.props.onToggle()
    await settle()
    expect(view.opens.at(-1)).toBe(true)
  })

  it('C4 keeps a tap made before mount', async () => {
    const view = await mount({ tapped: true })
    expect(view.opens.at(-1)).toBe(true)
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
