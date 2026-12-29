import { existsSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { writeJson } from './lib/fs-utils.mjs'
import { validateStudyPack, validateStudyTopic, findStaleKnowledgeBaseRefs, findStudyPackSetErrors } from './lib/study-pack-validate.mjs'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const root = process.argv[2] ? path.resolve(process.argv[2]) : path.join(repoRoot, '.data/content')
const errors = []

function dir(p) { return existsSync(p) && statSync(p).isDirectory() }
function names(d) { return existsSync(d) ? readdirSync(d).sort() : [] }
function rel(p) { return path.relative(root, p).split(path.sep).join('/') }

function parseJson(file, tag) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch (e) {
    if (!(e instanceof SyntaxError)) throw e
    errors.push(`${tag}: invalid JSON`)
    return undefined
  }
}

if (!dir(root)) {
  console.error('study pack validation failed: content directory not found')
  process.exitCode = 1
} else {
  const topics = []
  const packRows = []
  const docs = []
  let packDirs = 0
  const sp = path.join(root, 'study-packs')
  const st = path.join(root, 'study-topics')
  if (existsSync(st) && !dir(st)) errors.push('study-topics: expected a directory')
  else if (dir(st)) {
    for (const name of names(st)) {
      if (name.startsWith('.')) continue
      const file = path.join(st, name)
      const tag = rel(file)
      if (!statSync(file).isFile() || !name.endsWith('.json')) {
        errors.push(`${tag}: unexpected entry`)
        continue
      }
      const topic = parseJson(file, tag)
      if (topic === undefined) continue
      for (const e of validateStudyTopic(topic)) errors.push(`${tag}: ${e}`)
      if (topic?.id !== name.slice(0, -5)) errors.push(`${tag}: $.id: does not match the file name`)
      topics.push(topic)
    }
  }
  if (existsSync(sp) && !dir(sp)) errors.push('study-packs: expected a directory')
  else if (dir(sp)) {
    const ix = path.join(sp, 'index.json')
    if (existsSync(ix)) rmSync(ix, { force: true })
    for (const name of names(sp)) {
      if (name.startsWith('.')) continue
      const pd = path.join(sp, name)
      const pre = `study-packs/${name}`
      if (!statSync(pd).isDirectory()) {
        errors.push(`${pre}: expected a directory`)
        continue
      }
      packDirs += 1
      let ok = false
      for (const ent of names(pd)) {
        if (ent.startsWith('.')) continue
        if (ent === 'pack.json') ok = true
        else errors.push(`${pre}/${ent}: unexpected entry`)
      }
      if (!ok) errors.push(`${pre}: missing pack.json`)
      else {
        const pack = parseJson(path.join(pd, 'pack.json'), `${pre}/pack.json`)
        if (pack !== undefined) packRows.push({ name, pack })
      }
    }
  }
  if (packDirs) {
    const kb = path.join(root, 'knowledge-base')
    if (dir(kb)) {
      for (const name of names(kb)) {
        if (name.startsWith('.') || name === 'index.json' || !name.endsWith('.json')) continue
        const file = path.join(kb, name)
        if (!statSync(file).isFile()) continue
        const tag = rel(file)
        const doc = parseJson(file, tag)
        if (doc === undefined) continue
        if (doc?.slug !== name.slice(0, -5)) errors.push(`${tag}: $.slug: does not match the file name`)
        docs.push(doc)
      }
    }
  }
  const packs = packRows.map((r) => r.pack)
  const ctx = { packs, topics, docs }
  for (const { name, pack } of packRows) {
    const p = `study-packs/${name}/pack.json: `
    for (const e of validateStudyPack(pack)) errors.push(p + e)
    for (const e of findStaleKnowledgeBaseRefs(pack, docs)) errors.push(p + e)
    for (const e of findStudyPackSetErrors(pack, ctx)) errors.push(p + e)
    if (pack?.slug !== name) errors.push(p + '$.slug: does not match the directory name')
  }
  if (errors.length) {
    for (const e of errors) console.error(e)
    console.error(`study pack validation failed: ${errors.length} error(s)`)
    process.exitCode = 1
  } else {
    const index = [...packRows].sort((a, b) => {
      const d = (a.pack.order ?? 0) - (b.pack.order ?? 0)
      return d || a.name.localeCompare(b.name)
    }).map(({ pack }) => ({ slug: pack.slug, title: pack.title, description: pack.description, topicTags: pack.topicTags, order: pack.order, status: pack.status }))
    writeJson(path.join(sp, 'index.json'), index)
    console.log(`study packs: ${packs.length} pack(s), ${topics.length} topic(s); index written`)
  }
}