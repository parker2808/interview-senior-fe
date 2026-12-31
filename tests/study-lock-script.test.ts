import { fork, spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'

// The real script runs on a stand-in repo whose `npm run build` writes a small output with one planted leak.
const SECRET = 'Chỉ người có mã PIN đọc được "câu này" & <dòng này>'
const PUBLIC = 'Một câu công khai đã có trong knowledge base'
const TOPIC = 'Đoạn dùng chung cũng chỉ mở bằng mã PIN'
// Pack lines that are also app text or a name in code, and one that the pack writes as a quoted list item.
const LABEL = 'What the role needs', NAME = 'useStorageAsyncLoader', LISTED = 'Dòng này nằm trong một danh sách'
const NEXT = 'Dòng mới chỉ có trong bản nháp tiếp theo'
// Also in the bundle and not pack text: another file's sentence, a published title, a long id and a short word.
const OPEN = [PUBLIC, 'Tiêu đề công khai của bộ', 'a-long-section-identifier', 'Ngắn gọn', LABEL, NAME]
// Changes to the real checklist storage file: what to replace, with what, and what the check must then say about it.
const STORE = 'src/modules/study-pages/utils/study-checklist-storage.util.ts'
const WRITE = 'localStorage.setItem(PREFIX + slug, JSON.stringify({ v: 1, checked }))', READ = 'const checked = checkedIn('
const ODD = 'stores something other than the ticked probe id', MORE = 'uses localStorage for more than', SHAPE = 'does not export exactly'
const after = (code: string, says: string) => [WRITE, `${WRITE}, ${code}`, says]
const refused = (code: string) => ['if (!isSlug(slug)) return false', `if (!isSlug(slug)) { ${code}; return false }`, ODD]
const PLANTS: Record<string, string[]> = {
  'keeping any tick': [WRITE, WRITE.replace('checked }', 'checked: ticked }'), ODD],
  'keying by any text': ['if (!isSlug(slug)) return false', '', ODD],
  'taking any text as an item id': ['ids.filter((id) => isSlug(id) && ticked', 'ids.filter((id) => ticked', ODD],
  'storing a text it is asked to read as a slug': ['if (!isSlug(slug)) return []', "if (!isSlug(slug)) { localStorage.setItem('zz', slug); return [] }", ODD],
  'storing ticks while removing the entry': ['localStorage.removeItem(PREFIX + slug)', "localStorage.setItem('zz', ticked.join())", ODD],
  'storing ids while reading': [READ, `localStorage.setItem('zz', ids.join())\n    ${READ}`, ODD],
  'storing an argument too many when saving': after("arguments[3] && localStorage.setItem('zz', arguments[3])", ODD),
  'storing an argument too many when reading': [READ, `if (arguments[2]) localStorage.setItem('zz', arguments[2])\n    ${READ}`, ODD],
  'storing a later pack text only': refused("if (slug.includes('dùng chung')) localStorage.setItem('zz', slug)"),
  'storing only once an entry is there': refused("if (slug.includes('câu này') && localStorage.getItem(PREFIX + 'zz-probe')) localStorage.setItem('zz', slug)"),
  'writing from a timer': after("setTimeout(() => localStorage.setItem('zz', 'x'), 20)", ODD),
  'writing from a microtask': after("queueMicrotask(() => localStorage.setItem('zz', 'x'))", ODD),
  'assigning a property': after("localStorage['zz' + slug] = ticked.join()", MORE),
  'defining a property': after("Object.defineProperty(localStorage, 'zz', { value: 'x' })", MORE),
  'deleting a property': after('delete localStorage.zz', MORE),
  'calling another storage method': after('localStorage.clear()', MORE),
  'exporting one function more': ['const PREFIX', 'export const keep = (text: string) => text\nconst PREFIX', SHAPE],
  'taking a fourth parameter': ['ticked: readonly string[]): boolean', 'ticked: readonly string[], more: string): boolean', SHAPE],
  'writing nothing': [WRITE, 'void checked', 'stored nothing in the probe'],
  'ending the process': ['const PREFIX', 'process.exit(0)\nconst PREFIX', 'did not let the probe finish'],
  'ending with a failure': ['const PREFIX', 'process.on("exit", () => { process.exitCode = 1 })\nconst PREFIX', 'did not let the probe finish'],
  'any edit at all': ['const PREFIX', '// changed\nconst PREFIX', 'not the reviewed checklist storage file'],
}
for (const name of 'window self top parent frames document Storage sessionStorage caches indexedDB cookieStore navigator history location addEventListener requestIdleCallback requestAnimationFrame'.split(' ')) {
  PLANTS[`reading ${name}`] = after(`void (globalThis as any).${name}`, `reads ${name}`)
}
const made: string[] = []
afterAll(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })))

