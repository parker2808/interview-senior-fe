import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = join(process.cwd(), 'src')
const CORE_FOLDERS = ['components', 'utils', 'types']
const STUDY_CORE_ROOT = join(SRC, 'modules/study-pages')

const IMPORT_SPEC_RE =
  /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"`])([^'"`]+)\1/g
const ADAPTER_MODULE_RE = /(^|\/)modules\/(fde|jd|interview-qa)(\/|$)/
const FETCH_RE = /\$fetch\b|\buseFetch\b|\buseAsyncData\b/
const ADAPTER_LOCALE_RE = /['"`](fde|jd)\./

const TYPE_FILE = 'modules/study-pages/types/entities/study-view.type.ts'

function listCoreFiles(): string[] {
  const absolutePaths: string[] = []
  for (const folder of CORE_FOLDERS) {
    const root = join(STUDY_CORE_ROOT, folder)
    if (!existsSync(root)) continue
    collectFiles(root, absolutePaths)
  }
  return absolutePaths.map((abs) =>
    relative(SRC, abs).split(/[/\\]/).join('/'),
  )
}

function collectFiles(dir: string, out: string[]) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) collectFiles(path, out)
    else out.push(path)
  }
}

function readCoreFile(relFromSrc: string): string {
  return readFileSync(join(SRC, relFromSrc), 'utf8')
}

function moduleSpecifiersInFile(relFromSrc: string): string[] {
  const source = readCoreFile(relFromSrc)
  const fileDir = dirname(join(SRC, relFromSrc))
  const specifiers: string[] = []
  for (const match of source.matchAll(IMPORT_SPEC_RE)) {
    const raw = match[2]!
    if (raw.startsWith('.')) {
      const resolved = resolve(fileDir, raw)
      specifiers.push(relative(SRC, resolved).split(/[/\\]/).join('/'))
    } else {
      specifiers.push(raw)
    }
  }
  return specifiers
}

describe('study-pages core boundary', () => {
  const coreFiles = listCoreFiles()

  it('scans the core', () => {
    expect(coreFiles.length).toBeGreaterThan(0)
    expect(coreFiles).toContain('modules/study-pages/utils/study-markdown.util.ts')
    expect(coreFiles).toContain(TYPE_FILE)
  })

  it('no fetch helpers in core sources', () => {
    const offenders: string[] = []
    for (const rel of coreFiles) {
      if (FETCH_RE.test(readCoreFile(rel))) offenders.push(rel)
    }
    expect(offenders).toEqual([])
  })

  it('no adapter module imports in core sources', () => {
    const offenders: string[] = []
    for (const rel of coreFiles) {
      for (const spec of moduleSpecifiersInFile(rel)) {
        if (ADAPTER_MODULE_RE.test(spec)) {
          offenders.push(rel)
          break
        }
      }
    }
    expect(offenders).toEqual([])
  })

  it('no adapter locale keys in core sources', () => {
    const offenders: string[] = []
    for (const rel of coreFiles) {
      if (ADAPTER_LOCALE_RE.test(readCoreFile(rel))) offenders.push(rel)
    }
    expect(offenders).toEqual([])
  })

  it('study-view.type.ts matches the closed type shapes', () => {
    const source = readCoreFile(TYPE_FILE)
    expect(source).toContain(
      "import type { LocaleCode, Localized } from '@/modules/content/types'",
    )
    expect(source).toContain("export type StudyTextFormat = 'plain' | 'markdown'")
    expect(source).toContain(`export type StudyJdSummaryModel = {
  role?: Localized
  requirements: Localized[]
  purpose: Localized
}`)
    expect(source).toContain(`export type StudyQaItem = {
  id: string
  question: Localized
  shortAnswer: Localized
  keyPoints: Localized[]
  detail: Localized
}`)
    expect(source).toContain(`export type StudySnippet = {
  text: string
  term: string
  prefix?: string
}`)
  })
})