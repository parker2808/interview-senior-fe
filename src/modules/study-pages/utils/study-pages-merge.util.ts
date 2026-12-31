import type { StudyPageMenuEntry } from '@/modules/study-pages/types/entities/study-page.type'

export type StudyMenuCard = StudyPageMenuEntry & { locked?: true }

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

function nonBlankString(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== ''
}

function localizedPair(value: unknown): { en: string; vi: string } | null {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null
  const record = value as Record<string, unknown>
  if (!nonBlankString(record.en) || !nonBlankString(record.vi)) return null
  return { en: record.en, vi: record.vi }
}

function rowToCard(row: unknown): StudyMenuCard | null {
  if (row === null || typeof row !== 'object' || Array.isArray(row)) return null
  const record = row as Record<string, unknown>
  if (typeof record.slug !== 'string' || !SLUG_PATTERN.test(record.slug)) return null
  const title = localizedPair(record.title)
  const description = localizedPair(record.description)
  if (!title || !description) return null
  if (typeof record.order !== 'number' || !Number.isInteger(record.order)) return null
  const slug = record.slug
  return {
    kind: 'vue',
    path: `/study-pages/${slug}`,
    title: { en: title.en, vi: title.vi },
    description: { en: description.en, vi: description.vi },
    order: record.order,
    locked: true,
  }
}

/** null when the answer is not a list. */
export function toPackMenuCards(answer: unknown): StudyMenuCard[] | null {
  if (!Array.isArray(answer)) return null
  const cards: StudyMenuCard[] = []
  for (const row of answer) {
    const card = rowToCard(row)
    if (card) cards.push(card)
  }
  return cards
}

function sortPacks(packs: StudyMenuCard[]): StudyMenuCard[] {
  return [...packs].sort((left, right) => {
    if (left.order !== right.order) return left.order - right.order
    const ls = left.path.slice('/study-pages/'.length)
    const rs = right.path.slice('/study-pages/'.length)
    return ls < rs ? -1 : ls > rs ? 1 : 0
  })
}

export function mergeStudyMenu(
  fixed: readonly StudyPageMenuEntry[],
  packs: readonly StudyMenuCard[],
): StudyMenuCard[] {
  const sortedFixed = [...fixed].sort((a, b) => a.order - b.order)
  const sortedPacks = sortPacks([...packs])
  const seen = new Set(sortedFixed.map((entry) => entry.path))
  const filteredPacks: StudyMenuCard[] = []
  for (const pack of sortedPacks) {
    if (seen.has(pack.path)) continue
    seen.add(pack.path)
    filteredPacks.push(pack)
  }
  return [...sortedFixed, ...filteredPacks]
}