import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

type N = { additionalProperties?: boolean; required?: string[]; properties?: Record<string, unknown>; enum?: string[]; $ref?: string; items?: N }
type S = N & { $defs?: Record<string, N> }

const schema: S = JSON.parse(readFileSync(join(process.cwd(), 'schema/study-pack.schema.json'), 'utf8'))
const s = (xs: string[]) => [...xs].sort()
const E: Record<string, { p: string[]; r: string[] }> = {
  root: { p: ['addedDate', 'checklist', 'description', 'interviewQuestions', 'knowledgeBaseRefs', 'order', 'questionsToAsk', 'relatedPages', 'schemaVersion', 'sections', 'sharedTopicRefs', 'slug', 'sources', 'status', 'title', 'topicTags'], r: ['addedDate', 'checklist', 'description', 'interviewQuestions', 'knowledgeBaseRefs', 'order', 'questionsToAsk', 'schemaVersion', 'sections', 'sharedTopicRefs', 'slug', 'sources', 'status', 'title', 'topicTags'] },
  localized: { p: ['en', 'vi'], r: ['en', 'vi'] },
  section: { p: ['codeExamples', 'commonMistakes', 'diagrams', 'explanation', 'id', 'keyPoints', 'priority', 'selfCheck', 'summary', 'tables', 'title'], r: ['codeExamples', 'commonMistakes', 'explanation', 'id', 'keyPoints', 'priority', 'selfCheck', 'summary', 'title'] },
  codeExample: { p: ['code', 'lang'], r: ['code', 'lang'] },
  table: { p: ['headers', 'rows'], r: ['headers', 'rows'] },
  selfCheckItem: { p: ['answer', 'question'], r: ['answer', 'question'] },
  knowledgeBaseRef: { p: ['sectionId', 'slug', 'summary'], r: ['sectionId', 'slug'] },
  interviewQuestion: { p: ['detailedAnswer', 'question', 'shortAnswer'], r: ['detailedAnswer', 'question', 'shortAnswer'] },
  checklistItem: { p: ['id', 'text'], r: ['id', 'text'] },
  source: { p: ['title', 'url'], r: ['title', 'url'] },
}
const DEFS = ['checklistItem', 'codeExample', 'interviewQuestion', 'knowledgeBaseRef', 'localized', 'localizedList', 'section', 'selfCheckItem', 'slug', 'source', 'table']

function walk(node: unknown, fn: (n: N) => void): void {
  if (node === null || typeof node !== 'object') return
  const n = node as N
  fn(n)
  for (const v of Object.values(n as Record<string, unknown>)) {
    if (Array.isArray(v)) v.forEach((x) => walk(x, fn))
    else walk(v, fn)
  }
}

describe('study-pack.schema.json', () => {
  it('closes fields on listed nodes and $defs', () => {
    const defs = schema.$defs ?? {}
    expect(s(Object.keys(defs))).toEqual(s(DEFS))
    const nodes: Record<string, N> = { root: schema, ...defs }
    for (const [name, spec] of Object.entries(E)) {
      const n = nodes[name]
      expect(s(Object.keys(n.properties ?? {})), name).toEqual(s(spec.p))
      expect(s(n.required ?? []), name).toEqual(s(spec.r))
      expect(n.additionalProperties, name).toBe(false)
    }
    walk(schema, (n) => { if (n.properties) expect(n.additionalProperties).toBe(false) })
    const refKeys = new Set<string>()
    walk(schema, (n) => { if (n.$ref) refKeys.add(n.$ref.replace('#/$defs/', '')) })
    for (const k of refKeys) expect(defs[k], `missing $defs.${k}`).toBeDefined()
    expect(schema.properties?.status).toMatchObject({ enum: ['draft', 'published'] })
    expect(defs.section?.properties?.priority).toMatchObject({ enum: ['P0', 'P1', 'P2'] })
  })

  it('study-pack.type.ts field names match schema nodes', () => {
    const defs = schema.$defs ?? {}
    const source = readFileSync(join(process.cwd(), 'src/modules/study-pages/types/entities/study-pack.type.ts'), 'utf8')
    const propRe = /^ {2}(\w+)(\??): [^;,{}]+$/
    const typeNodes: Record<string, N> = {
      StudyPack: schema,
      StudySection: defs.section!,
      CodeExample: defs.codeExample!,
      Table: defs.table!,
      SelfCheckItem: defs.selfCheckItem!,
      KnowledgeBaseRef: defs.knowledgeBaseRef!,
      InterviewQuestion: defs.interviewQuestion!,
      ChecklistItem: defs.checklistItem!,
      Source: defs.source!,
    }
    for (const [typeName, node] of Object.entries(typeNodes)) {
      const re = new RegExp(`^(?:export )?type ${typeName} = \\{\\n([\\s\\S]*?)\\n\\}$`, 'm')
      const block = source.match(re)?.[1]
      expect(block, typeName).toBeTruthy()
      const typeKeys: string[] = []
      for (const line of block!.split('\n')) {
        expect(line, `${typeName}:${line}`).toMatch(propRe)
        const m = line.match(propRe)!
        typeKeys.push(m[1]! + (m[2] ?? ''))
      }
      const req = new Set(node.required ?? [])
      const schemaKeys = s(Object.keys(node.properties ?? {}).map((k) => k + (req.has(k) ? '' : '?')))
      expect(s(typeKeys), typeName).toEqual(schemaKeys)
    }
    const indexLine = "export type StudyPackIndex = Array<Pick<StudyPack, 'slug' | 'title' | 'description' | 'topicTags' | 'order' | 'status'>>"
    expect(source.split('\n')).toContain(indexLine)
    expect(source).toContain('export type StudyPack = {')
    expect(source).toContain('export type StudySection = {')
  })
})