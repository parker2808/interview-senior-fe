import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as Vue from 'vue'
import { compileScript, parse } from 'vue/compiler-sfc'
import * as reveal from '@/modules/study-pages/utils/study-reveal.util'
import english from '../i18n/locales/en.json'
import vietnamese from '../i18n/locales/vi.json'

// Mounts the real component on plain objects, so its handlers can be called.
const FILE = 'src/modules/study-pages/components/StudyToc/StudyToc.vue'

const host = (tag: string, text = ''): any => Vue.markRaw({
  tag, text, props: {} as Record<string, any>, children: [] as any[], parent: null as any, focused: 0,
  focus() { this.focused += 1 },
  scrollTop: 0, clientHeight: 0,
  querySelector(this: any, selector: string): any {
    expect(selector).toBe('[aria-current="true"]')
    return this.children.flatMap(walk).find((node: any) => node.props['aria-current'] === 'true') ?? null
  },
  contains(other: unknown): boolean { return other === this || this.children.some((child) => child.contains(other)) },
})
const detach = (child: any) => child.parent?.children.splice(child.parent.children.indexOf(child), 1)
const renderer = Vue.createRenderer<any, any>({
  createElement: (tag) => host(tag),
  createText: (text) => host('#text', text),
  createComment: () => host('#comment'),
  insert(child, parent, anchor) {
    detach(child)
    child.parent = parent
    parent.children.splice(anchor ? parent.children.indexOf(anchor) : parent.children.length, 0, child)
  },
  remove: (child) => void detach(child),
  setText: (node, text) => void (node.text = text),
  setElementText: (node, text) => void Object.assign(node, { children: [], text }),
  parentNode: (node) => node.parent,
  nextSibling: (node) => node.parent?.children[node.parent.children.indexOf(node) + 1] ?? null,
  patchProp: (node, key, _previous, next) => void (node.props[key] = next),
})

function load(messages: object): Vue.Component {
  const { descriptor, errors } = parse(readFileSync(join(process.cwd(), FILE), 'utf8'), { filename: FILE })
  expect(errors).toEqual([])
  const script = compileScript(descriptor, { id: 'toc', inlineTemplate: true }).content
  const code = ts.transpileModule(script, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  const t = (key: string) => key.split('.').reduce((node: any, part) => node[part], messages)
  const need = (name: string) => {
    if (name === 'vue') return Vue
    if (name === '@/modules/study-pages/utils/study-reveal.util') return reveal
    throw new Error(`unexpected import ${name}`)
  }
  const module = { exports: {} as { default: Vue.Component } }
  // These are the names Nuxt auto-imports.
  const auto = { ref: Vue.ref, computed: Vue.computed, watch: Vue.watch, onMounted: Vue.onMounted, onBeforeUnmount: Vue.onBeforeUnmount, useI18n: () => ({ t }) }
  new Function('require', 'module', 'exports', ...Object.keys(auto), code)(need, module, module.exports, ...Object.values(auto))
  return module.exports.default
}

const items = (current = 'part-two') =>
  [['part-one', 'First fictional part'], ['part-two', 'Second fictional part'], ['closing_sources', 'Fictional sources']]
    .map(([id, title]) => ({ id: id!, title: title!, current: id === current }))
const walk = (from: any): any[] => [from, ...from.children.flatMap(walk)]
const textOf = (node: any): string => node.text + node.children.map(textOf).join('')
const classes = (node: any): string[] => String(node.props.class).split(/\s+/)
const shown = (list: any) => classes(list).filter((name) => name === 'block' || name === 'hidden')

function mount(list = items(), messages: object = english) {
  const state = Vue.reactive({ items: list })
  const selected: string[] = []
  const root = host('root')
  const view = load(messages)
  const app = renderer.createApp({ render: () => Vue.h(view, { items: state.items, onSelect: (id: string) => selected.push(id) }) })
  app.mount(root)
  const all = (tag: string) => walk(root).filter((node) => node.tag === tag)
  const one = (tag: string) => all(tag)[0]
  const isOpen = (): boolean => one('button').props['aria-expanded']
  const fire = async (tag: string, handler: string, event: object = {}) => {
    one(tag).props[handler]({ currentTarget: one(tag), ...event })
    await Vue.nextTick()
  }
  const press = () => fire('button', 'onClick')
  const unmount = () => app.unmount()
  // Returns how often the browser's own action was cancelled.
  const click = async (index: number, extra: object = {}) => {
    const event = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, preventDefault: vi.fn(), ...extra }
    all('a')[index].props.onClick(event)
    await Vue.nextTick()
    return event.preventDefault.mock.calls.length
  }
  return { state, selected, all, one, isOpen, fire, press, click, unmount }
}

