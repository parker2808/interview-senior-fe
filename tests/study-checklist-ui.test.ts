import { readdirSync, readFileSync } from 'node:fs'
import ts from 'typescript'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as Vue from 'vue'
import { compileScript, parse } from 'vue/compiler-sfc'
import { renderToString } from 'vue/server-renderer'
import * as storage from '@/modules/study-pages/utils/study-checklist-storage.util'

// The real .vue file and storage util over a made-up `localStorage`, rendered as the server renders it and mounted
// into a small tree to press its boxes. All text is made up.
const FILE = 'src/modules/study-pages/components/StudyChecklist/StudyChecklist.vue'
const KEY = 'study-checklist:kite-pack'
const ITEMS = [{ id: 'oil', text: 'Oil the reel' }, { id: 'glass', text: '<img src=x> **wipe**' }]

const STORE = '@/modules/study-pages/utils/study-checklist-storage.util'

function load(): Vue.Component {
  const script = compileScript(parse(readFileSync(FILE, 'utf8')).descriptor, { id: FILE, inlineTemplate: true }).content
  const options = { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }
  const module = { exports: {} as { default: Vue.Component } }
  const need = (name: string) => ({ vue: Vue, [STORE]: storage })[name]
  new Function('require', 'module', 'exports', ts.transpileModule(script, options).outputText)(need, module, module.exports)
  return module.exports.default
}

class Node {
  children: Node[] = []
  parent: Node | null = null
  props: Record<string, any> = {}
  constructor(public tag: string, public text = '') {}
  all(): Node[] { return [this, ...this.children.flatMap((child) => child.all())] }
  words(): string { return this.all().map((node) => node.text.trim()).join('') }
}
const detach = (child: Node) => { child.parent?.children.splice(child.parent.children.indexOf(child), 1) }
const { createApp } = Vue.createRenderer<Node, Node>({
  createElement: (tag) => new Node(tag), createText: (text) => new Node('#text', text), createComment: () => new Node('#comment'),
  setText: (el, text) => { el.text = text }, setElementText: (el, text) => { el.children = []; el.text = text },
  insert: (child, parent, anchor) => {
    detach(child)
    parent.children.splice(anchor ? parent.children.indexOf(anchor) : parent.children.length, 0, child)
    child.parent = parent
  },
  remove: detach, patchProp: (el, key, _, value) => { el.props[key] = value },
  parentNode: (el) => el.parent, nextSibling: (el) => el.parent?.children[el.parent.children.indexOf(el) + 1] ?? null,
})

let saved: Map<string, string>, fails: string[], writes: string[]
const failing = (name: string) => { if (fails.includes(name)) throw new Error(name) }

/** A mounted checklist: what it shows, and its boxes pressed as a reader presses them. */
async function mount(props: { slug: string; items: typeof ITEMS } = Vue.reactive({ slug: 'kite-pack', items: ITEMS })) {
  const root = new Node('root')
  const Checklist = load()
  createApp({ render: () => Vue.h(Checklist, { ...props }) }).mount(root)
  await Vue.nextTick()
  const tags = (tag: string) => root.all().filter((node) => node.tag === tag)
  const after = async (work: () => void) => { work(); await Vue.nextTick() }
  const boxes = () => tags('input')
  return {
    tags, boxes,
    ticked: () => boxes().map((box) => box.props.checked),
    tick: (index: number) => after(() => boxes()[index]!.props.onChange()),
  }
}

beforeEach(() => {
  saved = new Map(); fails = []; writes = []
  vi.stubGlobal('ref', Vue.ref)
  vi.stubGlobal('onMounted', Vue.onMounted)
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => { failing('get'); return saved.get(key) ?? null },
    setItem: (key: string, value: string) => { failing('set'); writes.push(value); saved.set(key, value) },
    removeItem: (key: string) => { failing('remove'); writes.push('removed'); saved.delete(key) },
  })
})
afterEach(() => vi.unstubAllGlobals())

describe('study pack checklist', () => {
  it('is served with every box unticked and nothing to press, without reading storage, and its text as text', async () => {
    saved.set(KEY, '{"v":1,"checked":["oil"]}')
    const read = vi.spyOn(localStorage, 'getItem')
    const html = await renderToString(Vue.createSSRApp(load(), { slug: 'kite-pack', items: ITEMS }))
    expect(html.match(/<input [^>]*>/g)).toEqual([expect.stringMatching(/type="checkbox" autocomplete="off"(?![^>]*checked)[^>]* disabled/), expect.stringMatching(/(?![^>]*checked)[^>]* disabled/)])
    expect(html).toContain('&lt;img src=x&gt; **wipe**')
    expect(html).not.toContain('<img')
    expect(read).not.toHaveBeenCalled()
  })

  it('shows the saved ticks once mounted, keeps them by id in the other language, and saves nothing unasked', async () => {
    saved.set(KEY, '{"v":1,"checked":["glass","gone"]}')
    const props = Vue.reactive({ slug: 'kite-pack', items: ITEMS })
    const list = await mount(props)
    expect([list.ticked(), list.boxes().map((box) => box.props.disabled)]).toEqual([[false, true], [false, false]])
    props.items = [{ id: 'oil', text: 'Tra dầu' }, { id: 'glass', text: 'Lau kính' }]
    await Vue.nextTick()
    expect([list.ticked(), list.tags('span').map((node) => node.words()), writes]).toEqual([[false, true], ['Tra dầu', 'Lau kính'], []])
  })

  it('saves item ids only, in pack order, and removes the entry with the last tick', async () => {
    const list = await mount()
    await list.tick(1)
    await list.tick(0)
    expect([list.ticked(), saved.get(KEY)]).toEqual([[true, true], '{"v":1,"checked":["oil","glass"]}'])
    await list.tick(0)
    await list.tick(1)
    expect([list.ticked(), saved.has(KEY), writes.at(-1)]).toEqual([[false, false], false, 'removed'])
  })

  it.each([['blocked', ['get', 'set', 'remove']], ['full', ['set']]])('still ticks and unticks when storage is %s', async (_, broken) => {
    saved.set(KEY, '{"v":1,"checked":["glass"]}')
    fails = broken
    const list = await mount()
    const before = list.ticked()
    await list.tick(0)
    expect(list.ticked()).toEqual([true, before[1]])
    await list.tick(0)
    expect(list.ticked()).toEqual(before)
  })

  it('gives each row 44 px, and has no heading, markup binding or frame of its own', () => {
    const template = parse(readFileSync(FILE, 'utf8')).descriptor.template!.content
    expect(template).toContain('<label class="flex min-h-11 ')
    expect(template).toContain('<ul class="mt-2 break-words">') // a long word wraps
    expect(template).not.toMatch(/v-html|innerHTML|<h[1-6][\s>]|border|bg-|rounded|shadow|ring-|outline/)
  })

  it('is the only file that imports the storage util, and names no storage itself', () => {
    const files = ['src', 'pages', 'layouts'].flatMap((root) => readdirSync(root, { recursive: true, encoding: 'utf8' })
      .filter((name) => /\.(vue|ts)$/.test(name)).map((name) => `${root}/${name}`))
    expect(files.filter((file) => /from\s+['"][^'"]*study-checklist-storage|import\([^)]*study-checklist-storage/.test(readFileSync(file, 'utf8')))).toEqual([FILE])
    expect(readFileSync(FILE, 'utf8')).not.toMatch(/localStorage|sessionStorage|indexedDB|document\.cookie|caches\.open/)
  })
})
