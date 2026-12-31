import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'
import { describe, expect, it, vi } from 'vitest'
import * as Vue from 'vue'
import { compileScript, compileTemplate, parse } from 'vue/compiler-sfc'
import { renderToString } from 'vue/server-renderer'
import * as searchText from '@/modules/knowledge-base/utils/search-text.util'
import * as markdown from '@/modules/study-pages/utils/study-markdown.util'

const FILE = 'src/modules/study-pages/components/InterviewQuestion/InterviewQuestion.vue'

type AttrMap = Record<string, string>

interface CollectedElement {
  tag: string
  attrs: AttrMap
  ancestors: CollectedElement[]
}

const ELEMENT = 1
const ATTRIBUTE = 6
const DIRECTIVE = 7

function attrValue(prop: { type: number; name?: string; rawName?: string; value?: { content: string }; exp?: { loc: { source: string } } }): [string, string] {
  if (prop.type === ATTRIBUTE) return [prop.name!, prop.value?.content ?? '']
  if (prop.type === DIRECTIVE) return [prop.rawName!, prop.exp?.loc.source ?? '']
  return ['', '']
}

type AstNode = { type: number; tag?: string; props?: unknown[]; children?: unknown[] }

function walkAst(ast: AstNode, ancestors: CollectedElement[], out: CollectedElement[]) {
  if (ast.type === ELEMENT && ast.tag) {
    const attrs: AttrMap = {}
    for (const prop of (ast.props ?? []) as { type: number; name?: string; rawName?: string; value?: { content: string }; exp?: { loc: { source: string } } }[]) {
      const [key, value] = attrValue(prop)
      if (key) attrs[key] = value
    }
    const current: CollectedElement = { tag: ast.tag, attrs, ancestors: [...ancestors] }
    out.push(current)
    ancestors = [...ancestors, current]
  }
  for (const child of (ast.children ?? []) as AstNode[]) walkAst(child, ancestors, out)
}

function collectElements(ast: AstNode): CollectedElement[] {
  const out: CollectedElement[] = []
  walkAst(ast, [], out)
  return out
}

function load() {
  const filename = join(process.cwd(), FILE)
  const source = readFileSync(filename, 'utf8')
  const { descriptor, errors: parseErrors } = parse(source, { filename })
  expect(parseErrors).toEqual([])
  const script = compileScript(descriptor, { id: 'qa' })
  const template = descriptor.template!.content
  const compiled = compileTemplate({
    source: template,
    filename,
    id: 'qa',
    compilerOptions: { bindingMetadata: script.bindings },
  })
  const elements = collectElements(descriptor.template!.ast!)
  return { script, template, compiled, elements }
}

