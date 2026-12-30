<script setup lang="ts">
import StudyCollapsibleSection from '@/modules/study-pages/components/StudyCollapsibleSection/StudyCollapsibleSection.vue'
import { STUDY_BLOCK_HEADING_CLASS } from '@/modules/study-pages/utils/study-class.util'
import { plainStudyText, renderFdeDetail } from '@/modules/study-pages/utils/study-markdown.util'
import type { LocaleCode } from '@/modules/content/types'
import type { StudyJdSummaryModel, StudyTextFormat } from '@/modules/study-pages/types/entities/study-view.type'

const MARKDOWN_CLASS = 'min-w-0 break-words [&>*]:my-2 [&>:first-child]:mt-0 [&>:last-child]:mb-0 [&_ul]:list-disc [&_ul]:pl-[22px] [&_ol]:list-decimal [&_ol]:pl-[22px]'

const props = defineProps<{
  id: string
  model: StudyJdSummaryModel
  langs: LocaleCode[]
  format: StudyTextFormat
  labels: { role: string; purpose: string }
}>()

const { locale } = useI18n()
const hasRole = computed(() => Boolean(props.model.role) || props.model.requirements.length > 0)
</script>

<template>
  <StudyCollapsibleSection :id="id" class="mt-4 mb-8" :title="hasRole ? labels.role : labels.purpose" :title-class="STUDY_BLOCK_HEADING_CLASS">
    <div v-for="(lang, index) in langs" :key="lang" :lang="lang === locale ? undefined : lang" class="text-base leading-[1.6]" :class="index ? 'mt-8 text-ink-muted' : 'text-ink'">
      <template v-if="hasRole">
        <h2 v-if="index" :class="STUDY_BLOCK_HEADING_CLASS" :lang="lang === locale ? undefined : locale">{{ labels.role }}</h2>
        <template v-if="model.role">
          <div v-if="format === 'markdown'" class="mt-1" :class="MARKDOWN_CLASS" v-html="renderFdeDetail(model.role[lang])" />
          <p v-else class="mt-1">{{ plainStudyText(model.role[lang]) }}</p>
        </template>
        <ul v-if="model.requirements.length" class="mt-1 list-disc pl-[22px]">
          <li v-for="(item, itemIndex) in model.requirements" :key="itemIndex">
            <div v-if="format === 'markdown'" :class="MARKDOWN_CLASS" v-html="renderFdeDetail(item[lang])" />
            <template v-else>{{ plainStudyText(item[lang]) }}</template>
          </li>
        </ul>
        <h2 class="mt-4" :class="STUDY_BLOCK_HEADING_CLASS" :lang="lang === locale ? undefined : locale">{{ labels.purpose }}</h2>
      </template>
      <h2 v-else-if="index" :class="STUDY_BLOCK_HEADING_CLASS" :lang="lang === locale ? undefined : locale">{{ labels.purpose }}</h2>
      <div v-if="format === 'markdown'" class="mt-1" :class="MARKDOWN_CLASS" v-html="renderFdeDetail(model.purpose[lang])" />
      <p v-else class="mt-1">{{ plainStudyText(model.purpose[lang]) }}</p>
    </div>
  </StudyCollapsibleSection>
</template>