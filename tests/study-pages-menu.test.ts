import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { STUDY_PAGE_MENU_ENTRIES } from '@/modules/study-pages/constants/study-pages.constant'
import type { StudyPageMenuEntry } from '@/modules/study-pages/types/entities/study-page.type'

const PUBLIC_PAGE_DIR = join(process.cwd(), 'public/page')
const VUE_PAGE_DIR = join(process.cwd(), 'pages/study-pages')

/** Public URL paths for static study pages: `/page/<slug>.html` only. */
const SAFE_STATIC_PATH = /^\/page\/[a-z0-9]+(?:-[a-z0-9]+)*\.html$/
/** One literal segment under `/study-pages/`: no `[slug]`, no `index`, no query. */
const SAFE_VUE_PATH = /^\/study-pages\/(?!index$)[a-z0-9]+(?:-[a-z0-9]+)*$/

export type StudyPageMenuValidateOptions = {
  /** Reverse check uses this list instead of reading `public/page/`. */
  publicPageHtmlFiles?: string[]
  fileExists?: (absolutePath: string) => boolean
  /** Override path → filesystem mapping (duplicate-file tests). */
  pathToPublicFile?: (publicPath: string) => string
}

function defaultPathToPublicFile(path: string): string {
  if (!path.startsWith('/page/')) {
    return join(PUBLIC_PAGE_DIR, '__invalid__')
  }
  const fileName = path.slice('/page/'.length)
  return join(PUBLIC_PAGE_DIR, fileName)
}

/** The two files that give Nuxt a literal route. `[slug].vue` does not count. */
function vuePageFiles(path: string): string[] {
  const name = path.slice('/study-pages/'.length)
  return [join(VUE_PAGE_DIR, `${name}.vue`), join(VUE_PAGE_DIR, name, 'index.vue')]
}

function isNonEmptyLocalized(value: StudyPageMenuEntry['title']): boolean {
  return Boolean(value.en?.trim() && value.vi?.trim())
}

function listPublicPageHtmlFiles(): string[] {
  if (!existsSync(PUBLIC_PAGE_DIR)) {
    return []
  }
  return readdirSync(PUBLIC_PAGE_DIR)
    .filter((name) => name.endsWith('.html'))
    .sort()
}

export function collectStudyPageMenuErrors(
  entries: readonly StudyPageMenuEntry[],
  options: StudyPageMenuValidateOptions = {},
): string[] {
  const resolveFile = options.pathToPublicFile ?? defaultPathToPublicFile
  const fileExists = options.fileExists ?? existsSync
  const errors: string[] = []
  const paths = new Set<string>()
  const files = new Set<string>()
  const orders = new Set<number>()

  for (const entry of entries) {
    const { kind, order } = entry
    if (kind !== 'static' && kind !== 'vue') {
      errors.push(`entry order ${order}: unknown kind "${kind}"`)
      continue
    }

    if (!(kind === 'static' ? SAFE_STATIC_PATH : SAFE_VUE_PATH).test(entry.path)) {
      errors.push(`unsafe path: ${entry.path}`)
    }

    if (!isNonEmptyLocalized(entry.title)) {
      errors.push(`missing or empty title for ${entry.path}`)
    }
    if (!isNonEmptyLocalized(entry.description)) {
      errors.push(`missing or empty description for ${entry.path}`)
    }

    if (!Number.isInteger(entry.order) || entry.order < 1) {
      errors.push(`order must be a positive integer for ${entry.path}, got ${entry.order}`)
    } else if (orders.has(entry.order)) {
      errors.push(`duplicate order ${entry.order}`)
    } else {
      orders.add(entry.order)
    }

    if (paths.has(entry.path)) {
      errors.push(`duplicate path: ${entry.path}`)
    } else {
      paths.add(entry.path)
    }

    if (kind === 'vue') {
      if (SAFE_VUE_PATH.test(entry.path) && !vuePageFiles(entry.path).some((file) => fileExists(file))) {
        errors.push(`missing page for ${entry.path}`)
      }
      continue
    }

    const filePath = resolveFile(entry.path)
    if (files.has(filePath)) {
      errors.push(`duplicate public file for paths including ${entry.path}`)
    } else {
      files.add(filePath)
    }

    if (SAFE_STATIC_PATH.test(entry.path) && !fileExists(filePath)) {
      errors.push(`missing file for ${entry.path}: ${filePath}`)
    }
  }

  const htmlFiles = options.publicPageHtmlFiles ?? listPublicPageHtmlFiles()
  for (const fileName of htmlFiles) {
    const expectedPath = `/page/${fileName}`
    if (!paths.has(expectedPath)) {
      errors.push(`no menu entry for public/page/${fileName}`)
    }
  }

  return errors
}

function sampleEntry(overrides: Partial<StudyPageMenuEntry> & Pick<StudyPageMenuEntry, 'path' | 'order'>): StudyPageMenuEntry {
  return {
    kind: 'static',
    title: { en: 'Title', vi: 'Tiêu đề' },
    description: { en: 'Description', vi: 'Mô tả' },
    ...overrides,
  }
}

function vueEntry(path: string, order = 1): StudyPageMenuEntry {
  return { ...sampleEntry({ path: '/page/fixture.html', order }), kind: 'vue', path: path as `/study-pages/${string}` }
}

function vueErrors(path: string, fileExists?: (absolutePath: string) => boolean): string[] {
  return collectStudyPageMenuErrors([vueEntry(path)], { publicPageHtmlFiles: [], fileExists })
}

