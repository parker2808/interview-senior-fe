import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import * as Vue from 'vue'
import { compileScript, parse } from 'vue/compiler-sfc'
import { renderToString } from 'vue/server-renderer'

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
