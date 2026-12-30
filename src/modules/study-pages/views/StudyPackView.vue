<script setup lang="ts">
import { pickLocale } from '@/modules/content/utils/pick-locale.util'
import InterviewPinGate from '@/modules/interview-qa/components/InterviewPinGate/InterviewPinGate.vue'
import StudyCollapsibleSection from '@/modules/study-pages/components/StudyCollapsibleSection/StudyCollapsibleSection.vue'
import StudyShell from '@/modules/study-pages/components/StudyShell/StudyShell.vue'
import { useStudyPack } from '@/modules/study-pages/composables/use-study-pack.composable'
import { revealStudyTarget } from '@/modules/study-pages/utils/study-reveal.util'

const props = defineProps<{ slug: string }>()
const { t, locale } = useI18n()
const route = useRoute()
const nuxtApp = useNuxtApp()
const event = import.meta.server ? useRequestEvent() : undefined

const mounted = ref(false)
// Registered before the pack is awaited.
onMounted(() => {
  // Nuxt has read the server payload by now, and it can hold the pack. Drop both copies:
  // the script in the document, and the entry that would outlast the end of the session.
  document.getElementById('__NUXT_DATA__')?.remove()
  delete nuxtApp.payload.data[`study-pack:${props.slug}`]
  mounted.value = true
})

const { state, pack, unlocking, unlockError, submitPasscode, askPin } = await useStudyPack(props.slug)
if (import.meta.server && state.value === 'missing') setResponseStatus(event!, 404)

// Opens the section the URL fragment names, scrolls to it and focuses it.
watch(
  [mounted, state],
  () => {
    const id = route.hash.slice(1)
    if (!mounted.value || !pack.value?.sections.some((section) => section.id === id)) return
    ;(revealStudyTarget(id) as HTMLElement | null)?.focus({ preventScroll: true })
  },
  // The sections are in the document only after the update.
  { flush: 'post' },
)

// The shared PIN session words a wrong PIN for /interview. Mark that message as it is set,
// while the language is still the one it was worded in.
const wrongPin = ref(false)
watch(unlockError, (error) => (wrongPin.value = error === t('auth.wrongCode')), { flush: 'sync' })
const gateError = computed(() => (wrongPin.value ? t('studyPages.wrongCode') : unlockError.value))

const MESSAGES = {
  expired: 'auth.sessionExpired',
  missing: 'studyPages.notFound',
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
        inline
        :open="state === 'locked'"
        title-id="study-gate-title"
        :title="t('studyPages.pinTitle')"
        :hint="t('studyPages.pinHint')"
        :unlocking="unlocking"
        :error="gateError"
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
