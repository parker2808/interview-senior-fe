import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { compileScript, compileTemplate, parse } from 'vue/compiler-sfc'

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
    expect(roots[0]!.attrs.class).not.toContain('scroll-mt')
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
    const h2 = elements.filter((el) => el.tag === 'h2')
    expect(h2).toHaveLength(1)
    expect(h2[0]!.attrs[':lang']).toBe('questionLang()')
    expect(h2[0]!.attrs['v-html']).toBeUndefined()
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