// A closed study section with this id, on a fake document.
function page(id: string) {
  const outer = { tagName: 'DETAILS', open: false, parentElement: null }
  const inner = { tagName: 'DETAILS', open: false, hasAttribute: (name: string) => name === 'data-study-section' }
  const section = { tagName: 'SECTION', parentElement: outer, children: [inner], scrollIntoView: vi.fn(), focus: vi.fn() }
  vi.stubGlobal('document', { ...globalThis.document, getElementById: (asked: string) => (asked === id ? section : null) })
  return { outer, inner, section }
}

let heard: Map<string, unknown>

describe('study contents list', () => {
  beforeEach(() => {
    heard = new Map()
    vi.stubGlobal('document', {
      addEventListener: (name: string, run: unknown) => heard.set(name, run),
      removeEventListener: (name: string, run: unknown) => { if (heard.get(name) === run) heard.delete(name) },
    })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('is a named navigation of real anchors, with only the current one marked', () => {
    const view = mount()
    expect(view.one('nav').props['aria-label']).toBe('Contents')
    expect(view.all('a').map((a) => [a.props.href, textOf(a), a.props['aria-current']])).toEqual([
      ['#part-one', 'First fictional part', undefined],
      ['#part-two', 'Second fictional part', 'true'],
      ['#closing_sources', 'Fictional sources', undefined],
    ])
  })

  it('starts closed, with a button that names the current section and controls the list', () => {
    const view = mount()
    const [button, list] = [view.one('button'), view.one('ul')]
    expect([button.props.type, view.isOpen(), button.props['aria-controls']]).toEqual(['button', false, list.props.id])
    expect(list.props.id).toContain('_')
    expect(textOf(button)).toBe('Current section: Second fictional partOpen contents')
    expect([shown(list), classes(list).includes('md:block')]).toEqual([['hidden'], true])
    expect(classes(button)).toContain('md:hidden')
    const other = mount(items(), vietnamese)
    expect([other.one('nav').props['aria-label'], textOf(other.one('button'))]).toEqual(['Mục lục', 'Mục đang đọc: Second fictional partMở mục lục'])
  })

  it('follows the current item, and names the button after the list when there is none', async () => {
    const view = mount(items('none'))
    expect(textOf(view.one('button'))).toBe('ContentsOpen contents')
    expect(view.all('a').map((a) => a.props['aria-current'])).toEqual([undefined, undefined, undefined])
    view.state.items = items('part-one')
    await Vue.nextTick()
    expect(textOf(view.one('button'))).toBe('Current section: First fictional partOpen contents')
    expect(view.all('a').map((a) => a.props['aria-current'])).toEqual(['true', undefined, undefined])
  })

  it('renders nothing without items', () => {
    const view = mount([])
    expect(['nav', 'button', 'a'].map((tag) => view.all(tag).length)).toEqual([0, 0, 0])
  })

  it('has 44 px targets and sticks below the header, under its layer, out of print', () => {
    const view = mount()
    const targets = [view.one('button'), ...view.all('a')]
    expect(targets.map((node) => classes(node).includes('min-h-11'))).toEqual([true, true, true, true])
    expect(classes(view.one('nav'))).toEqual(expect.arrayContaining(['sticky', 'top-[var(--app-header-h)]', 'z-20', 'print:hidden']))
  })

  it('keeps its open phone list short, and what takes focus after it clear of the bar', () => {
    const view = mount()
    expect([view.one('nav').props['data-study-toc'], classes(view.one('ul')).includes('max-h-[55dvh]')]).toEqual(['', true])
    // The side list starts under the page title, so before any scroll it must still end on screen.
    expect(classes(view.one('ul'))).toContain('md:max-h-[calc(100dvh-var(--app-header-h)-10rem)]')
    const css = parse(readFileSync(join(process.cwd(), FILE), 'utf8')).descriptor.styles.map((style) => style.content).join()
    expect(css.replace(/\/\*.*?\*\//g, '').replace(/\s+/g, ' ').trim()).toBe(
      '@media not all and (min-width: 768px) { [data-study-toc] ~ * :is(summary, a, button, input) { scroll-margin-top: 4rem; } }')
  })

  it('opens and closes the list with the button, and says so only with aria-expanded', async () => {
    const view = mount()
    await view.press()
    expect([view.isOpen(), shown(view.one('ul'))]).toEqual([true, ['block']])
    expect(textOf(view.one('button'))).toBe('Current section: Second fictional part')
    await view.press()
    expect([view.isOpen(), shown(view.one('ul'))]).toEqual([false, ['hidden']])
  })

  it('opens, scrolls to and focuses the chosen section, then closes the list', async () => {
    const view = mount()
    const target = page('part-one')
    await view.press()
    expect(await view.click(0)).toBe(1)
    expect([target.outer.open, target.inner.open]).toEqual([true, true])
    expect(target.section.scrollIntoView.mock.calls).toEqual([[{ block: 'start' }]])
    expect(target.section.focus.mock.calls).toEqual([[{ preventScroll: true }]])
    expect([view.selected, view.isOpen()]).toEqual([['part-one'], false])
  })

  it.each([
    ['meta', 0, { metaKey: true }], ['ctrl', 0, { ctrlKey: true }], ['shift', 0, { shiftKey: true }],
    ['alt', 0, { altKey: true }], ['middle button', 0, { button: 1 }], ['block not on the page', 2, {}],
  ])('leaves the link to the browser: %s', async (_, index, extra) => {
    const view = mount()
    const target = page('part-one')
    await view.press()
    expect(await view.click(index, extra)).toBe(0)
    expect([target.outer.open, target.section.focus.mock.calls, view.selected, view.isOpen()]).toEqual([false, [], [], true])
  })

  it('closes on Escape and returns the focus to the button', async () => {
    const view = mount()
    const key = (name: string) => view.fire('nav', 'onKeydown', { key: name })
    await key('Escape')
    expect(view.one('button').focused).toBe(0)
    await view.press()
    await key('Enter')
    expect(view.isOpen()).toBe(true)
    await key('Escape')
    // Once by the press, once by Escape.
    expect([view.isOpen(), view.one('button').focused]).toEqual([false, 2])
  })

  it('focuses the pressed button, which not every browser does, so Escape is heard', async () => {
    const view = mount()
    const focus = vi.fn()
    await view.fire('button', 'onClick', { currentTarget: { focus } })
    expect([focus.mock.calls, view.isOpen()]).toEqual([[[{ preventScroll: true }]], true])
  })

  it('closes on a press outside it, not inside, and stops listening when it goes', async () => {
    const view = mount()
    const down = async (target: unknown) => {
      ;(heard.get('pointerdown') as (event: object) => void)({ target })
      await Vue.nextTick()
    }
    await view.press()
    await down(view.all('a')[0])
    await down(view.one('ul'))
    expect(view.isOpen()).toBe(true)
    await down(host('main'))
    expect(view.isOpen()).toBe(false)
    view.unmount()
    expect([...heard.keys()]).toEqual([])
  })

  it('brings the current entry into the list view on opening and on change, and moves nothing else', async () => {
    const view = mount(items('none'))
    const list = view.one('ul')
    // Entries 100 apart in a list that shows 100 of it.
    view.all('a').forEach((link, index) => Object.assign(link, { offsetTop: index * 100, offsetHeight: 44 }))
    list.clientHeight = 100
    const mark = async (id: string) => {
      view.state.items.forEach((item) => (item.current = item.id === id))
      await Vue.nextTick()
      return list.scrollTop
    }
    expect([await mark('closing_sources'), await mark('closing_sources'), await mark('part-one')]).toEqual([172, 172, -28])
    list.scrollTop = 90
    expect(await mark('part-two')).toBe(90) // already in view
    list.scrollTop = 0
    await view.press()
    expect(list.scrollTop).toBe(72) // opening, with the current entry below
  })

  it('closes when the focus moves out of it, and not on a focus change that could be a tap', async () => {
    const view = mount()
    const leave = (relatedTarget: unknown) => view.fire('nav', 'onFocusout', { relatedTarget })
    await view.press()
    await leave(view.all('a')[0])
    await leave(null)
    expect(view.isOpen()).toBe(true)
    await leave(host('summary'))
    expect(view.isOpen()).toBe(false)
  })
})
