<script setup lang="ts">
import { highlightSnippet } from '@/modules/knowledge-base/utils/search-text.util'
import { plainStudyText, renderFdeDetail } from '@/modules/study-pages/utils/study-markdown.util'
import type { LocaleCode } from '@/modules/content/types'
import type { StudyQaItem, StudySnippet, StudyTextFormat } from '@/modules/study-pages/types/entities/study-view.type'

const props = defineProps<{
  item: StudyQaItem
  langs: LocaleCode[]
  open: boolean
  shortFormat: StudyTextFormat
  labels: { show: string; hide: string }
  snippet?: StudySnippet
}>()
const emit = defineEmits<{ toggle: [id: string] }>()

function questionLang(): LocaleCode {
  return props.langs.includes('vi') ? 'vi' : 'en'
}
</script>

<template>
  <article :id="item.id" class="rounded-2xl border border-line bg-surface-elevated p-4 shadow-sm sm:p-6">
    <div class="flex flex-wrap items-start justify-between gap-2">
      <div class="min-w-0 flex-1">
        <div v-if="$slots.meta" class="mb-2 flex flex-wrap items-center gap-2 text-xs font-semibold text-accent-ink">
          <slot name="meta" />
        </div>
        <h2 class="text-lg font-bold leading-snug text-ink sm:text-xl" :lang="questionLang()">{{ item.question[questionLang()] }}</h2>
      </div>
      <slot name="actions" />
    </div>
    <div v-if="snippet" class="mt-2 border-l-2 border-accent pl-3 text-sm leading-relaxed text-ink-muted">
      <span v-if="snippet.prefix" class="font-semibold">{{ snippet.prefix }}</span>
      <span v-html="highlightSnippet(snippet.text, snippet.term, 170)" />
    </div>
    <div v-for="lang in langs" :key="lang" class="mt-4" :lang="lang">
      <p v-if="langs.length > 1" class="mb-1 text-xs font-bold uppercase text-accent-ink">{{ lang }}</p>
      <div v-if="shortFormat === 'markdown'" class="prose-doc min-w-0 max-w-full break-words text-base font-semibold leading-relaxed text-ink sm:text-lg" v-html="renderFdeDetail(item.shortAnswer[lang])" />
      <p v-else class="text-base font-semibold leading-relaxed text-ink sm:text-lg">{{ plainStudyText(item.shortAnswer[lang]) }}</p>
      <ul v-if="item.keyPoints.length" class="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink-muted sm:text-base">
        <li v-for="(point, index) in item.keyPoints" :key="index">
          <div v-if="shortFormat === 'markdown'" class="prose-doc min-w-0 max-w-full break-words" v-html="renderFdeDetail(point[lang])" />
          <template v-else>{{ plainStudyText(point[lang]) }}</template>
        </li>
      </ul>
    </div>
    <button type="button" class="mt-4 min-h-11 rounded-lg border border-line px-3 py-2 text-sm font-semibold text-accent-ink hover:bg-accent-soft" :aria-expanded="open" @click="emit('toggle', item.id)">{{ open ? labels.hide : labels.show }}</button>
    <div v-if="open" class="mt-3 border-t border-line pt-3">
      <div v-for="lang in langs" :key="lang" :lang="lang" class="mb-4">
        <p v-if="langs.length > 1" class="mb-1 text-xs font-bold uppercase text-accent-ink">{{ lang }}</p>
        <div class="prose-doc min-w-0 max-w-full break-words text-sm leading-7 text-ink sm:text-base" v-html="renderFdeDetail(item.detail[lang])" />
      </div>
    </div>
  </article>
</template>