import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const APP_TOP_BAR = join(
  process.cwd(),
  'src/modules/core/components/AppTopBar/AppTopBar.vue',
)
const THEME_TOGGLE = join(
  process.cwd(),
  'src/modules/core/components/ThemeToggle/ThemeToggle.vue',
)
const LOCALE_TOGGLE = join(
  process.cwd(),
  'src/modules/core/components/LocaleToggle/LocaleToggle.vue',
)
const BACK_LINK = join(
  process.cwd(),
  'src/modules/core/components/BackLink/BackLink.vue',
)

function readVue(path: string): string {
  return readFileSync(path, 'utf8')
}

/** Slice of `AppTopBar.vue` for the hub/home `NuxtLink` (`:to="homeTo"`). */
function homeNuxtLinkBlock(source: string): string {
  const anchor = ':to="homeTo"'
  const idx = source.indexOf(anchor)
  expect(idx, 'AppTopBar home NuxtLink').toBeGreaterThan(-1)
  const start = source.lastIndexOf('<NuxtLink', idx)
  const end = source.indexOf('</NuxtLink>', idx)
  expect(start, 'NuxtLink start').toBeGreaterThan(-1)
  expect(end, 'NuxtLink end').toBeGreaterThan(-1)
  return source.slice(start, end + '</NuxtLink>'.length)
}

/** Class string from the `iconOnly` ternary on BackLink's NuxtLink. */
function backLinkIconOnlyClass(source: string): string {
  const match = source.match(/iconOnly\s*\?\s*'([^']*)'/)
  expect(match, 'BackLink iconOnly class branch').toBeTruthy()
  return match![1]!
}

describe('shared chrome 44px class targets', () => {
  it('AppTopBar inner row stays h-12', () => {
    const source = readVue(APP_TOP_BAR)
    expect(
      source,
      'AppTopBar inner row must use flex h-12',
    ).toMatch(/flex\s+h-12\b/)
  })

  it('AppTopBar home NuxtLink uses h-11 and backTo icon width w-11', () => {
    const source = readVue(APP_TOP_BAR)
    expect(source, 'AppTopBar.vue').toMatch(/\bh-11\b/)

    const home = homeNuxtLinkBlock(source)
    expect(home, 'home control must not use h-10').not.toMatch(/\bh-10\b/)
    expect(home, 'home control must include h-11').toMatch(/\bh-11\b/)
    expect(
      home,
      'backTo icon-width branch must not use w-10',
    ).not.toMatch(/\bw-10\b/)
    expect(
      home,
      'backTo icon-width branch must include w-11',
    ).toMatch(/backTo\s*\?\s*'[^']*\bw-11\b/)
  })

  it('ThemeToggle uses h-11 and w-11', () => {
    const source = readVue(THEME_TOGGLE)
    expect(source, 'ThemeToggle.vue').toMatch(/\bh-11\b/)
    expect(source, 'ThemeToggle must not use h-10').not.toMatch(/\bh-10\b/)
    expect(source, 'ThemeToggle must include w-11').toMatch(/\bw-11\b/)
  })

  it('LocaleToggle buttons use h-11 and min-w-11 without outer p-0.5', () => {
    const source = readVue(LOCALE_TOGGLE)
    expect(source, 'LocaleToggle.vue').toMatch(/\bh-11\b/)
    expect(source, 'LocaleToggle must not use h-9').not.toMatch(/\bh-9\b/)
    expect(source, 'LocaleToggle must not use min-w-9').not.toMatch(
      /\bmin-w-9\b/,
    )
    expect(source, 'LocaleToggle must include min-w-11').toMatch(/\bmin-w-11\b/)

    const outerMatch = source.match(
      /<div\s+class="([^"]*)"[\s\S]*?role="group"/,
    )
    expect(outerMatch, 'LocaleToggle outer wrapper class').toBeTruthy()
    const outerClass = outerMatch![1]!
    expect(outerClass, 'outer wrapper must keep border').toMatch(/\bborder\b/)
    expect(
      outerClass,
      'outer wrapper must not use p-0.5 (overflows h-12 row)',
    ).not.toMatch(/\bp-0\.5\b/)
  })

  it('BackLink uses h-11 and iconOnly width w-11', () => {
    const source = readVue(BACK_LINK)
    expect(source, 'BackLink.vue').toMatch(/\bh-11\b/)
    expect(source, 'BackLink must not use h-10').not.toMatch(/\bh-10\b/)

    const iconOnlyClass = backLinkIconOnlyClass(source)
    expect(iconOnlyClass, 'iconOnly branch must not use w-10').not.toMatch(
      /\bw-10\b/,
    )
    expect(
      source,
      'iconOnly branch must include w-11',
    ).toMatch(/iconOnly\s*\?\s*'[^']*\bw-11\b/)
  })
})