import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const PIN_GATE = join(
  process.cwd(),
  'src/modules/interview-qa/components/InterviewPinGate/InterviewPinGate.vue',
)
const MAIN_CSS = join(process.cwd(), 'src/assets/css/main.css')

function read(path: string): string {
  return readFileSync(path, 'utf8')
}

function submitButtonClass(source: string): string {
  const match = source.match(
    /<button[^>]*type="submit"[^>]*class="([^"]+)"/s,
  )
  expect(match, 'submit button with class').toBeTruthy()
  return match![1]!
}

function themeBlock(css: string, theme: 'light' | 'dark'): string {
  if (theme === 'light') {
    const block = css.match(/:root,\s*\[data-theme='light'\]\s*\{([^}]*)\}/s)
    expect(block, 'light theme block').toBeTruthy()
    return block![1]!
  }
  const block = css.match(/html\[data-theme='dark'\]\s*\{([^}]*)\}/s)
  expect(block, 'dark theme block').toBeTruthy()
  return block![1]!
}

function cssHex(block: string, name: string): string {
  const decl = block.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`))
  expect(decl, `${name} in theme block`).toBeTruthy()
  return decl![1]!.toLowerCase()
}

function channelLinear(c: number): number {
  const s = c / 255
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}

function relativeLuminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16)
  const r = channelLinear((n >> 16) & 0xff)
  const g = channelLinear((n >> 8) & 0xff)
  const b = channelLinear(n & 0xff)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrastRatio(foreground: string, background: string): number {
  const l1 = relativeLuminance(foreground)
  const l2 = relativeLuminance(background)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return (lighter + 0.05) / (darker + 0.05)
}

describe('InterviewPinGate submit button contrast', () => {
  it('uses bg-accent with text-surface-elevated on the submit button', () => {
    const source = read(PIN_GATE)
    const classes = submitButtonClass(source)
    expect(classes, 'submit classes').toMatch(/\bbg-accent\b/)
    expect(classes, 'submit classes').toMatch(/\btext-surface-elevated\b/)
    expect(classes, 'submit classes').not.toMatch(/\btext-white\b/)
  })

  it('text-surface-elevated on bg-accent meets WCAG AA (4.5:1) in light and dark', () => {
    const css = read(MAIN_CSS)
    for (const theme of ['light', 'dark'] as const) {
      const block = themeBlock(css, theme)
      const elevated = cssHex(block, '--bg-elevated')
      const accent = cssHex(block, '--accent')
      const ratio = contrastRatio(elevated, accent)
      expect(
        ratio,
        `${theme}: --bg-elevated on --accent contrast`,
      ).toBeGreaterThanOrEqual(4.5)
    }
  })
})