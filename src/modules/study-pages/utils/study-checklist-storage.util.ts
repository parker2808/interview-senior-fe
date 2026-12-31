// Which checklist items of a study pack are ticked, kept in this browser. A value holds item ids only:
// no pack text, PIN or token. It stays when the PIN session ends.
// scripts/check-study-lock.mjs records the hash of this file and runs it: any edit here needs a reviewed change there.

const PREFIX = 'study-checklist:'
// The schema's slug rule. A text with a space never passes, so a line of pack text is not stored.
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const isSlug = (value: unknown) => typeof value === 'string' && SLUG.test(value)

function checkedIn(saved: unknown): unknown[] {
  if (typeof saved !== 'object' || saved === null || !('v' in saved) || !('checked' in saved)) return []
  return saved.v === 1 && Array.isArray(saved.checked) ? saved.checked : []
}

/** The saved item ids that the pack still has, in the pack's order. Anything unreadable is no progress. */
export function readStudyChecklist(slug: string, ids: readonly string[]): string[] {
  if (!isSlug(slug)) return []
  try {
    const checked = checkedIn(JSON.parse(localStorage.getItem(PREFIX + slug) ?? 'null'))
    return ids.filter((id) => isSlug(id) && checked.includes(id))
  } catch {
    return [] // no storage, blocked storage or a value that is not JSON
  }
}

/** Saves the ticked ids that the pack still has; none removes the entry. False when the browser did not save. */
export function writeStudyChecklist(slug: string, ids: readonly string[], ticked: readonly string[]): boolean {
  if (!isSlug(slug)) return false
  const checked = ids.filter((id) => isSlug(id) && ticked.includes(id))
  try {
    if (checked.length) localStorage.setItem(PREFIX + slug, JSON.stringify({ v: 1, checked }))
    else localStorage.removeItem(PREFIX + slug)
    return true
  } catch {
    return false // no storage, blocked storage or a full quota
  }
}
