import schema from '../../schema/study-pack.schema.json' with { type: 'json' }

const KW = new Set(['$schema', '$defs', 'title', 'type', 'additionalProperties', 'required', 'properties', 'items', '$ref', 'const', 'enum', 'pattern', 'minLength'])
const TYPES = new Set(['object', 'array', 'string', 'integer'])
const UNSAFE_URL = /[\s\x5C\x00-\x1F\x7F]/
const RESERVED_STUDY_PACK_SLUGS = ['fde']

export function assertSupportedSchema(node) {
  if (node === null || typeof node !== 'object' || Array.isArray(node)) throw new Error('unsupported schema node')
  for (const k of Object.keys(node)) if (!KW.has(k)) throw new Error(`unsupported schema keyword: ${k}`)
  if (node.type !== undefined && !TYPES.has(node.type)) throw new Error(`unsupported schema type: ${node.type}`)
  if (node.type === 'object') {
    if (node.additionalProperties !== false) throw new Error('unsupported schema object without additionalProperties false')
  } else if (node.additionalProperties !== undefined) {
    throw new Error('unsupported schema additionalProperties on non-object')
  }
  if (!(node.$ref ?? node.const ?? node.enum ?? node.type)) throw new Error('unsupported schema node without type, $ref, const, or enum')
  if (node.$ref !== undefined && Object.keys(node).length !== 1) throw new Error('unsupported schema $ref with other keys')
  if (node.$defs) for (const v of Object.values(node.$defs)) assertSupportedSchema(v)
  if (node.properties) for (const v of Object.values(node.properties)) assertSupportedSchema(v)
  if (Object.hasOwn(node, 'items')) assertSupportedSchema(node.items)
}

function isSafeSourceUrl(url) {
  if (UNSAFE_URL.test(url)) return false
  if (url.startsWith('https://')) {
    if (!URL.canParse(url)) return false
    const u = new URL(url)
    return u.username === '' && u.password === ''
  }
  if (url.startsWith('/docs/')) return new URL(url, 'https://x.invalid').pathname.startsWith('/docs/')
  return false
}

function validateNode(node, value, path, out) {
  if (node.$ref) return validateNode(schema.$defs[node.$ref.slice(8)], value, path, out)
  if (node.const !== undefined) return void (value !== node.const && out.push(`${path}: invalid value`))
  if (node.enum) return void (!node.enum.includes(value) && out.push(`${path}: invalid value`))
  if (node.type === 'object') {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) return void out.push(`${path}: expected object`)
    const props = node.properties ?? {}
    for (const key of Object.keys(value)) if (!Object.hasOwn(props, key)) out.push(`${path}.${key}: unknown field`)
    for (const name of node.required ?? []) if (!Object.hasOwn(value, name)) out.push(`${path}.${name}: missing required field`)
    for (const name of Object.keys(value)) if (Object.hasOwn(props, name)) validateNode(props[name], value[name], `${path}.${name}`, out)
    return
  }
  if (node.type === 'array') {
    if (!Array.isArray(value)) return void out.push(`${path}: expected array`)
    value.forEach((item, i) => validateNode(node.items, item, `${path}[${i}]`, out))
    return
  }
  if (node.type === 'string') {
    if (typeof value !== 'string') return void out.push(`${path}: expected string`)
    if (node.minLength !== undefined && value.trim().length < node.minLength) return void out.push(`${path}: empty string`)
    if (node.pattern !== undefined && !new RegExp(node.pattern, 'u').test(value)) out.push(`${path}: invalid value`)
    return
  }
  if (node.type === 'integer' && !Number.isInteger(value)) out.push(`${path}: expected integer`)
}

