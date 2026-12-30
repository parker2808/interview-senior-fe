import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { STUDY_PAGE_MENU_ENTRIES } from '@/modules/study-pages/constants/study-pages.constant'
import type { StudyPageMenuEntry } from '@/modules/study-pages/types/entities/study-page.type'

const PUBLIC_PAGE_DIR = join(process.cwd(), 'public/page')

/** Public URL paths for static study pages: `/page/<slug>.html` only. */
const SAFE_STATIC_PATH = /^\/page\/[a-z0-9]+(?:-[a-z0-9]+)*\.html$/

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
    if (entry.kind !== 'static') {
      errors.push(`entry order ${entry.order}: kind must be "static"`)
      continue
    }

    if (!SAFE_STATIC_PATH.test(entry.path)) {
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

describe('study pages static menu', () => {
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
})
