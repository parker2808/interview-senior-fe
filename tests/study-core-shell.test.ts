import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { compileScript, compileTemplate, parse } from 'vue/compiler-sfc'

const SHELL = 'src/modules/study-pages/components/StudyShell/StudyShell.vue'
const SUMMARY = 'src/modules/study-pages/components/StudyJdSummary/StudyJdSummary.vue'
const UTIL = 'src/modules/study-pages/utils/study-class.util.ts'
const K1 = 'src/modules/study-pages/components/StudyCollapsibleSection/StudyCollapsibleSection.vue'

type AttrMap = Record<string, string>

interface CollectedElement {
  tag: string
  attrs: AttrMap
  ancestors: CollectedElement[]
  texts: string[]
}

const ELEMENT = 1
const ATTRIBUTE = 6
const DIRECTIVE = 7
const INTERPOLATION = 5

function attrValue(prop: { type: number; name?: string; rawName?: string; value?: { content: string }; exp?: { loc: { source: string } } }): [string, string] {
  if (prop.type === ATTRIBUTE) return [prop.name!, prop.value?.content ?? '']
  if (prop.type === DIRECTIVE) return [prop.rawName!, prop.exp?.loc.source ?? '']
  return ['', '']
}

type AstNode = {
  type: number
  tag?: string
  props?: unknown[]
  children?: unknown[]
  content?: { loc: { source: string } }
}

function walkAst(ast: AstNode, ancestors: CollectedElement[], out: CollectedElement[]) {
  if (ast.type === ELEMENT && ast.tag) {
    const attrs: AttrMap = {}
    for (const prop of (ast.props ?? []) as { type: number; name?: string; rawName?: string; value?: { content: string }; exp?: { loc: { source: string } } }[]) {
      const [key, value] = attrValue(prop)
      if (key) attrs[key] = value
    }
    const texts: string[] = []
    for (const child of (ast.children ?? []) as AstNode[]) {
      if (child.type === INTERPOLATION && child.content?.loc?.source) texts.push(child.content.loc.source)
    }
    const current: CollectedElement = { tag: ast.tag, attrs, ancestors: [...ancestors], texts }
    out.push(current)
    ancestors = [...ancestors, current]
    for (const child of (ast.children ?? []) as AstNode[]) {
      if (child.type !== INTERPOLATION) walkAst(child, ancestors, out)
    }
    return
  }
  for (const child of (ast.children ?? []) as AstNode[]) walkAst(child, ancestors, out)
}

function collectElements(ast: AstNode): CollectedElement[] {
  const out: CollectedElement[] = []
  walkAst(ast, [], out)
  return out
}

function loadVue(file: string, id: string) {
  const filename = join(process.cwd(), file)
  const source = readFileSync(filename, 'utf8')
  const { descriptor, errors: parseErrors } = parse(source, { filename })
  expect(parseErrors).toEqual([])
  const script = compileScript(descriptor, { id })
  const template = descriptor.template!.content
  const compiled = compileTemplate({
    source: template,
    filename,
    id,
    compilerOptions: { bindingMetadata: script.bindings },
  })
  const elements = collectElements(descriptor.template!.ast!)
  return { source, script, template, compiled, elements }
}

const BOX = /^(border|bg-|shadow|rounded|ring|outline|p-|px-|py-|pt-|pb-)/

function stripVariantPrefix(token: string): string {
  let depth = 0
  let lastColon = -1
  for (let i = 0; i < token.length; i++) {
    const ch = token[i]
    if (ch === '[') depth++
    else if (ch === ']') depth--
    else if (ch === ':' && depth === 0) lastColon = i
  }
  let base = lastColon >= 0 ? token.slice(lastColon + 1) : token
  if (base.startsWith('!')) base = base.slice(1)
  return base
}

function quotedStringsInClassExpr(expr: string): string[] {
  const out: string[] = []
  for (const match of expr.matchAll(/'([^']*)'|"([^"]*)"/g)) out.push(match[1] ?? match[2] ?? '')
  return out
}

function classTokensFromElement(el: CollectedElement): string[] {
  const tokens: string[] = []
  if (el.attrs.class) tokens.push(...el.attrs.class.split(/\s+/).filter(Boolean))
  const dynamic = el.attrs[':class']
  if (dynamic) {
    for (const chunk of quotedStringsInClassExpr(dynamic)) tokens.push(...chunk.split(/\s+/).filter(Boolean))
  }
  return tokens
}

function assertNoBoxClasses(elements: CollectedElement[], extraClassLiterals: string[] = []) {
  const allTokens = [...elements.flatMap(classTokensFromElement), ...extraClassLiterals.flatMap((s) => s.split(/\s+/).filter(Boolean))]
  const offenders = allTokens.filter((token) => BOX.test(stripVariantPrefix(token)))
  expect(offenders).toEqual([])
}

