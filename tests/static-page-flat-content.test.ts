import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const PUBLIC_PAGE_DIR = join(process.cwd(), 'public/page')

const FLAT_BLOCK = `/* flat content inside sections */
section.sec .card{background:none;border:0;border-radius:0;box-shadow:none;padding:0}
section.sec .card + .card{margin-top:24px}
section.sec .grid2{gap:24px}
section.sec .mini{background:none;border:0;border-radius:0;padding:0}
section.sec .callout{background:none;border:0;border-radius:0;padding:0;margin:16px 0}
section.sec .callout .lbl{color:var(--accent)}
section.sec .callout.warn .lbl{color:var(--p0)}
section.sec .callout.bad .lbl{color:var(--bad)}
section.sec .callout.ok .lbl{color:var(--ok)}
section.sec .vnote{display:block;background:none;border-radius:0;padding:0;margin:16px 0}
section.sec .vnote .tag{display:block;background:none;border-radius:0;padding:0;margin:0 0 2px;color:var(--accent);font-size:15px;font-weight:700}
section.sec details.topic{background:none;border:0;border-top:2px solid var(--border-strong);border-radius:0;box-shadow:none;margin-top:16px}
section.sec details.topic>summary{position:relative;padding:12px 32px 12px 0;border-radius:0;font-size:18px;line-height:1.4}
section.sec details.topic[open]>summary{border-bottom:0;border-radius:0}
section.sec details.topic>summary .chev{position:absolute;right:6px;top:21px;margin:0}
section.sec details.topic>summary:active{opacity:.6}
section.sec details.topic>.body{padding:0 0 8px}
section.sec .quiz{background:none;border:0;border-top:1px solid var(--border);border-radius:0;padding:16px 0 0;margin:16px 0 0}
section.sec .quiz .ans{border-left:0;padding:4px 0 0}
section.sec .mark label{background:none;border:0;border-radius:0;padding:4px 0}
section.sec .day{background:none;border:0;border-top:2px solid var(--border-strong);border-radius:0;box-shadow:none;margin-top:24px;overflow:visible}
section.sec .day-h{background:none;border:0;padding:12px 0 4px}
section.sec .day .body{padding:0}
section.sec label.chk{padding-left:0;padding-right:0}
section.sec .day .practice{background:none;border:0;border-radius:0;margin:8px 0 0;padding:0}
section.sec .tw.stack{border:0;border-radius:0}
section.sec .tw.stack th{background:none;border-bottom:2px solid var(--border-strong)}
section.sec .tw.stack th:first-child,section.sec .tw.stack td:first-child{padding-left:0}
@media (max-width:640px){
  section.sec .tw.stack tr{background:none;border:0;border-top:1px solid var(--border);border-radius:0;margin:0;padding:8px 0}
  section.sec .tw.stack td{border:0;padding:3px 0}
}
@media (max-width:640px){
  section.sec .tw.stack td,section.sec .tw.stack td:first-child{display:block;position:relative;padding-left:calc(max(84px,34%) + 8px)}
  section.sec .tw.stack td::before{position:absolute;left:0;top:3px;width:max(84px,34%)}
}`

function readPage(): string {
  const pages = readdirSync(PUBLIC_PAGE_DIR)
    .filter((name) => name.endsWith('.html'))
    .map((name) => readFileSync(join(PUBLIC_PAGE_DIR, name), 'utf8'))
    .filter((page) => page.includes('id="jd-summary"'))
  expect(pages).toHaveLength(1)
  return pages[0]!
}

describe('static page: flat content inside sections', () => {
  it('P1 holds the flat block once, directly before the print block', () => {
    const page = readPage()
    expect(page.split(FLAT_BLOCK)).toHaveLength(2)
    expect(page.split(`\n${FLAT_BLOCK}\n@media print{\n  .topbar,`)).toHaveLength(2)
  })

  it('P2 places the block after the rules it overrides', () => {
    const page = readPage()
    const lastCardRule = page.indexOf('\n.mini>:last-child{margin-bottom:0}\n')
    expect(lastCardRule).toBeGreaterThan(-1)
    expect(page.indexOf(FLAT_BLOCK)).toBeGreaterThan(lastCardRule)
  })

  it('P3 has no section.sec rule outside the block', () => {
    const rules = (text: string) => text.match(/^[ \t]*section\.sec /gm) ?? []
    expect(rules(FLAT_BLOCK)).toHaveLength(32)
    expect(rules(readPage())).toHaveLength(32)
  })
})
