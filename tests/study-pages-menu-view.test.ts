import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const PAGE = join(process.cwd(), 'pages/study-pages/index.vue')
const VIEW = join(
  process.cwd(),
  'src/modules/study-pages/views/StudyPagesMenu.vue',
)
const README = join(process.cwd(), 'README.md')
const README_VI = join(process.cwd(), 'README-vi.md')

const FORBIDDEN_VIEW_SUBSTRINGS = [
  `kind: 'vue'`,
  `kind: "vue"`,
  'Đã khóa',
  'Locked',
  '/study-pages/',
  'ContentSkeleton',
  'Đang tải',
  'loadError',
  'Could not load',
  '$fetch',
  'useAsyncData',
] as const

function readText(path: string): string {
  return readFileSync(path, 'utf8')
}

/** Each Open `<a>` block from `:href="entry.path"` through closing `</a>`. */
function openAnchorBlocks(source: string): string[] {
  const blocks: string[] = []
  let searchFrom = 0
  const anchor = ':href="entry.path"'
  while (searchFrom < source.length) {
    const idx = source.indexOf(anchor, searchFrom)
    if (idx === -1) break
    const start = source.lastIndexOf('<a', idx)
    const end = source.indexOf('</a>', idx)
    expect(start, 'Open <a start').toBeGreaterThan(-1)
    expect(end, 'Open </a> end').toBeGreaterThan(-1)
    blocks.push(source.slice(start, end + '</a>'.length))
    searchFrom = end + '</a>'.length
  }
  return blocks
}

describe('study pages menu route and view', () => {
  it('pages/study-pages/index.vue imports StudyPagesMenu', () => {
    expect(existsSync(PAGE), 'pages/study-pages/index.vue').toBe(true)
    const page = readText(PAGE)
    expect(page, 'must import StudyPagesMenu.vue').toMatch(
      /@\/modules\/study-pages\/views\/StudyPagesMenu\.vue/,
    )
    expect(page, 'must render StudyPagesMenu').toMatch(/<StudyPagesMenu\s*\/?>/)
  })

  it('StudyPagesMenu.vue uses menu source, locale keys, and entry Open links', () => {
    const view = readText(VIEW)
    expect(view, 'STUDY_PAGE_MENU_ENTRIES').toMatch(/STUDY_PAGE_MENU_ENTRIES/)
    expect(view, 'studyPages.title').toMatch(/studyPages\.title/)
    expect(view, 'studyPages.open').toMatch(/studyPages\.open/)
    expect(view, 'studyPages.empty').toMatch(/studyPages\.empty/)
    expect(view, 'studyPages.vietnameseOnly').toMatch(
      /studyPages\.vietnameseOnly/,
    )
    expect(view, 'studyPages.locked').toMatch(/studyPages\.locked/)
    expect(view, 'studyPages.listLoading').toMatch(/studyPages\.listLoading/)
    expect(view, 'studyPages.listError').toMatch(/studyPages\.listError/)
    expect(view, 'common.retry').toMatch(/common\.retry/)
    expect(view, 'useFetch study-pages API').toMatch(
      /useFetch<unknown>\('\/api\/study-pages'/,
    )
    expect(view, 'reload click').toMatch(/@click="reload"/)
    expect(view, 'reload reloads page').toMatch(/window\.location\.reload\(\)/)
    expect(view, 'no v-html').not.toMatch(/v-html/)
    expect(view, 'Open href binding').toMatch(/:href="entry\.path"/)

    for (const forbidden of FORBIDDEN_VIEW_SUBSTRINGS) {
      expect(
        view.includes(forbidden),
        `forbidden substring in view: ${forbidden}`,
      ).toBe(false)
    }

    const templateBlock = view.match(/<template>[\s\S]*<\/template>/)?.[0] ?? ''
    expect(templateBlock, '<template> block').not.toBe('')
    expect(templateBlock, 'template must not use locale.value').not.toMatch(
      /locale\.value/,
    )
    expect(templateBlock, 'pickLocale entry.title with locale ref').toMatch(
      /pickLocale\(entry\.title,\s*locale\)/,
    )
    expect(templateBlock, 'pickLocale entry.description with locale ref').toMatch(
      /pickLocale\(entry\.description,\s*locale\)/,
    )
  })

  it('every Open <a> block in StudyPagesMenu.vue includes min-h-11', () => {
    const view = readText(VIEW)
    const blocks = openAnchorBlocks(view)
    expect(blocks.length, 'at least one Open <a> block').toBeGreaterThan(0)
    for (const block of blocks) {
      expect(block, 'Open control min-h-11').toMatch(/\bmin-h-11\b/)
    }
  })

  it('both READMEs mention /study-pages', () => {
    const readme = readText(README)
    const readmeVi = readText(README_VI)
    expect(readme, 'README.md study-pages menu bullet').toMatch(
      /`\/study-pages` renders `StudyPagesMenu\.vue`/,
    )
    expect(readmeVi, 'README-vi.md /study-pages').toMatch(/\/study-pages/)
  })
})
