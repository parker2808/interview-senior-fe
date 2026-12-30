import type { FdeEntry } from '@/modules/fde/types/entities/fde-content.type'
import type { FdeSearchHit } from '@/modules/fde/utils/fde-search.util'
import { plainStudyText } from '@/modules/study-pages/utils/study-markdown.util'
import type { StudyQaItem, StudySnippet } from '@/modules/study-pages/types/entities/study-view.type'

export function toFdeQaItem(entry: FdeEntry): StudyQaItem {
  return {
    id: entry.id,
    question: { en: plainStudyText(entry.title.en), vi: plainStudyText(entry.title.vi) },
    shortAnswer: entry.shortAnswer,
    keyPoints: entry.keyPoints,
    detail: entry.detail,
  }
}

export function toFdeStudySnippet(
  hit: FdeSearchHit,
  query: string,
  languageMode: 'en' | 'vi' | 'both',
): StudySnippet | undefined {
  if (!query || !hit.score) return undefined
  const snippet: StudySnippet = { text: hit.snippet, term: hit.matchTerm }
  if (languageMode !== 'both' && hit.matchedLang !== languageMode) {
    snippet.prefix = `${hit.matchedLang.toUpperCase()}: `
  }
  return snippet
}
