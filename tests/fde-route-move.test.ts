import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

const PAGES = [
  {
    newId: 'F1',
    oldId: 'F3',
    newPath: 'pages/study-pages/fde/index.vue',
    oldPath: 'pages/fde/index.vue',
    view: 'FdeStudy',
    title: 'FDE Interview Prep',
  },
  {
    newId: 'F2',
    oldId: 'F4',
    newPath: 'pages/study-pages/fde/cheat-sheet.vue',
    oldPath: 'pages/fde/cheat-sheet.vue',
    view: 'FdeCheatSheet',
    title: 'FDE Cheat Sheet',
  },
]

const VIEWS = [
  { id: 'L1', path: 'src/modules/fde/views/FdeStudy.vue', links: ['to="/study-pages/fde/cheat-sheet"'] },
  { id: 'L2', path: 'src/modules/fde/views/FdeCheatSheet.vue', links: ['back-to="/study-pages/fde"', 'to="/study-pages/fde"'] },
]

const SHORTCUT_PATHS = [
  { id: 'S1', path: '/study-pages/fde', opens: false },
  { id: 'S2', path: '/study-pages/fde/', opens: false },
  { id: 'S3', path: '/study-pages/fde/cheat-sheet', opens: false },
  { id: 'S4', path: '/fde', opens: false },
  { id: 'S5', path: '/fde/cheat-sheet', opens: false },
  { id: 'S6', path: '/search', opens: false },
  { id: 'S7', path: '/study-pages', opens: true },
  { id: 'S8', path: '/study-pages/fde-notes', opens: true },
  { id: 'S9', path: '/', opens: true },
]

const SHORTCUT_KEYS = [
  { key: '/', ctrlKey: false, metaKey: false },
  { key: 'k', ctrlKey: true, metaKey: false },
  { key: 'k', ctrlKey: false, metaKey: true },
]

function read(path: string): string {
  return readFileSync(join(process.cwd(), path), 'utf8')
}

function wrapper(view: string, title: string): string {
  return [
    '<script setup lang="ts">',
    `import ${view} from '@/modules/fde/views/${view}.vue'`,
    '',
    `useHead({ title: '${title}', meta: [{ name: 'robots', content: 'noindex, nofollow' }] })`,
    '</script>',
    '',
    '<template>',
    `  <${view} />`,
    '</template>',
    '',
  ].join('\n')
}

async function pressShortcuts(path: string) {
  const push = vi.fn()
  const preventDefault = vi.fn()
  const setItem = vi.fn()
  const listeners: Record<string, (event: object) => void> = {}
  vi.stubGlobal('defineNuxtPlugin', (plugin: () => void) => plugin)
  vi.stubGlobal('useRouter', () => ({ currentRoute: { value: { path } }, push }))
  vi.stubGlobal('window', {
    addEventListener: (type: string, listener: (event: object) => void) => {
      listeners[type] = listener
    },
  })
  vi.stubGlobal('sessionStorage', { setItem })
  const install = (await import('../plugins/jd-search-shortcut.client')).default as unknown as () => void
  install()
  for (const key of SHORTCUT_KEYS) {
    listeners.keydown({ ...key, defaultPrevented: false, target: null, preventDefault })
  }
  return { pushed: push.mock.calls, prevented: preventDefault.mock.calls.length, stored: setItem.mock.calls }
}

describe('fde route move', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it.each(PAGES)('$newId new route page is the noindex wrapper', ({ newPath, view, title }) => {
    expect(read(newPath)).toBe(wrapper(view, title))
  })

  it.each(PAGES)('$oldId old route page is unchanged', ({ oldPath, view, title }) => {
    expect(read(oldPath)).toBe(wrapper(view, title))
  })

  it.each(VIEWS)('$id view links only to the new routes', ({ path, links }) => {
    const source = read(path)
    expect(source.match(/(?<=\s):?(?:back-)?to="[^"]*"/g)).toEqual(links)
    expect(source).not.toMatch(/['"`]\/fde(?![\w-])/)
  })

  it.each(SHORTCUT_PATHS)('$id search shortcut on $path opens search: $opens', async ({ path, opens }) => {
    const times = opens ? SHORTCUT_KEYS.length : 0
    expect(await pressShortcuts(path)).toEqual({
      pushed: Array(times).fill(['/search']),
      prevented: times,
      stored: Array(times).fill(['jd-focus-search', '1']),
    })
  })
})