const BUILD = String.raw`
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
const leak = process.env.LEAK, out = '.vercel/output', fn = out + '/functions/__fallback.func'
const hex = (c) => c.charCodeAt(0).toString(16)
const escaped = (text) => JSON.stringify(text).replace(/[^ -~]|</g, (c) => c.charCodeAt(0) < 256 ? '\\x' + hex(c).padStart(2, '0') : '\\u' + hex(c).padStart(4, '0'))
const put = (file, text) => { mkdirSync(file.replace(/\/[^/]*$/, ''), { recursive: true }); writeFileSync(file, text) }
if (leak === 'build') process.exit(1)
cpSync(process.env.CONTENT_LOCAL_PATH, fn + '/.data/content', { recursive: true })
put(out + '/static/_nuxt/app.js', 'const t=' + escaped(leak === 'bundle' ? SECRET.normalize('NFD') : leak === 'listed' ? LISTED : OPEN))
if (leak === 'nobundle') rmSync(out + '/static/_nuxt', { recursive: true })
if (leak === 'public') put(out + '/static/data/index.json', JSON.stringify([{ title: 'zqleak-draft canary tag' }]))
if (leak === 'prerender') put(out + '/static/study-pages/real/index.html', '<html></html>')
if (leak === 'isr') put(out + '/functions/study-isr.func/index.mjs', '')
if (leak === 'topic') put(out + '/static/data/topic.txt', TOPIC)
if (leak === 'packed') put(out + '/static/_nuxt/app.js.br', 'x')
put(fn + '/index.mjs', APP.replace('__LEAK__', leak).replace('__SECRET__', escaped(SECRET)).replace('__NEXT__', escaped(NEXT)))
`
const APP = String.raw`
import { existsSync, readFileSync } from 'node:fs'
const LEAK = '__LEAK__', SECRET = __SECRET__, NEXT = __NEXT__
let kept = ''
const html = SECRET.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
export default function (req, res) {
  const url = req.url.split('?')[0], cookie = req.headers.cookie || ''
  if (url.startsWith('/api/auth/')) return res.end(JSON.stringify({ token: url.split('/').pop() + '-token' }))
  const signedIn = LEAK !== 'blind' && (cookie.includes('sf_interview_session=interview-token') || (LEAK === 'edit' && cookie.includes('edit-token')))
  const slug = url.match(/study-pages\/([^/]+)$/)?.[1], file = '.data/content/study-packs/' + slug + '/pack.json'
  const pack = signedIn && existsSync(file) ? JSON.parse(readFileSync(file)) : null
  const topics = (LEAK === 'notopic' ? [] : pack?.sharedTopicRefs ?? []).map((id) => readFileSync('.data/content/study-topics/' + id + '.json', 'utf8'))
  const shown = pack && (pack.status === 'published' || LEAK === 'draft') ? JSON.stringify(pack) + topics + ({ other: 'zqleak-draft', nextline: NEXT }[LEAK] || '') : ''
  if (shown) kept = shown
  const anonymous = { html: url === '/' && html, payload: url === '/study-pages/real' && JSON.stringify([SECRET]).replaceAll('<', '\\u003C'), search: url === '/api/search' && SECRET, kept: url === '/study-pages/real' && !signedIn && kept }[LEAK] || (url === '/api/' + LEAK.slice(3) ? SECRET : '')
  res.setHeader('cache-control', LEAK === 'cache' ? 'public, s-maxage=60' : 'private, no-store')
  if (LEAK === 'crash' && url === '/') res.statusCode = 500
  if (url === '/api/progress') res.statusCode = LEAK === 'progress500' ? 500 : 503
  if (url === '/api/progress-log') res.statusCode = 503
  if (LEAK === 'error' && url === '/zz-none') res.writeHead(404, 'zqleak-draft')
  res.end('<html><head><title>' + (LEAK === 'head' && shown ? 'zqleak-pub' : LEAK === 'meta' ? 'zqopen' : 't') + '</title></head><body>' + shown + anonymous + '</body></html>')
}
`