describe('InterviewQuestion card source', () => {
  it('Q1 compiles', () => {
    const { compiled } = load()
    expect(compiled.errors).toEqual([])
  })

  it('Q2 root', () => {
    const { elements } = load()
    const roots = elements.filter((el) => el.ancestors.length === 0)
    expect(roots).toHaveLength(1)
    expect(roots[0]!.tag).toBe('article')
    expect(roots[0]!.attrs[':id']).toBe('item.id')
    expect(roots[0]!.attrs.class).toBeUndefined()
    expect(roots[0]!.attrs[':class']).toBe('look.root')
  })

  it('Q3 reveal', () => {
    const { template, elements } = load()
    const buttons = elements.filter((el) => el.tag === 'button')
    expect(buttons).toHaveLength(1)
    const btn = buttons[0]!
    expect(btn.attrs.type).toBe('button')
    expect(btn.attrs.class).toContain('min-h-11')
    expect(btn.attrs[':aria-expanded']).toBe('open')
    expect(btn.attrs['@click']).toBe("emit('toggle', item.id)")
    expect(template).toContain('{{ open ? labels.hide : labels.show }}')
  })

  it('Q4 detail', () => {
    const { template, elements } = load()
    const detailHtml = elements.filter((el) => el.attrs['v-html'] === 'renderFdeDetail(item.detail[lang])')
    expect(detailHtml).toHaveLength(1)
    const el = detailHtml[0]!
    expect(el.ancestors.some((a) => a.attrs['v-if'] === 'open')).toBe(true)
    expect((template.match(/item\.detail/g) ?? []).length).toBe(1)
  })

  it('Q5 v-html', () => {
    const { script, elements } = load()
    const vHtmlValues = elements
      .map((el) => el.attrs['v-html'])
      .filter(Boolean)
      .sort()
    expect(vHtmlValues).toEqual(
      [
        'highlightSnippet(snippet.text, snippet.term, 170)',
        'renderFdeDetail(item.detail[lang])',
        'renderFdeDetail(item.shortAnswer[lang])',
        'renderFdeDetail(point[lang])',
      ].sort(),
    )
    const allKeys = elements.flatMap((el) => Object.keys(el.attrs))
    expect(allKeys.some((k) => k.includes('innerHTML') || k.includes('inner-html'))).toBe(false)
    const scriptSource = script.content
    expect(scriptSource).toContain("import { highlightSnippet } from '@/modules/knowledge-base/utils/search-text.util'")
    expect(scriptSource).toContain("import { plainStudyText, renderFdeDetail } from '@/modules/study-pages/utils/study-markdown.util'")
  })

  it('Q6 question', () => {
    const { script, template, elements } = load()
    const heading = elements.filter((el) => el.tag === 'component')
    expect(heading).toHaveLength(1)
    expect(heading[0]!.attrs[':is']).toBe('look.heading')
    expect(heading[0]!.attrs[':lang']).toBe('questionLang()')
    expect(heading[0]!.attrs['v-html']).toBeUndefined()
    expect(template).toContain('{{ item.question[questionLang()] }}')
    expect(script.content).toContain("return props.langs.includes('vi') ? 'vi' : 'en'")
  })

  it('Q7 languages', () => {
    const { elements } = load()
    const langLoops = elements.filter((el) => el.attrs['v-for'] === 'lang in langs')
    expect(langLoops).toHaveLength(2)
    for (const el of langLoops) expect(el.attrs[':lang']).toBe('lang')
    const langLabels = elements.filter((el) => el.tag === 'p' && el.attrs['v-if'] === 'langs.length > 1')
    expect(langLabels).toHaveLength(2)
  })

  it('Q8 format', () => {
    const { template, elements } = load()
    const markdownBlocks = elements.filter((el) => el.attrs['v-if'] === "shortFormat === 'markdown'")
    expect(markdownBlocks).toHaveLength(2)
    for (const el of markdownBlocks) expect(el.attrs['v-html']).toBeTruthy()
    expect(template).toContain('{{ plainStudyText(item.shortAnswer[lang]) }}')
    expect(template).toContain('{{ plainStudyText(point[lang]) }}')
    const lists = elements.filter((el) => el.tag === 'ul' && el.attrs['v-if'] === 'item.keyPoints.length')
    expect(lists).toHaveLength(1)
  })

  it('Q9 snippet', () => {
    const { template, elements } = load()
    const snippetDiv = elements.filter((el) => el.tag === 'div' && el.attrs['v-if'] === 'snippet')
    expect(snippetDiv).toHaveLength(1)
    const prefixSpan = elements.filter((el) => el.tag === 'span' && el.attrs['v-if'] === 'snippet.prefix')
    expect(prefixSpan).toHaveLength(1)
    expect(template).toContain('{{ snippet.prefix }}')
  })

  it('Q10 slots', () => {
    const { elements } = load()
    const slots = elements.filter((el) => el.tag === 'slot')
    expect(slots.map((s) => s.attrs.name).sort()).toEqual(['actions', 'meta'])
    const tags = new Set(elements.map((el) => el.tag))
    expect(tags.has('a')).toBe(false)
    expect(tags.has('NuxtLink')).toBe(false)
    expect(tags.has('nuxt-link')).toBe(false)
  })

  it('Q11 labels', () => {
    const file = readFileSync(join(process.cwd(), FILE), 'utf8')
    expect(file).not.toMatch(/useI18n|\$t\(|\bt\(/)
  })
})

// The card as the server draws it, with its answer open. All text is made up.
async function drawn(shortFormat: 'plain' | 'markdown', variant?: 'card' | 'flat') {
  const script = compileScript(parse(readFileSync(FILE, 'utf8')).descriptor, { id: FILE, inlineTemplate: true }).content
  const options = { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }
  const module = { exports: {} as { default: Vue.Component } }
  const modules: Record<string, unknown> = { vue: Vue, '@/modules/knowledge-base/utils/search-text.util': searchText, '@/modules/study-pages/utils/study-markdown.util': markdown }
  new Function('require', 'module', 'exports', ts.transpileModule(script, options).outputText)((name: string) => modules[name], module, module.exports)
  vi.stubGlobal('computed', Vue.computed)
  const both = (text: string) => ({ en: text, vi: text })
  const item = { id: 'iq_1', question: both('Which kite?'), shortAnswer: both('The red one.'), keyPoints: [both('Fold it first.')], detail: both('Its paper is thin.') }
  const app = Vue.createSSRApp(module.exports.default, { item, langs: ['en'], open: true, shortFormat, labels: { show: 'Show', hide: 'Hide' }, variant })
  const html = (await renderToString(app)).replaceAll('&amp;', '&').replaceAll('&gt;', '>')
  vi.unstubAllGlobals()
  return [...html.matchAll(/<([a-z0-9]+)\b[^<]*?\sclass="([^"]*)"/g)].map(([, tag, classes]) => `${tag} ${classes}`)
}

const BUTTON = 'button mt-4 min-h-11 rounded-lg border border-line px-3 py-2 text-sm font-semibold text-accent-ink hover:bg-accent-soft'
const HEAD = ['div flex flex-wrap items-start justify-between gap-2', 'div min-w-0 flex-1']
const PROSE = 'div prose-doc min-w-0 max-w-full break-words'
const POINTS = 'ul mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink-muted sm:text-base'
// Pack markdown in the flat look: headings no larger than the body and not underlined, no rule line, no quote stripe.
const FLAT = [
  '[&>:first-child]:mt-0 [&_h1]:text-base [&_h2]:text-base [&_h3]:text-base [&_h4]:text-base [&_:is(h1,h2,h3,h4,h5,h6)]:font-bold',
  '[&_h2]:border-0 [&_h2]:pb-0 [&_hr]:border-0 [&_blockquote]:border-0 [&_blockquote]:pl-4 [&_blockquote]:text-ink',
].join(' ')

describe('InterviewQuestion looks', () => {
  const SHORT = 'text-base font-semibold leading-relaxed text-ink sm:text-lg'
  const card = (short: string, points: string[]) => [
    'article rounded-2xl border border-line bg-surface-elevated p-4 shadow-sm sm:p-6', ...HEAD,
    'h2 text-lg font-bold leading-snug text-ink sm:text-xl', 'div mt-4', `${short} ${SHORT}`, POINTS, ...points,
    BUTTON, 'div mt-3 border-t border-line pt-3', 'div mb-4', `${PROSE} text-sm leading-7 text-ink sm:text-base`,
  ]

  it('is the boxed card, unchanged, when no look is named or card is', async () => {
    expect(await drawn('plain')).toEqual(card('p', []))
    expect(await drawn('markdown')).toEqual(card(PROSE, [PROSE]))
    expect(await drawn('markdown', 'card')).toEqual(card(PROSE, [PROSE]))
  })

  it('is flat under a divider when asked: an h3, no text above 16 px and no line or stripe from pack text', async () => {
    expect(await drawn('markdown', 'flat')).toEqual([
      'article border-t border-line pt-4', ...HEAD,
      'h3 text-base font-bold leading-snug text-ink', 'div mt-1.5', `${PROSE} text-base leading-relaxed text-ink ${FLAT}`,
      POINTS, `${PROSE} ${FLAT}`,
      BUTTON, 'div mt-2', 'div mb-4 last:mb-0', `${PROSE} text-base leading-relaxed text-ink ${FLAT}`,
    ])
  })
})
