import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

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

describe('fde route move', () => {
  it.each(PAGES)('$newId new route page is the noindex wrapper', ({ newPath, view, title }) => {
    expect(read(newPath)).toBe(wrapper(view, title))
  })

  it.each(PAGES)('$oldId old route page is unchanged', ({ oldPath, view, title }) => {
    expect(read(oldPath)).toBe(wrapper(view, title))
  })
})
