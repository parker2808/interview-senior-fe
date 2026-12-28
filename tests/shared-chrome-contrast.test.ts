import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const LOCALE_TOGGLE = join(
  process.cwd(),
  'src/modules/core/components/LocaleToggle/LocaleToggle.vue',
)
const MAIN_CSS = join(process.cwd(), 'src/assets/css/main.css')

function read(path: string): string {
  return readFileSync(path, 'utf8')
}

/** Active-locale class branches in LocaleToggle.vue (both vi and en). */
function activeLocaleClassBranches(source: string): string[] {
  const matches = [
    ...source.matchAll(
      /locale\s*===\s*'(?:vi|en)'\s*\?\s*'([^']*)'/g,
    ),
  ]
  expect(matches.length, 'active locale class branches').toBeGreaterThanOrEqual(
    2,
  )
  return matches.map((m) => m[1]!)
}

function lightInkFaintValue(css: string): string {
  const rootBlock = css.match(
    /:root,\s*\[data-theme='light'\]\s*\{([^}]*)\}/s,
  )
  expect(rootBlock, 'light theme block').toBeTruthy()
  const decl = rootBlock![1]!.match(/--ink-faint:\s*(#[0-9a-fA-F]+)/)
  expect(decl, 'light --ink-faint declaration').toBeTruthy()
  return decl![1]!.toLowerCase()
}

function darkInkFaintValue(css: string): string {
  const darkBlock = css.match(/html\[data-theme='dark'\]\s*\{([^}]*)\}/s)
  expect(darkBlock, 'dark theme block').toBeTruthy()
  const decl = darkBlock![1]!.match(/--ink-faint:\s*(#[0-9a-fA-F]+)/)
  expect(decl, 'dark --ink-faint declaration').toBeTruthy()
  return decl![1]!.toLowerCase()
}

describe('shared chrome contrast tokens and LocaleToggle active pair', () => {
  it('LocaleToggle active locale uses bg-accent-soft and text-accent-ink, not bg-accent text-white', () => {
    const source = read(LOCALE_TOGGLE)
    expect(source, 'LocaleToggle.vue').toMatch(/\bbg-accent-soft\b/)
    expect(source, 'LocaleToggle.vue').toMatch(/\btext-accent-ink\b/)

    for (const branch of activeLocaleClassBranches(source)) {
      expect(
        branch,
        'active pair must not use bg-accent text-white',
      ).not.toMatch(/\bbg-accent\s+text-white\b/)
      expect(branch, 'active pair must include bg-accent-soft').toMatch(
        /\bbg-accent-soft\b/,
      )
      expect(branch, 'active pair must include text-accent-ink').toMatch(
        /\btext-accent-ink\b/,
      )
    }
  })

  it('main.css sets closed --ink-faint values for light and dark', () => {
    const css = read(MAIN_CSS)
    expect(
      lightInkFaintValue(css),
      'light --ink-faint must not stay #8a9a93',
    ).not.toBe('#8a9a93')
    expect(
      darkInkFaintValue(css),
      'dark --ink-faint must not stay #6f827a',
    ).not.toBe('#6f827a')
    expect(lightInkFaintValue(css), 'light --ink-faint').toBe('#5f726a')
    expect(darkInkFaintValue(css), 'dark --ink-faint').toBe('#8aa399')
  })
})