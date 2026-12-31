<script setup lang="ts">
import { highlightSnippet } from '@/modules/knowledge-base/utils/search-text.util'
import { plainStudyText, renderFdeDetail } from '@/modules/study-pages/utils/study-markdown.util'
import type { LocaleCode } from '@/modules/content/types'
import type { StudyQaItem, StudySnippet, StudyTextFormat } from '@/modules/study-pages/types/entities/study-view.type'

const props = withDefaults(defineProps<{
  item: StudyQaItem
  langs: LocaleCode[]
  open: boolean
  shortFormat: StudyTextFormat
  labels: { show: string; hide: string }
  snippet?: StudySnippet
  variant?: 'card' | 'flat'
}>(), { snippet: undefined, variant: 'card' })
const emit = defineEmits<{ toggle: [id: string] }>()

// `card` is a box of its own. `flat` goes inside a study section: a divider, no box and no text above 16 px. Pack
// markdown reads there as in a lesson: small headings, a quote that is indented, and no line or stripe of its own.
const FLAT_MARKDOWN = '[&>:first-child]:mt-0 [&_h1]:text-base [&_h2]:text-base [&_h3]:text-base [&_h4]:text-base [&_:is(h1,h2,h3,h4,h5,h6)]:font-bold [&_h2]:border-0 [&_h2]:pb-0 [&_hr]:border-0 [&_blockquote]:border-0 [&_blockquote]:pl-4 [&_blockquote]:text-ink'
const LOOKS = {
  card: {
    root: 'rounded-2xl border border-line bg-surface-elevated p-4 shadow-sm sm:p-6',
    heading: 'h2',
    question: 'text-lg font-bold leading-snug text-ink sm:text-xl',
    answer: 'mt-4',
    short: 'text-base font-semibold leading-relaxed text-ink sm:text-lg',
    markdown: '',
    detail: 'mt-3 border-t border-line pt-3',
    detailLang: 'mb-4',
    detailText: 'text-sm leading-7 text-ink sm:text-base',
  },
  flat: {
    root: 'border-t border-line pt-4',
    heading: 'h3',
    question: 'text-base font-bold leading-snug text-ink',
    answer: 'mt-1.5',
    short: 'text-base leading-relaxed text-ink',
    markdown: FLAT_MARKDOWN,
    detail: 'mt-2',
    detailLang: 'mb-4 last:mb-0',
    detailText: 'text-base leading-relaxed text-ink',
  },
}
const look = computed(() => LOOKS[props.variant])

function questionLang(): LocaleCode {
  return props.langs.includes('vi') ? 'vi' : 'en'
}
</script>

<template>
  <article :id="item.id" :class="look.root">
    <div class="flex flex-wrap items-start justify-between gap-2">
      <div class="min-w-0 flex-1">
        <div v-if="$slots.meta" class="mb-2 flex flex-wrap items-center gap-2 text-xs font-semibold text-accent-ink">
          <slot name="meta" />
        </div>
        <component :is="look.heading" :class="look.question" :lang="questionLang()">{{ item.question[questionLang()] }}</component>
      </div>
      <slot name="actions" />
    </div>
    <div v-if="snippet" class="mt-2 border-l-2 border-accent pl-3 text-sm leading-relaxed text-ink-muted">
      <span v-if="snippet.prefix" class="font-semibold">{{ snippet.prefix }}</span>
      <span v-html="highlightSnippet(snippet.text, snippet.term, 170)" />
    </div>
    <div v-for="lang in langs" :key="lang" :class="look.answer" :lang="lang">
      <p v-if="langs.length > 1" class="mb-1 text-xs font-bold uppercase text-accent-ink">{{ lang }}</p>
      <div v-if="shortFormat === 'markdown'" class="prose-doc min-w-0 max-w-full break-words" :class="[look.short, look.markdown]" v-html="renderFdeDetail(item.shortAnswer[lang])" />
      <p v-else :class="look.short">{{ plainStudyText(item.shortAnswer[lang]) }}</p>
      <ul v-if="item.keyPoints.length" class="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink-muted sm:text-base">
        <li v-for="(point, index) in item.keyPoints" :key="index">
          <div v-if="shortFormat === 'markdown'" class="prose-doc min-w-0 max-w-full break-words" :class="look.markdown" v-html="renderFdeDetail(point[lang])" />
          <template v-else>{{ plainStudyText(point[lang]) }}</template>
        </li>
      </ul>
    </div>
    <button type="button" class="mt-4 min-h-11 rounded-lg border border-line px-3 py-2 text-sm font-semibold text-accent-ink hover:bg-accent-soft" :aria-expanded="open" @click="emit('toggle', item.id)">{{ open ? labels.hide : labels.show }}</button>
    <div v-if="open" :class="look.detail">
      <div v-for="lang in langs" :key="lang" :lang="lang" :class="look.detailLang">
        <p v-if="langs.length > 1" class="mb-1 text-xs font-bold uppercase text-accent-ink">{{ lang }}</p>
        <div class="prose-doc min-w-0 max-w-full break-words" :class="[look.detailText, look.markdown]" v-html="renderFdeDetail(item.detail[lang])" />
      </div>
    </div>
  </article>
</template>