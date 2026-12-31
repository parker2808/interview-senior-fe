import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as Vue from 'vue'
import { compileScript, parse, type ElementNode, type TemplateChildNode } from 'vue/compiler-sfc'
import { buildFdeJdSummary } from '../src/modules/fde/utils/fde-jd-summary.util'

const CLOSED = {
  en: {
    jdRole: 'A software engineer who works closely with the people using the product, linking the tools they already have and turning a manual process into a small web application that can be run and maintained.',
    jdSummary: {
      r1: 'Read data from existing systems without changing it.',
      r2: 'Send updates back to other tools safely, with checks before anything is saved there.',
      r3: 'Design forms and flows that take in requests and follow each one through its stages.',
      r4: 'Build a web screen where people can see status and act on it.',
      r5: 'Turn the first solution into a pattern that other teams can reuse.',
      r6: 'Deliver through reviewed pull requests, with tests, operating guides and simple cloud hosting.',
    },
    jdPurpose: 'Practise answering the interview for each role requirement: say the short answer first, then open the explanation.',
  },
  vi: {
    jdRole: 'Kỹ sư phần mềm làm sát với người dùng sản phẩm, nối các công cụ họ đang có và biến một quy trình thủ công thành ứng dụng web nhỏ, vận hành và bảo trì được.',
    jdSummary: {
      r1: 'Đọc dữ liệu từ hệ thống sẵn có mà không sửa đổi.',
      r2: 'Gửi cập nhật ngược sang công cụ khác một cách an toàn, có kiểm tra trước khi lưu.',
      r3: 'Thiết kế biểu mẫu và luồng xử lý để nhận yêu cầu, theo dõi từng yêu cầu qua các giai đoạn.',
      r4: 'Xây màn hình web để người dùng xem tình trạng và xử lý công việc.',
      r5: 'Biến giải pháp đầu tiên thành khuôn mẫu để nhóm khác dùng lại.',
      r6: 'Giao mã qua pull request được review, kèm test, tài liệu vận hành và hạ tầng đám mây đơn giản.',
    },
    jdPurpose: 'Luyện trả lời phỏng vấn theo từng yêu cầu của vị trí: nói câu trả lời ngắn trước, rồi mở phần giải thích.',
  },
} as const

const KEYS = [
  'fde.jdRole',
  'fde.jdSummary.r1',
  'fde.jdSummary.r2',
  'fde.jdSummary.r3',
  'fde.jdSummary.r4',
  'fde.jdSummary.r5',
  'fde.jdSummary.r6',
  'fde.jdPurpose',
] as const

const STUDY_VIEW = 'src/modules/fde/views/FdeStudy.vue'
const CHEAT_VIEW = 'src/modules/fde/views/FdeCheatSheet.vue'
const SUMMARY = { id: 'jd-summary', ':model': 'jdModel', ':langs': 'jdLangs', format: 'plain', ':labels': 'jdLabels' }
const utils = import.meta.glob('../src/modules/**/*.util.ts', { eager: true })
const readView = (path: string) => readFileSync(join(process.cwd(), path), 'utf8')

type Elem = { tag: string; attrs: Record<string, string>; parent: Elem | null; children: Elem[] }
type TNode = { children: TNode[]; parent: TNode | null }
const tNode = (): TNode => ({ children: [], parent: null })
function tDetach(n: TNode) { n.parent?.children.splice(n.parent.children.indexOf(n), 1); n.parent = null }
const nodeOps = {
  createElement: tNode, createText: tNode, createComment: tNode, setText: () => {}, setElementText: () => {},
  parentNode: (n: TNode) => n.parent, nextSibling: (n: TNode) => n.parent?.children[n.parent.children.indexOf(n) + 1] ?? null,
  insert(n: TNode, p: TNode, a?: TNode | null) { tDetach(n); n.parent = p; p.children.splice(a ? p.children.indexOf(a) : p.children.length, 0, n) },
  remove: tDetach, patchProp: () => {},
}

function attrMap(props: ElementNode['props']) {
  const m: Record<string, string> = {}
  for (const p of props) {
    if (p.type === 6) m[p.name] = p.value?.content ?? ''
    else if (p.type === 7) m[p.rawName ?? `v-${p.name}`] = p.exp?.loc.source ?? ''
  }
  return m
}

function templateTree(viewPath: string): Elem[] {
  const ast = parse(readView(viewPath)).descriptor.template?.ast
  if (!ast) throw new Error('no template')
  const roots: Elem[] = []
  const walk = (nodes: TemplateChildNode[], parent: Elem | null) => {
    for (const n of nodes) {
      if (n.type !== 1) continue
      const el: Elem = { tag: n.tag, attrs: attrMap(n.props), parent, children: [] }
      ;(parent ? parent.children : roots).push(el)
      walk(n.children, el)
    }
  }
  walk(ast.children, null)
  return roots
}

