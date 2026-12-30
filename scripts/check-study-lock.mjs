#!/usr/bin/env node
/**
 * Builds the app with fictional canary study packs and fails if pack text reaches the public files.
 * Usage: node scripts/check-study-lock.mjs [--content <dir>]   (--root <dir> is for the test)
 * The build runs in a temporary copy of the repo, so this checkout's content and output stay as they are.
 */
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const self = fileURLToPath(import.meta.url)
const PUB = 'zz-lock-canary'
const DRAFT = 'zz-lock-canary-draft'
const MIN = 16 // shorter pack texts are too common to tell apart from public text
const MARK = /^\s*(?:(?:[-+]|\d+[.)])\s+|>\s*)+/ // list and quote marks do not reach the page
const ENTITY = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

const read = (file) => readFileSync(file, 'utf8')
const json = (file) => JSON.parse(read(file))
const walk = (dir) => !existsSync(dir) ? [] : readdirSync(dir, { recursive: true }).map(String)
  .filter((file) => statSync(path.join(dir, file)).isFile()).sort()

/** One spelling for a text, however a build or a page wrote it. */
function plain(text) {
  return text
    .replace(/\\u([0-9a-fA-F]{4})|\\x([0-9a-fA-F]{2})/g, (_, u, x) => String.fromCharCode(parseInt(u ?? x, 16)))
    .replace(/&#(x?)([0-9a-fA-F]{1,5});/g, (_, x, code) => String.fromCodePoint(parseInt(code, x ? 16 : 10)))
    .replace(/&(amp|lt|gt|quot|apos);/g, (_, name) => ENTITY[name])
    .replace(/\\[nrt]/g, ' ').replace(/\\(.)/g, '$1')
    .replace(/\s+/g, ' ').normalize('NFC').toLowerCase()
}

/** A copy of the content with the canary packs. Missing public files are filled in, none is replaced. */
function writeTree(content, tree, fixture) {
  const hidden = (from) => path.relative(content, from).split(path.sep).some((part) => part.startsWith('.'))
  if (existsSync(content)) cpSync(content, tree, { recursive: true, dereference: true, filter: (from) => !hidden(from) })
  const put = (file, data) => {
    mkdirSync(path.dirname(path.join(tree, file)), { recursive: true })
    writeFileSync(path.join(tree, file), JSON.stringify(data))
  }
  const none = { en: 'none', vi: 'none' }
  const day = { day: 1, week: 1, title: none, goal: none, studyLinks: [], questionLinks: [], handsOn: [], checklist: [] }
  const base = {
    'knowledge-base/index.json': { categories: [], docs: [] },
    'plan/index.json': { days: [], resources: [] },
    'plan/days/day-01.json': { ...day, algorithm: { resourceId: 'none', label: none } },
    'qna/categories.json': { categories: [] },
    'qna/questions.json': { questions: [] },
  }
  for (const [file, data] of Object.entries(base)) if (!existsSync(path.join(tree, file))) put(file, data)
  const text = read(fixture)
  const draft = JSON.parse(text.replaceAll('zqleak-pub', 'zqleak-draft').replaceAll('zqopen', 'zqleak-draft'))
  put(`study-packs/${PUB}/pack.json`, JSON.parse(text))
  put(`study-packs/${DRAFT}/pack.json`, { ...draft, slug: DRAFT, status: 'draft' })
  const topic = JSON.parse(text.replaceAll('zqleak-pub', 'zqleak-topic')).sections[1]
  put('study-topics/zz-lock-topic.json', { ...topic, id: 'zz-lock-topic' })
}

/** Every pack and topic text that must stay behind the PIN. */
function secretsIn(tree, locales) {
  const packs = readdirSync(path.join(tree, 'study-packs'), { withFileTypes: true }).filter((entry) => entry.isDirectory())
    .map((entry) => json(path.join(tree, 'study-packs', entry.name, 'pack.json')))
  const topics = walk(path.join(tree, 'study-topics')).filter((file) => file.endsWith('.json'))
    .map((file) => json(path.join(tree, 'study-topics', file)))
  const published = packs.filter((pack) => pack.status === 'published')
  // Text that is public anyway: other content, the app's own labels and the menu fields of published packs.
  const shown = plain([
    ...walk(tree).filter((file) => !/^(study-packs|study-topics|qna)\//.test(file)).map((file) => read(path.join(tree, file))),
    ...walk(locales).map((file) => read(path.join(locales, file))),
    ...published.map((pack) => JSON.stringify([pack.title, pack.description, pack.topicTags])),
  ].join('\n'))
  const list = [[PUB, 'pub'], [DRAFT, 'draft'], ['topic:zz-lock-topic', 'topic']]
    .map(([owner, name]) => ({ owner, at: `canary ${name}`, text: `zqleak-${name}` }))
  const add = (owner, value, at) => {
    if (value && typeof value === 'object') {
      for (const [key, child] of Object.entries(value)) add(owner, child, `${at}.${key}`)
    } else if (typeof value === 'string') {
      for (const part of value.split(/[\\\n\r*_`#|~[\]()]+/)) { // Markdown marks do not reach the page
        const text = plain(part.replace(MARK, '')).trim()
        // A real text without a space is a name or an address, which code holds too.
        if (text.length >= MIN && text.includes(' ') && !shown.includes(text)) list.push({ owner, at, text })
      }
    }
  }
  for (const pack of packs) add(pack.slug, pack, `study-packs/${pack.slug} $`)
  for (const topic of topics) add(`topic:${topic.id}`, topic, `study-topics/${topic.id} $`)
  return { list, packs: packs.length }
}

function build(root, work, tree) {
  const skip = /^(node_modules|\.git|\.nuxt|\.output|\.vercel|\.data|\.env(\..*)?)$/
  cpSync(root, work, { recursive: true, filter: (from) => !skip.test(path.relative(root, from)) })
  symlinkSync(path.join(root, 'node_modules'), path.join(work, 'node_modules'), 'dir')
  const env = { ...process.env, CONTENT_LOCAL_PATH: tree }
  if (spawnSync('npm', ['run', 'build'], { cwd: work, env, stdio: 'inherit' }).status !== 0) throw new Error('the build failed')
}

async function main(args) {
  const temp = realpathSync(mkdtempSync(path.join(tmpdir(), 'study-lock-')))
  const problems = new Set()
  try {
    const given = {}
    for (let i = 0; i < args.length; i += 2) {
      if (!['--root', '--content'].includes(args[i]) || !args[i + 1]) throw new Error(`unknown argument ${args[i]}`)
      given[args[i].slice(2)] = path.resolve(args[i + 1])
    }
    if (given.content && !existsSync(given.content)) throw new Error('the content folder does not exist')
    const root = given.root ?? path.join(path.dirname(self), '..')
    const tree = path.join(temp, 'content')
    const work = path.join(temp, 'app')
    writeTree(given.content ?? path.join(root, '.data/content'), tree, path.join(root, 'tests/fixtures/study-packs/leak/pack.json'))
    build(root, work, tree)

    const { list, packs } = secretsIn(tree, path.join(root, 'i18n/locales'))
    const scan = (where, raw) => {
      const hay = plain(raw)
      const leak = list.find((secret) => hay.includes(secret.text))
      if (leak) problems.add(`${where} holds pack text (${leak.at})`)
    }

    const output = path.join(work, '.vercel/output')
    const files = walk(path.join(output, 'static'))
    if (!files.some((file) => /^_nuxt\/.+\.js$/.test(file))) problems.add('no client bundle under static/_nuxt to check')
    for (const file of files) {
      if (!file.startsWith('_nuxt/') && /(^|\/)study-(pages|packs|topics)(\/|\.)/.test(file)) {
        problems.add(`static/${file}: a study page was prerendered or study data was copied to public files`)
      }
      if (/\.(gz|br|zip)$/.test(file)) problems.add(`static/${file}: a compressed public file cannot be checked`)
      scan(`static/${file}`, read(path.join(output, 'static', file)))
    }
    const functions = readdirSync(path.join(output, 'functions')).join(', ')
    if (functions !== '__fallback.func') problems.add(`expected one server function (no prerender or ISR), found: ${functions}`)

    for (const dir of ['pages/study-pages', 'src/modules/study-pages']) {
      for (const file of walk(path.join(root, dir))) {
        if (/localStorage|sessionStorage|indexedDB|document\.cookie|caches\.open/.test(read(path.join(root, dir, file)))) {
          problems.add(`${dir}/${file}: study page code uses browser storage`)
        }
      }
    }

    // The canary must be in the built server's own content, or finding nothing above means nothing.
    const packed = path.join(output, `functions/__fallback.func/.data/content/study-packs/${PUB}/pack.json`)
    if (!existsSync(packed)) problems.add('the build did not take the canary pack, so this run proves nothing')
    if (!problems.size) {
      console.log(`study lock: PASS, public files only (${packs} packs, ${files.length} public files)`)
    }
  } catch (error) {
    problems.add(error.message)
  } finally {
    rmSync(temp, { recursive: true, force: true })
  }
  for (const problem of [...problems].slice(0, 30)) console.error(`study lock: ${problem}`)
  if (problems.size) console.error(`study lock: FAIL (${problems.size} problem(s))`)
  return problems.size ? 1 : 0
}

process.exitCode = await main(process.argv.slice(2))