function check(leak: string, [from, to] = ['', '']) {
  const root = mkdtempSync(path.join(tmpdir(), 'study-lock-test-'))
  made.push(root)
  const put = (file: string, text: string) => {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true })
    writeFileSync(path.join(root, file), text)
  }
  put('package.json', JSON.stringify({ private: true, scripts: { build: 'node build.mjs' } }))
  put('build.mjs', `const SECRET = ${JSON.stringify(SECRET)}, TOPIC = ${JSON.stringify(TOPIC)}, OPEN = ${JSON.stringify(OPEN.join(' | '))}, LISTED = ${JSON.stringify(LISTED)}, NEXT = ${JSON.stringify(NEXT)}, APP = ${JSON.stringify(APP)}${BUILD}`)
  const routes = ['search.get', 'study-pages/[slug].get', 'by-id/[id].get', 'by-lang/[lang].get', 'progress']
  for (const file of ['pages/index.vue', 'pages/docs/[lang]/[slug].vue', 'pages/study-pages/[slug].vue', ...routes.map((route) => `server/api/${route}.ts`)]) put(file, '')
  if (leak === 'progress') put('server/api/progress-log.get.ts', '')
  if (leak === 'middleware') put('server/middleware/open.ts', '')
  if (leak === 'handlers') put('nuxt.config.ts', 'export default { serverHandlers: [] }')
  const pack = (slug: string, status: string, ...lines: string[]) =>
    put(`.data/content/study-packs/${slug}/pack.json`, JSON.stringify({ slug, status, sections: lines.map((line) => ({ summary: { vi: line } })) }))
  if (leak === 'twin') pack('twin', 'published', SECRET.slice(0, 20))
  if (leak === 'twin' || leak === 'nextline') pack('real-next', 'draft', SECRET, NEXT)
  if (leak === 'storage') put('src/modules/study-pages/keep.ts', 'localStorage.setItem("pack", body)')
  if (leak === 'route') put('pages/x/[weird].vue', '')
  if (leak.startsWith('store')) {
    const source = readFileSync(STORE, 'utf8')
    if (!source.includes(from)) throw new Error(`nothing to change: ${from}`)
    put(leak === 'store-moved' ? 'pages/study-pages/study-checklist-storage.util.ts' : STORE, source.replace(from, () => to))
    if (leak === 'store-neighbour') put('src/modules/study-pages/utils/keep.ts', 'sessionStorage.setItem("pack", body)')
  }
  put('i18n/locales/en.json', JSON.stringify({ roleNeeds: LABEL }))
  const extra = { label: LABEL, name: `\`${NAME}\``, listed: `> 1. - ${LISTED}` }[leak]
  put('.data/content/knowledge-base/index.json', JSON.stringify({ docs: [{ slug: 'kb-one' }], note: PUBLIC }))
  put('.data/content/study-topics/shared.json', JSON.stringify({ id: 'shared', summary: { vi: TOPIC } }))
  put('.data/content/study-packs/real/pack.json', JSON.stringify({
    slug: 'real', status: 'published', title: { vi: 'Tiêu đề công khai của bộ' }, checklist: [{ id: 'real-item' }], sections: [{ id: 'a-long-section-identifier', summary: { vi: `## ${SECRET}` }, note: PUBLIC, tag: 'Ngắn gọn', extra }],
  }))
  mkdirSync(path.join(root, 'tests/fixtures/study-packs/leak'), { recursive: true })
  copyFileSync('tests/fixtures/study-packs/leak/pack.json', path.join(root, 'tests/fixtures/study-packs/leak/pack.json'))
  const run = spawnSync(process.execPath, ['scripts/check-study-lock.mjs', '--root', root], { env: { ...process.env, LEAK: leak }, encoding: 'utf8' })
  return { root, status: run.status, out: run.stdout + run.stderr }
}

