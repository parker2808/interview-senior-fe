import { readdirSync, readFileSync } from 'node:fs'
import ts from 'typescript'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as Vue from 'vue'
import { compileScript, parse } from 'vue/compiler-sfc'
import { renderToString } from 'vue/server-renderer'
import * as storage from '@/modules/study-pages/utils/study-checklist-storage.util'

// The real .vue file and storage util over a made-up `localStorage`, rendered as the server renders it and mounted
// into a small tree to press its controls. All text is made up.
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

let focused: Node | null
class Node {
  children: Node[] = []
  parent: Node | null = null
  props: Record<string, any> = {}
  modal = false
  constructor(public tag: string, public text = '') {}
  // As for a real element, `ref()` must hand back the node itself and not a proxy of it.
  get [Symbol.toStringTag]() { return 'HTMLElement' }
  focus() { focused = this }
  showModal() { this.modal = true }
  close() { this.modal = false; this.props.onClose?.() } // a browser sends `close` for Escape too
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

/** A mounted checklist: what it shows, and its controls pressed as a reader presses them. */
async function mount(props: { slug: string; items: typeof ITEMS } = Vue.reactive({ slug: 'kite-pack', items: ITEMS })) {
  const root = new Node('root')
  const Checklist = load()
  createApp({ render: () => Vue.h(Checklist, { ...props }) }).mount(root)
  await Vue.nextTick()
  const tags = (tag: string) => root.all().filter((node) => node.tag === tag)
  const dialog = () => tags('dialog')[0]!
  const button = (label: string, inside = false) => tags('button')
    .find((node) => node.words() === label && dialog().all().includes(node) === inside)
  const after = async (work: () => void) => { work(); await Vue.nextTick() }
  const boxes = () => tags('input')
  // A failed comparison of two nodes would print the whole tree, so focus is named instead.
  const focus = () => focused && `${dialog().all().includes(focused) ? 'dialog ' : ''}${focused.words()}`
  return {
    tags, dialog, button, boxes, focus,
    offered: () => Boolean(button('studyPages.resetUndo')),
    ticked: () => boxes().map((box) => box.props.checked),
    status: () => tags('p').find((node) => node.props.role === 'status')!.words(),
    tick: (index: number) => after(() => boxes()[index]!.props.onChange()),
    press: (label: string, inside?: boolean) => after(() => button(label, inside)!.props.onClick()),
    reset: async () => {
      await after(() => button('studyPages.resetChecklist')!.props.onClick())
      await after(() => button('studyPages.resetChecklist', true)!.props.onClick())
    },
  }
}

beforeEach(() => {
  saved = new Map(); fails = []; writes = []; focused = null
  vi.stubGlobal('ref', Vue.ref)
  vi.stubGlobal('onMounted', Vue.onMounted)
  vi.stubGlobal('useI18n', () => ({ t: (key: string) => key }))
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
    expect(html).toMatch(/<button type="button" [^>]* disabled>studyPages\.resetChecklist</)
    expect(html).toContain('&lt;img src=x&gt; **wipe**')
    expect(html).toMatch(/<p role="status" [^>]*><\/p>/)
    expect(html).not.toMatch(/<dialog[^>]* open|studyPages\.resetUndo|studyPages\.resetDone|<img/)
    expect(read).not.toHaveBeenCalled()
  })

