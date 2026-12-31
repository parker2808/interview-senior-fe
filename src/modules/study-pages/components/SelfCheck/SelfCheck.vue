<script setup lang="ts">
import { renderFdeDetail } from '@/modules/study-pages/utils/study-markdown.util'

// One self-check question of a lesson. The answer is pack text: it is in the page only while the reader has it
// open, and every question starts closed. StudySection gives the heading and the look of the answer. The answer
// reaches the page as markup only through this renderer, which prints raw HTML as text.
defineProps<{ question: string; answer: string }>()
const { t } = useI18n()
const open = ref(false)
</script>

<template>
  <div class="border-t border-line pt-4">
    <p>{{ question }}</p>
    <button type="button" class="mt-2 min-h-11 rounded-lg border border-line px-3 py-2 text-sm font-semibold text-accent-ink hover:bg-accent-soft print:hidden" :aria-expanded="open" @click="open = !open">{{ t(open ? 'studyPages.hideAnswer' : 'studyPages.showAnswer') }}</button>
    <div v-if="open" class="mt-2 [&>*+*]:mt-2" v-html="renderFdeDetail(answer)" />
  </div>
</template>
