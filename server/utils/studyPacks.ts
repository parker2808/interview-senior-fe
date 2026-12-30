import type {
  StudyPack,
  StudyPackIndex,
} from '@/modules/study-pages/types/entities/study-pack.type'
import { readContentJsonOptional } from './contentStore'
import { isSixDigitPasscode } from './editAuth'

export type StudyPackDetail = StudyPack

const SLUG_CHARSET = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function studyPinConfigured(): boolean {
  return isSixDigitPasscode(
    process.env.INTERVIEW_PASSCODE || process.env.EDIT_PASSCODE || '',
  )
}

// Returns every index row, drafts included. Callers must filter on status.
export async function readStudyPackIndex(): Promise<StudyPackIndex> {
  const data = await readContentJsonOptional('study-packs/index.json')
  if (!data || !Array.isArray(data)) return []
  return data as StudyPackIndex
}

export async function readPublishedStudyPack(
  slug: string,
): Promise<StudyPackDetail | null> {
  if (!SLUG_CHARSET.test(slug)) return null
  const index = await readStudyPackIndex()
  const row = index.find((r) => r?.slug === slug && r.status === 'published')
  if (!row) return null
  const pack = await readContentJsonOptional(
    `study-packs/${row.slug}/pack.json`,
  )
  const detail = pack as StudyPack | null
  if (!detail || detail.slug !== row.slug || detail.status !== 'published') return null
  return detail
}
