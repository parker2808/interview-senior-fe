import type { Localized } from '@/modules/content/types'
import type { StudyJdSummaryModel } from '@/modules/study-pages/types/entities/study-view.type'

const REQUIREMENT_IDS = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6']

export function buildFdeJdSummary(t: (key: string) => string): StudyJdSummaryModel {
  const current = (key: string): Localized => {
    const text = t(key)
    return { en: text, vi: text }
  }
  return {
    role: current('fde.jdRole'),
    requirements: REQUIREMENT_IDS.map((id) => current(`fde.jdSummary.${id}`)),
    purpose: current('fde.jdPurpose'),
  }
}
