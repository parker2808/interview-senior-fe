import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'

const PUBLIC_PAGE_DIR = join(process.cwd(), 'public/page')

function readPage(): string {
  const pages = readdirSync(PUBLIC_PAGE_DIR)
    .filter((name) => name.endsWith('.html'))
    .map((name) => readFileSync(join(PUBLIC_PAGE_DIR, name), 'utf8'))
    .filter((page) => page.includes('id="jd-summary"'))
  expect(pages).toHaveLength(1)
  return pages[0]!
}

function readScript(): string {
  const scripts = [...readPage().matchAll(/<script>([\s\S]*?)<\/script>/g)]
    .map((match) => match[1]!)
    .filter((code) => code.includes('function openTarget('))
  expect(scripts).toHaveLength(1)
  return scripts[0]!
}

function matchesSimple(node: El, compound: string): boolean {
  const parts = compound.match(/^[a-z0-9]+|\.[\w-]+|:not\(\[open\]\)|\[[^\]]+\]/g) ?? []
  if (parts.join('') !== compound) throw new Error(`unsupported selector: ${compound}`)
  return parts.every((part) => {
    if (part === ':not([open])') return !node.open
    if (part.startsWith('.')) return node.classes.has(part.slice(1))
    if (!part.startsWith('[')) return node.tagName === part.toUpperCase()
    const [, name, prefix, value] = /^\[([\w-]+)(?:(\^?)="([^"]*)")?\]$/.exec(part)!
    const actual = node.attrs[name!]
    if (actual === undefined) return false
    if (value === undefined) return true
    return prefix ? actual.startsWith(value) : actual === value
  })
}

function matches(node: El, selector: string): boolean {
  return selector.split(',').some((one) => {
    const chain = one.trim().split(' ')
    if (!matchesSimple(node, chain.pop()!)) return false
    let parent = node.parentElement
    for (const compound of chain.reverse()) {
      while (parent && !matchesSimple(parent, compound)) parent = parent.parentElement
      if (!parent) return false
      parent = parent.parentElement
    }
    return true
  })
}

type Listener = (event: { type: string; currentTarget: El }) => void

class El {
  parentElement: El | null = null
  open = false
  checked = false
  value = ''
  textContent = ''
  scrolled = 0
  rectTop: () => number = () => 0
  listeners: Record<string, Listener[]> = {}
  tagName: string
  classes: Set<string>
  attrs: Record<string, string>
  children: El[]
  classList = { toggle: (name: string, force: boolean) => (force ? this.classes.add(name) : this.classes.delete(name)) }

  constructor(tag: string, attrs: Record<string, string> = {}, children: El[] = []) {
    this.tagName = tag.toUpperCase()
    this.attrs = attrs
    this.children = children
    this.classes = new Set((attrs.class ?? '').split(' ').filter(Boolean))
    for (const child of children) child.parentElement = this
  }

  get id() { return this.attrs.id ?? '' }
  getAttribute(name: string) { return this.attrs[name] ?? null }
  setAttribute(name: string, value: string) { this.attrs[name] = value }
  addEventListener(type: string, listener: Listener) { (this.listeners[type] ??= []).push(listener) }
  fire(type: string) { for (const listener of this.listeners[type] ?? []) listener({ type, currentTarget: this }) }
  all(): El[] { return this.children.flatMap((child) => [child, ...child.all()]) }
  querySelectorAll(selector: string) { return this.all().filter((node) => matches(node, selector)) }
  closest(selector: string): El | null { return matches(this, selector) ? this : (this.parentElement?.closest(selector) ?? null) }
  getBoundingClientRect() { return { top: this.rectTop() } }
  scrollIntoView() { this.scrolled += 1 }

  querySelector(selector: string) {
    if (selector.startsWith(':scope > ')) return this.children.find((child) => matches(child, selector.slice(9))) ?? null
    return this.querySelectorAll(selector)[0] ?? null
  }
}

function el(tag: string, attrs: Record<string, string> = {}, children: El[] = []) {
  return new El(tag, attrs, children)
}

function quiz(group: string, text: string, children: El[] = []) {
  const node = el('div', { class: 'quiz', 'data-group': group }, children)
  node.textContent = text
  return node
}

