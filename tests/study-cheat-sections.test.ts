import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import * as Vue from 'vue'
import { compileScript, parse } from 'vue/compiler-sfc'
import { renderToString } from 'vue/server-renderer'
import * as reveal from '../src/modules/study-pages/utils/study-reveal.util'

// Server-renders the real cheat sheet view on the real collapsible section; the shell and summary are stubs.
const VIEW = 'src/modules/fde/views/FdeCheatSheet.vue'
const SECTION = 'src/modules/study-pages/components/StudyCollapsibleSection/StudyCollapsibleSection.vue'
const GROUPS = ['pitch', 'rescue', 'ask']
const BOX = 'mt-2 rounded-xl border border-line bg-surface-elevated px-3 py-2 sm:p-4'.split(' ')
const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8')

function load(path: string, modules: Record<string, unknown>, auto: Record<string, unknown>): Vue.Component {
  const script = compileScript(parse(read(path)).descriptor, { id: path, inlineTemplate: true }).content
  const code = ts.transpileModule(script, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  const need = (name: string) => {
    if (name === 'vue') return Vue
    if (name in modules) return modules[name]
    throw new Error(`unexpected import ${name}`)
  }
  const mod = { exports: {} as { default: Vue.Component } }
  new Function('require', 'module', 'exports', ...Object.keys(auto), code)(need, mod, mod.exports, ...Object.values(auto))
  return mod.exports.default
}

const entry = (section: string) => ({
  id: `zq-${section}`,
  section,
  shortAnswer: { en: `**Zq** \`${section}\` answer`, vi: `**Zq** câu \`${section}\`` },
})

async function render(locale: 'en' | 'vi', entries: unknown[] | null, error: unknown = null) {
  const auto = {
    computed: Vue.computed,
    ref: Vue.ref,
    watch: Vue.watch,
    onMounted: Vue.onMounted,
    useI18n: () => ({ t: (key: string) => `${locale}:${key}`, locale: Vue.ref(locale) }),
    useRoute: () => ({ hash: '' }),
    useAsyncData: async () => ({ data: Vue.ref(entries), error: Vue.ref(error) }),
    $fetch: () => { throw new Error('not used') },
  }
  const esm = (component: Vue.Component) => ({ __esModule: true, default: component })
  const stub = (slot: boolean) => esm( Vue.defineComponent((_props, { slots }) => () => (slot ? slots.default?.() : null)))
  const view = load(VIEW, {
    '@/modules/study-pages/components/StudyCollapsibleSection/StudyCollapsibleSection.vue':
      esm(load(SECTION, { '@/modules/study-pages/utils/study-reveal.util': reveal }, auto)),
    '@/modules/study-pages/components/StudyShell/StudyShell.vue': stub(true),
    '@/modules/study-pages/components/StudyJdSummary/StudyJdSummary.vue': stub(false),
    '@/modules/fde/utils/fde-jd-summary.util': { buildFdeJdSummary: () => ({}) },
  }, auto)
  const app = Vue.createSSRApp({ render: () => Vue.h(Vue.Suspense, null, { default: () => Vue.h(view) }) })
  app.component('NuxtLink', stub(true).default)
  return renderToString(app)
}

/** Each `<section>` of the page: its own tag, and everything up to its end. */
const sections = (html: string) => [...html.matchAll(/(<section\b[^>]*>)([\s\S]*?)<\/section>/g)].map(([, tag, body]) => ({ tag: tag!, body: body! }))
const attr = (tag: string, name: string) => tag.match(new RegExp(` ${name}="([^"]*)"`))?.[1]
const items = (body: string) => [...body.matchAll(/<p lang="(en|vi)"[^>]*>([^<]*)<\/p>/g)].map(([, lang, text]) => `${lang}:${text}`)

describe('FDE cheat sheet groups', () => {
  const all = GROUPS.map(entry)

  it('renders pitch, rescue and ask as boxed collapsible sections that start open', async () => {
    const found = sections(await render('vi', all))
    expect(found.map((section) => attr(section.tag, 'id'))).toEqual(GROUPS)
    for (const [index, { tag, body }] of found.entries()) {
      const id = GROUPS[index]!
      expect(attr(tag, 'class')!.split(' ')).toEqual(expect.arrayContaining(BOX))
      expect(attr(tag, 'tabindex')).toBe('-1')
      expect(attr(tag, 'aria-labelledby')).toBe(`${id}__title`)
      expect(body).toMatch(/^<details[^>]* data-study-section[^>]* open(>| )/)
    }
  })

  it('titles each group once, in the summary, at the group heading size', async () => {
    const found = sections(await render('vi', all))
    expect(found).toHaveLength(3)
    for (const [index, { body }] of found.entries()) {
      const id = GROUPS[index]!
      const headings = [...body.matchAll(/(<h2\b[^>]*>)([^<]*)<\/h2>/g)]
      expect(headings).toHaveLength(1)
      const [, tag, text] = headings[0]!
      expect(text).toBe(`vi:fde.sections.${id}`)
      expect(attr(tag!, 'id')).toBe(`${id}__title`)
      const classes = attr(tag!, 'class')!.split(' ')
      expect(classes).toEqual(expect.arrayContaining(['text-base', 'font-bold', 'text-accent-ink']))
      // A margin under the heading would pad a closed group.
      expect(classes.filter((name) => /^(text-lg|mb-)/.test(name))).toEqual([])
      expect(body.indexOf('</h2>')).toBeLessThan(body.indexOf('</summary>'))
    }
  })

  it('keeps each list inside its own group, under the title, with its list style', async () => {
    const found = sections(await render('en', all))
    expect(found).toHaveLength(3)
    for (const [index, { body }] of found.entries()) {
      const id = GROUPS[index]!
      const list = body.slice(body.indexOf('</summary>')).match(/<ol[^>]*>/)?.[0] ?? ''
      expect(attr(list, 'class')!.split(' ')).toEqual(expect.arrayContaining(['mt-1', id === 'pitch' ? 'list-decimal' : 'list-disc']))
      expect(items(body)).toEqual([`en:Zq ${id} answer`])
    }
  })

  it('follows the page language', async () => {
    const found = sections(await render('vi', all))
    expect(found.map((section) => items(section.body))).toEqual(GROUPS.map((id) => [`vi:Zq câu ${id}`]))
  })

  it('keeps the three open groups when the entries cannot be loaded', async () => {
    const html = await render('vi', null, new Error('down'))
    expect(html).toContain('vi:fde.unavailable')
    const found = sections(html)
    expect(found.map((section) => attr(section.tag, 'id'))).toEqual(GROUPS)
    for (const { body } of found) expect(body).not.toContain('<li')
  })

  it('opens only the three groups by default', () => {
    const source = read(VIEW)
    expect(source.match(/default-open/g)).toHaveLength(1)
    expect(source).toMatch(/<StudyCollapsibleSection v-for="group in groups"[^>]* default-open /)
    expect(source).not.toMatch(/<section\b|<h2\b/)
  })
})
