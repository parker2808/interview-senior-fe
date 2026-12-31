import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as Vue from 'vue'
import { compileScript, parse } from 'vue/compiler-sfc'
import { renderToString } from 'vue/server-renderer'
import * as studyClass from '@/modules/study-pages/utils/study-class.util'
import * as markdown from '@/modules/study-pages/utils/study-markdown.util'

// The real .vue files with Nuxt's auto-imports stubbed, rendered as the server renders them. All text is made up.
const DIR = 'src/modules/study-pages/components'
const TABLE = `${DIR}/StudyTable/StudyTable.vue`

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
const table = (headers: string[], rows: string[][]) => render(load(TABLE), { headers, rows })
const lesson = (parts: object) => render(load(`${DIR}/StudySection/StudySection.vue`, {
  '@/modules/study-pages/utils/study-class.util': studyClass,
  '@/modules/study-pages/utils/study-markdown.util': markdown,
  '@/modules/study-pages/components/KeyPoints/KeyPoints.vue': list('KeyPoints'),
  '@/modules/study-pages/components/CommonMistakes/CommonMistakes.vue': list('CommonMistakes'),
  '@/modules/study-pages/components/StudyTable/StudyTable.vue': vue(load(TABLE)),
  '@/modules/study-pages/components/CodeExample/CodeExample.vue': vue(load(`${DIR}/CodeExample/CodeExample.vue`)),
  '@/modules/study-pages/components/SelfCheck/SelfCheck.vue': vue(load(`${DIR}/SelfCheck/SelfCheck.vue`, { '@/modules/study-pages/utils/study-markdown.util': markdown })),
}), { section: { summary: '', explanation: '', keyPoints: [], commonMistakes: [], tables: [], diagrams: [], codeExamples: [], selfCheck: [], ...parts } })

/** Each row as the tag and text of its cells. */
const rowsOf = (html: string) => [...html.matchAll(/<tr[^>]*>(.*?)<\/tr>/g)]
  .map((row) => [...row[1]!.matchAll(/<(t[hd])\b[^>]*>(.*?)<\/t[hd]>/g)].map((cell) => `${cell[1]} ${cell[2]}`))
const lines = (html: string) => [...html.matchAll(/<tr[^>]*>/g)].map((row) => row[0].includes('border-t border-line'))
/** The headings, table cells and list items of a lesson, in page order. */
const seen = (html: string) => [...html.matchAll(/<(h3|p|td|th)\b[^>]*>(.*?)<\/\1>/g)].map((part) => part[2])

describe('study pack table', () => {
  it('scrolls sideways in its own box, which takes focus, has a name and clears the phone bar', async () => {
    expect(readFileSync(TABLE, 'utf8')).toContain('overflow-x-auto')
    const box = /^<div[^>]*>/.exec(await table(['Kite'], [['Red']]))![0]
    for (const attribute of ['tabindex="0"', 'role="group"', 'aria-label="studyPages.explanation"']) expect(box).toContain(attribute)
    const rules = /class="([^"]*)"/.exec(box)![1]!.split(' ')
    for (const rule of ['max-w-full', 'overflow-x-auto', 'scroll-mt-16', 'rounded-[10px]', 'border', 'border-line']) expect(rules).toContain(rule)
    // On paper nothing is cut off: the box does not clip, and long words may break.
    for (const rule of ['print:overflow-visible', 'print:[overflow-wrap:anywhere]']) expect(rules).toContain(rule)
  })

  it('draws the headers as column headers and every cell of each row, however long the row is, and no empty row', async () => {
    const html = await table(['Kite', 'Wind'], [['Red', 'Calm', 'Extra'], ['Blue'], []])
    expect(rowsOf(html)).toEqual([['th Kite', 'th Wind'], ['td Red', 'td Calm', 'td Extra'], ['td Blue']])
    expect(html.match(/<th [^>]*scope="col"/g)).toHaveLength(2)
    expect(html.match(/<th [^>]*bg-surface-elevated/g)).toHaveLength(2)
    expect(lines(html)).toEqual([false, true, true])
  })

  it('draws no header row without headers, and no line above the first row then', async () => {
    const html = await table([], [['Red'], ['Blue']])
    expect([html.includes('<thead'), rowsOf(html), lines(html)]).toEqual([false, [['td Red'], ['td Blue']], [false, true]])
    expect(rowsOf(await table(['Kite'], []))).toEqual([['th Kite']])
  })

  it('writes every cell as text', async () => {
    const hostile = ['<img src=x onerror=alert(1)>', '</td></tr></table><script>alert(2)</script>', '**as written**']
    const html = await table(hostile, [hostile])
    expect(html).not.toMatch(/<img|<script|<strong/)
    expect(html.match(/<table\b/g)).toHaveLength(1)
    expect(rowsOf(html)[1]).toEqual([
      'td &lt;img src=x onerror=alert(1)&gt;', 'td &lt;/td&gt;&lt;/tr&gt;&lt;/table&gt;&lt;script&gt;alert(2)&lt;/script&gt;', 'td **as written**',
    ])
    expect(readFileSync(TABLE, 'utf8')).not.toMatch(/v-html|innerHTML/)
  })
})

describe('study pack tables in a lesson', () => {
  const one = (name: string) => ({ headers: [`${name} head`], rows: [[`${name} cell`]] })

  it('draws each table after the explanation text and above the key points', async () => {
    const html = await lesson({ summary: 'Short', explanation: 'Long', tables: [one('A'), one('B')], keyPoints: ['Point'] })
    expect(seen(html)).toEqual(['studyPages.summary', 'Short', 'studyPages.explanation', 'Long', 'A head', 'A cell', 'B head', 'B cell', 'studyPages.keyPoints', 'Point'])
    expect(html.match(/<div class="[^"]*mt-2 \[h3\+&amp;\]:mt-1" tabindex="0"/g)).toHaveLength(2)
  })

  it('gives a table without an explanation its heading, and no empty text above it', async () => {
    const html = await lesson({ tables: [one('A')] })
    expect(seen(html)).toEqual(['studyPages.explanation', 'A head', 'A cell'])
    expect(html).not.toContain('break-words')
  })

  it('draws nothing for a table with no header and no cell', async () => {
    const empty = [{ headers: [], rows: [] }, { headers: [], rows: [[], []] }]
    expect(await lesson({ tables: empty })).toBe('')
    const html = await lesson({ explanation: 'Long', tables: [...empty, one('A')] })
    expect(html.match(/<table\b/g)).toHaveLength(1)
    expect(await lesson({ tables: [{ headers: [], rows: [[], ['Cell']] }] })).toContain('<table')
  })
})
