<script setup lang="ts">
import CodeExample from '@/modules/study-pages/components/CodeExample/CodeExample.vue'
import CommonMistakes from '@/modules/study-pages/components/CommonMistakes/CommonMistakes.vue'
import KeyPoints from '@/modules/study-pages/components/KeyPoints/KeyPoints.vue'
import SelfCheck from '@/modules/study-pages/components/SelfCheck/SelfCheck.vue'
import StudyTable from '@/modules/study-pages/components/StudyTable/StudyTable.vue'
import type { StudySectionView } from '@/modules/study-pages/types/entities/study-section-view.type'
import { STUDY_BLOCK_HEADING_CLASS } from '@/modules/study-pages/utils/study-class.util'
import { renderFdeDetail } from '@/modules/study-pages/utils/study-markdown.util'

// A code block or diagram keeps its frame, in the colours of the app's other code blocks, and scrolls inside it. It can
// take focus, so it stays clear of the phone bar. Paper may drop the fill, so print uses the text colour, and wraps
// long lines, which would otherwise be cut off.
const CODE_CLASS = '[&_pre]:scroll-mt-16 [&_pre]:rounded-[10px] [&_pre]:border [&_pre]:border-line [&_pre]:bg-[var(--code-bg)] [&_pre]:p-3 [&_pre]:text-[13px] [&_pre]:leading-[1.6] [&_pre]:text-[var(--code-fg)] print:[&_pre]:whitespace-pre-wrap print:[&_pre]:break-words print:[&_pre]:bg-transparent print:[&_pre]:text-ink'
// Headings written in pack text stay the size of the body.
const MARKDOWN_CLASS = `mt-1 min-w-0 break-words text-base leading-relaxed text-ink [&>*]:my-2 [&>:first-child]:mt-0 [&>:last-child]:mb-0 [&_ul]:list-disc [&_ul]:pl-[22px] [&_ol]:list-decimal [&_ol]:pl-[22px] [&_blockquote]:pl-4 [&_h1]:text-base [&_h2]:text-base [&_h3]:text-base [&_h4]:text-base [&_:is(h1,h2,h3,h4,h5,h6)]:font-bold ${CODE_CLASS}`

const props = defineProps<{ section: StudySectionView }>()
const { t } = useI18n()

// A part the pack leaves empty gets no heading. A table with no cell, an empty diagram or an empty example is not drawn.
const blocks = computed(() => {
  const { summary, explanation, tables, diagrams, codeExamples } = props.section
  return [
    { label: t('studyPages.summary'), text: summary, tables: [], diagrams: [], code: [] },
    { label: t('studyPages.explanation'), text: explanation, tables: tables.filter((table) => table.headers.length || table.rows.some((row) => row.length)), diagrams: diagrams.filter(Boolean), code: codeExamples.map((example) => example.code).filter(Boolean) },
  ].filter((block) => block.text || block.tables.length || block.diagrams.length || block.code.length)
})
</script>

<template>
  <div v-for="block in blocks" :key="block.label" class="mt-6 first:mt-4">
    <h3 :class="STUDY_BLOCK_HEADING_CLASS">{{ block.label }}</h3>
    <!-- Pack text reaches the page as markup only through this renderer, which prints raw HTML as text. -->
    <div v-if="block.text" :class="MARKDOWN_CLASS" v-html="renderFdeDetail(block.text)" />
    <StudyTable v-for="(table, index) in block.tables" :key="index" :headers="table.headers" :rows="table.rows" class="mt-2 [h3+&]:mt-1" />
    <!-- A diagram is text as the pack wrote it. Nothing runs it. -->
    <div v-if="block.diagrams.length" :class="CODE_CLASS" class="mt-2 [&>*+*]:mt-2 [h3+&]:mt-1">
      <pre v-for="(diagram, index) in block.diagrams" :key="index" tabindex="0" class="max-w-full overflow-x-auto">{{ diagram }}</pre>
    </div>
    <div v-if="block.code.length" :class="CODE_CLASS" class="mt-2 [&>*+*]:mt-2 [h3+&]:mt-1">
      <CodeExample v-for="(code, index) in block.code" :key="index" :code="code" />
    </div>
  </div>
  <div v-if="section.keyPoints.length" class="mt-6 first:mt-4">
    <h3 :class="STUDY_BLOCK_HEADING_CLASS">{{ t('studyPages.keyPoints') }}</h3>
    <div :class="MARKDOWN_CLASS"><KeyPoints :items="section.keyPoints" /></div>
  </div>
  <div v-if="section.commonMistakes.length" class="mt-6 first:mt-4">
    <h3 :class="STUDY_BLOCK_HEADING_CLASS">{{ t('studyPages.commonMistakes') }}</h3>
    <div :class="MARKDOWN_CLASS"><CommonMistakes :items="section.commonMistakes" /></div>
  </div>
  <div v-if="section.selfCheck.length" class="mt-6 first:mt-4">
    <h3 :class="STUDY_BLOCK_HEADING_CLASS">{{ t('studyPages.selfCheck') }}</h3>
    <!-- The look of pack text is for each answer. The inner box takes the outer margins, so the gap stays between questions. -->
    <div :class="MARKDOWN_CLASS">
      <div class="[&>*+*]:mt-4">
        <SelfCheck v-for="(item, index) in section.selfCheck" :key="index" :question="item.question" :answer="item.answer" />
      </div>
    </div>
  </div>
</template>