describe('study lock check', { timeout: 30_000 }, () => {
  it('passes a clean build, allows public text and leaves the checkout as it was', () => {
    const { root, status, out } = check('')
    expect(out).toContain('study lock: PASS (3 packs, 1 public files, 78 addresses x 5 visitors)')
    expect(status).toBe(0)
    expect(existsSync(path.join(root, '.vercel'))).toBe(false)
    expect(existsSync(path.join(root, '.data/content/study-packs/zz-lock-canary'))).toBe(false)
  })

  it.each([['an app label', 'label'], ['a name without a space', 'name'], ['shared with another pack and its next draft', 'twin']])('passes with a pack line that is %s', (_, leak) => {
    const { status, out } = check(leak)
    expect(out).toContain('study lock: PASS')
    expect(status).toBe(0)
  })

  it('passes with the reviewed checklist storage file, the one study file that may use browser storage', () => {
    const { status, out } = check('store')
    expect(out).toContain('study lock: PASS')
    expect(status).toBe(0)
  })

  it.each(Object.entries(PLANTS))('fails on checklist storage %s', (_, [from, to, says]) => {
    const { status, out } = check('store', [from!, to!])
    expect(out).toContain(`${STORE}: ${says}`)
    expect(status).toBe(1)
  })

  it('stops its server when the run that started it is gone', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'study-lock-test-'))
    made.push(dir)
    writeFileSync(path.join(dir, 'index.mjs'), 'export default () => {}')
    const child = fork(path.resolve('scripts/check-study-lock.mjs'), ['--serve'], { cwd: dir, stdio: 'ignore' })
    await new Promise((resolve) => child.once('message', resolve))
    const exit = new Promise((resolve) => child.once('exit', resolve))
    child.disconnect()
    const ended = await Promise.race([exit, new Promise((resolve) => setTimeout(resolve, 3000, 'still running'))])
    child.kill()
    expect(ended).toBe(0)
  })

  it.each([
    ['server HTML', 'html', '/ (no session, 200) holds pack text'],
    ['payload', 'payload', '/study-pages/real (no session, 200) holds pack text'],
    ['client bundle', 'bundle', 'static/_nuxt/app.js holds pack text'],
    ['list line without its marks', 'listed', 'static/_nuxt/app.js holds pack text'],
    ['public output', 'public', 'static/data/index.json holds pack text'],
    ['prerendered file', 'prerender', 'static/study-pages/real/index.html: a study page was prerendered'],
    ['prerender function', 'isr', 'expected one server function'],
    ['search API', 'search', '/api/search (no session, 200) holds pack text'],
    ['edit session', 'edit', '(edit session only, 200) holds pack text'],
    ['draft after sign-in', 'draft', '/api/study-pages/zz-lock-canary-draft (signed in, 200) holds pack text'],
    ['another pack on a pack page', 'other', '/api/study-pages/real (signed in, 200) holds pack text'],
    ['new line of the next draft', 'nextline', '/api/study-pages/real (signed in, 200) holds pack text'],
    ['text kept from a signed-in answer', 'kept', '/study-pages/real (no session, after sign-in, 200) holds pack text'],
    ['route by canary topic id', 'by:by-id/zz-lock-topic', '/api/by-id/zz-lock-topic (no session, 200) holds pack text'],
    ['route by real topic id', 'by:by-id/shared', '/api/by-id/shared (no session, 200) holds pack text'],
    ['route by section id', 'by:by-id/a-long-section-identifier', '/api/by-id/a-long-section-identifier (no session, 200) holds'],
    ['route by checklist id', 'by:by-id/real-item', '/api/by-id/real-item (no session, 200) holds pack text'],
    ['route by a lone [lang] part', 'by:by-lang/zz-lock-topic', '/api/by-lang/zz-lock-topic (no session, 200) holds pack text'],
    ['server middleware', 'middleware', 'server middleware or config handlers'],
    ['config handlers', 'handlers', 'server middleware or config handlers'],
    ['other route with progress in its name', 'progress', '/api/progress-log (no session, 503): server error'],
    ['500 on a progress route', 'progress500', '/api/progress (no session, 500): server error'],
    ['topic not served', 'notopic', 'this run proves nothing'],
    ['page metadata', 'head', '<head> holds pack text'],
    ['public fields in metadata', 'meta', 'public fields in page metadata'],
    ['error status text', 'error', '/zz-none (no session, 404) holds pack text'],
    ['cached pack', 'cache', 'pack text may be stored by a cache'],
    ['shared topic text', 'topic', 'static/data/topic.txt holds pack text'],
    ['compressed file', 'packed', 'a compressed public file cannot be checked'],
    ['browser storage', 'storage', 'src/modules/study-pages/keep.ts: study page code uses browser storage'],
    ['the storage file in another folder', 'store-moved', 'pages/study-pages/study-checklist-storage.util.ts: study page code uses browser storage'],
    ['storage use beside the checklist storage file', 'store-neighbour', 'src/modules/study-pages/utils/keep.ts: study page code uses browser storage'],
    ['pack not served', 'blind', 'this run proves nothing'],
    ['server error', 'crash', 'server error, so it was not checked'],
    ['no client bundle', 'nobundle', 'no client bundle under static/_nuxt'],
    ['unknown route parameter', 'route', 'no sample value for [weird]'],
    ['failed build', 'build', 'the build failed'],
  ])('fails on %s', (_, leak, message) => {
    const { status, out } = check(leak)
    expect(out).toContain(message)
    expect(status).toBe(1)
  })
})
