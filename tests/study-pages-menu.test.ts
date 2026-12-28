import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { STUDY_PAGE_MENU_ENTRIES } from '@/modules/study-pages/constants/study-pages.constant'
import type { StudyPageMenuEntry } from '@/modules/study-pages/types/entities/study-page.type'

const PUBLIC_PAGE_DIR = join(process.cwd(), 'public/page')

/** Public URL paths for static study pages: `/page/<slug>.html` only. */
const SAFE_STATIC_PATH = /^\/page\/[a-z0-9]+(?:-[a-z0-9]+)*\.html$/

function isNonEmptyLocalized(value: StudyPageMenuEntry['title']): boolean {
  return Boolean(value.en?.trim() && value.vi?.trim())
}

function pathToPublicFile(path: string): string {
  if (!path.startsWith('/page/')) {
    return join(PUBLIC_PAGE_DIR, '__invalid__')
  }
  const fileName = path.slice('/page/'.length)
  return join(PUBLIC_PAGE_DIR, fileName)
}

function listPublicPageHtmlFiles(): string[] {
  if (!existsSync(PUBLIC_PAGE_DIR)) {
    return []
  }
  return readdirSync(PUBLIC_PAGE_DIR)
    .filter((name) => name.endsWith('.html'))
    .sort()
}

function collectStudyPageMenuErrors(entries: readonly StudyPageMenuEntry[]): string[] {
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

    const filePath = pathToPublicFile(entry.path)
    if (files.has(filePath)) {
      errors.push(`duplicate public file for paths including ${entry.path}`)
    } else {
      files.add(filePath)
    }

    if (SAFE_STATIC_PATH.test(entry.path) && !existsSync(filePath)) {
      errors.push(`missing file for ${entry.path}: ${filePath}`)
    }
  }

  const htmlFiles = listPublicPageHtmlFiles()
  for (const fileName of htmlFiles) {
    const expectedPath = `/page/${fileName}`
    if (!paths.has(expectedPath)) {
      errors.push(`no menu entry for public/page/${fileName}`)
    }
  }

  return errors
}

describe('study pages static menu', () => {
  it('lists every public/page/*.html file exactly once with safe paths', () => {
    const errors = collectStudyPageMenuErrors(STUDY_PAGE_MENU_ENTRIES)
    expect(errors, errors.join('\n')).toEqual([])
  })

  it('includes the Fiducian static page', () => {
    expect(STUDY_PAGE_MENU_ENTRIES.some((e) => e.path === '/page/fiducian-fe-interview.html')).toBe(true)
  })
})