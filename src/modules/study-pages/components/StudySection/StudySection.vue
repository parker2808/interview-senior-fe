<script setup lang="ts">
import CommonMistakes from '@/modules/study-pages/components/CommonMistakes/CommonMistakes.vue'
import KeyPoints from '@/modules/study-pages/components/KeyPoints/KeyPoints.vue'
import type { StudySectionView } from '@/modules/study-pages/types/entities/study-section-view.type'
import { STUDY_BLOCK_HEADING_CLASS } from '@/modules/study-pages/utils/study-class.util'
import { renderFdeDetail } from '@/modules/study-pages/utils/study-markdown.util'

// A code block keeps its frame, in the colours of the app's other code blocks, and scrolls inside it. It can take
// focus, so it stays clear of the phone bar. Paper may drop the fill, so print uses the text colour.
const CODE_CLASS = '[&_pre]:scroll-mt-16 [&_pre]:rounded-[10px] [&_pre]:border [&_pre]:border-line [&_pre]:bg-[var(--code-bg)] [&_pre]:p-3 [&_pre]:text-[13px] [&_pre]:leading-[1.6] [&_pre]:text-[var(--code-fg)] print:[&_pre]:bg-transparent print:[&_pre]:text-ink'
// Headings written in pack text stay the size of the body.
const MARKDOWN_CLASS = `mt-1 min-w-0 break-words text-base leading-relaxed text-ink [&>*]:my-2 [&>:first-child]:mt-0 [&>:last-child]:mb-0 [&_ul]:list-disc [&_ul]:pl-[22px] [&_ol]:list-decimal [&_ol]:pl-[22px] [&_blockquote]:pl-4 [&_h1]:text-base [&_h2]:text-base [&_h3]:text-base [&_h4]:text-base [&_:is(h1,h2,h3,h4,h5,h6)]:font-bold ${CODE_CLASS}`

const props = defineProps<{ section: StudySectionView }>()
const { t } = useI18n()

// A part the pack leaves empty gets no heading.
const blocks = computed(() => [
  { label: t('studyPages.summary'), text: props.section.summary },
  { label: t('studyPages.explanation'), text: props.section.explanation },
].filter((block) => block.text))
</script>

<template>
  <div v-for="block in blocks" :key="block.label" class="mt-6 first:mt-4">
    <h3 :class="STUDY_BLOCK_HEADING_CLASS">{{ block.label }}</h3>
    <!-- Pack text reaches the page as markup only through this renderer, which prints raw HTML as text. -->
    <div :class="MARKDOWN_CLASS" v-html="renderFdeDetail(block.text)" />
  </div>
  <div v-if="section.keyPoints.length" class="mt-6 first:mt-4">
    <h3 :class="STUDY_BLOCK_HEADING_CLASS">{{ t('studyPages.keyPoints') }}</h3>
    <div :class="MARKDOWN_CLASS"><KeyPoints :items="section.keyPoints" /></div>
  </div>
  <div v-if="section.commonMistakes.length" class="mt-6 first:mt-4">
    <h3 :class="STUDY_BLOCK_HEADING_CLASS">{{ t('studyPages.commonMistakes') }}</h3>
    <div :class="MARKDOWN_CLASS"><CommonMistakes :items="section.commonMistakes" /></div>
  </div>
</template>
