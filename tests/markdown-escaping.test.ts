import { describe, expect, it } from 'vitest'
import { renderFdeDetail } from '../src/modules/study-pages/utils/study-markdown.util'

// Inert element-like text that must always come out encoded.
const PROBE = '<x-probe/k=1>'
const ENCODED = '&lt;x-probe/k=1&gt;'
// Every tag the renderer itself emits. Any other `<` in the output came from the source.
const OWN_TAGS = /<\/?(?:p|strong|em|code|pre|ul|ol|li|h[1-6]|blockquote)>|<(?:br|hr)>|<pre class="max-w-full overflow-x-auto whitespace-pre">|<ol start="\d+">/g

const outsideOwnTags = (html: string) => html.replace(OWN_TAGS, '')

describe('FDE detail markdown escaping', () => {
  it.each([
    ['code', `a <code> ${PROBE}`],
    ['pre', `a <pre> ${PROBE}`],
    ['kbd', `a <kbd> ${PROBE}`],
    ['script', `a <script> ${PROBE}`],
    ['upper case with attribute', `a <CODE class="y"> ${PROBE}`],
    ['later paragraph', `a <code> b\n\nc ${PROBE}`],
    ['later heading', `a <code> b\n\n## ${PROBE}`],
    ['later list item', `a <code> b\n\n- ${PROBE}`],
    ['blockquote', `> a <code> ${PROBE}`],
    ['pipe table text', `a <code> b\n\n| c | ${PROBE} |\n|---|---|`],
    ['link label', `a <code> [${PROBE}](https://example.test)`],
    ['reference link label', `a <code> [${PROBE}][r]\n\n[r]: https://example.test`],
    ['emphasis', `a <code> **${PROBE}**`],
  ])('encodes source text: %s', (_, source) => {
    const html = renderFdeDetail(source)
    expect(html).toContain(ENCODED)
    expect(outsideOwnTags(html)).not.toContain('<')
  })

  it('encodes an unfinished tag', () => {
    const html = renderFdeDetail('Use <code> then <x-probe k=1 ')
    expect(html).toContain('&lt;x-probe k=1')
    expect(outsideOwnTags(html)).not.toContain('<')
  })

  it('encodes special characters and keeps existing entities', () => {
    expect(renderFdeDetail('a <code> b & c < d "e" &lt; &amp;'))
      .toBe('<p>a &lt;code&gt; b &amp; c &lt; d &quot;e&quot; &lt; &amp;</p>\n')
  })

  it.each([
    ['image alt', `a <code> ![${PROBE}](https://example.test/a)`],
    ['image title', `a <code> ![t](https://example.test/a "${PROBE}")`],
    ['autolink', 'a <code> <https://example.test/"k=1>'],
    ['reference definition title', `a <code> [r]\n\n[r]: https://example.test "${PROBE}"`],
    ['inline code', `\`<code>\` ${PROBE}`],
    ['fenced code', `\`\`\`\n<code>\n\`\`\`\n\n${PROBE}`],
  ])('emits no other markup: %s', (_, source) => {
    expect(outsideOwnTags(renderFdeDetail(source))).not.toContain('<')
  })
})