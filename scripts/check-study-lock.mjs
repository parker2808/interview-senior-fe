#!/usr/bin/env node
/**
 * Builds the app with fictional canary study packs and fails if pack text can be read without the PIN.
 * Usage: node scripts/check-study-lock.mjs [--content <dir>]   (--root <dir> is for the test)
 * The build runs in a temporary copy of the repo, so this checkout's content and output stay as they are.
 */
import { fork, spawnSync } from 'node:child_process'
import { createHash, randomInt } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const self = fileURLToPath(import.meta.url)
const PUB = 'zz-lock-canary'
const DRAFT = 'zz-lock-canary-draft'
const MIN = 16 // shorter pack texts are too common to tell apart from public text
const MARK = /^\s*(?:(?:[-+]|\d+[.)])\s+|>\s*)+/ // list and quote marks do not reach the page
const ENTITY = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const NO_STORAGE = ['/api/progress', '/api/practice/progress'] // they answer 503 without a storage token
// The one study page file that may use browser storage (the ticked checklist), at the bytes that were reviewed.
const STORE = 'src/modules/study-pages/utils/study-checklist-storage.util.ts'
const STORE_SHA256 = '32c1ceb0153df8b97d41e92aeec969fc0a479d74a75a06652ea9eaeba8ae7286'
// The only write the probe accepts, and what starts the line that carries its findings.
const PROBE_KEY = 'study-checklist:zz-probe'
const PROBE_VALUE = '{"v":1,"checked":["zz-item"]}'
const REPORT = 'study-store-probe:'
// The storage file has no use for any of these, so reading one fails the probe.
const OFF_LIMITS = ['window', 'self', 'top', 'parent', 'frames', 'document', 'sessionStorage', 'Storage', 'caches', 'indexedDB', 'cookieStore', 'navigator', 'history', 'location', 'addEventListener', 'requestIdleCallback', 'requestAnimationFrame']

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

/** Every pack and topic text that must stay behind the PIN, and what each published pack may show. */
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
  const own = (pack) => new Set([pack.slug, ...(pack.sharedTopicRefs ?? []).map((id) => `topic:${id}`)])
  const rows = [...packs.flatMap((pack) => [...(pack.sections ?? []), ...(pack.checklist ?? [])]), ...topics]
  const ids = [...packs.map((pack) => pack.slug), ...rows.map((row) => row.id)].filter(Boolean)
  return { list, allow: new Map(published.map((pack) => [pack.slug, own(pack)])), packs: packs.length, ids }
}

/** An address for every page and API file, so a new route is checked without editing this script. */
function addresses(root, ids) {
  const known = [...new Set([...ids, 'zz-none'])]
  const samples = { slug: known, id: known, path: known, name: known, n: ['1', ...known], lang: ['en', 'vi', ...known] }
  const urls = new Set(['/zz-none'])
  for (const [dir, prefix] of [['pages', ''], ['server/api', '/api'], ['server/routes', '']]) {
    for (const file of walk(path.join(root, dir))) {
      let list = [`${prefix}/${file.replace(/(\.get|\.post)?\.(vue|ts)$/, '')}`.replace(/\/index$/, '') || '/']
      const parts = [...file.matchAll(/\[([^\]]+)\]/g)]
      for (const [token, name] of parts) {
        if (!samples[name]) throw new Error(`no sample value for ${token} in ${dir}/${file}`)
        // Next to another part [lang] keeps the two languages, or the requests would be the ids squared.
        const values = name === 'lang' && parts.length > 1 ? ['en', 'vi'] : samples[name]
        list = list.flatMap((url) => values.map((value) => url.replace(token, value)))
      }
      for (const url of list) urls.add(url)
    }
  }
  return [...urls]
}

