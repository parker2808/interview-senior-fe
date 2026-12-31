import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readStudyChecklist, writeStudyChecklist } from '@/modules/study-pages/utils/study-checklist-storage.util'

// All packs, ids and texts are fictional.
const KEY = 'study-checklist:demo-pack'
const IDS = ['read-basics', 'practise-aloud', 'review-notes']
const TEXT = 'Fictional pack line that only a PIN holder may read'
let stored: Map<string, string>
const fake = () => ({
  getItem: (key: string) => stored.get(key) ?? null,
  setItem: (key: string, value: string) => void stored.set(key, value),
  removeItem: (key: string) => void stored.delete(key),
})
const throwing = () => { throw new Error('fictional storage failure') }
const noStorage = () => {
  vi.unstubAllGlobals()
  delete (globalThis as { localStorage?: unknown }).localStorage
}

beforeEach(() => {
  stored = new Map()
  vi.stubGlobal('localStorage', fake())
})
afterEach(noStorage)

describe('study checklist storage', () => {
  it('saves only the ticked item ids, under the pack slug, with the format version', () => {
    expect(writeStudyChecklist('demo-pack', IDS, ['review-notes', 'read-basics'])).toBe(true)
    expect([...stored]).toEqual([[KEY, '{"v":1,"checked":["read-basics","review-notes"]}']])
    stored.set(KEY, '{"v":1,"checked":["review-notes","read-basics"]}') // another order is read in the pack's
    expect(readStudyChecklist('demo-pack', IDS)).toEqual(['read-basics', 'review-notes'])
  })

  it('keeps each pack apart', () => {
    writeStudyChecklist('demo-pack', IDS, ['read-basics'])
    writeStudyChecklist('other-pack', IDS, ['review-notes'])
    expect(readStudyChecklist('demo-pack', IDS)).toEqual(['read-basics'])
    expect(readStudyChecklist('other-pack', IDS)).toEqual(['review-notes'])
  })

  it('removes the entry when nothing is ticked', () => {
    writeStudyChecklist('demo-pack', IDS, ['read-basics'])
    expect(writeStudyChecklist('demo-pack', IDS, [])).toBe(true)
    expect(stored.size).toBe(0)
  })

  it('drops an id the pack no longer has, when reading and at the next save', () => {
    writeStudyChecklist('demo-pack', IDS, IDS)
    const next = ['read-basics', 'new-item']
    expect(readStudyChecklist('demo-pack', next)).toEqual(['read-basics'])
    writeStudyChecklist('demo-pack', next, ['read-basics', 'practise-aloud'])
    expect(stored.get(KEY)).toBe('{"v":1,"checked":["read-basics"]}')
  })

  it.each([
    ['not JSON', '{"v":1,'],
    ['null', 'null'],
    ['a number', '7'],
    ['a string', '"read-basics"'],
    ['a bare list', '["read-basics"]'],
    ['no version', '{"checked":["read-basics"]}'],
    ['another version', '{"v":2,"checked":["read-basics"]}'],
    ['a version that is text', '{"v":"1","checked":["read-basics"]}'],
    ['a version that is true', '{"v":true,"checked":["read-basics"]}'],
    ['a list that is a string', '{"v":1,"checked":"read-basics"}'],
    ['no list', '{"v":1}'],
    ['items that are not ids', '{"v":1,"checked":[7,null,{"id":"read-basics"}]}'],
  ])('reads %s as no progress, leaves it in place and replaces it at the next save', (_, value) => {
    stored.set(KEY, value)
    expect(readStudyChecklist('demo-pack', IDS)).toEqual([])
    expect(stored.get(KEY)).toBe(value)
    writeStudyChecklist('demo-pack', IDS, ['read-basics'])
    expect(stored.get(KEY)).toBe('{"v":1,"checked":["read-basics"]}')
  })

  it('never stores pack text, as a slug, as an id or as a tick', () => {
    expect(writeStudyChecklist(TEXT, IDS, IDS)).toBe(false)
    writeStudyChecklist('demo-pack', [TEXT, 'read-basics'], [TEXT, 'read-basics'])
    writeStudyChecklist('other-pack', IDS, [TEXT, 'read-basics'])
    expect([...stored].flat().join(' ')).not.toContain(TEXT)
    expect(stored.size).toBe(2)
  })

  it('takes no slug or id the schema would refuse, nor one that is not a string', () => {
    const odd = { toString: () => 'read-basics', secret: TEXT } as unknown as string
    writeStudyChecklist('demo-pack', [odd], [odd])
    expect([writeStudyChecklist(odd, IDS, IDS), stored.size]).toEqual([false, 0])
    stored.set('study-checklist:Demo Pack', '{"v":1,"checked":["read-basics"]}')
    stored.set(KEY, '{"v":1,"checked":["Read Basics"]}')
    expect([readStudyChecklist('Demo Pack', IDS), readStudyChecklist('demo-pack', ['Read Basics'])]).toEqual([[], []])
  })

  it('accepts the same slugs as the schema', () => {
    const schema = JSON.parse(readFileSync('schema/study-pack.schema.json', 'utf8'))
    const rule = new RegExp(schema.$defs.slug.pattern, 'u')
    for (const slug of ['a', 'a-1', '1a-b-c', '', '-a', 'a-', 'a--b', 'A', 'a_b', 'a b', 'á', 'a.b', 'a/b', 'a\n']) {
      expect([slug, writeStudyChecklist(slug, IDS, IDS)]).toEqual([slug, rule.test(slug)])
    }
  })

  it('has no progress and does not throw without localStorage', () => {
    noStorage()
    expect(readStudyChecklist('demo-pack', IDS)).toEqual([])
    expect(writeStudyChecklist('demo-pack', IDS, IDS)).toBe(false)
  })

  it('does not throw when the browser blocks the storage itself', () => {
    vi.unstubAllGlobals()
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: throwing })
    expect(readStudyChecklist('demo-pack', IDS)).toEqual([])
    expect(writeStudyChecklist('demo-pack', IDS, IDS)).toBe(false)
  })

  it('says it did not save when the quota is full or removing fails, and keeps the old value', () => {
    stored.set(KEY, '{"v":1,"checked":["read-basics"]}')
    vi.stubGlobal('localStorage', { ...fake(), setItem: throwing, removeItem: throwing })
    expect(writeStudyChecklist('demo-pack', IDS, IDS)).toBe(false)
    expect(writeStudyChecklist('demo-pack', IDS, [])).toBe(false)
    expect(readStudyChecklist('demo-pack', IDS)).toEqual(['read-basics'])
  })
})