  it('shows the saved ticks once mounted, keeps them by id in the other language, and saves nothing unasked', async () => {
    saved.set(KEY, '{"v":1,"checked":["glass","gone"]}')
    const props = Vue.reactive({ slug: 'kite-pack', items: ITEMS })
    const list = await mount(props)
    expect([list.ticked(), list.boxes().map((box) => box.props.disabled), list.button('studyPages.resetChecklist')!.props.disabled])
      .toEqual([[false, true], [false, false], false])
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

  it('asks before a reset, puts the safe choice first in focus, and changes nothing when the reader backs out', async () => {
    saved.set(KEY, '{"v":1,"checked":["oil"]}')
    const list = await mount()
    await list.press('studyPages.resetChecklist')
    expect([list.dialog().modal, list.focus(), list.ticked()]).toEqual([true, 'dialog studyPages.resetCancel', [true, false]])
    // Title, warning, then the two choices.
    expect(list.dialog().words()).toBe(['resetConfirm', 'resetWarning', 'resetChecklist', 'resetCancel'].map((key) => `studyPages.${key}`).join(''))
    await list.press('studyPages.resetCancel', true)
    expect([list.dialog().modal, list.focus()]).toEqual([false, 'studyPages.resetChecklist'])
    // Escape closes the dialog in the browser, which sends the same `close`.
    await list.press('studyPages.resetChecklist')
    list.dialog().close()
    expect(list.focus()).toBe('studyPages.resetChecklist')
    expect([list.ticked(), list.status(), list.offered(), writes]).toEqual([[true, false], '', false, []])
  })

  it('clears every tick on confirm, says so, and brings them back on undo', async () => {
    saved.set(KEY, '{"v":1,"checked":["oil","glass"]}')
    const list = await mount()
    await list.reset()
    expect([list.dialog().modal, list.ticked(), saved.has(KEY), list.status()]).toEqual([false, [false, false], false, 'studyPages.resetDone'])
    expect(list.focus()).toBe('studyPages.resetChecklist')
    // A second confirm with nothing ticked leaves the first one to undo.
    await list.reset()
    focused = null
    await list.press('studyPages.resetUndo')
    expect([list.ticked(), saved.get(KEY), list.status(), list.offered()])
      .toEqual([[true, true], '{"v":1,"checked":["oil","glass"]}', '', false])
    expect(list.focus()).toBe('studyPages.resetChecklist')
  })

  it('offers no undo for a reset of nothing, and drops the offer once a box is pressed', async () => {
    const list = await mount()
    await list.reset()
    expect([list.status(), list.offered(), writes]).toEqual(['', false, []])
    await list.tick(0)
    await list.reset()
    await list.tick(1)
    expect([list.status(), list.offered(), saved.get(KEY)]).toEqual(['', false, '{"v":1,"checked":["glass"]}'])
  })

  it('keeps Tab and Shift+Tab inside the open dialog, and leaves other keys alone', async () => {
    const list = await mount()
    await list.press('studyPages.resetChecklist')
    const [confirm, cancel] = [list.button('studyPages.resetChecklist', true)!, list.button('studyPages.resetCancel', true)!]
    const [onConfirm, onCancel] = ['dialog studyPages.resetChecklist', 'dialog studyPages.resetCancel']
    const keydown = (key: string, target: Node) => {
      const event = { key, target, preventDefault: vi.fn() }
      list.dialog().props.onKeydown(event)
      return [event.preventDefault.mock.calls.length, list.focus()]
    }
    expect(keydown('Tab', cancel)).toEqual([1, onConfirm])
    expect(keydown('Tab', confirm)).toEqual([1, onCancel])
    expect(keydown('Tab', list.dialog())).toEqual([1, onCancel])
    focused = null
    expect([keydown('Escape', cancel), keydown('Enter', confirm)]).toEqual([[0, null], [0, null]])
  })

  it.each([['blocked', ['get', 'set', 'remove']], ['full', ['set']]])('still ticks, resets and undoes when storage is %s', async (_, broken) => {
    saved.set(KEY, '{"v":1,"checked":["glass"]}')
    fails = broken
    const list = await mount()
    const before = list.ticked()
    await list.tick(0)
    expect(list.ticked()).toEqual([true, before[1]])
    await list.reset()
    await list.press('studyPages.resetUndo')
    expect(list.ticked()).toEqual([true, before[1]])
  })

  it('names its dialog, gives every control 44 px, has no heading of its own and no frame on a wrapper', () => {
    const template = parse(readFileSync(FILE, 'utf8')).descriptor.template!.content
    expect(template).toContain('aria-labelledby="checklist-reset-title" aria-describedby="checklist-reset-warning"')
    expect(template.match(/<h[1-6][^>]*>/g)).toEqual(['<h2 id="checklist-reset-title" class="text-lg font-bold">'])
    expect(template.indexOf('<h2')).toBeGreaterThan(template.indexOf('<dialog'))
    // Reset, undo, confirm, cancel: each takes its look from the one 44 px base, and only confirm is filled.
    expect(template.match(/<button[^>]*>/g)!.map((tag) => /:class="(\w+)"/.exec(tag)?.[1])).toEqual(['PLAIN', 'PLAIN', 'FILLED', 'PLAIN'])
    for (const line of ["const BUTTON = 'min-h-11 ", 'const PLAIN = `${BUTTON} ', 'const FILLED = `${BUTTON} ']) expect(readFileSync(FILE, 'utf8')).toContain(line)
    expect(template).toContain('<label class="flex min-h-11 ')
    expect(template).toContain('<ul class="mt-2 break-words">') // a long word wraps
    // Reset and its message are not printed; the boxes and their text are.
    expect(template).toContain('class="mt-2 flex flex-wrap items-center gap-3 print:hidden"')
    expect(template).not.toMatch(/v-html|innerHTML/)
    const wrappers = template.match(/<(ul|li|label|div|span|p)\b[^>]*>/g)!.join()
    expect(wrappers).not.toMatch(/border|bg-|rounded|shadow|ring-|outline/)
  })

  it('is the only file that imports the storage util, and names no storage itself', () => {
    const files = ['src', 'pages', 'layouts'].flatMap((root) => readdirSync(root, { recursive: true, encoding: 'utf8' })
      .filter((name) => /\.(vue|ts)$/.test(name)).map((name) => `${root}/${name}`))
    expect(files.filter((file) => /from\s+['"][^'"]*study-checklist-storage|import\([^)]*study-checklist-storage/.test(readFileSync(file, 'utf8')))).toEqual([FILE])
    expect(readFileSync(FILE, 'utf8')).not.toMatch(/localStorage|sessionStorage|indexedDB|document\.cookie|caches\.open/)
  })
})
