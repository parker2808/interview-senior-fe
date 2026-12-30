import { afterEach, describe, expect, it, vi } from 'vitest'

// Runs the real study reveal util with a small fake DOM.
const reveal = () => import('@/modules/study-pages/utils/study-reveal.util')

interface Fake {
  tagName: string
  props: Record<string, any>
  open: boolean
  children: Fake[]
  parentElement: Fake | null
  scrolled: unknown[]
  contains(other: Fake): boolean
  hasAttribute(name: string): boolean
  scrollIntoView(options: unknown): void
}

function element(tag: string): Fake {
  return {
    tagName: tag.toUpperCase(),
    props: {},
    open: false,
    children: [],
    parentElement: null,
    scrolled: [],
    contains(other) {
      return other === this || this.children.some((child) => child.contains(other))
    },
    hasAttribute(name) {
      return name in this.props
    },
    scrollIntoView(options) {
      this.scrolled.push(options)
    },
  }
}

function tree(tag: string, props: Record<string, string>, ...children: Fake[]): Fake {
  const made = element(tag)
  made.props = props
  for (const child of children) child.parentElement = made
  made.children = children
  return made
}

const walk = (from: Fake): Fake[] => [from, ...from.children.flatMap(walk)]
const byId = (roots: Fake[]) => (id: string) => roots.flatMap(walk).find((node) => node.props.id === id) ?? null
const SECTION = { 'data-study-section': '' }

describe('study collapsible section', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('U1 openStudyTarget opens ancestors, itself and only the direct child section', async () => {
    const deep = tree('details', SECTION)
    const direct = tree('details', SECTION)
    const plain = tree('details', {})
    const target = tree('details', {}, direct, plain, tree('div', {}, deep))
    const outer = tree('details', {}, tree('div', {}, target))
    ;(await reveal()).openStudyTarget(target as unknown as Element)
    expect([outer, target, direct, plain, deep].map((node) => node.open)).toEqual([true, true, true, false, false])
  })

  it('U2 revealStudyTarget opens, scrolls to the start and returns the target', async () => {
    const target = tree('p', { id: 'here' })
    const holder = tree('details', {}, target)
    vi.stubGlobal('document', { getElementById: byId([holder]) })
    const { revealStudyTarget } = await reveal()
    expect(revealStudyTarget('here')).toBe(target)
    expect([holder.open, target.scrolled]).toEqual([true, [{ block: 'start' }]])
    expect(revealStudyTarget('missing')).toBeNull()
  })

  it('U3 setStudySectionsOpen changes study sections only', async () => {
    const sections = [tree('details', SECTION), tree('details', SECTION)]
    const answer = tree('details', {})
    const root = {
      querySelectorAll: (selector: string) =>
        [...sections, answer].filter((node) => selector === 'details' || (selector === 'details[data-study-section]' && node.hasAttribute('data-study-section'))),
    } as unknown as ParentNode
    const { setStudySectionsOpen } = await reveal()
    setStudySectionsOpen(root, true)
    expect([...sections, answer].map((node) => node.open)).toEqual([true, true, false])
    setStudySectionsOpen(root, false)
    expect(sections.map((node) => node.open)).toEqual([false, false])
  })
})