function boot(hash = '', restored: { term?: string; unsure?: boolean } = {}) {
  const mark = el('input', { 'data-unknown': '' })
  const answer = el('details')
  const inTopic = quiz('react', 'alpha closure', [answer, mark])
  const topic = el('details', { class: 'topic', id: 'sub' }, [el('div', {}, [inTopic])])
  const sectionBox = el('details', { 'data-study-section': '' }, [topic])
  const section = el('section', { class: 'sec', id: 'sec' }, [sectionBox])
  const otherBox = el('details', { 'data-study-section': '' }, [quiz('node', 'beta loop')])
  const summaryBox = el('details', { 'data-study-section': '' })
  const top = el('header', { id: 'top' }, [el('section', { id: 'jd-summary' }, [summaryBox])])
  const search = el('input', { id: 'qSearch' })
  const unsure = el('input', { id: 'onlyUnknown' })
  const allButton = el('button', { 'data-qgroup': 'all' })
  const nodeButton = el('button', { 'data-qgroup': 'node' })
  const count = el('span', { id: 'qCount' })
  const openAll = el('button', { id: 'expandAll' })
  const closeAll = el('button', { id: 'collapseAll' })
  const sectionLink = el('a', { href: '#sec' })
  const topicLink = el('a', { href: '#sub' })
  const toc = el('aside', { class: 'toc' }, [sectionLink, topicLink])
  const other = el('section', { class: 'sec', id: 'other' }, [otherBox])
  const bodyLink = el('a', { href: '#sec' })
  const body = el('body', {}, [bodyLink, toc, top, section, other, search, unsure, allButton, nodeButton, count, openAll, closeAll])

  topic.rectTop = () => 10
  const controlTop = () =>
    400 + (sectionBox.open ? 500 : 0) + (topic.open ? 300 : 0) + (otherBox.open ? 200 : 0) - (inTopic.classes.has('hidden-f') ? 100 : 0)
  ;[search, unsure, allButton, nodeButton].forEach((control, i) => { control.rectTop = () => controlTop() * (i + 1) })
  search.value = restored.term ?? ''
  unsure.checked = mark.checked = restored.unsure ?? false

  const scrolls: { top: number; behavior: string }[] = []
  const toggles: { listener: () => void; capture: unknown }[] = []
  runInNewContext(readScript(), {
    document: {
      documentElement: el('html'),
      getElementById: (id: string) => body.all().find((node) => node.id === id) ?? null,
      querySelectorAll: (selector: string) => body.querySelectorAll(selector),
      addEventListener: (type: string, listener: () => void, capture: unknown) => {
        if (type === 'toggle') toggles.push({ listener, capture })
      },
    },
    window: {
      scrollY: 0,
      addEventListener: () => {},
      scrollBy: (to: { top: number; behavior: string }) => scrolls.push({ ...to }),
    },
    location: { hash },
    localStorage: { getItem: () => null, setItem: () => {} },
    getComputedStyle: () => ({ getPropertyValue: () => '56px' }),
    requestAnimationFrame: (run: () => void) => run(),
    setTimeout: (run: () => void) => run(),
  })

  const opened = () => [sectionBox.open, topic.open, otherBox.open]
  return {
    mark, answer, sectionBox, topic, summaryBox, section, search, unsure,
    allButton, nodeButton, count, openAll, closeAll, sectionLink, topicLink, bodyLink, scrolls, toggles, opened,
  }
}

describe('static page script: links and contents', () => {
  it('H1 a malformed address fragment does not stop the rest of the script', () => {
    const page = boot('#%')
    expect(page.count.textContent).toMatch(/^2 /)
    page.openAll.fire('click')
    expect(page.topic.open).toBe(true)
  })

  it('H2 a link to a section opens its own block and nothing beside it', () => {
    const page = boot('#sec')
    expect([...page.opened(), page.summaryBox.open]).toEqual([true, false, false, false])
    expect(page.section.scrolled).toBe(1)
  })

  it('H3 only a direct child opens: the page top leaves the summary closed', () => {
    expect(boot('#top').summaryBox.open).toBe(false)
    expect(boot('#jd-summary').summaryBox.open).toBe(true)
  })

  it('H4 a link to something inside a closed section opens everything around it', () => {
    expect(boot('#sub').opened()).toEqual([true, true, false])
  })

  it('H5 only a tap on a link to the current address opens it again', () => {
    const page = boot('#sec')
    page.sectionBox.open = false
    page.topicLink.fire('click')
    expect(page.sectionBox.open).toBe(false)
    page.sectionLink.fire('click')
    expect(page.sectionBox.open).toBe(true)
    page.sectionBox.open = false
    page.bodyLink.fire('click')
    expect(page.sectionBox.open).toBe(true)
  })

  it('H6 the contents highlight skips hidden targets and follows open and close', () => {
    const page = boot()
    const here = () => [page.sectionLink.classes.has('here'), page.topicLink.classes.has('here')]
    expect(here()).toEqual([true, false])
    expect(page.toggles.map((toggle) => toggle.capture)).toEqual([true])
    page.sectionBox.open = true
    page.toggles[0]!.listener()
    expect(here()).toEqual([false, true])
  })
})

