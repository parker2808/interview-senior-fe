import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as Vue from 'vue'
import { compileScript, parse } from 'vue/compiler-sfc'
import { renderToString } from 'vue/server-renderer'
import * as studyClass from '@/modules/study-pages/utils/study-class.util'
import * as markdown from '@/modules/study-pages/utils/study-markdown.util'

// The real .vue files, rendered as the server renders them. All text is made up.
const DIR = 'src/modules/study-pages/components'
const CODE = `${DIR}/CodeExample/CodeExample.vue`

function load(file: string, modules: Record<string, unknown> = {}): Vue.Component {
  const script = compileScript(parse(readFileSync(file, 'utf8')).descriptor, { id: file, inlineTemplate: true }).content
  const options = { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }
  const module = { exports: {} as { default: Vue.Component } }
  const need = (name: string) => {
    if (name === 'vue') return Vue
    if (name in modules) return modules[name]
    throw new Error(`unexpected import ${name}`)
  }
  new Function('require', 'module', 'exports', ts.transpileModule(script, options).outputText)(need, module, module.exports)
  return module.exports.default
}

const vue = (component: unknown) => ({ __esModule: true, default: component })
const list = (name: string) => vue(load(`${DIR}/${name}/${name}.vue`, { '@/modules/study-pages/utils/study-markdown.util': markdown }))

beforeEach(() => {
  vi.stubGlobal('computed', Vue.computed)
  vi.stubGlobal('useI18n', () => ({ t: (key: string) => key }))
})

const render = async (component: Vue.Component, props: object) =>
  (await renderToString(Vue.createSSRApp(component, { ...props }))).replace(/<!--[^>]*-->/g, '')
const example = (code: string) => render(load(CODE), { code })
const ENTITY: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" }
const unescape = (html: string) => html.replace(/&(amp|lt|gt|quot|#39);/g, (_, name: string) => ENTITY[name]!)

describe('study pack code example', () => {
  it('is preformatted code in a box that scrolls sideways and takes focus, and is not translated', async () => {
    expect(await example('const kite = 1'))
      .toBe('<pre class="max-w-full overflow-x-auto" tabindex="0"><code translate="no">const kite = 1</code></pre>')
  })

  it.each([
    ['a first line break, spaces and tabs', '\n  indented\tby hand\n\nlast  line\n'],
    ['closing tags before a script', '</code></pre><script>alert(1)</script>'],
    ['a handler', '<img src=x onerror=alert(2)>'],
    ['template, entity, comment and markdown marks', '{{ 7 * 7 }} &lt; <!-- **as written** [a](javascript:alert(3))'],
  ])('writes %s as text, exactly as written', async (_, code) => {
    const html = await example(code)
    expect(html.match(/<[^>]*>/g)).toEqual(['<pre class="max-w-full overflow-x-auto" tabindex="0">', '<code translate="no">', '</code>', '</pre>'])
    expect(unescape(/<code translate="no">([\s\S]*)<\/code>/.exec(html)![1]!)).toBe(code)
    expect(readFileSync(CODE, 'utf8')).not.toMatch(/v-html|innerHTML/)
  })
})

describe('study pack code in a lesson', () => {
  const lesson = (parts: object) => render(load(`${DIR}/StudySection/StudySection.vue`, {
    '@/modules/study-pages/utils/study-class.util': studyClass,
    '@/modules/study-pages/utils/study-markdown.util': markdown,
    '@/modules/study-pages/components/KeyPoints/KeyPoints.vue': list('KeyPoints'),
    '@/modules/study-pages/components/CommonMistakes/CommonMistakes.vue': list('CommonMistakes'),
    '@/modules/study-pages/components/StudyTable/StudyTable.vue': vue(load(`${DIR}/StudyTable/StudyTable.vue`)),
    '@/modules/study-pages/components/CodeExample/CodeExample.vue': vue(load(CODE)),
    '@/modules/study-pages/components/SelfCheck/SelfCheck.vue': vue(load(`${DIR}/SelfCheck/SelfCheck.vue`, { '@/modules/study-pages/utils/study-markdown.util': markdown })),
  }), { section: { summary: '', explanation: '', keyPoints: [], commonMistakes: [], tables: [], diagrams: [], codeExamples: [], selfCheck: [], ...parts } })
  const code = (text: string) => ({ lang: 'zz-made-up-lang', code: text })
  const table = { headers: ['Head'], rows: [['Cell']] }
  /** The headings, texts, cells, diagrams and examples of a lesson, in page order. */
  const seen = (html: string) => [...html.matchAll(/<(h3|p|td|th|pre)\b[^>]*>(?:<code[^>]*>)?([^<]*)/g)].map((part) => `${part[1]} ${unescape(part[2]!)}`)

  it('draws each example in order after the tables and diagrams, above the key points, with no heading or language of its own', async () => {
    const parts = { summary: 'Short', explanation: 'Long', tables: [table], diagrams: ['a -> b'], codeExamples: [code('const a'), code('const b')], keyPoints: ['Point'] }
    const html = await lesson(parts)
    expect(seen(html)).toEqual(['h3 studyPages.summary', 'p Short', 'h3 studyPages.explanation', 'p Long', 'th Head', 'td Cell', 'pre a -> b', 'pre const a', 'pre const b', 'h3 studyPages.keyPoints', 'p Point'])
    expect(html).not.toContain('zz-made-up-lang')
  })

  it('gives code without an explanation its heading, and draws no empty example', async () => {
    expect(seen(await lesson({ codeExamples: [code('const a')] }))).toEqual(['h3 studyPages.explanation', 'pre const a'])
    expect(await lesson({ codeExamples: [code('')] })).toBe('')
    expect(seen(await lesson({ explanation: 'Long', codeExamples: [code(''), code('const a')] }))).toEqual(['h3 studyPages.explanation', 'p Long', 'pre const a'])
  })

  it('keeps tables, diagrams and code a small gap apart, and frames diagrams and code as code blocks', async () => {
    const html = unescape(await lesson({ explanation: 'Long', tables: [table, table], diagrams: ['a', 'b'], codeExamples: [code('c'), code('d')] }))
    const classes = (before: string) => [...html.matchAll(new RegExp(`<div class="([^"]*)"${before}`, 'g'))].map((match) => match[1]!.split(' '))
    // The boxes of the tables, then the wrappers of the diagrams and of the code.
    const boxes = [...classes(' tabindex="0"'), ...classes('><pre ')]
    expect(boxes).toHaveLength(4)
    for (const box of boxes) for (const rule of ['mt-2', '[h3+&]:mt-1']) expect(box).toContain(rule)
    for (const wrapper of boxes.slice(2)) {
      for (const rule of ['[&>*+*]:mt-2', '[&_pre]:border', '[&_pre]:bg-[var(--code-bg)]', '[&_pre]:scroll-mt-16', 'print:[&_pre]:whitespace-pre-wrap']) {
        expect(wrapper).toContain(rule)
      }
    }
  })
})
