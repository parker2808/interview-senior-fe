import { spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const repo = path.resolve(import.meta.dirname, '..')
const templatePath = path.join(repo, 'docs/study-pack-template.md')
const script = path.join(repo, 'scripts/validate-study-packs.mjs')

function readExamplePack(): Record<string, unknown> {
  const md = readFileSync(templatePath, 'utf8')
  expect((md.match(/^```json\s*$/gm) ?? []).length).toBe(1)
  const bodyStart = md.indexOf('\n', md.indexOf('```json')) + 1
  const end = md.indexOf('\n```', bodyStart)
  return JSON.parse(md.slice(bodyStart, end)) as Record<string, unknown>
}

function assertExampleShapes(pack: Record<string, unknown>) {
  expect(pack.status).toBe('draft')
  expect((pack.topicTags as unknown[]).length).toBeGreaterThan(0)
  const sections = pack.sections as Record<string, unknown>[]
  expect(sections[0]?.id).toBe('jd-summary')
  expect((sections[0]?.keyPoints as unknown[]).length).toBeGreaterThan(0)
  expect(sections.length).toBeGreaterThanOrEqual(2)
  const lesson = sections[1]!
  expect((lesson.keyPoints as unknown[]).length).toBeGreaterThan(0)
  expect((lesson.codeExamples as unknown[]).length).toBeGreaterThan(0)
  const tables = lesson.tables as { headers: unknown[]; rows: unknown[][] }[]
  expect(tables.length).toBeGreaterThan(0)
  expect(tables[0]!.headers.length).toBeGreaterThan(0)
  expect(tables[0]!.rows.length).toBeGreaterThan(0)
  expect((lesson.diagrams as unknown[]).length).toBeGreaterThan(0)
  expect((lesson.commonMistakes as unknown[]).length).toBeGreaterThan(0)
  expect((lesson.selfCheck as unknown[]).length).toBeGreaterThan(0)
  for (const key of ['interviewQuestions', 'questionsToAsk', 'checklist', 'sources'] as const) {
    expect((pack[key] as unknown[]).length).toBeGreaterThan(0)
  }
  expect(pack.knowledgeBaseRefs).toEqual([])
  expect(pack.sharedTopicRefs).toEqual([])
  expect(pack.relatedPages).toEqual([])
}

describe('study-pack-template', () => {
  it('validates the template example as draft and published', () => {
    const pack = readExamplePack()
    assertExampleShapes(pack)
    const root = mkdtempSync(path.join(tmpdir(), 'sptpl-'))
    const file = path.join(root, 'study-packs', pack.slug as string, 'pack.json')
    mkdirSync(path.dirname(file), { recursive: true })
    const run = (body: Record<string, unknown>) => {
      writeFileSync(file, `${JSON.stringify(body)}\n`, 'utf8')
      return spawnSync(process.execPath, [script, root], { encoding: 'utf8' })
    }
    try {
      let r = run(pack)
      expect(r.status).toBe(0)
      expect(r.stdout.trim()).toBe('study packs: 1 pack(s), 0 topic(s); index written')
      r = run({ ...pack, status: 'published' })
      expect(r.status).toBe(0)
      expect(r.stdout).toContain('1 pack(s)')
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
})