describe('static page script: question filter', () => {
  it('F1 a search opens what hides each match, keeps the box in place, and clearing closes nothing', () => {
    const page = boot()
    page.search.value = 'closure'
    page.search.fire('input')
    expect([...page.opened(), page.summaryBox.open, page.answer.open]).toEqual([true, true, false, false, false])
    expect(page.scrolls).toEqual([{ top: 800, behavior: 'instant' }])
    page.search.value = ''
    page.search.fire('input')
    expect(page.opened()).toEqual([true, true, false])
    page.search.value = 'a'
    page.search.fire('input')
    expect(page.opened()).toEqual([true, true, true])
  })

  it('F2 the unsure filter does the same', () => {
    const page = boot()
    page.mark.checked = true
    page.unsure.checked = true
    page.unsure.fire('change')
    expect(page.opened()).toEqual([true, true, false])
    expect(page.scrolls).toEqual([{ top: 1600, behavior: 'instant' }])
  })

  it('F3 a group button alone opens nothing; with a term it opens the shown matches', () => {
    const page = boot()
    page.nodeButton.fire('click')
    expect(page.opened()).toEqual([false, false, false])
    expect(page.scrolls).toEqual([{ top: -400, behavior: 'instant' }])
    page.search.value = 'loop'
    page.allButton.fire('click')
    expect(page.opened()).toEqual([false, false, true])
  })

  it('F4 the filter run on load opens nothing and does not scroll', () => {
    const page = boot('', { term: 'closure', unsure: true })
    expect(page.opened()).toEqual([false, false, false])
    expect(page.scrolls).toEqual([])
  })
})

const SECTION_CSS = `details.sec-d>summary{position:relative;z-index:0;display:flex;align-items:flex-start;gap:10px;list-style:none;cursor:pointer;-webkit-user-select:text;user-select:text}
details.sec-d>summary::-webkit-details-marker{display:none}
details.sec-d>summary:active{opacity:.6}
details.sec-d>summary::before{content:"";position:absolute;z-index:-1;left:0;right:0;bottom:0;height:100%;min-height:44px}
details.sec-d>summary::after{content:"";flex:none;width:9px;height:9px;margin:5px 4px 0 auto;border-right:2.5px solid var(--muted);border-bottom:2.5px solid var(--muted);transform:rotate(45deg)}
details.sec-d[open]>summary::after{transform:rotate(-135deg)}
details.sec-d>summary>h2{flex:1;min-width:0}
details.sec-d:not([open])>summary>h2{margin-bottom:0}
details.sec-d>summary.sec-head{display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:10px;align-items:center;min-height:44px;padding-right:28px}
details.sec-d>summary.sec-head>.chip{grid-column:2;justify-self:start;margin-top:4px}
details.sec-d>summary.sec-head::after{position:absolute;right:6px;top:12px;margin:0}
details.sec-d:not([open])>summary.sec-head{margin-bottom:0}
@media print{details::details-content{content-visibility:visible;display:block}}
@media print{details.sec-d>summary.sec-head{display:grid!important}details.sec-d>summary::after{display:none}}`

const SECTION_IDS = [
  'cach-dung', 'boi-canh', 'react', 'state', 'perf-test', 'jsts', 'finance', 'angular',
  'node', 'system', 'so-sanh', 'cau-hoi', 'hoi-nguoc', 'lo-trinh', 'nguon',
]

describe('static page markup: closed sections', () => {
  it('G1 holds the section styles directly after the summary rules', () => {
    const lastSummaryRule = '.jd-summary [lang]{margin-top:32px;color:var(--muted)}'
    expect(readPage().split(`\n${lastSummaryRule}\n${SECTION_CSS}\n`)).toHaveLength(2)
  })

  it('G2 has sixteen blocks and none starts open', () => {
    const blocks = readPage().match(/<details[^>]*data-study-section[^>]*>/g)
    expect(blocks).toEqual(Array(16).fill('<details class="sec-d" data-study-section>'))
  })

  it('G3 wraps each numbered section in one block under its header', () => {
    const sections = [...readPage().matchAll(/<section class="sec" id="([^"]+)">\n([\s\S]*?)<\/section>/g)]
    expect(sections.map((section) => section[1])).toEqual(SECTION_IDS)
    for (const [, id, inner] of sections) {
      expect(inner, id).toMatch(
        /^<details class="sec-d" data-study-section>\n {2}<summary class="sec-head"><span class="num">\d+<\/span><h2>[^<]+<\/h2>(<span class="chip p\d">[^<]+<\/span>)?<\/summary>\n/,
      )
      let depth = 0
      const depths = inner!.match(/<\/?details\b/g)!.map((tag) => (depth += tag === '<details' ? 1 : -1))
      expect(depths.indexOf(0), id).toBe(depths.length - 1)
      expect(inner, id).toMatch(/\n<\/details>\n$/)
    }
  })

  it('G4 open all and close all cover sections, the summary and topics, never answers', () => {
    const page = boot()
    const state = () => [...page.opened(), page.summaryBox.open, page.answer.open]
    page.openAll.fire('click')
    expect(state()).toEqual([true, true, true, true, false])
    page.answer.open = true
    page.closeAll.fire('click')
    expect(state()).toEqual([false, false, false, false, true])
  })
})
