const STUDY_SECTION = 'details[data-study-section]'

export function openStudyTarget(target: Element): void {
  for (let node: Element | null = target; node; node = node.parentElement) {
    if (node.tagName === 'DETAILS') (node as HTMLDetailsElement).open = true
  }
  for (const child of Array.from(target.children)) {
    if (child.tagName === 'DETAILS' && child.hasAttribute('data-study-section')) {
      ;(child as HTMLDetailsElement).open = true
    }
  }
}

export function revealStudyTarget(id: string): Element | null {
  const target = document.getElementById(id)
  if (!target) return null
  openStudyTarget(target)
  target.scrollIntoView({ block: 'start' })
  return target
}

export function setStudySectionsOpen(root: ParentNode, open: boolean): void {
  for (const details of Array.from(root.querySelectorAll<HTMLDetailsElement>(STUDY_SECTION))) {
    details.open = open
  }
}