function localeFde(locale: 'en' | 'vi'): { title: string; subtitle: string } {
  return JSON.parse(readFileSync(join(process.cwd(), `i18n/locales/${locale}.json`), 'utf8')).fde
}

describe('study pages menu', () => {
  it('lists every public/page/*.html file exactly once with safe paths', () => {
    const errors = collectStudyPageMenuErrors(STUDY_PAGE_MENU_ENTRIES)
    expect(errors, errors.join('\n')).toEqual([])
  })

  it('includes the FE interview static page', () => {
    expect(STUDY_PAGE_MENU_ENTRIES.some((e) => e.path === '/page/fe-interview.html')).toBe(true)
  })

  it('redirects the old static page address to the new one', () => {
    const { redirects } = JSON.parse(readFileSync(join(process.cwd(), 'vercel.json'), 'utf8'))
    expect(redirects).toContainEqual({
      source: '/page/:old([a-z]+)-fe-interview.html',
      destination: '/page/fe-interview.html',
      statusCode: 301,
    })
  })

  it('reports a public HTML file with no menu entry', () => {
    const entry = sampleEntry({ path: '/page/fe-interview.html', order: 1 })
    const errors = collectStudyPageMenuErrors([entry], {
      publicPageHtmlFiles: ['fe-interview.html', 'stray-study-page.html'],
      fileExists: () => true,
    })
    expect(errors.some((e) => e.includes('no menu entry for public/page/stray-study-page.html'))).toBe(true)
  })

  it('reports an entry that points at a missing file', () => {
    const entry = sampleEntry({ path: '/page/missing-study-fixture.html', order: 1 })
    const errors = collectStudyPageMenuErrors([entry], {
      publicPageHtmlFiles: ['missing-study-fixture.html'],
      fileExists: () => false,
    })
    expect(errors.some((e) => e.includes('missing file for /page/missing-study-fixture.html'))).toBe(true)
  })

  it('reports duplicate paths', () => {
    const a = sampleEntry({ path: '/page/fe-interview.html', order: 1 })
    const b = sampleEntry({ path: '/page/fe-interview.html', order: 2 })
    const errors = collectStudyPageMenuErrors([a, b], {
      publicPageHtmlFiles: ['fe-interview.html'],
      fileExists: () => true,
    })
    expect(errors.some((e) => e.includes('duplicate path'))).toBe(true)
  })

  it('reports duplicate public files for distinct safe paths', () => {
    const shared = join(PUBLIC_PAGE_DIR, 'shared-target.html')
    const a = sampleEntry({ path: '/page/alpha-study-fixture.html', order: 1 })
    const b = sampleEntry({ path: '/page/beta-study-fixture.html', order: 2 })
    const errors = collectStudyPageMenuErrors([a, b], {
      publicPageHtmlFiles: [],
      fileExists: () => true,
      pathToPublicFile: () => shared,
    })
    expect(errors.some((e) => e.includes('duplicate public file'))).toBe(true)
  })

  it('reports unsafe paths', () => {
    const entry = sampleEntry({ path: '/page/../secrets.html' as StudyPageMenuEntry['path'], order: 1 })
    const errors = collectStudyPageMenuErrors([entry], {
      publicPageHtmlFiles: [],
      fileExists: () => true,
    })
    expect(errors.some((e) => e.startsWith('unsafe path:'))).toBe(true)
  })

  it('lists FDE once, after the static page, with the FDE title and subtitle in both locales', () => {
    const [en, vi] = [localeFde('en'), localeFde('vi')]
    expect(STUDY_PAGE_MENU_ENTRIES.filter((e) => e.kind === 'vue')).toEqual([
      {
        kind: 'vue',
        path: '/study-pages/fde',
        title: { en: en.title, vi: vi.title },
        description: { en: en.subtitle, vi: vi.subtitle },
        order: 2,
      },
    ])
    const inOrder = [...STUDY_PAGE_MENU_ENTRIES].sort((a, b) => a.order - b.order)
    expect(inOrder.map((e) => e.path)).toEqual(['/page/fe-interview.html', '/study-pages/fde'])
  })

  it('rejects a vue entry with no page file, even beside [slug].vue', () => {
    expect(vueErrors('/study-pages/no-such-page')).toEqual(['missing page for /study-pages/no-such-page'])
  })

  it.each(['no-such-page.vue', 'no-such-page/index.vue'])('accepts a vue entry backed by %s', (file) => {
    expect(vueErrors('/study-pages/no-such-page', (path) => path === join(VUE_PAGE_DIR, file))).toEqual([])
  })

  it.each([
    '/study-pages/[slug]',
    '/study-pages/index',
    '/study-pages/',
    '/study-pages/fde/cheat-sheet',
    '/study-pages/fde?tab=1',
    '/study-pages/../index',
    '/fde',
  ])('rejects the vue path %s', (path) => {
    expect(vueErrors(path, () => true)).toEqual([`unsafe path: ${path}`])
  })

  it('rejects an unknown kind', () => {
    const entry = { ...vueEntry('/study-pages/fde'), kind: 'iframe' } as unknown as StudyPageMenuEntry
    const errors = collectStudyPageMenuErrors([entry], { publicPageHtmlFiles: [] })
    expect(errors).toEqual(['entry order 1: unknown kind "iframe"'])
  })

  it('reports a duplicate vue path', () => {
    const errors = collectStudyPageMenuErrors(
      [vueEntry('/study-pages/fde', 1), vueEntry('/study-pages/fde', 2)],
      { publicPageHtmlFiles: [] },
    )
    expect(errors).toEqual(['duplicate path: /study-pages/fde'])
  })
})
