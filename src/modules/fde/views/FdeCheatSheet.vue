<script setup lang="ts">
import StudyCollapsibleSection from '@/modules/study-pages/components/StudyCollapsibleSection/StudyCollapsibleSection.vue'
import StudyJdSummary from '@/modules/study-pages/components/StudyJdSummary/StudyJdSummary.vue'
import StudyShell from '@/modules/study-pages/components/StudyShell/StudyShell.vue'
import { buildFdeJdSummary } from '@/modules/fde/utils/fde-jd-summary.util'
import type { LocaleCode } from '@/modules/content/types'
import type { FdeEntry } from '@/modules/fde/types/entities/fde-content.type'

const { t, locale } = useI18n()
const jdModel = computed(() => buildFdeJdSummary((key) => t(key)))
const jdLangs = computed<LocaleCode[]>(() => [locale.value === 'en' ? 'en' : 'vi'])
const jdLabels = computed(() => ({ role: t('studyPages.roleNeeds'), purpose: t('studyPages.pagePurpose') }))
const { data, error } = await useAsyncData('fde-cheat', () => $fetch<FdeEntry[]>('/api/fde/cheat'))
const mode = ref<'en' | 'vi' | 'both'>(locale.value === 'en' ? 'en' : 'vi')
const groups = computed(() => (['pitch', 'rescue', 'ask'] as const).map((section) => ({
  section,
  entries: data.value?.filter((entry) => entry.section === section) || [],
})))
const plain = (value: string) => value.replace(/\*\*|`/g, '')
</script>

<template>
  <StudyShell class="min-h-screen pb-12" :title="t('fde.cheat')" back-to="/study-pages/fde" :back-label="t('fde.back')">
    <main class="mx-auto max-w-3xl px-4 pt-3 sm:px-6">
      <div class="flex items-center justify-between gap-2 pb-1">
        <div>
          <p class="text-xs font-bold uppercase tracking-widest text-accent-ink">{{ t('fde.eyebrow') }}</p>
          <h1 class="text-xl font-bold text-ink">{{ t('fde.cheat') }}</h1>
        </div>
        <div class="flex gap-1">
          <button v-for="lang in (['en', 'vi', 'both'] as const)" :key="lang" type="button" :aria-pressed="mode === lang" class="rounded border border-line px-2 py-1 text-xs text-ink" :class="mode === lang ? 'bg-accent-soft' : ''" @click="mode = lang">{{ lang === 'both' ? t('fde.both') : lang.toUpperCase() }}</button>
        </div>
      </div>
      <StudyJdSummary id="jd-summary" :model="jdModel" :langs="jdLangs" format="plain" :labels="jdLabels" />
      <p v-if="error" role="alert" class="mt-4 text-ink">{{ t('fde.unavailable') }}</p>
      <StudyCollapsibleSection v-for="group in groups" :id="group.section" :key="group.section" :title="t(`fde.sections.${group.section}`)" title-class="text-base font-bold text-accent-ink" default-open class="mt-2 rounded-xl border border-line bg-surface-elevated px-3 py-2 sm:p-4">
        <ol class="mt-1 space-y-1 pl-5 text-xs leading-5 text-ink sm:text-sm" :class="group.section === 'pitch' ? 'list-decimal' : 'list-disc'">
          <li v-for="entry in group.entries" :key="entry.id">
            <p v-if="mode !== 'vi'" lang="en">{{ plain(entry.shortAnswer.en) }}</p>
            <p v-if="mode !== 'en'" lang="vi" :class="mode === 'both' ? 'text-ink-muted' : ''">{{ plain(entry.shortAnswer.vi) }}</p>
          </li>
        </ol>
      </StudyCollapsibleSection>
      <NuxtLink to="/study-pages/fde" class="mt-2 inline-block text-xs font-semibold text-accent-ink">{{ t('fde.back') }}</NuxtLink>
    </main>
  </StudyShell>
</template>
