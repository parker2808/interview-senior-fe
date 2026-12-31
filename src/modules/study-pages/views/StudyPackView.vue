<script setup lang="ts">
import { contentLang, pickLocale } from '@/modules/content/utils/pick-locale.util'
import InterviewPinGate from '@/modules/interview-qa/components/InterviewPinGate/InterviewPinGate.vue'
import InterviewQuestion from '@/modules/study-pages/components/InterviewQuestion/InterviewQuestion.vue'
import StudyChecklist from '@/modules/study-pages/components/StudyChecklist/StudyChecklist.vue'
import StudyClosing from '@/modules/study-pages/components/StudyClosing/StudyClosing.vue'
import StudyCollapsibleSection from '@/modules/study-pages/components/StudyCollapsibleSection/StudyCollapsibleSection.vue'
import StudyJdSummary from '@/modules/study-pages/components/StudyJdSummary/StudyJdSummary.vue'
import StudySection from '@/modules/study-pages/components/StudySection/StudySection.vue'
import StudyShell from '@/modules/study-pages/components/StudyShell/StudyShell.vue'
import StudyToc from '@/modules/study-pages/components/StudyToc/StudyToc.vue'
import { useStudyPack } from '@/modules/study-pages/composables/use-study-pack.composable'
import { buildStudyClosing, buildStudyJdSummary, buildStudyQaItems, buildStudySections } from '@/modules/study-pages/utils/study-pack-mapping.util'
import { revealStudyTarget, setStudySectionsOpen } from '@/modules/study-pages/utils/study-reveal.util'
import { buildStudyToc, STUDY_CLOSING_IDS } from '@/modules/study-pages/utils/study-toc-model.util'

const props = defineProps<{ slug: string }>()
const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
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

// The block last chosen or reached by scrolling; the first section until then.
const currentId = ref('')
const items = computed(() => {
  if (!pack.value) return []
  const titles = {
    interviewQuestions: t('studyPages.interviewQuestions'),
    questionsToAsk: t('studyPages.askInterviewer'),
    checklist: t('studyPages.checklist'),
    sources: t('studyPages.sources'),
  }
  const current = currentId.value || (pack.value.sections[0]?.id ?? '')
  return buildStudyToc(pack.value, locale.value, titles, current)
})

// What the pack puts on the page. The `v-if` below reads it, so it is rebuilt empty, not kept, once the pack goes.
const content = computed(() => {
  if (!pack.value) return null
  const model = buildStudyJdSummary(pack.value)
  const labels = { role: t('studyPages.roleNeeds'), purpose: t('studyPages.pagePurpose') }
  const langs = [contentLang(locale.value)]
  return {
    title: pickLocale(pack.value.title, locale.value),
    summary: model && { model, labels, langs },
    lessons: buildStudySections(pack.value, locale.value),
    questions: buildStudyQaItems(pack.value),
    closing: buildStudyClosing(pack.value, locale.value),
    answerLabels: { show: t('studyPages.showDetail'), hide: t('studyPages.hideDetail') },
    langs,
  }
})

// The detailed answers the reader has open, by card id. Emptied with the pack, so each one starts closed again.
const openAnswers = ref<string[]>([])
watch(() => !pack.value, () => (openAnswers.value = []))
function toggleAnswer(id: string) {
  openAnswers.value = openAnswers.value.includes(id)
    ? openAnswers.value.filter((other) => other !== id)
    : [...openAnswers.value, id]
}
// Paper has nothing to press, cannot scroll a code block and may drop its fill.
const CARD_PRINT = 'print:[&>button]:hidden print:[&_pre]:whitespace-pre-wrap print:[&_pre_code]:break-words print:[&_pre]:bg-transparent print:[&_pre]:text-ink'

// Study sections and the role summary only: an answer is opened by its own button.
const main = ref<HTMLElement | null>(null)
function setAll(event: MouseEvent, open: boolean) {
  const button = event.currentTarget as HTMLElement
  const top = button.getBoundingClientRect().top
  setStudySectionsOpen(main.value!, open)
  // The summary above the buttons opens or closes too: keep the pressed one where it was.
  window.scrollBy({ top: button.getBoundingClientRect().top - top, behavior: 'instant' })
}

// Opens the listed block the URL fragment names, scrolls to it and focuses it.
watch(
  [mounted, state],
  () => {
    const id = route.hash.slice(1)
    if (!mounted.value || !items.value.some((item) => item.id === id)) return
    ;(revealStudyTarget(id) as HTMLElement | null)?.focus({ preventScroll: true })
    pick(id)
  },
  // The sections are in the document only after the update.
  { flush: 'post' },
)

// The list has opened and focused the block. The address now names it, with no new history entry.
function choose(id: string) {
  pick(id)
  void router.replace({ query: route.query, hash: `#${id}` })
}

