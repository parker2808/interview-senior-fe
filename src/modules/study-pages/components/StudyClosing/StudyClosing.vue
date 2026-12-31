<script setup lang="ts">
import StudyCollapsibleSection from '@/modules/study-pages/components/StudyCollapsibleSection/StudyCollapsibleSection.vue'
import type { StudyClosingView } from '@/modules/study-pages/types/entities/study-section-view.type'
import { STUDY_CLOSING_IDS } from '@/modules/study-pages/utils/study-toc-model.util'

// The blocks after the interview questions, each closed and drawn only when its list has entries. Pack text is
// written as text, never as markup. The mapping has checked `href`: a source without one is not a link.
defineProps<{
  questionsToAsk: StudyClosingView['questionsToAsk']
  checklist: StudyClosingView['checklist']
  sources: StudyClosingView['sources']
}>()
const { t } = useI18n()
const LIST = 'mt-2 break-words text-base leading-relaxed text-ink'
</script>

<template>
  <StudyCollapsibleSection v-if="questionsToAsk.length" :id="STUDY_CLOSING_IDS.questionsToAsk" :title="t('studyPages.askInterviewer')" class="mt-4">
    <ul :class="LIST" class="list-disc pl-[22px]">
      <li v-for="(question, index) in questionsToAsk" :key="index">{{ question }}</li>
    </ul>
  </StudyCollapsibleSection>
  <StudyCollapsibleSection v-if="checklist.length" :id="STUDY_CLOSING_IDS.checklist" :title="t('studyPages.checklist')" class="mt-4">
    <!-- A plain list until the checklist slice fills this slot with boxes it can save. -->
    <slot name="checklist" :items="checklist">
      <ul :class="LIST" class="list-disc pl-[22px]">
        <li v-for="item in checklist" :key="item.id">{{ item.text }}</li>
      </ul>
    </slot>
  </StudyCollapsibleSection>
  <StudyCollapsibleSection v-if="sources.length" :id="STUDY_CLOSING_IDS.sources" :title="t('studyPages.sources')" class="mt-4">
    <ul :class="LIST">
      <li v-for="(source, index) in sources" :key="index">
        <!-- A new tab keeps the reader's place. The other site gets no handle on this page and no address of it. -->
        <a v-if="source.href" :href="source.href" target="_blank" rel="noopener noreferrer" class="block min-h-11 py-2.5 font-semibold text-accent-ink underline underline-offset-2 hover:decoration-2">{{ source.title }}<span aria-hidden="true" class="ml-1">↗</span></a>
        <span v-else class="block py-2.5">{{ source.title }}</span>
      </li>
    </ul>
  </StudyCollapsibleSection>
</template>
