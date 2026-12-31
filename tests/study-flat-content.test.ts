import { existsSync, readFileSync } from 'node:fs'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { parse } from 'vue/compiler-sfc'
import * as studyClass from '@/modules/study-pages/utils/study-class.util'

// Inside a study section no wrapper draws a frame of its own. These are source reads of templates and of the class
// strings in their scripts: they claim nothing about the drawn page, and they do not read CSS or other components.
const DIR = 'src/modules/study-pages/components'
const BLOCKS = ['StudySection', 'KeyPoints', 'CommonMistakes', 'SelfCheck', 'CodeExample', 'StudyTable', 'StudyClosing', 'StudyChecklist']
const FILES = BLOCKS.map((name) => `${DIR}/${name}/${name}.vue`)
const VIEW = 'src/modules/study-pages/views/StudyPackView.vue'
// A utility, or an arbitrary property, that draws a frame.
const FRAME = /^(?:(?:border(?:-|$)|ring|outline|divide|shadow|drop-shadow|rounded|bg-)|\[(?:border|outline|box-shadow|background))/
const DIVIDER = ['border-t', 'border-line']
// Code blocks keep their frame, and the lesson gives it to them from the box around them.
const CODE_FRAME = ['[&_pre]', '[&_pre_code]']
// Elements that may keep a frame of their own.
const MAY_FRAME = ['pre', 'code', 'button', 'input']
// Marks what the guard cannot read. It fails like a frame, so a new way of writing classes is noticed.
const UNREAD = '?'

/** A `:` inside brackets does not split a class into its variants. */
function framed(token: string): boolean {
  if (token.startsWith(UNREAD)) return true
  const variants = token.split(/:(?![^[]*\])/)
  const utility = variants.pop()!.replace(/^!/, '')
  return FRAME.test(utility) && !DIVIDER.includes(utility) && !variants.some((variant) => CODE_FRAME.includes(variant))
}

/** The classes an expression can give. Conditions are not classes. Anything else is unread. */
function classes(node: ts.Expression, known: Record<string, string>): string[] {
  const read = (next: ts.Expression) => classes(next, known)
  const unread = [UNREAD + node.getText().replace(/\s+/g, '')]
  if (ts.isStringLiteralLike(node)) return node.text.split(/\s+/).filter(Boolean)
  if (ts.isTemplateExpression(node)) {
    const text = node.templateSpans.reduce((out, span) => out + read(span.expression).join(' ') + span.literal.text, node.head.text)
    return text.split(/\s+/).filter(Boolean)
  }
  if (ts.isParenthesizedExpression(node)) return read(node.expression)
  if (ts.isArrayLiteralExpression(node)) return node.elements.flatMap(read)
  if (ts.isConditionalExpression(node)) return [...read(node.whenTrue), ...read(node.whenFalse)]
  if (ts.isBinaryExpression(node)) {
    const operator = node.operatorToken.kind
    if (operator === ts.SyntaxKind.AmpersandAmpersandToken) return read(node.right)
    if ([ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.PlusToken].includes(operator)) {
      return [...read(node.left), ...read(node.right)]
    }
    return unread
  }
  if (ts.isObjectLiteralExpression(node)) {
    return node.properties.flatMap((property) => {
      if (ts.isShorthandPropertyAssignment(property)) return property.name.text.split(/\s+/)
      if (!ts.isPropertyAssignment(property)) return unread
      const { name } = property
      if (ts.isComputedPropertyName(name)) return read(name.expression)
      return 'text' in name ? String(name.text).split(/\s+/).filter(Boolean) : unread
    })
  }
  if (node.kind === ts.SyntaxKind.FalseKeyword || node.kind === ts.SyntaxKind.NullKeyword) return []
  if (ts.isIdentifier(node)) {
    if (node.text === 'undefined') return []
    return node.text in known ? known[node.text]!.split(/\s+/).filter(Boolean) : unread
  }
  return unread
}

function expression(source: string, known: Record<string, string>): string[] {
  const [statement] = ts.createSourceFile('class.ts', `(${source})`, ts.ScriptTarget.ES2022, true).statements
  return statement && ts.isExpressionStatement(statement) ? classes(statement.expression, known) : [UNREAD + source]
}

/** The top-level constants of a script, and the shared class names, each as the classes it gives. */
function constants(script: string): Record<string, string> {
  const known: Record<string, string> = { ...studyClass }
  for (const statement of ts.createSourceFile('script.ts', script, ts.ScriptTarget.ES2022, true).statements) {
    if (!ts.isVariableStatement(statement)) continue
    for (const { name, initializer } of statement.declarationList.declarations) {
      if (initializer && ts.isIdentifier(name)) known[name.text] = classes(initializer, known).join(' ')
    }
  }
  return known
}

interface Found { tag: string; attrs: Record<string, string>; tokens: string[]; above: Found[] }

function read(source: string) {
  const { descriptor } = parse(source)
  const known = constants(descriptor.scriptSetup?.content ?? '')
  const found: Found[] = []
  const walk = (node: any, above: Found[]) => {
    let next = above
    if (node.type === 1) {
      const attrs: Record<string, string> = {}
      const tokens: string[] = []
      for (const prop of node.props) {
        // `class`, and a prop that hands classes on, such as `title-class`.
        const name: string = prop.type === 6 ? prop.name : prop.name === 'bind' ? prop.arg?.content ?? '' : ''
        if (/class$/i.test(name)) {
          tokens.push(...(prop.type === 6 ? (prop.value?.content ?? '').split(/\s+/).filter(Boolean) : expression(prop.exp?.content ?? '', known)))
        } else if (name === 'style') tokens.push(`${UNREAD}style`)
        else if (prop.type === 7 && prop.name === 'bind' && !prop.arg && /^[a-z]/.test(node.tag)) tokens.push(`${UNREAD}v-bind`)
        if (prop.type === 6) attrs[prop.name] = prop.value?.content ?? ''
      }
      const element = { tag: node.tag as string, attrs, tokens, above }
      found.push(element)
      next = [...above, element]
    }
    for (const child of node.children ?? []) walk(child, next)
  }
  walk(descriptor.template!.ast, [])
  return { found, styles: descriptor.styles.length }
}

const load = (file: string) => ({ source: readFileSync(file, 'utf8'), ...read(readFileSync(file, 'utf8')) })

const isDialog = ({ tag, attrs }: Found) => tag === 'dialog' || attrs.role === 'dialog'

function mayFrame(file: string, element: Found): boolean {
  if (MAY_FRAME.includes(element.tag) || [element, ...element.above].some(isDialog)) return true
  if (element.tag === 'span' && 'data-mark' in element.attrs) return true
  // The one box round a table that scrolls sideways, and its header cells.
  return file.endsWith('StudyTable.vue') && (element.tag === 'th' || Boolean(element.attrs.class?.split(' ').includes('overflow-x-auto')))
}

const frames = (file: string, elements: Found[]) =>
  elements.filter((element) => !mayFrame(file, element)).flatMap((element) => element.tokens.filter(framed).map((token) => `<${element.tag}> ${token}`))

describe('flat content inside study sections', () => {
  it('tells a frame from a divider line and from the frame of a code block', () => {
    const boxes = ['border', 'border-2', 'border-l-4', 'sm:bg-surface-elevated', 'md:!ring-1', 'shadow-sm', 'drop-shadow', 'rounded-xl', 'outline', 'divide-y',
      '[&_div]:border', '[&>*]:bg-surface', '[box-shadow:0_0_0_1px_red]', '[border:1px_solid]', '?LOOK.list']
    const flat = ['border-t', 'border-line', 'mt-4', 'text-ink', '[&_pre]:border', '[&_pre]:rounded-[10px]', 'print:[&_pre]:bg-transparent', '[&_:is(h1,h2)]:font-bold']
    expect(boxes.filter((token) => !framed(token))).toEqual([])
    expect(flat.filter(framed)).toEqual([])
  })

  it('reads every way of writing a class, and marks what it cannot read', () => {
    const known = { ONE: 'a b' }
    const all = (source: string) => expression(source, known).join(' ')
    expect(all("['p', ONE, { 'q r': open, s: list.length, [ONE]: x }]")).toBe('p a b q r s a b')
    expect(all("open ? 'p' : other && `q ${ONE}`")).toBe('p q a b')
    expect(all("ONE + ' p' || undefined")).toBe('a b p')
    for (const source of ['LOOK.list', 'name', 'pick()', "{ ...more }", "`p ${name}`"]) expect(all(source), source).toContain(UNREAD)
  })

  it('fails on a box from a constant, an inline style or a spread on an element', () => {
    const file = [
      '<script setup lang="ts">',
      "const LOOK = { list: 'border' }",
      "const ON = `mt-1 ${on ? 'shadow' : ''}`",
      "const BOX = computed(() => 'border')",
      '</script>',
      '<template>',
      '  <div :class="LOOK.list"><p :class="ON" /><p :class="BOX" /><p style="border: 1px solid" /><p v-bind="{ class: \'border\' }" /><X title-class="rounded" v-bind="y" /></div>',
      '</template>',
    ].join('\n')
    expect(frames('made-up.vue', read(file).found))
      .toEqual(['<div> ?LOOK.list', '<p> shadow', "<p> ?computed(()=>'border')", '<p> ?style', '<p> ?v-bind', '<X> rounded'])
  })

  it('reads the class strings that the lesson keeps in its script', () => {
    expect(load(FILES[0]!).found.flatMap((element) => element.tokens)).toContain('[&_pre]:border')
  })

  it('lists the eight block components', () => {
    expect(FILES).toHaveLength(8)
    expect(FILES.filter((file) => !existsSync(file))).toEqual([])
  })

  it.each(FILES)('%s draws no frame round its content and copies no heading size', (file) => {
    const { source, found, styles } = load(file)
    expect(found.length).toBeGreaterThan(0)
    expect(frames(file, found)).toEqual([])
    expect(styles).toBe(0)
    expect(source).not.toContain('text-[17px]')
  })

  it('draws no frame in or round a section of the pack view, and asks the question card to be flat', () => {
    const { source, found, styles } = load(VIEW)
    const section = ({ tag }: Found) => tag === 'StudyCollapsibleSection' || tag === 'StudyClosing'
    const sections = found.filter(section)
    expect(found.filter(({ tag }) => tag === 'StudyCollapsibleSection').length).toBeGreaterThan(0)
    // What is in a section, the section itself, and the boxes that hold the sections.
    const around = new Set(sections.flatMap((element) => element.above))
    expect(frames(VIEW, found.filter((element) => around.has(element) || [element, ...element.above].some(section)))).toEqual([])
    expect(found.filter(({ tag }) => tag === 'InterviewQuestion').map(({ attrs }) => attrs.variant)).toEqual(['flat'])
    expect(styles).toBe(0)
    expect(source).not.toContain('text-[17px]')
  })
})
