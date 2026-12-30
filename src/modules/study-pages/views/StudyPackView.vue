<script setup lang="ts">
import { pickLocale } from '@/modules/content/utils/pick-locale.util'
import InterviewPinGate from '@/modules/interview-qa/components/InterviewPinGate/InterviewPinGate.vue'
import StudyCollapsibleSection from '@/modules/study-pages/components/StudyCollapsibleSection/StudyCollapsibleSection.vue'
import StudyShell from '@/modules/study-pages/components/StudyShell/StudyShell.vue'
import { useStudyPack } from '@/modules/study-pages/composables/use-study-pack.composable'

const props = defineProps<{ slug: string }>()
const { t, locale } = useI18n()

const { state, pack, unlocking, unlockError, submitPasscode, askPin } = await useStudyPack(props.slug)

const MESSAGES = {
  expired: 'auth.sessionExpired',
  missing: 'docs.notFound',
  unconfigured: 'auth.notConfigured',
  error: 'auth.networkError',
} as const
const message = computed(() => MESSAGES[state.value as keyof typeof MESSAGES])
const reload = () => window.location.reload()
const BUTTON =
  'mt-4 min-h-11 rounded-lg border border-line bg-surface-elevated px-4 text-sm font-semibold text-accent-ink hover:border-accent'
</script>

<template>
  <StudyShell :title="t('studyPages.title')" back-to="/study-pages" :back-label="t('studyPages.title')">
    <main class="mx-auto max-w-hub px-4 py-5 sm:px-6 sm:py-8">
      <InterviewPinGate
        :open="state === 'locked'"
        title-id="study-gate-title"
        :title="t('studyPages.title')"
        :unlocking="unlocking"
        :error="unlockError"
        @submit="submitPasscode"
      />
      <template v-if="pack">
        <h1 class="break-words text-2xl font-bold text-ink">{{ pickLocale(pack.title, locale) }}</h1>
        <StudyCollapsibleSection
          v-for="section in pack.sections"
          :id="section.id"
          :key="section.id"
          :title="String(pickLocale(section.title, locale))"
          class="mt-4 rounded-2xl border border-line bg-surface-elevated p-4"
        >
          <p class="mt-2 break-words text-ink-muted">{{ pickLocale(section.summary, locale) }}</p>
        </StudyCollapsibleSection>
      </template>
      <template v-else-if="message">
        <p class="text-ink" role="alert">{{ t(message) }}</p>
        <button v-if="state === 'expired'" type="button" :class="BUTTON" @click="askPin">
          {{ t('interview.unlock') }}
        </button>
        <button v-if="state === 'error'" type="button" :class="BUTTON" @click="reload">
          {{ t('common.retry') }}
        </button>
      </template>
    </main>
  </StudyShell>
</template>
