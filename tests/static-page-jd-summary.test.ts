import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const PUBLIC_PAGE_DIR = join(process.cwd(), 'public/page')

const BLOCK = `  <section class="jd-summary" id="jd-summary" aria-labelledby="jd-summary-title">
    <details class="sec-d" data-study-section>
    <summary><h2 id="jd-summary-title">Vị trí cần gì (theo brief không chính thức, chưa có JD bằng văn bản).</h2></summary>
    <p>Dự án trong lĩnh vực tài chính tuyển frontend developer dùng React hoặc Angular. Dự án có backend Node.js, nhưng buổi phỏng vấn tập trung chủ yếu vào frontend.</p>
    <h2>Mục đích ôn tập.</h2>
    <p>Ôn chắc React và Angular ở mức phỏng vấn frontend, nắm đủ Node.js để trả lời câu hỏi phía backend, và chuẩn bị các chủ đề hay gặp ở sản phẩm tài chính như bảo mật, độ chính xác dữ liệu và form phức tạp.</p>
    <div lang="en">
      <h2>What the role needs (from an informal brief; no written JD).</h2>
      <p>A financial-services project is hiring a frontend developer with React or Angular. The project also has a Node.js backend, but the interview focuses mainly on frontend.</p>
      <h2>Purpose of this page.</h2>
      <p>Prepare React and Angular to frontend-interview depth, know enough Node.js for backend questions, and cover topics common in financial products such as security, data accuracy and complex forms.</p>
    </div>
    </details>
  </section>`

const STYLES = `.jd-summary{margin:16px 0 32px}
.jd-summary h2{font-size:17px;line-height:1.4;font-weight:700;color:var(--accent);margin:16px 0 4px}
.jd-summary h2:first-child{margin-top:0}
.jd-summary p{margin:0}
.jd-summary [lang]{margin-top:32px;color:var(--muted)}`

function readStaticPageWithJdSummary(): string {
  const htmlFiles = readdirSync(PUBLIC_PAGE_DIR).filter((name) => name.endsWith('.html'))
  const matches = htmlFiles.filter((name) =>
    readFileSync(join(PUBLIC_PAGE_DIR, name), 'utf8').includes('id="jd-summary"'),
  )
  expect(matches).toHaveLength(1)
  return readFileSync(join(PUBLIC_PAGE_DIR, matches[0]!), 'utf8')
}

describe('static page JD role summary block', () => {
  it('places the flat summary directly under the title and before the lead', () => {
    const page = readStaticPageWithJdSummary()
    const needle = `</h1>\n${BLOCK}\n  <p class="lead">`
    expect(page.split(needle)).toHaveLength(2)
    expect(page.match(/id="jd-summary"/g)).toHaveLength(1)
    const firstSection = page.indexOf('<section')
    expect(page.slice(firstSection).startsWith('<section class="jd-summary" id="jd-summary"')).toBe(true)
  })

  it('styles the summary only with the scoped rules', () => {
    const page = readStaticPageWithJdSummary()
    expect(page.split(`\n${STYLES}\n`)).toHaveLength(2)
    expect(page.match(/\.jd-summary/g)).toHaveLength(5)
  })
})