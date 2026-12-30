import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'

// The real script runs on a stand-in repo whose `npm run build` writes a small output with one planted leak.
const SECRET = 'Chỉ người có mã PIN đọc được "câu này" & <dòng này>'
const PUBLIC = 'Một câu công khai đã có trong knowledge base'
const TOPIC = 'Đoạn dùng chung cũng chỉ mở bằng mã PIN'
// Pack lines that are also app text or a name in code, and one that the pack writes as a quoted list item.
const LABEL = 'What the role needs', NAME = 'useStorageAsyncLoader', LISTED = 'Dòng này nằm trong một danh sách'
// Also in the bundle and not pack text: another file's sentence, a published title, a long id and a short word.
const OPEN = [PUBLIC, 'Tiêu đề công khai của bộ', 'a-long-section-identifier', 'Ngắn gọn', LABEL, NAME]
const made: string[] = []
afterAll(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })))

const BUILD = String.raw`
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
const leak = process.env.LEAK, out = '.vercel/output', fn = out + '/functions/__fallback.func'
const hex = (c) => c.charCodeAt(0).toString(16)
const escaped = (text) => JSON.stringify(text).replace(/[^ -~]|</g, (c) => c.charCodeAt(0) < 256 ? '\\x' + hex(c).padStart(2, '0') : '\\u' + hex(c).padStart(4, '0'))
const put = (file, text) => { mkdirSync(file.replace(/\/[^/]*$/, ''), { recursive: true }); writeFileSync(file, text) }
if (leak === 'build') process.exit(1)
if (leak !== 'blind') cpSync(process.env.CONTENT_LOCAL_PATH, fn + '/.data/content', { recursive: true })
put(out + '/static/_nuxt/app.js', 'const t=' + escaped(leak === 'bundle' ? SECRET.normalize('NFD') : leak === 'listed' ? LISTED : OPEN))
if (leak === 'nobundle') rmSync(out + '/static/_nuxt', { recursive: true })
if (leak === 'public') put(out + '/static/data/index.json', JSON.stringify([{ title: 'zqleak-draft canary tag' }]))
if (leak === 'prerender') put(out + '/static/study-pages/real/index.html', '<html></html>')
if (leak === 'isr') put(out + '/functions/study-isr.func/index.mjs', '')
if (leak === 'topic') put(out + '/static/data/topic.txt', TOPIC)
if (leak === 'packed') put(out + '/static/_nuxt/app.js.br', 'x')
put(fn + '/package.json', '{}')
`

function check(leak: string) {
  const root = mkdtempSync(path.join(tmpdir(), 'study-lock-test-'))
  made.push(root)
  const put = (file: string, text: string) => {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true })
    writeFileSync(path.join(root, file), text)
  }
  put('package.json', JSON.stringify({ private: true, scripts: { build: 'node build.mjs' } }))
  put('build.mjs', `const SECRET = ${JSON.stringify(SECRET)}, TOPIC = ${JSON.stringify(TOPIC)}, OPEN = ${JSON.stringify(OPEN.join(' | '))}, LISTED = ${JSON.stringify(LISTED)}${BUILD}`)
  if (leak === 'storage') put('src/modules/study-pages/keep.ts', 'localStorage.setItem("pack", body)')
  put('i18n/locales/en.json', JSON.stringify({ roleNeeds: LABEL }))
  const extra = { label: LABEL, name: `\`${NAME}\``, listed: `> 1. - ${LISTED}` }[leak]
  put('.data/content/knowledge-base/index.json', JSON.stringify({ docs: [{ slug: 'kb-one' }], note: PUBLIC }))
  put('.data/content/study-topics/shared.json', JSON.stringify({ id: 'shared', summary: { vi: TOPIC } }))
  put('.data/content/study-packs/real/pack.json', JSON.stringify({
    slug: 'real', status: 'published', title: { vi: 'Tiêu đề công khai của bộ' }, sections: [{ id: 'a-long-section-identifier', summary: { vi: `## ${SECRET}` }, note: PUBLIC, tag: 'Ngắn gọn', extra }],
  }))
  mkdirSync(path.join(root, 'tests/fixtures/study-packs/leak'), { recursive: true })
  copyFileSync('tests/fixtures/study-packs/leak/pack.json', path.join(root, 'tests/fixtures/study-packs/leak/pack.json'))
  const run = spawnSync(process.execPath, ['scripts/check-study-lock.mjs', '--root', root], { env: { ...process.env, LEAK: leak }, encoding: 'utf8' })
  return { root, status: run.status, out: run.stdout + run.stderr }
}

describe('study lock check', { timeout: 30_000 }, () => {
  it('passes a clean build, allows public text and leaves the checkout as it was', () => {
    const { root, status, out } = check('')
    expect(out).toContain('study lock: PASS, public files only (3 packs, 1 public files)')
    expect(status).toBe(0)
    expect(existsSync(path.join(root, '.vercel'))).toBe(false)
    expect(existsSync(path.join(root, '.data/content/study-packs/zz-lock-canary'))).toBe(false)
  })

  it.each([['an app label', 'label'], ['a name without a space', 'name']])('passes with a pack line that is %s', (_, leak) => {
    const { status, out } = check(leak)
    expect(out).toContain('study lock: PASS')
    expect(status).toBe(0)
  })

  it.each([
    ['client bundle', 'bundle', 'static/_nuxt/app.js holds pack text'],
    ['list line without its marks', 'listed', 'static/_nuxt/app.js holds pack text'],
    ['public output', 'public', 'static/data/index.json holds pack text'],
    ['prerendered file', 'prerender', 'static/study-pages/real/index.html: a study page was prerendered'],
    ['prerender function', 'isr', 'expected one server function'],
    ['shared topic text', 'topic', 'static/data/topic.txt holds pack text'],
    ['compressed file', 'packed', 'a compressed public file cannot be checked'],
    ['browser storage', 'storage', 'src/modules/study-pages/keep.ts: study page code uses browser storage'],
    ['pack not built', 'blind', 'this run proves nothing'],
    ['no client bundle', 'nobundle', 'no client bundle under static/_nuxt'],
    ['failed build', 'build', 'the build failed'],
  ])('fails on %s', (_, leak, message) => {
    const { status, out } = check(leak)
    expect(out).toContain(message)
    expect(status).toBe(1)
  })
})
