import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'
import { beforeEach, describe, expect, it } from 'vitest'
import * as Vue from 'vue'
import { compileScript, parse } from 'vue/compiler-sfc'
import { renderToString } from 'vue/server-renderer'
import en from '../i18n/locales/en.json'
import vi from '../i18n/locales/vi.json'
import * as pickLocaleUtil from '@/modules/content/utils/pick-locale.util'
import * as mergeUtil from '@/modules/study-pages/utils/study-pages-merge.util'
import { STUDY_PAGE_MENU_ENTRIES } from '@/modules/study-pages/constants/study-pages.constant'

const VIEW = join(process.cwd(), 'src/modules/study-pages/views/StudyPagesMenu.vue')
const vue = (c: unknown) => ({ __esModule: true, default: c })
const stub = (tag: string) => vue({ render() { return Vue.h(tag) } })
const fetchCalls: { url: string; opts: unknown }[] = []
const fetchData = Vue.ref<unknown>([])
const fetchStatus = Vue.ref('success')
const locale = Vue.ref<'en' | 'vi'>('en')
const loc = (enText: string, viText: string) => ({ en: enText, vi: viText })
const packRow = (slug: string, order: number, titleEn: string) => ({
  slug, order, topicTags: ['fiction'], locked: false, extra: true,
  title: loc(`${titleEn} en`, `${titleEn} vi`),
  description: loc(`${titleEn} desc en`, `${titleEn} desc vi`),
})
const t = (key: string) =>
  key.split('.').reduce((n, part) => (n as Record<string, unknown>)[part], locale.value === 'vi' ? vi : en) as string
const liCount = (htmlText: string) => (htmlText.match(/<li/g) ?? []).length

async function loadView(constantEntries: unknown = STUDY_PAGE_MENU_ENTRIES) {
  const script = compileScript(parse(readFileSync(VIEW, 'utf8')).descriptor, { id: VIEW, inlineTemplate: true }).content
  const auto = {
    ref: Vue.ref, computed: Vue.computed, useI18n: () => ({ locale }),
    useFetch: (url: string, opts: unknown) => { fetchCalls.push({ url, opts }); return { data: fetchData, status: fetchStatus } },
  }
  const staticModules: Record<string, unknown> = {
    '../utils/study-pages-merge.util': mergeUtil,
    '@/modules/content/utils/pick-locale.util': pickLocaleUtil,
    '@/modules/core/components/AppTopBar/AppTopBar.vue': stub('top-bar'),
    '@/modules/core/components/LocaleToggle/LocaleToggle.vue': stub('locale-toggle'),
    '@/modules/core/components/ThemeToggle/ThemeToggle.vue': stub('theme-toggle'),
  }
  const need = (name: string) => {
    if (name === 'vue') return Vue
    if (name === '../constants/study-pages.constant') return { STUDY_PAGE_MENU_ENTRIES: constantEntries }
    if (name in staticModules) return staticModules[name]
    throw new Error(`unexpected import ${name}`)
  }
  const module = { exports: {} as { default: Vue.Component } }
  const code = ts.transpileModule(script, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  new Function('require', 'module', 'exports', ...Object.keys(auto), code)(need, module, module.exports, ...Object.values(auto))
  return module.exports.default
}

async function html(constantEntries?: unknown) {
  const app = Vue.createSSRApp(await loadView(constantEntries))
  app.config.globalProperties.$t = t
  return (await renderToString(app)).replace(/<!--.*?-->/g, '')
}

beforeEach(() => { fetchCalls.length = 0; fetchData.value = []; fetchStatus.value = 'success'; locale.value = 'en' })

describe('StudyPagesMenu pack list', () => {
  it('V1 success with empty list keeps static cards only', async () => {
    const out = await html()
    expect(liCount(out)).toBe(2)
    expect(out).not.toMatch(/role="(status|alert)"/)
    expect(out).not.toContain(t('studyPages.empty'))
    expect(out).not.toContain(t('studyPages.locked'))
  })

  it('V2 lists packs after fixed entries with chip and locales', async () => {
    fetchData.value = [packRow('zq-alpha', 0, 'Alpha'), packRow('zq-beta', 1, 'Beta')]
    locale.value = 'vi'
    let out = await html()
    expect(liCount(out)).toBe(4)
    expect(out.indexOf('Ôn phỏng vấn FE')).toBeLessThan(out.indexOf('Alpha vi'))
    expect(out.indexOf('Ôn phỏng vấn FDE')).toBeLessThan(out.indexOf('Alpha vi'))
    expect(out.indexOf('Alpha vi')).toBeLessThan(out.indexOf('Beta vi'))
    expect(out).toContain('href="/study-pages/zq-alpha"')
    expect(out).toContain('href="/study-pages/zq-beta"')
    expect((out.match(new RegExp(t('studyPages.locked'), 'g')) ?? []).length).toBe(2)
    expect(out).not.toContain(t('studyPages.vietnameseOnly'))
    locale.value = 'en'
    out = await html()
    expect(out).toContain(t('studyPages.vietnameseOnly'))
    expect(out).toContain('Alpha en')
  })

  it.each([['pending'], ['idle']] as const)('V3 %s shows loading card', async (status) => {
    fetchStatus.value = status
    const out = await html()
    expect(liCount(out)).toBe(2)
    expect(out).toMatch(/role="status"/)
    expect(out).toContain(t('studyPages.listLoading'))
    expect(out).not.toMatch(/role="alert"/)
  })

  it('V4 error shows alert and retry', async () => {
    fetchStatus.value = 'error'
    const out = await html()
    expect(liCount(out)).toBe(2)
    expect(out).toMatch(/role="alert"/)
    expect(out).toContain(t('studyPages.listError'))
    expect(out).toMatch(/min-h-11/)
    expect(out).toContain(t('common.retry'))
  })

  it('V5 non-array success is treated as error', async () => {
    fetchData.value = {}
    const out = await html()
    expect(out).toMatch(/role="alert"/)
    expect(out).not.toMatch(/role="status"/)
  })

  it('V6 ignores stale pack data while pending', async () => {
    fetchStatus.value = 'pending'
    fetchData.value = [packRow('zq-stale', 0, 'Stale')]
    const out = await html()
    expect(liCount(out)).toBe(2)
    expect(out).not.toContain('Stale')
  })

  it('V7 escapes pack titles', async () => {
    fetchData.value = [{ ...packRow('zq-xss', 0, 'x'), title: loc('<img src=x onerror=1>', '<img src=x onerror=1>') }]
    const out = await html()
    expect(out).not.toMatch(/<img/)
    expect(out).toContain('&lt;img')
  })

  it('V8 calls useFetch once with lazy menu key', async () => {
    await html()
    expect(fetchCalls).toEqual([{ url: '/api/study-pages', opts: { key: 'study-pages-menu', lazy: true } }])
  })

  it.each([
    ['success', true],
    ['pending', false],
    ['error', false],
  ] as const)('V9 empty copy when ready only (%s)', async (status, show) => {
    fetchStatus.value = status
    const out = await html([])
    expect(out.includes(t('studyPages.empty'))).toBe(show)
  })
})