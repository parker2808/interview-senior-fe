import type { StudyPackIndex } from '@/modules/study-pages/types/entities/study-pack.type'
import { readStudyPackIndex } from '../../utils/studyPacks'

export type StudyPageMenuItem = Omit<StudyPackIndex[number], 'status'> & { locked: true }

export default defineEventHandler(async (event) => {
  setHeader(event, 'Cache-Control', 'private, no-store')
  try {
    const rows = await readStudyPackIndex()
    return rows
      .filter((row) => row?.status === 'published')
      .map(({ slug, title, description, topicTags, order }): StudyPageMenuItem =>
        ({ slug, title, description, topicTags, order, locked: true }))
  } catch {
    const statusCode = 500
    const statusMessage = 'Study pages unavailable'
    setResponseStatus(event, statusCode, statusMessage)
    return { statusCode, statusMessage }
  }
})
