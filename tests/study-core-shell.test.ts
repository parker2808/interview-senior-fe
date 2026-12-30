import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import * as Vue from 'vue'
import { compileScript, parse } from 'vue/compiler-sfc'
import { renderToString } from 'vue/server-renderer'
import * as markdown from '@/modules/study-pages/utils/study-markdown.util'
import * as reveal from '@/modules/study-pages/utils/study-reveal.util'

// Server renders the real components; the children they place are small stand-ins.
const COMPONENTS = 'src/modules/study-pages/components'
const SHELL = `${COMPONENTS}/StudyShell/StudyShell.vue`
const SUMMARY = `${COMPONENTS}/StudyJdSummary/StudyJdSummary.vue`
const K1 = `${COMPONENTS}/StudyCollapsibleSection/StudyCollapsibleSection.vue`
const UTIL = '@/modules/study-pages/utils/study-class.util'
const read = (file: string) => readFileSync(join(process.cwd(), file), 'utf8')
let page = 'en'

async function load(file: string, modules: Record<string, unknown>): Promise<Vue.Component> {
  const { descriptor, errors } = parse(read(file), { filename: file })
  expect(errors).toEqual([])
  const script = compileScript(descriptor, { id: 'c4', inlineTemplate: true }).content
  const options = { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }
  // The names Nuxt auto-imports.
  const auto = {
    ref: Vue.ref,
    watch: Vue.watch,
    onMounted: Vue.onMounted,
    computed: Vue.computed,
    useRoute: () => ({ hash: '' }),
    useI18n: () => ({ locale: Vue.ref(page) }),
  }
  const need = (name: string) => {
    if (name === 'vue') return Vue
    if (name in modules) return modules[name]
    throw new Error(`unexpected import ${name}`)
  }
  const module = { exports: {} as { default: Vue.Component } }
  const code = ts.transpileModule(script, options).outputText
  const run = new Function('require', 'module', 'exports', ...Object.keys(auto), code)
  run(need, module, module.exports, ...Object.values(auto))
  return module.exports.default
}

async function html(view: Vue.Component, props: Record<string, unknown>, slot?: () => Vue.VNode) {
  const app = Vue.createSSRApp({ render: () => Vue.h(view, props, slot && { default: slot }) })
  return (await renderToString(app)).replace(/<!--.*?-->/g, '')
}

// A stand-in keeps the attributes it is given and renders one slot.
const component = (value: unknown) => ({ __esModule: true, default: value })
const stub = (tag: string, slot = 'default') => component({
  render(this: Vue.ComponentPublicInstance) {
    return Vue.h(tag, this.$slots[slot]?.())
  },
})

const shellModules = {
  '@/modules/core/components/AppTopBar/AppTopBar.vue': stub('top-bar', 'actions'),
  '@/modules/core/components/LocaleToggle/LocaleToggle.vue': stub('toggle-locale'),
  '@/modules/core/components/ThemeToggle/ThemeToggle.vue': stub('toggle-theme'),
}
const shell = async () => html(await load(SHELL, shellModules), { title: 'T', backTo: '/x', backLabel: 'B' }, () => Vue.h('p', 'body'))

const summaryModules = async (section?: Vue.Component) => ({
  '@/modules/study-pages/components/StudyCollapsibleSection/StudyCollapsibleSection.vue': section ? component(section) : stub('study-section'),
  [UTIL]: { STUDY_BLOCK_HEADING_CLASS: 'H' },
  '@/modules/study-pages/utils/study-markdown.util': markdown,
})

const passage = (name: string) => ({ en: `**${name}** <i>en</i>`, vi: `**${name}** <i>vi</i>` })
const ROLE = passage('Role')
const NEED = passage('Need')
const AIM = passage('Aim')
const FULL = { role: ROLE, requirements: [NEED], purpose: AIM }
const NONE = { requirements: [], purpose: AIM }

async function summary(model: object, format = 'markdown', section?: Vue.Component) {
  const props = { id: 'fit', model, format, langs: ['en', 'vi'], labels: { role: 'R <x>', purpose: 'P <x>' } }
  return html(await load(SUMMARY, await summaryModules(section)), props)
}

// Expected markup, without class attributes.
const group = (lang: string, body: string) => `<div${lang === 'en' ? '' : ` lang="${lang}"`}>${body}</div>`
const heading = (lang: string, label: string) => `<h2${lang === 'en' ? '' : ' lang="en"'}>${label} &lt;x&gt;</h2>`
const rich = (name: string, lang: string) => `<div><p><strong>${name}</strong> &lt;i&gt;${lang}&lt;/i&gt;</p>\n</div>`
const flat = (name: string, lang: string) => `${name} &lt;i&gt;${lang}&lt;/i&gt;`
const bare = (out: string) => out.replace(/^<study-section[^>]*>|<\/study-section>$/g, '').replace(/ class="[^"]*"/g, '')
const both = (body: (lang: string) => string) => group('en', body('en')) + group('vi', body('vi'))

const none = (body: typeof rich) => both((lang) => (lang === 'en' ? '' : heading(lang, 'P')) + body('Aim', lang))

