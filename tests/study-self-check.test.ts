import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as Vue from 'vue'
import { compileScript, parse } from 'vue/compiler-sfc'
import { renderToString } from 'vue/server-renderer'
import * as markdown from '@/modules/study-pages/utils/study-markdown.util'

// The real .vue file, rendered as the server renders it and mounted into a small tree to press its button. All text is made up.
const FILE = 'src/modules/study-pages/components/SelfCheck/SelfCheck.vue'

function load(): Vue.Component {
  const script = compileScript(parse(readFileSync(FILE, 'utf8')).descriptor, { id: FILE, inlineTemplate: true }).content
  const options = { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }
  const module = { exports: {} as { default: Vue.Component } }
  const need = (name: string) => {
    if (name === 'vue') return Vue
    if (name === '@/modules/study-pages/utils/study-markdown.util') return markdown
    throw new Error(`unexpected import ${name}`)
  }
  new Function('require', 'module', 'exports', ts.transpileModule(script, options).outputText)(need, module, module.exports)
  return module.exports.default
}

type Node = { tag: string; text: string; props: Record<string, any>; children: Node[]; parent: Node | null }
const node = (tag: string, text = ''): Node => ({ tag, text, props: {}, children: [], parent: null })
const detach = (child: Node) => { child.parent?.children.splice(child.parent.children.indexOf(child), 1) }
const { createApp } = Vue.createRenderer<Node, Node>({
  createElement: (tag) => node(tag),
  createText: (text) => node('#text', text),
  createComment: () => node('#comment'),
  setText: (el, text) => { el.text = text },
  setElementText: (el, text) => { el.children = []; el.text = text },
  insert: (child, parent, anchor) => {
    detach(child)
    parent.children.splice(anchor ? parent.children.indexOf(anchor) : parent.children.length, 0, child)
    child.parent = parent
  },
  remove: detach,
  patchProp: (el, key, _, value) => { el.props[key] = value },
  parentNode: (el) => el.parent,
  nextSibling: (el) => el.parent?.children[el.parent.children.indexOf(el) + 1] ?? null,
})
const all = (el: Node): Node[] => [el, ...el.children.flatMap(all)]

/** A mounted question: its button, the markup it has drawn from the answer, and a press. */
function mount(props: { question: string; answer: string }) {
  const root = node('root')
  const Check = load()
  createApp({ render: () => Vue.h(Check, { ...props }) }).mount(root)
  const button = () => all(root).find((el) => el.tag === 'button')!
  return {
    text: (tag: string) => all(root).filter((el) => el.tag === tag).map((el) => el.text),
    button: () => [button().text, button().props['aria-expanded']],
    answer: () => all(root).flatMap((el) => el.props.innerHTML ?? []),
    press: async () => { button().props.onClick(); await Vue.nextTick() },
  }
}

beforeEach(() => {
  vi.stubGlobal('ref', Vue.ref)
  vi.stubGlobal('useI18n', () => ({ t: (key: string) => key }))
})

describe('study pack self-check', () => {
  it('starts closed: the server HTML holds the question and the button, and no answer', async () => {
    const html = await renderToString(Vue.createSSRApp(load(), { question: 'Which kite?', answer: 'zq-answer-word' }))
    expect(html).toMatch(/<p>Which kite\?<\/p><button type="button" [^>]*aria-expanded="false">studyPages\.showAnswer<\/button>/)
    expect(html).not.toContain('zq-answer-word')
    expect(html).not.toContain('studyPages.hideAnswer')
  })

  it('shows the answer on a press and takes it away on the next, and its button says which it will do', async () => {
    const props = Vue.reactive({ question: 'Which kite?', answer: 'The **red** one' })
    const check = mount(props)
    expect([check.button(), check.answer()]).toEqual([['studyPages.showAnswer', false], []])
    await check.press()
    expect([check.button(), check.answer()]).toEqual([['studyPages.hideAnswer', true], ['<p>The <strong>red</strong> one</p>\n']])
    // An open answer follows new text, such as the other language.
    props.answer = 'The blue one'
    await Vue.nextTick()
    expect(check.answer()).toEqual(['<p>The blue one</p>\n'])
    await check.press()
    expect([check.button(), check.answer()]).toEqual([['studyPages.showAnswer', false], []])
  })

  it('writes the question as text and the answer only through the safe renderer', async () => {
    const hostile = '<img src=x onerror=alert(1)> **b** [a](javascript:alert(2))'
    const check = mount({ question: hostile, answer: hostile })
    await check.press()
    expect(check.text('p')).toEqual([hostile])
    expect(check.answer()).toEqual([markdown.renderFdeDetail(hostile)])
    expect(check.answer()[0]).not.toMatch(/<img|<a\b/)
    const source = readFileSync(FILE, 'utf8')
    expect(source.match(/v-html\s*=\s*"[^"]*"/g)).toEqual(['v-html="renderFdeDetail(answer)"'])
    expect(source).not.toContain('innerHTML')
  })

  it('has a button of at least 44 px that is left off paper, and no frame but a line above the question', async () => {
    const html = await renderToString(Vue.createSSRApp(load(), { question: 'Q', answer: 'A' }))
    expect(/^<div class="([^"]*)"/.exec(html)![1]).toBe('border-t border-line pt-4')
    const button = /<button[^>]* class="([^"]*)"/.exec(html)![1]!.split(' ')
    for (const rule of ['min-h-11', 'print:hidden']) expect(button).toContain(rule)
    expect(readFileSync(FILE, 'utf8')).toContain('min-h-11')
  })
})