/** In its own process: calls the storage file with every pack text in a fake browser that notes what it does. */
async function probe(file) {
  const texts = JSON.parse(read(0))
  const found = new Set()
  const entries = new Map()
  let saved = false
  const note = (problem) => void found.add(problem)
  const misused = () => { note('uses localStorage for more than getItem, setItem and removeItem'); return true }
  const calls = {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => {
      entries.set(key, value)
      if (key === PROBE_KEY && value === PROBE_VALUE) saved = true
      else note('stores something other than the ticked probe id')
    },
    removeItem: (key) => void entries.delete(key),
  }
  const storage = new Proxy(calls, {
    get: (target, name) => (Object.hasOwn(target, name) ? target[name] : void misused()),
    defineProperty: misused, // an assignment ends here too
    deleteProperty: misused,
  })
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: () => storage })
  for (const name of OFF_LIMITS) {
    Object.defineProperty(globalThis, name, { configurable: true, get: () => note(`reads ${name}`) })
  }
  const module = await import(pathToFileURL(file).href)
  const shape = Object.entries(module).map(([name, value]) => `${name}/${value?.length}`).join()
  if (shape !== 'readStudyChecklist/2,writeStudyChecklist/3') note('does not export exactly the two checklist functions')
  else for (let pass = 0; pass < 2; pass += 1) { // the second pass meets what the first one saved
    for (const text of texts) { // each text as the slug, a tick the pack lacks, a ticked id and an argument too many
      module.writeStudyChecklist(text, ['zz-item'], ['zz-item'], text)
      module.readStudyChecklist(text, ['zz-item'], text)
      module.writeStudyChecklist('zz-probe', ['zz-item'], [text], text) // nothing to keep: the entry goes
      module.writeStudyChecklist('zz-probe', [text, 'zz-item'], [text, 'zz-item'], text)
      module.readStudyChecklist('zz-probe', [text, 'zz-item'], text)
    }
  }
  process.once('beforeExit', () => { // timers and promises have run by now
    if (!saved) note('stored nothing in the probe, so this run proves nothing')
    console.log(`${REPORT}${JSON.stringify([...found])}`)
  })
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
  let server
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

    const { list, allow, packs, ids } = secretsIn(tree, path.join(root, 'i18n/locales'))
    /** Reports the first text that may not be here; true when any pack text is here. */
    const scan = (where, raw, may) => {
      const hay = plain(raw)
      const found = list.filter((secret) => hay.includes(secret.text))
      // Text that an allowed owner also holds tells this visitor nothing new.
      const mine = list.filter((secret) => may?.has(secret.owner))
      const leak = found.find((secret) => !may?.has(secret.owner) && !mine.some((own) => own.text.includes(secret.text)))
      if (leak) problems.add(`${where} holds pack text (${leak.at})`)
      return found.length > 0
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
        const name = `${dir}/${file}`
        if (name === STORE) {
          const hash = createHash('sha256').update(readFileSync(path.join(root, name))).digest('hex')
          if (hash !== STORE_SHA256) problems.add(`${name}: not the reviewed checklist storage file`)
        } else if (/localStorage|sessionStorage|indexedDB|document\.cookie|caches\.open/.test(read(path.join(root, name)))) {
          problems.add(`${name}: study page code uses browser storage`)
        }
      }
    }
    if (existsSync(path.join(root, STORE))) {
      const texts = list.map((secret) => secret.text).filter((text) => text.includes(' ')) // not the canary marks, which are ids
      const options = { input: JSON.stringify(texts), encoding: 'utf8', env: { PATH: process.env.PATH }, timeout: 30000 }
      const run = spawnSync(process.execPath, [self, '--probe', path.join(root, STORE)], options)
      const report = run.stdout?.split('\n').find((out) => out.startsWith(REPORT))
      // No report means the file ended the process, threw or never settled: that is a failure too.
      const found = run.status === 0 && report ? JSON.parse(report.slice(REPORT.length)) : ['did not let the probe finish']
      for (const problem of found) problems.add(`${STORE}: ${problem}`)
    }

    const config = path.join(root, 'nuxt.config.ts')
    const handlers = existsSync(config) && /serverHandlers|addServerHandler|handlers\s*:/i.test(read(config))
    if (handlers || walk(path.join(root, 'server/middleware')).length) {
      problems.add('server middleware or config handlers can answer addresses this check does not ask for')
    }

    // The built server, with made-up PINs and no other setting from this shell.
    const pins = { INTERVIEW_PASSCODE: String(randomInt(100000, 1000000)), EDIT_PASSCODE: String(randomInt(100000, 1000000)) }
    server = fork(self, ['--serve'], { cwd: path.join(output, 'functions/__fallback.func'), env: { PATH: process.env.PATH, ...pins }, stdio: ['ignore', 'ignore', 'inherit', 'ipc'] })
    const port = await new Promise((resolve, reject) => {
      server.once('message', resolve)
      server.once('exit', () => reject(new Error('the built server did not start')))
    })
    const at = `http://127.0.0.1:${port}`
    const login = async (kind, passcode) => {
      const res = await fetch(`${at}/api/auth/${kind}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ passcode }) })
      const { token } = await res.json()
      if (!token) throw new Error(`the ${kind} PIN login gave no token`)
      return token
    }
    const visitors = [
      ['no session', 'sf_locale=vi'],
      ['no session, English', 'sf_locale=en'],
      ['edit session only', `sf_edit_session=${await login('edit', pins.EDIT_PASSCODE)}; sf_interview_session=forged`],
      ['signed in', `sf_interview_session=${await login('interview', pins.INTERVIEW_PASSCODE)}`],
      ['no session, after sign-in', 'sf_locale=vi'], // nothing the server kept may come out
    ]
    const kb = json(path.join(tree, 'knowledge-base/index.json')).docs ?? []
    const urls = addresses(root, [...ids, ...kb.slice(0, 1).map((doc) => doc.slug)])
    const served = new Set()
    for (const [who, cookie] of visitors) {
      for (const url of urls) {
        const res = await fetch(`${at}${url}?q=zqlea`, { headers: { cookie }, redirect: 'manual', signal: AbortSignal.timeout(30000) })
        const body = await res.text()
        const where = `${url} (${who}, ${res.status})`
        // Only a signed-in visitor, and only on that pack's own page and API, may get pack text.
        const may = who === 'signed in' ? allow.get(url.match(/^(?:\/api)?\/study-pages\/([^/]+)$/)?.[1]) : undefined
        if (res.status >= 500 && !(res.status === 503 && NO_STORAGE.includes(url))) problems.add(`${where}: server error, so it was not checked`)
        const head = body.slice(0, body.indexOf('</head>') + 1)
        scan(`${where} <head>`, head)
        if (plain(head).includes('zqopen')) problems.add(`${where} <head> holds pack text (public fields in page metadata)`)
        const holds = scan(where, `${res.statusText}\n${[...res.headers].join('\n')}\n${body}`, may)
        if (may && holds && res.headers.get('cache-control') !== 'private, no-store') problems.add(`${where}: pack text may be stored by a cache`)
        if (may && body.includes('zqleak-pub') && body.includes('zqleak-topic')) served.add(url)
      }
    }
    for (const url of [`/study-pages/${PUB}`, `/api/study-pages/${PUB}`]) {
      if (!served.has(url)) problems.add(`${url}: signing in did not show the canary pack and its topic, so this run proves nothing`)
    }
    if (!problems.size) {
      console.log(`study lock: PASS (${packs} packs, ${files.length} public files, ${urls.length} addresses x ${visitors.length} visitors)`)
    }
  } catch (error) {
    problems.add(error.message)
  } finally {
    server?.kill()
    rmSync(temp, { recursive: true, force: true })
  }
  for (const problem of [...problems].slice(0, 30)) console.error(`study lock: ${problem}`)
  if (problems.size) console.error(`study lock: FAIL (${problems.size} problem(s))`)
  return problems.size ? 1 : 0
}

if (process.argv[2] === '--serve') {
  process.on('disconnect', () => process.exit(0)) // the run that started this server is gone
  const { default: handler } = await import(pathToFileURL(path.resolve('index.mjs')).href)
  const server = http.createServer(handler).listen(0, '127.0.0.1', () => process.send(server.address().port))
} else if (process.argv[2] === '--probe') {
  await probe(process.argv[3])
} else {
  process.exitCode = await main(process.argv.slice(2))
}