function flatElements(roots: Elem[]) {
  const out: Elem[] = []
  const go = (els: Elem[]) => { for (const e of els) { out.push(e); go(e.children) } }
  go(roots)
  return out
}
const elemHas = (el: Elem, fn: (e: Elem) => boolean): boolean => fn(el) || el.children.some((c) => elemHas(c, fn))
function oneSummary(path: string) {
  const summaries = flatElements(templateTree(path)).filter((e) => e.tag === 'StudyJdSummary')
  expect(summaries).toHaveLength(1)
  return summaries[0]!
}

function loadView(viewPath: string, compileId: string, auto: Record<string, unknown>): Vue.ComponentOptions {
  const script = compileScript(parse(readView(viewPath).replaceAll('import.meta.client', 'true')).descriptor, { id: compileId }).content
  const code = ts.transpileModule(script, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  const req = (name: string) => {
    if (name === 'vue') return Vue
    if (name.endsWith('.vue')) return { default: {} }
    const found = utils[`${name.replace('@/', '../src/')}.ts`]
    if (!found) throw new Error(`unexpected import ${name}`)
    return found
  }
  const mod = { exports: {} as { default: Vue.ComponentOptions } }
  new Function('require', 'module', 'exports', ...Object.keys(auto), code)(req, mod, mod.exports, ...Object.values(auto))
  return mod.exports.default
}

function fdeSummaryStrings(locale: keyof typeof CLOSED) {
  const root = JSON.parse(readFileSync(join(process.cwd(), 'i18n/locales', `${locale}.json`), 'utf8')) as {
    fde?: { jdRole?: string; jdSummary?: Record<string, string>; jdPurpose?: string }
  }
  const fde = root.fde ?? {}
  return { jdRole: fde.jdRole ?? '', jdSummary: fde.jdSummary ?? {}, jdPurpose: fde.jdPurpose ?? '' }
}

let unmount = () => {}
afterEach(() => { unmount(); unmount = () => {}; vi.unstubAllGlobals() })

async function mountView(viewPath: string, compileId: string, locale: Vue.Ref<string>) {
  vi.stubGlobal('document', { addEventListener: () => {}, removeEventListener: () => {} })
  const auto = {
    computed: Vue.computed, ref: Vue.ref, watch: Vue.watch, nextTick: Vue.nextTick, onMounted: Vue.onMounted, onUnmounted: Vue.onUnmounted,
    useI18n: () => ({ t: (k: string) => `${locale.value}:${k}`, locale }),
    useRoute: () => ({ hash: '' }),
    useAsyncData: async () => ({ data: Vue.ref(viewPath === STUDY_VIEW ? { entries: [], requirements: [] } : []), error: Vue.ref(null), status: Vue.ref('success') }),
    $fetch: () => { throw new Error('not used') },
  }
  let setupState: Record<string, unknown> = {}
  const page = { ...loadView(viewPath, compileId, auto), render: (_a: unknown, _b: unknown, _c: unknown, s: Record<string, unknown>) => { setupState = s; return Vue.h('main') } }
  const root = tNode()
  const app = Vue.createRenderer<TNode, TNode>(nodeOps).createApp({ render: () => Vue.h(Vue.Suspense, null, { default: () => Vue.h(page) }) })
  app.mount(root)
  unmount = () => app.unmount()
  for (let i = 0; i < 20 && setupState.jdModel === undefined; i++) { await Vue.nextTick(); await new Promise((r) => setTimeout(r, 0)) }
  return setupState
}

function assertBindingLocale(setup: Record<string, unknown>, prefix: string) {
  const val = <T>(v: unknown) => (Vue.isRef(v) ? v.value : v) as T
  const jdModel = val<ReturnType<typeof buildFdeJdSummary>>(setup.jdModel)
  expect(val<string[]>(setup.jdLangs)).toEqual([prefix])
  expect(jdModel.role).toEqual({ en: `${prefix}:fde.jdRole`, vi: `${prefix}:fde.jdRole` })
  expect(jdModel.requirements).toHaveLength(6)
  expect(jdModel.requirements[0]?.en).toBe(`${prefix}:fde.jdSummary.r1`)
  expect(jdModel.requirements[5]?.en).toBe(`${prefix}:fde.jdSummary.r6`)
  expect(jdModel.purpose.vi).toBe(`${prefix}:fde.jdPurpose`)
  expect(val<{ role: string; purpose: string }>(setup.jdLabels)).toEqual({ role: `${prefix}:studyPages.roleNeeds`, purpose: `${prefix}:studyPages.pagePurpose` })
}

describe('FDE generic JD summary', () => {
  for (const locale of ['en', 'vi'] as const) {
    it(`${locale}.json has the summary strings with exact copy`, () => {
      expect(fdeSummaryStrings(locale)).toEqual(CLOSED[locale])
    })
  }

  it('builds the model from the eight summary keys only, in order', () => {
    const recorded: string[] = []
    const model = buildFdeJdSummary((key) => { recorded.push(key); return `text of ${key}` })
    expect(recorded).toEqual([...KEYS])
    expect(model).toEqual({
      role: { en: 'text of fde.jdRole', vi: 'text of fde.jdRole' },
      requirements: KEYS.slice(1, 7).map((key) => ({ en: `text of ${key}`, vi: `text of ${key}` })),
      purpose: { en: 'text of fde.jdPurpose', vi: 'text of fde.jdPurpose' },
    })
  })

  it('V1 study shell', () => {
    const tree = templateTree(STUDY_VIEW)
    expect(tree).toHaveLength(1)
    expect(tree[0]!.tag).toBe('StudyShell')
    expect(tree[0]!.attrs).toEqual({ class: 'min-h-screen pb-20', ':title': "t('fde.title')" })
    const tags = flatElements(tree).map((e) => e.tag)
    for (const tag of ['AppTopBar', 'LocaleToggle', 'ThemeToggle']) expect(tags).not.toContain(tag)
    const source = readView(STUDY_VIEW)
    expect(source).not.toMatch(/import (AppTopBar|LocaleToggle|ThemeToggle)/)
    expect(source).toContain("import StudyJdSummary from '@/modules/study-pages/components/StudyJdSummary/StudyJdSummary.vue'")
    expect(source).toContain("import StudyShell from '@/modules/study-pages/components/StudyShell/StudyShell.vue'")
  })

  it('V2 cheat shell', () => {
    const tree = templateTree(CHEAT_VIEW)
    expect(tree).toHaveLength(1)
    expect(tree[0]!.tag).toBe('StudyShell')
    expect(tree[0]!.attrs).toEqual({ class: 'min-h-screen pb-12', ':title': "t('fde.cheat')", 'back-to': '/study-pages/fde', ':back-label': "t('fde.back')" })
    const tags = flatElements(tree).map((e) => e.tag)
    for (const tag of ['AppTopBar', 'LocaleToggle', 'ThemeToggle']) expect(tags).not.toContain(tag)
    const source = readView(CHEAT_VIEW)
    expect(source).not.toMatch(/import (AppTopBar|LocaleToggle|ThemeToggle)/)
    expect(source).toContain("import StudyJdSummary from '@/modules/study-pages/components/StudyJdSummary/StudyJdSummary.vue'")
    expect(source).toContain("import StudyShell from '@/modules/study-pages/components/StudyShell/StudyShell.vue'")
  })

  it('V3 study summary', () => {
    const s = oneSummary(STUDY_VIEW)
    expect(s.attrs).toEqual(SUMMARY)
    expect(s.parent?.tag).toBe('main')
    const siblings = s.parent!.children
    const i = siblings.indexOf(s)
    expect(elemHas(siblings[i - 1]!, (e) => e.tag === 'h1')).toBe(true)
    expect(elemHas(siblings[i + 1]!, (e) => e.attrs.id === 'fde-search')).toBe(true)
  })

  it('V4 cheat summary', () => {
    const s = oneSummary(CHEAT_VIEW)
    expect(s.attrs).toEqual(SUMMARY)
    expect(s.parent?.tag).toBe('main')
    const siblings = s.parent!.children
    const i = siblings.indexOf(s)
    expect(elemHas(siblings[i - 1]!, (e) => e.tag === 'h1')).toBe(true)
    expect(siblings[i + 1]).toMatchObject({ tag: 'p', attrs: { 'v-if': 'error' } })
    expect(siblings[i + 2]).toMatchObject({ tag: 'StudyCollapsibleSection', attrs: { 'v-for': 'group in groups' } })
  })

  it.each([['B1', STUDY_VIEW, 'fde-study-jd'], ['B2', CHEAT_VIEW, 'fde-cheat-jd']] as const)('%s', async (_id, viewPath, compileId) => {
    const locale = Vue.ref('vi')
    const setup = await mountView(viewPath, compileId, locale)
    assertBindingLocale(setup, 'vi')
    locale.value = 'en'
    await Vue.nextTick()
    assertBindingLocale(setup, 'en')
  })

  it('P1 pages', () => {
    for (const page of ['pages/study-pages/fde/index.vue', 'pages/study-pages/fde/cheat-sheet.vue']) expect(readView(page)).not.toMatch(/\blayout\b/)
  })
})
