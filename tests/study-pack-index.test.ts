import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const repo = path.resolve(import.meta.dirname, '..')
const script = path.join(repo, 'scripts/validate-study-packs.mjs')
const validShape = readFileSync(path.join(repo, 'tests/fixtures/study-packs/valid-shape/pack.json'), 'utf8')
const L = { en: 'e', vi: 'v' }
const section = (id: string) => ({ id, title: L, priority: 'P0', summary: L, explanation: L, keyPoints: [L], codeExamples: [], commonMistakes: [], selfCheck: [] })
const topic = (id: string) => section(id)
const pack = (slug: string, over: Record<string, unknown> = {}) => ({
  schemaVersion: 1, slug, title: L, description: L, topicTags: [L], addedDate: '2024-01-01', order: 1, status: 'draft',
  sections: [section('sec-one')], knowledgeBaseRefs: [], sharedTopicRefs: [], interviewQuestions: [], questionsToAsk: [], checklist: [], sources: [], ...over,
})
const kbDoc = (slug: string) => ({ slug, sections: [{ blocks: [{ type: 'heading', id: { en: 'part-one', vi: 'phan-mot' } }] }] })
const broken = 'zz-sentinel'
const AA = 'study-packs/aa/pack.json: '
const VS = 'study-packs/valid-shape/pack.json: '

function writeTree(root: string, tree: Record<string, unknown>) {
  for (const [rel, val] of Object.entries(tree)) {
    const file = path.join(root, rel)
    mkdirSync(path.dirname(file), { recursive: true })
    writeFileSync(file, typeof val === 'string' ? val : `${JSON.stringify(val)}\n`, 'utf8')
  }
}

function run(root: string, bin = script) {
  const args = bin === script ? [bin, root] : [bin]
  return spawnSync(process.execPath, args, { encoding: 'utf8' })
}

const listFiles = (d: string, b = d): string[] => readdirSync(d).flatMap((n) => {
  const p = path.join(d, n)
  return statSync(p).isDirectory() ? listFiles(p, b) : [path.relative(b, p)]
})