export function validateStudyPack(pack) {
  const out = []
  validateNode(schema, pack, '$', out)
  if (pack !== null && typeof pack === 'object' && !Array.isArray(pack) && Array.isArray(pack.sources)) {
    pack.sources.forEach((item, i) => {
      const url = item?.url
      if (typeof url === 'string' && url.trim() !== '' && !isSafeSourceUrl(url)) out.push(`$.sources[${i}].url: unsafe link`)
    })
  }
  if (RESERVED_STUDY_PACK_SLUGS.includes(pack?.slug)) out.push('$.slug: reserved study pack slug')
  if (pack?.status === 'published' && Array.isArray(pack.sections)) {
    if (pack.sections[0]?.id !== 'jd-summary') out.push('$.sections: published pack needs jd-summary as the first section')
    else if (Array.isArray(pack.sections[0].keyPoints) && pack.sections[0].keyPoints.length === 0) out.push('$.sections[0].keyPoints: published pack needs a key point')
  }
  if (pack?.status === 'published' && Array.isArray(pack.sections)) {
    let hasLearning = false
    for (const section of pack.sections) {
      const id = section?.id
      if (typeof id === 'string' && id !== 'jd-summary') { hasLearning = true; break }
    }
    if (!hasLearning && Array.isArray(pack.sharedTopicRefs)) for (const ref of pack.sharedTopicRefs) if (typeof ref === 'string') { hasLearning = true; break }
    if (!hasLearning && Array.isArray(pack.knowledgeBaseRefs)) for (const item of pack.knowledgeBaseRefs) if (item !== null && typeof item === 'object' && !Array.isArray(item)) { hasLearning = true; break }
    if (!hasLearning) out.push('$.sections: published pack needs learning content beyond jd-summary')
  }
  const sectionTopicIds = new Set()
  if (Array.isArray(pack?.sections)) for (let i = 0; i < pack.sections.length; i++) {
    const id = pack.sections[i]?.id
    if (typeof id === 'string' && (sectionTopicIds.has(id) ? out.push(`$.sections[${i}].id: duplicate id`) : sectionTopicIds.add(id)));
  }
  if (Array.isArray(pack?.sharedTopicRefs)) for (let i = 0; i < pack.sharedTopicRefs.length; i++) {
    const ref = pack.sharedTopicRefs[i]
    if (typeof ref === 'string' && (sectionTopicIds.has(ref) ? out.push(`$.sharedTopicRefs[${i}]: duplicate id`) : sectionTopicIds.add(ref)));
  }
  const checklistIds = new Set()
  if (Array.isArray(pack?.checklist)) for (let i = 0; i < pack.checklist.length; i++) {
    const id = pack.checklist[i]?.id
    if (typeof id === 'string' && (checklistIds.has(id) ? out.push(`$.checklist[${i}].id: duplicate id`) : checklistIds.add(id)));
  }
  return out
}

export function findStaleKnowledgeBaseRefs(pack, docs) {
  const lookup = new Map()
  if (Array.isArray(docs)) for (const doc of docs) {
    if (typeof doc?.slug !== 'string') continue
    if (!lookup.has(doc.slug)) lookup.set(doc.slug, new Set())
    const ids = lookup.get(doc.slug)
    if (Array.isArray(doc.sections)) for (const section of doc.sections) {
      if (!Array.isArray(section?.blocks)) continue
      for (const block of section.blocks) {
        if (block?.type === 'heading' && typeof block.id?.en === 'string') ids.add(block.id.en)
      }
    }
  }
  const refs = pack?.knowledgeBaseRefs
  if (!Array.isArray(refs)) return []
  const out = []
  for (let i = 0; i < refs.length; i++) {
    const item = refs[i]
    if (typeof item?.slug !== 'string') continue
    if (!lookup.has(item.slug)) { out.push(`$.knowledgeBaseRefs[${i}].slug: unknown knowledge-base doc`); continue }
    if (typeof item.sectionId !== 'string') continue
    if (!lookup.get(item.slug).has(item.sectionId)) out.push(`$.knowledgeBaseRefs[${i}].sectionId: unknown knowledge-base heading`)
  }
  return out
}

assertSupportedSchema(schema)