describe('study shell and role summary source', () => {
  it('S1 compiles (shell)', () => {
    const { compiled } = loadVue(SHELL, 'shell')
    expect(compiled.errors).toEqual([])
  })

  it('S2 shell tree', () => {
    const { script, elements } = loadVue(SHELL, 'shell')
    const roots = elements.filter((el) => el.ancestors.length === 0)
    expect(roots).toHaveLength(1)
    expect(roots[0]!.tag).toBe('div')
    expect(Object.keys(roots[0]!.attrs)).toEqual([])

    const topBars = elements.filter((el) => el.tag === 'AppTopBar')
    expect(topBars).toHaveLength(1)
    expect(topBars[0]!.attrs).toEqual({
      ':title': 'title',
      'lock-visible': '',
      ':back-to': 'backTo',
      ':back-label': 'backLabel',
    })

    for (const tag of ['LocaleToggle', 'ThemeToggle'] as const) {
      const toggles = elements.filter((el) => el.tag === tag)
      expect(toggles).toHaveLength(1)
      expect(toggles[0]!.ancestors.some((a) => a.tag === 'template' && a.attrs['#actions'] !== undefined)).toBe(true)
    }

    const slots = elements.filter((el) => el.tag === 'slot' && !el.attrs.name)
    expect(slots).toHaveLength(1)
    expect(slots[0]!.ancestors.some((a) => a.tag === 'AppTopBar')).toBe(false)

    const scriptSource = script.content
    expect(scriptSource).toContain("import AppTopBar from '@/modules/core/components/AppTopBar/AppTopBar.vue'")
    expect(scriptSource).toContain("import LocaleToggle from '@/modules/core/components/LocaleToggle/LocaleToggle.vue'")
    expect(scriptSource).toContain("import ThemeToggle from '@/modules/core/components/ThemeToggle/ThemeToggle.vue'")
  })

  it('J1 compiles (summary)', () => {
    const { compiled } = loadVue(SUMMARY, 'summary')
    expect(compiled.errors).toEqual([])
  })

  it('J2 root and closed', () => {
    const { script, elements } = loadVue(SUMMARY, 'summary')
    const roots = elements.filter((el) => el.ancestors.length === 0)
    expect(roots).toHaveLength(1)
    expect(roots[0]!.tag).toBe('StudyCollapsibleSection')
    const keys = Object.keys(roots[0]!.attrs).sort()
    expect(keys).toEqual([':id', ':title', ':title-class', 'class'])
    expect(roots[0]!.attrs[':id']).toBe('id')
    expect(roots[0]!.attrs[':title']).toBe('hasRole ? labels.role : labels.purpose')
    expect(roots[0]!.attrs[':title-class']).toBe('STUDY_BLOCK_HEADING_CLASS')
    expect(roots[0]!.attrs.class).toBe('mt-4 mb-8')

    const forbidden = /tabindex|default-?open|^:?open$|^v-bind$/i
    for (const el of elements) {
      for (const key of Object.keys(el.attrs)) expect(key).not.toMatch(forbidden)
    }
    expect(script.content).not.toMatch(/defaultOpen/)
  })

  it('J3 imports', () => {
    const { script } = loadVue(SUMMARY, 'summary')
    const scriptSource = script.content
    expect(scriptSource).toContain(
      "import StudyCollapsibleSection from '@/modules/study-pages/components/StudyCollapsibleSection/StudyCollapsibleSection.vue'",
    )
    expect(scriptSource).toContain("import { STUDY_BLOCK_HEADING_CLASS } from '@/modules/study-pages/utils/study-class.util'")
    expect(scriptSource).toContain("import { plainStudyText, renderFdeDetail } from '@/modules/study-pages/utils/study-markdown.util'")
  })

  it('J4 v-html', () => {
    const { elements } = loadVue(SUMMARY, 'summary')
    const vHtmlValues = elements
      .map((el) => el.attrs['v-html'])
      .filter(Boolean)
      .sort()
    expect(vHtmlValues).toEqual(
      ['renderFdeDetail(item[lang])', 'renderFdeDetail(model.purpose[lang])', 'renderFdeDetail(model.role[lang])'].sort(),
    )
    const allKeys = elements.flatMap((el) => Object.keys(el.attrs))
    expect(allKeys.some((k) => k.includes('innerHTML') || k.includes('inner-html'))).toBe(false)
  })

  it('J5 empty rules', () => {
    const { script, elements } = loadVue(SUMMARY, 'summary')
    const ul = elements.filter((el) => el.tag === 'ul')
    expect(ul).toHaveLength(1)
    expect(ul[0]!.attrs['v-if']).toBe('model.requirements.length')

    const roleTemplates = elements.filter((el) => el.tag === 'template' && el.attrs['v-if'] === 'model.role')
    expect(roleTemplates).toHaveLength(1)

    expect(script.content).toContain('const hasRole = computed(() => Boolean(props.model.role) || props.model.requirements.length > 0)')

    const purposeMarkdown = elements.filter((el) => el.attrs['v-html'] === 'renderFdeDetail(model.purpose[lang])')
    expect(purposeMarkdown).toHaveLength(1)
    const purposePlain = elements.filter((el) => el.tag === 'p' && el.texts.includes('plainStudyText(model.purpose[lang])'))
    expect(purposePlain).toHaveLength(1)

    for (const el of [...purposeMarkdown, ...purposePlain]) {
      expect(el.ancestors.some((a) => a.attrs['v-if'] || a.attrs['v-else-if'])).toBe(false)
    }
    expect(purposeMarkdown[0]!.attrs['v-if']).toBe("format === 'markdown'")
    expect(purposePlain[0]!.attrs['v-else']).toBe('')
  })

  it('J6 headings', () => {
    const { template, elements } = loadVue(SUMMARY, 'summary')
    const h2s = elements.filter((el) => el.tag === 'h2')
    expect(h2s).toHaveLength(3)
    for (const h2 of h2s) {
      expect(h2.attrs[':class']).toBe('STUDY_BLOCK_HEADING_CLASS')
      expect(h2.attrs[':lang']).toBe('lang === locale ? undefined : locale')
    }
    expect(h2s[0]!.attrs['v-if']).toBe('index')
    expect(h2s[1]!.attrs['v-if']).toBeUndefined()
    expect(h2s[1]!.attrs['v-else-if']).toBeUndefined()
    expect(h2s[2]!.attrs['v-else-if']).toBe('index')

    expect((template.match(/\{\{\s*labels\.role\s*\}\}/g) ?? []).length).toBe(1)
    expect((template.match(/\{\{\s*labels\.purpose\s*\}\}/g) ?? []).length).toBe(2)
  })

  it('J7 groups', () => {
    const { elements } = loadVue(SUMMARY, 'summary')
    const groups = elements.filter((el) => el.attrs['v-for'] === '(lang, index) in langs')
    expect(groups).toHaveLength(1)
    expect(groups[0]!.attrs[':lang']).toBe('lang === locale ? undefined : lang')
    expect(groups[0]!.attrs[':class']).toBe("index ? 'mt-8 text-ink-muted' : 'text-ink'")
  })

  it('J8 no box', () => {
    const shellEls = loadVue(SHELL, 'shell').elements
    assertNoBoxClasses(shellEls)

    const { source, elements } = loadVue(SUMMARY, 'summary')
    const markdownMatch = source.match(/const MARKDOWN_CLASS = '([^']*)'/)
    expect(markdownMatch).toBeTruthy()
    assertNoBoxClasses(elements, [markdownMatch![1]!])
  })

  it('J9 constant', () => {
    const util = readFileSync(join(process.cwd(), UTIL), 'utf8')
    expect(util).toContain("export const STUDY_BLOCK_HEADING_CLASS = 'text-[17px] leading-[1.4] font-bold text-accent-ink'")
    const { source } = loadVue(SUMMARY, 'summary')
    expect(source).not.toContain('text-[17px]')
  })

  it('J10 labels', () => {
    const { source, script } = loadVue(SUMMARY, 'summary')
    expect(source).not.toMatch(/\$t\(|\bt\(/)
    const i18nLines = script.content.split('\n').filter((line) => line.includes('useI18n'))
    expect(i18nLines).toEqual(['const { locale } = useI18n()'])
  })

  it('J11 plain branches', () => {
    const { elements } = loadVue(SUMMARY, 'summary')

    const onceInTexts = (needle: string, tag: string, attr: string, attrVal?: string) => {
      const hits = elements.filter((el) => el.tag === tag && el.texts.includes(needle) && (attrVal === undefined ? el.attrs[attr] !== undefined : el.attrs[attr] === attrVal))
      expect(hits).toHaveLength(1)
    }

    onceInTexts('plainStudyText(model.role[lang])', 'p', 'v-else', '')
    onceInTexts('plainStudyText(item[lang])', 'template', 'v-else', '')
    onceInTexts('plainStudyText(model.purpose[lang])', 'p', 'v-else', '')

    const lis = elements.filter((el) => el.tag === 'li' && el.attrs['v-for'] === '(item, itemIndex) in model.requirements')
    expect(lis).toHaveLength(1)

    const hasRoleTemplates = elements.filter((el) => el.tag === 'template' && el.attrs['v-if'] === 'hasRole')
    expect(hasRoleTemplates).toHaveLength(1)

    const markdownDivs = elements.filter((el) => el.tag === 'div' && el.attrs['v-if'] === "format === 'markdown'" && el.attrs['v-html'])
    expect(markdownDivs).toHaveLength(3)
  })

  it('J12 shared default', () => {
    const filename = join(process.cwd(), K1)
    const source = readFileSync(filename, 'utf8')
    const { descriptor, errors } = parse(source, { filename })
    expect(errors).toEqual([])
    const script = compileScript(descriptor, { id: 'k1' }).content
    const match = script.match(/defaultOpen:\s*\{[^}]*\}/)
    expect(match).toBeTruthy()
    expect(match![0]).toMatch(/default:\s*false/)
    expect(match![0]).not.toMatch(/default:\s*true/)
    expect(script).not.toContain('mergeDefaults')
  })
})