const P4_TREE: Record<string, unknown> = {
  'knowledge-base/kb-alpha.json': kbDoc('kb-alpha'),
  'knowledge-base/index.json': { docs: [] },
  'study-topics/topic-alpha.json': topic('topic-alpha'),
  'study-packs/aa/pack.json': pack('aa', { order: 2 }),
  'study-packs/bb/pack.json': pack('bb', { order: 2, status: 'published', sections: [section('jd-summary'), section('sec-two')] }),
  'study-packs/cc/pack.json': pack('cc', { order: 1, knowledgeBaseRefs: [{ slug: 'kb-alpha', sectionId: 'part-one' }], sharedTopicRefs: ['topic-alpha'], relatedPages: ['aa'], sources: [{ title: L, url: '/docs/en/kb-alpha#part-one' }] }),
}
const ix = (p: ReturnType<typeof pack>) => ({ slug: p.slug, title: p.title, description: p.description, topicTags: p.topicTags, order: p.order, status: p.status })
const P4_INDEX = [ix(P4_TREE['study-packs/cc/pack.json'] as ReturnType<typeof pack>), ix(P4_TREE['study-packs/aa/pack.json'] as ReturnType<typeof pack>), ix(P4_TREE['study-packs/bb/pack.json'] as ReturnType<typeof pack>)]
describe('study-pack-index', () => {
  it('D1 default content root without argv', () => {
    const tmp = mkdtempSync(path.join(tmpdir(), 'spix-'))
    try {
      const copy = ['scripts/validate-study-packs.mjs', 'scripts/lib/fs-utils.mjs', 'scripts/lib/study-pack-validate.mjs', 'schema/study-pack.schema.json']
      for (const rel of copy) {
        const dest = path.join(tmp, rel)
        mkdirSync(path.dirname(dest), { recursive: true })
        writeFileSync(dest, readFileSync(path.join(repo, rel)))
      }
      writeTree(tmp, { '.data/content/study-packs/aa/pack.json': pack('aa') })
      const r = spawnSync(process.execPath, [path.join(tmp, copy[0]!)], { encoding: 'utf8', cwd: tmpdir() })
      expect(r.status).toBe(0)
      expect(r.stderr).toBe('')
      expect(r.stdout.trim()).toBe('study packs: 1 pack(s), 0 topic(s); index written')
      expect(JSON.parse(readFileSync(path.join(tmp, '.data/content/study-packs/index.json'), 'utf8'))).toStrictEqual([
        { slug: 'aa', title: L, description: L, topicTags: [L], order: 1, status: 'draft' },
      ])
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })

  it.each([
    ['P1', { 'knowledge-base/broken.json': '{ broken' }, [], 'study packs: 0 pack(s), 0 topic(s); index written'],
    ['P2', {}, [], 'study packs: 0 pack(s), 0 topic(s); index written'],
    ['P3', { 'study-packs/.gitkeep': '', 'study-topics/.gitkeep': '', 'study-packs/index.json': [{ slug: 'old' }] }, [], 'study packs: 0 pack(s), 0 topic(s); index written'],
    ['P5', { 'study-packs/aa/pack.json': pack('aa', { relatedPages: ['aa'] }) }, [{ slug: 'aa', title: L, description: L, topicTags: [L], order: 1, status: 'draft' }], 'study packs: 1 pack(s), 0 topic(s); index written'],
  ] as const)('%s', (_id, tree, idx, msg) => {
    const root = mkdtempSync(path.join(tmpdir(), 'spix-'))
    writeTree(root, tree as Record<string, unknown>)
    const r = run(root)
    try {
      expect(r.status).toBe(0)
      expect(r.stderr).toBe('')
      expect(r.stdout.trim()).toBe(msg)
      expect(JSON.parse(readFileSync(path.join(root, 'study-packs/index.json'), 'utf8'))).toStrictEqual(idx)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  it('P4 index and P6 byte-identical files on p4 tree', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'spix-'))
    writeTree(root, P4_TREE)
    const before = new Map(listFiles(root).map((rel) => [rel, readFileSync(path.join(root, rel))]))
    const r = run(root)
    try {
      expect(r.status).toBe(0)
      expect(r.stderr).toBe('')
      expect(r.stdout.trim()).toBe('study packs: 3 pack(s), 1 topic(s); index written')
      expect(JSON.parse(readFileSync(path.join(root, 'study-packs/index.json'), 'utf8'))).toStrictEqual(P4_INDEX)
      expect(listFiles(root).filter((rel) => !before.has(rel))).toEqual(['study-packs/index.json'])
      for (const [rel, bytes] of before) expect(readFileSync(path.join(root, rel))).toEqual(bytes)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  it.each([
    ['F1', { 'study-packs/aa/pack.json': pack('aa', { public: 1 }), 'study-packs/index.json': [] }, [AA + '$.public: unknown field', 'study pack validation failed: 1 error(s)']],
    ['F2', { 'knowledge-base/kb-alpha.json': kbDoc('kb-alpha'), 'study-packs/aa/pack.json': pack('aa', { knowledgeBaseRefs: [{ slug: 'kb-gone', sectionId: 'x' }] }) }, [AA + '$.knowledgeBaseRefs[0].slug: unknown knowledge-base doc', 'study pack validation failed: 1 error(s)']],
    ['F3', { 'study-packs/aa/pack.json': pack('aa', { sharedTopicRefs: ['topic-gone'] }) }, [AA + '$.sharedTopicRefs[0]: unknown shared topic', 'study pack validation failed: 1 error(s)']],
    ['F4', { 'study-topics/topic-alpha.json': { ...topic('topic-alpha'), public: 1 } }, ['study-topics/topic-alpha.json: $.public: unknown field', 'study pack validation failed: 1 error(s)']],
    ['F5', { 'study-packs/aa/pack.json': pack('aa', { knowledgeBaseRefs: [{ slug: 'kb-alpha', sectionId: 'part-one' }], sources: [{ title: L, url: '/docs/en/kb-alpha#part-one' }] }) }, [AA + '$.knowledgeBaseRefs[0].slug: unknown knowledge-base doc', AA + '$.sources[0].url: stale internal link', 'study pack validation failed: 2 error(s)']],
    ['F6', { 'knowledge-base/kb-alpha.json': kbDoc('kb-alpha'), 'study-packs/valid-shape/pack.json': validShape }, [VS + '$.knowledgeBaseRefs[0].sectionId: unknown knowledge-base heading', VS + '$.sharedTopicRefs[0]: unknown shared topic', VS + '$.relatedPages[0]: unknown study page', VS + '$.sources[1].url: stale internal link', 'study pack validation failed: 4 error(s)']],
    ['F7', { 'study-packs/aa/pack.json': pack('bb') }, [AA + '$.slug: does not match the directory name', 'study pack validation failed: 1 error(s)']],
    ['F8', { 'study-packs/aa/pack.json': pack('aa'), 'study-packs/bb/pack.json': pack('aa') }, [AA + '$.slug: duplicate study pack slug', 'study-packs/bb/pack.json: $.slug: duplicate study pack slug', 'study-packs/bb/pack.json: $.slug: does not match the directory name', 'study pack validation failed: 3 error(s)']],
    ['F9', { 'study-topics/topic-beta.json': topic('topic-alpha') }, ['study-topics/topic-beta.json: $.id: does not match the file name', 'study pack validation failed: 1 error(s)']],
    ['F10', { 'study-packs/aa/pack.json': pack('aa'), 'knowledge-base/kb-beta.json': kbDoc('kb-alpha') }, ['knowledge-base/kb-beta.json: $.slug: does not match the file name', 'study pack validation failed: 1 error(s)']],
    ['F11', { 'study-packs/aa/pack.json': pack('aa'), 'study-packs/aa/sections/s.json': {} }, ['study-packs/aa/sections: unexpected entry', 'study pack validation failed: 1 error(s)']],
    ['F12', { 'study-packs/aa/.keep': '' }, ['study-packs/aa: missing pack.json', 'study pack validation failed: 1 error(s)']],
    ['F13', { 'study-packs/aa.json': pack('aa') }, ['study-packs/aa.json: expected a directory', 'study pack validation failed: 1 error(s)']],
    ['F14', { 'study-topics/notes.md': 'x' }, ['study-topics/notes.md: unexpected entry', 'study pack validation failed: 1 error(s)']],
    ['F15a', { 'study-packs/aa/pack.json': broken }, [AA + 'invalid JSON', 'study pack validation failed: 1 error(s)']],
    ['F15b', { 'study-topics/t.json': broken }, ['study-topics/t.json: invalid JSON', 'study pack validation failed: 1 error(s)']],
    ['F15c', { 'study-packs/aa/pack.json': pack('aa'), 'knowledge-base/kb-alpha.json': broken }, ['knowledge-base/kb-alpha.json: invalid JSON', 'study pack validation failed: 1 error(s)']],
    ['F17', { 'study-packs': 'x' }, ['study-packs: expected a directory', 'study pack validation failed: 1 error(s)']],
    ['F18', { 'study-topics': 'x' }, ['study-topics: expected a directory', 'study pack validation failed: 1 error(s)']],
    ['F19', { 'study-packs/aa/pack.json': null, 'study-topics/t.json': null, 'knowledge-base/kb-alpha.json': null }, ['study-topics/t.json: $: expected object', 'study-topics/t.json: $.id: does not match the file name', 'knowledge-base/kb-alpha.json: $.slug: does not match the file name', AA + '$: expected object', AA + '$.slug: does not match the directory name', 'study pack validation failed: 5 error(s)']],
  ] as const)('%s', (_id, tree, lines) => {
    const root = mkdtempSync(path.join(tmpdir(), 'spix-'))
    writeTree(root, tree as Record<string, unknown>)
    const r = run(root)
    try {
      expect(r.status).toBe(1)
      expect(r.stdout).toBe('')
      expect(r.stderr.trimEnd().split('\n')).toEqual(lines)
      expect(() => readFileSync(path.join(root, 'study-packs/index.json'))).toThrow()
      if (_id.startsWith('F15')) {
        expect(r.stdout + r.stderr).not.toContain(broken)
      }
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  it('F16 missing content root', () => {
    const missing = path.join(tmpdir(), 'spix-missing-never')
    expect(existsSync(missing)).toBe(false)
    const r = run(missing)
    expect(r.status).toBe(1)
    expect(r.stdout).toBe('')
    expect(r.stderr.trim()).toBe('study pack validation failed: content directory not found')
    expect(existsSync(missing)).toBe(false)
  })

  const hook = 'node scripts/pull-data.mjs && node scripts/validate-study-packs.mjs'
  it('W1 predev hook', () => {
    const pkg = JSON.parse(readFileSync(path.join(repo, 'package.json'), 'utf8'))
    expect(pkg.scripts.predev).toBe(hook)
  })
  it('W2 prebuild hook', () => {
    const pkg = JSON.parse(readFileSync(path.join(repo, 'package.json'), 'utf8'))
    expect(pkg.scripts.prebuild).toBe(hook)
  })
})