describe('study shell and role summary', () => {
  it.each([['S1', SHELL], ['J1', SUMMARY]])('%s compiles', async (_, file) => {
    await load(file, { ...shellModules, ...(await summaryModules()) })
  })

  it('S2 places the locked top bar, both toggles and the slot after the bar', async () => {
    expect(await shell()).toBe('<div><top-bar title="T" lock-visible back-to="/x" back-label="B"><toggle-locale></toggle-locale><toggle-theme></toggle-theme></top-bar><p>body</p></div>')
  })

  it('J2 roots in the shared section and passes no open flag', async () => {
    for (const [model, title] of [[FULL, 'R'], [NONE, 'P']] as const) {
      const out = await summary(model)
      expect(out.match(/^<study-section[^>]*>/)?.[0]).toBe(`<study-section id="fit" class="mt-4 mb-8" title="${title} &lt;x&gt;" title-class="H">`)
      expect(out.endsWith('</study-section>')).toBe(true)
      expect(out).not.toMatch(/tabindex| open|default-?open/)
    }
  })

  it('J4 renders every markdown passage through the safe renderer', async () => {
    expect(read(SUMMARY).match(/v-html\s*=\s*(["']).*?\1|innerHTML|inner-html/g)).toEqual([
      'v-html="renderFdeDetail(model.role[lang])"',
      'v-html="renderFdeDetail(item[lang])"',
      'v-html="renderFdeDetail(model.purpose[lang])"',
    ])
    expect(bare(await summary(FULL))).toBe(both((lang) =>
      (lang === 'en' ? '' : heading(lang, 'R')) + rich('Role', lang) + `<ul><li>${rich('Need', lang)}</li></ul>` + heading(lang, 'P') + rich('Aim', lang)))
  })

  it('J5 hides what is empty and always shows the purpose', async () => {
    expect(bare(await summary({ ...FULL, requirements: [] }))).toBe(both((lang) =>
      (lang === 'en' ? '' : heading(lang, 'R')) + rich('Role', lang) + heading(lang, 'P') + rich('Aim', lang)))
    expect(bare(await summary({ requirements: [NEED], purpose: AIM }))).toBe(both((lang) =>
      (lang === 'en' ? '' : heading(lang, 'R')) + `<ul><li>${rich('Need', lang)}</li></ul>` + heading(lang, 'P') + rich('Aim', lang)))
    expect(bare(await summary(NONE))).toBe(none(rich))
  })

  it('J6 styles each heading with the shared constant and the page language', async () => {
    const headings = async (model: object) => (await summary(model)).match(/<h2[^>]*>/g)
    expect(await headings(FULL)).toEqual(['<h2 class="mt-4 H">', '<h2 class="H" lang="en">', '<h2 class="mt-4 H" lang="en">'])
    expect(await headings(NONE)).toEqual(['<h2 class="H" lang="en">'])
  })

  it('J7 tags and tones the language groups', async () => {
    const groups = (await summary(FULL)).match(/<div[^>]*text-base[^>]*>/g)
    expect(groups).toEqual([
      '<div class="text-base leading-[1.6] text-ink">',
      '<div lang="vi" class="text-base leading-[1.6] mt-8 text-ink-muted">',
    ])
  })

  it('J13 tags a first group that is not in the page language', async () => {
    page = 'vi'
    const out = await summary(FULL).finally(() => (page = 'en'))
    expect(out.match(/<(h2|div[^>]*text-base)[^>]*>/g)).toEqual([
      '<div lang="en" class="text-base leading-[1.6] text-ink">',
      '<h2 class="mt-4 H" lang="vi">',
      '<div class="text-base leading-[1.6] mt-8 text-ink-muted">',
      '<h2 class="H">',
      '<h2 class="mt-4 H">',
    ])
  })

  it('J8 adds no box class', async () => {
    const out = [await shell(), await summary(FULL), await summary(FULL, 'plain'), await summary(NONE)].join('')
    const tokens = [...out.matchAll(/ class="([^"]*)"/g)].flatMap((match) => match[1]!.split(/\s+/))
    const base = (token: string) => token.replace(/\[[^\]]*\]/g, '[]').replace(/^.*:/, '').replace(/^!/, '')
    expect(tokens.filter((token) => /^(border|bg-|shadow|rounded|ring|outline|p-|px-|py-|pt-|pb-)/.test(base(token)))).toEqual([])
  })

  it('J9 keeps the heading classes in one constant', async () => {
    const util: Record<string, unknown> = await import(UTIL)
    expect(util.STUDY_BLOCK_HEADING_CLASS).toBe('text-[17px] leading-[1.4] font-bold text-accent-ink')
    expect(read(SUMMARY)).not.toContain('text-[17px]')
  })

  it('J10 takes every label from props', () => {
    expect(read(SUMMARY)).not.toMatch(/\$t\(|\bt\(/)
    expect(read(SUMMARY).split('\n').filter((line) => line.includes('useI18n'))).toEqual(['const { locale } = useI18n()'])
  })

  it('J11 prints every passage in plain format', async () => {
    expect(bare(await summary(FULL, 'plain'))).toBe(both((lang) =>
      (lang === 'en' ? '' : heading(lang, 'R')) + `<p>${flat('Role', lang)}</p><ul><li>${flat('Need', lang)}</li></ul>` + heading(lang, 'P') + `<p>${flat('Aim', lang)}</p>`))
    expect(bare(await summary(NONE, 'plain'))).toBe(none((name, lang) => `<p>${flat(name, lang)}</p>`))
  })

  it('J12 is closed with the real shared section', async () => {
    const section = await load(K1, { '@/modules/study-pages/utils/study-reveal.util': reveal })
    const out = await summary(FULL, 'markdown', section)
    expect(out).toMatch(/<details data-study-section/)
    expect(out).not.toMatch(/<details[^>]* open/)
  })
})
