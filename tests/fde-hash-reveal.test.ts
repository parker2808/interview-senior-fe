import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as Vue from 'vue'
import { compileScript, parse } from 'vue/compiler-sfc'

// Runs the real <script setup> of FdeStudy.vue under the real Vue runtime, inside
// <Suspense> as a page is. The DOM is a small fake: until the component mounts it
// holds only the first 30 cards, as server-rendered HTML does during hydration.
const VIEW = 'src/modules/fde/views/FdeStudy.vue'
const utils = import.meta.glob('../src/modules/**/*.util.ts', { eager: true })
const ids = Array.from({ length: 63 }, (_, index) => `E${index + 1}`)
const entry = (id: string) => ({
  id,
  section: 'concepts',
  jdRequirement: 'r1',
  tags: [],
  title: { en: id, vi: id },
  shortAnswer: { en: id, vi: id },
  keyPoints: [],
  detail: { en: id, vi: id },
})

interface Node {
  id?: string
  children: Node[]
  parent: Node | null
}

const node = (): Node => ({ children: [], parent: null })

function remove(child: Node) {
  child.parent?.children.splice(child.parent.children.indexOf(child), 1)
  child.parent = null
}

const nodeOps = {
  createElement: node,
  createText: node,
  createComment: node,
  setText: () => {},
  setElementText: () => {},
  parentNode: (child: Node) => child.parent,
  nextSibling: (child: Node) => child.parent?.children[child.parent.children.indexOf(child) + 1] ?? null,
  insert(child: Node, parent: Node, anchor?: Node | null) {
    remove(child)
    child.parent = parent
    parent.children.splice(anchor ? parent.children.indexOf(anchor) : parent.children.length, 0, child)
  },
  remove,
  patchProp(element: Node, key: string, _previous: unknown, next: string) {
    if (key === 'id') element.id = next
  },
}

const cards = (from: Node): string[] => [...(from.id ? [from.id] : []), ...from.children.flatMap(cards)]

function loadView(auto: Record<string, unknown>): Vue.ComponentOptions {
  const source = readFileSync(join(process.cwd(), VIEW), 'utf8').replaceAll('import.meta.client', 'true')
  const script = compileScript(parse(source).descriptor, { id: 'fde' }).content
  const code = ts.transpileModule(script, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const load = (name: string) => {
    if (name === 'vue') return Vue
    if (name.endsWith('.vue')) return { default: {} }
    const found = utils[`${name.replace('@/', '../src/')}.ts`]
    if (!found) throw new Error(`unexpected import ${name}`)
    return found
  }
  const module = { exports: {} as { default: Vue.ComponentOptions } }
  new Function('require', 'module', 'exports', ...Object.keys(auto), code)(load, module, module.exports, ...Object.values(auto))
  return module.exports.default
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
let unmount = () => {}

async function open(hash: string) {
  const root = node()
  const scrolled: { id: string; options: unknown }[] = []
  const route = Vue.reactive({ hash })
  vi.stubGlobal('document', {
    getElementById(id: string) {
      const mounted = cards(root)
      const present = mounted.length ? mounted.includes(id) : ids.slice(0, 30).includes(id)
      return present ? { scrollIntoView: (options: unknown) => scrolled.push({ id, options }) } : null
    },
    addEventListener: () => {},
    removeEventListener: () => {},
  })
  const view = loadView({
    computed: Vue.computed,
    ref: Vue.ref,
    watch: Vue.watch,
    nextTick: Vue.nextTick,
    onMounted: Vue.onMounted,
    onUnmounted: Vue.onUnmounted,
    useI18n: () => ({ t: (key: string) => key, locale: Vue.ref('en') }),
    useRoute: () => route,
    useAsyncData: async () => ({
      data: Vue.ref({ entries: ids.map(entry), requirements: [] }),
      error: Vue.ref(null),
      status: Vue.ref('success'),
    }),
    $fetch: () => {
      throw new Error('not used')
    },
  })
  const page = {
    ...view,
    render: (_ctx: unknown, _cache: unknown, _props: unknown, setup: { visible: { entry: { id: string } }[] }) =>
      Vue.h('main', setup.visible.map((hit) => Vue.h('article', { id: hit.entry.id, key: hit.entry.id }))),
  }
  const app = Vue.createRenderer<Node, Node>(nodeOps).createApp({
    render: () => Vue.h(Vue.Suspense, null, { default: () => Vue.h(page) }),
  })
  app.mount(root)
  unmount = () => app.unmount()
  await settle()
  return {
    scrolled,
    rendered: () => cards(root).length,
    async go(next: string) {
      route.hash = next
      await settle()
    },
  }
}

const start = { block: 'start' }

describe('fde hash reveal', () => {
  afterEach(() => {
    unmount()
    vi.unstubAllGlobals()
  })

  it.each([
    { id: 'R1', hash: 'E31', rendered: 31 },
    { id: 'R2', hash: 'E63', rendered: 63 },
    { id: 'R3', hash: 'E9', rendered: 30 },
    { id: 'R4', hash: 'E30', rendered: 30 },
  ])('$id first load on #$hash renders $rendered cards and scrolls to it once', async ({ hash, rendered }) => {
    const page = await open(`#${hash}`)
    expect(page.rendered()).toBe(rendered)
    expect(page.scrolled).toEqual([{ id: hash, options: start }])
  })

  it('R5 a hash set after load reveals and scrolls', async () => {
    const page = await open('')
    expect(page.scrolled).toEqual([])
    await page.go('#E63')
    expect(page.rendered()).toBe(63)
    expect(page.scrolled).toEqual([{ id: 'E63', options: start }])
  })

  it.each([
    { id: 'R6', hash: '' },
    { id: 'R7', hash: '#missing' },
  ])('$id hash "$hash" keeps 30 cards and does not scroll', async ({ hash }) => {
    const page = await open(hash)
    expect(page.rendered()).toBe(30)
    expect(page.scrolled).toEqual([])
  })
})