// A block just chosen stays current until it moves on screen: near the end it cannot reach the line.
let chosen: { id: string; top: number } | null = null
const topOf = (id: string) => document.getElementById(id)?.getBoundingClientRect().top ?? 0
function pick(id: string) {
  currentId.value = id
  chosen = { id, top: topOf(id) }
}

const end = ref<HTMLElement | null>(null)
const reading = new Set<string>()
let atEnd = false
let observers: IntersectionObserver[] = []

function follow() {
  if (chosen && Math.abs(topOf(chosen.id) - chosen.top) < 24) return
  chosen = null
  const ids = items.value.map((item) => item.id)
  // The last blocks of a page never reach the line, so the end of the page marks the last one.
  const at = atEnd && window.scrollY > 0 ? ids.at(-1) : ids.filter((id) => reading.has(id)).at(-1)
  currentId.value = at ?? '' // none reaches it at the top of the page: the first one
}

function unobserve() {
  observers.forEach((observer) => observer.disconnect())
  observers = []
  reading.clear()
  atEnd = false
}

function observe() {
  unobserve()
  const blocks = items.value.flatMap((item) => document.getElementById(item.id) ?? [])
  if (!blocks.length || !end.value) return
  // The reading line is just under where a chosen block lands.
  const line = 16 + parseFloat(getComputedStyle(blocks[0]!).scrollMarginTop)
    + parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)
  const atLine = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) reading.add(target.id)
      else reading.delete(target.id)
    }
    follow()
  }, { rootMargin: `0px 0px ${Math.min(0, Math.round(line - window.innerHeight))}px 0px` })
  const atBottom = new IntersectionObserver((entries) => {
    atEnd = entries.at(-1)!.isIntersecting
    follow()
  })
  blocks.forEach((block) => atLine.observe(block))
  atBottom.observe(end.value)
  observers = [atLine, atBottom]
}

// Again when the listed blocks change, and when the window does, which moves the line's margin.
watch([mounted, () => items.value.map((item) => item.id).join()], observe, { flush: 'post' })
onMounted(() => window.addEventListener('resize', observe))
onBeforeUnmount(() => {
  window.removeEventListener('resize', observe)
  unobserve()
})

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
const CONTROL =
  'min-h-11 rounded-lg border border-line bg-surface-elevated px-4 text-sm font-semibold text-accent-ink hover:border-accent'
const BUTTON = `mt-4 ${CONTROL}`
</script>

<template>
  <StudyShell :title="t('studyPages.title')" back-to="/study-pages" :back-label="t('studyPages.title')">
    <main ref="main" class="mx-auto max-w-hub px-4 py-5 sm:px-6 sm:py-8">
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
      <template v-if="content">
        <h1 class="break-words text-2xl font-bold text-ink">{{ content.title }}</h1>
        <StudyJdSummary v-if="content.summary" id="jd-summary" v-bind="content.summary" format="markdown" />
        <div class="mt-4 flex flex-wrap gap-4 print:hidden">
          <button type="button" :class="CONTROL" @click="setAll($event, true)">{{ t('studyPages.openAll') }}</button>
          <button type="button" :class="CONTROL" @click="setAll($event, false)">{{ t('studyPages.closeAll') }}</button>
        </div>
        <div class="mt-4 md:grid md:grid-cols-[14rem_minmax(0,1fr)] md:items-start md:gap-6 print:block">
          <StudyToc :items="items" @select="choose" />
          <!-- Keep this after the list: that keeps what takes focus here clear of the phone bar. -->
          <div class="min-w-0 md:[&>:first-child]:mt-0">
            <StudyCollapsibleSection
              v-for="section in content.lessons"
              :id="section.id"
              :key="section.id"
              :title="section.title"
              class="mt-4"
            >
              <template #meta>
                <span v-if="section.priority" data-mark class="mt-1 rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent-ink">{{ section.priority }}</span>
              </template>
              <StudySection :section="section" />
            </StudyCollapsibleSection>
            <StudyCollapsibleSection
              v-if="content.questions.length"
              :id="STUDY_CLOSING_IDS.interviewQuestions"
              :title="t('studyPages.interviewQuestions')"
              class="mt-4"
            >
              <!-- The card writes the question as text and its answers through the safe renderer. -->
              <InterviewQuestion
                v-for="item in content.questions"
                :key="item.id"
                :item="item"
                :langs="content.langs"
                :open="openAnswers.includes(item.id)"
                short-format="markdown"
                variant="flat"
                :labels="content.answerLabels"
                class="mt-4 break-words [&_.prose-doc>:last-child]:mb-0"
                :class="CARD_PRINT"
                @toggle="toggleAnswer"
              />
            </StudyCollapsibleSection>
            <StudyClosing v-bind="content.closing">
              <template #checklist="{ items: checklist }">
                <StudyChecklist :slug="slug" :items="checklist" />
              </template>
            </StudyClosing>
            <!-- On screen only at the end of the page. -->
            <div ref="end" aria-hidden="true" class="h-px" />
          </div>
        </div>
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
