import type { StudyPack, StudySection } from '@/modules/study-pages/types/entities/study-pack.type'
import { readContentJsonOptional } from './contentStore'

const TOPIC_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

async function readSharedTopic(id: string): Promise<StudySection> {
  // Checked before the id is joined into a path.
  const topic = TOPIC_ID.test(id)
    ? await readContentJsonOptional<StudySection>(`study-topics/${id}.json`)
    : null
  if (topic?.id !== id) throw new Error('Unresolved shared topic')
  return topic
}

/**
 * The pack with its shared topics appended to its own sections, in ref order.
 * Call only after the session and published-pack checks. Knowledge-base refs stay as written.
 */
export async function resolveStudyRefs(pack: StudyPack): Promise<StudyPack> {
  if (!pack.sharedTopicRefs?.length) return pack
  const topics = await Promise.all(pack.sharedTopicRefs.map(readSharedTopic))
  return { ...pack, sections: [...pack.sections, ...topics] }
}
