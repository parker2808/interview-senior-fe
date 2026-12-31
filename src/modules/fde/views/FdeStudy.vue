<script setup lang="ts">
import InterviewQuestion from '@/modules/study-pages/components/InterviewQuestion/InterviewQuestion.vue'
import StudyJdSummary from '@/modules/study-pages/components/StudyJdSummary/StudyJdSummary.vue'
import StudyShell from '@/modules/study-pages/components/StudyShell/StudyShell.vue'
import { buildFdeJdSummary } from '@/modules/fde/utils/fde-jd-summary.util'
import type { LocaleCode } from '@/modules/content/types'
import { buildFdeIndex, searchFde } from '@/modules/fde/utils/fde-search.util'
import { toFdeQaItem, toFdeStudySnippet } from '@/modules/fde/utils/fde-study-view.util'
import { shouldClearFdeSearch } from '@/modules/fde/utils/fde-keyboard.util'
import type { FdeContent, FdeEntry, FdeLocalized } from '@/modules/fde/types/entities/fde-content.type'

const { t, locale } = useI18n()
const jdModel = computed(() => buildFdeJdSummary((key) => t(key)))
const jdLangs = computed<LocaleCode[]>(() => [locale.value === 'en' ? 'en' : 'vi'])
const jdLabels = computed(() => ({ role: t('studyPages.roleNeeds'), purpose: t('studyPages.pagePurpose') }))
const { data, error, status } = await useAsyncData('fde-content', () => $fetch<FdeContent>('/api/fde'))
const route = useRoute()
const searchRef = ref<HTMLInputElement | null>(null)
const query = ref('')
const selectedSection = ref('all')
const selectedRequirement = ref('all')
const languageMode = ref<'en' | 'vi' | 'both'>(locale.value === 'en' ? 'en' : 'vi')
const shownCount = ref(30)
const expanded = ref<string[]>([])
const indexed = computed(() => buildFdeIndex(data.value?.entries || []))
const sections = ['all', 'jd', 'concepts', 'interview', 'pitch', 'rescue', 'ask']

const results = computed(() => searchFde(indexed.value, query.value).filter(({ entry }) =>
  (selectedSection.value === 'all' || entry.section === selectedSection.value) &&
  (selectedRequirement.value === 'all' || entry.jdRequirement === selectedRequirement.value) &&
  entry.section !== 'cheat',
))
const visible = computed(() => results.value.slice(0, shownCount.value))
const cards = computed(() => visible.value.map((hit) => ({
  entry: hit.entry,
  item: toFdeQaItem(hit.entry),
  snippet: toFdeStudySnippet(hit, query.value, languageMode.value),
})))
watch([query, selectedSection, selectedRequirement], () => { shownCount.value = 30 })
async function revealHash() {
  if (!route.hash) return
  const id = decodeURIComponent(route.hash.slice(1))
  const index = results.value.findIndex(({ entry }) => entry.id === id)
  if (index >= shownCount.value) shownCount.value = index + 1
  await nextTick()
  document.getElementById(id)?.scrollIntoView({ block: 'start' })
}
watch(() => route.hash, revealHash)
// The first reveal waits for mount: before that, cards past the first 30 are not in the DOM.
onMounted(revealHash)

function onKeydown(event: KeyboardEvent) {
  const target = event.target as HTMLElement | null
  if ((event.key === '/' && !['INPUT', 'TEXTAREA'].includes(target?.tagName || '')) || ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k')) {
    event.preventDefault()
    searchRef.value?.focus()
  }
  if (shouldClearFdeSearch({
    key: event.key,
    defaultPrevented: event.defaultPrevented,
    isComposing: event.isComposing,
    searchFocused: document.activeElement === searchRef.value,
    query: query.value,
    dialogOpen: !!(target?.closest('dialog, [role="dialog"], [role="alertdialog"]') ||
      document.querySelector('dialog[open], [aria-modal="true"]')),
  })) {
    event.preventDefault()
    query.value = ''
    searchRef.value?.blur()
  }
}
onMounted(() => document.addEventListener('keydown', onKeydown))
onUnmounted(() => document.removeEventListener('keydown', onKeydown))

function text(value: FdeLocalized): string {
  return value[languageMode.value === 'en' ? 'en' : 'vi']
}
function languages(): ('en' | 'vi')[] {
  return languageMode.value === 'both' ? ['en', 'vi'] : [languageMode.value]
}
function toggle(id: string) {
  expanded.value = expanded.value.includes(id) ? expanded.value.filter((item) => item !== id) : [...expanded.value, id]
}
function requirement(entry: FdeEntry): string {
  const item = data.value?.requirements.find((row) => row.id === entry.jdRequirement)
  return item ? text(item.title) : entry.jdRequirement
}
</script>

<template>
  <StudyShell class="min-h-screen pb-20" :title="t('fde.title')">
    <main class="mx-auto max-w-4xl px-3 pt-6 sm:px-6">
      <div class="flex items-start justify-between gap-3">
        <div>
          <p class="text-xs font-bold uppercase tracking-widest text-accent-ink">{{ t('fde.eyebrow') }}</p>
          <h1 class="mt-1 text-2xl font-bold tracking-tight text-ink sm:text-3xl">{{ t('fde.title') }}</h1>
          <p class="mt-1 text-sm text-ink-muted">{{ t('fde.subtitle') }}</p>
        </div>
        <NuxtLink to="/study-pages/fde/cheat-sheet" class="shrink-0 rounded-xl bg-accent-soft px-3 py-2 text-sm font-semibold text-accent-ink">{{ t('fde.cheat') }}</NuxtLink>
      </div>

      <StudyJdSummary id="jd-summary" :model="jdModel" :langs="jdLangs" format="plain" :labels="jdLabels" />

      <div class="sticky z-20 -mx-3 mt-5 border-y border-line bg-surface-elevated/95 px-3 py-3 shadow-sm backdrop-blur sm:mx-0 sm:rounded-xl sm:border sm:px-4" style="top:var(--app-header-h)">
        <label for="fde-search" class="sr-only">{{ t('fde.search') }}</label>
        <input id="fde-search" ref="searchRef" v-model="query" type="search" autocomplete="off" :placeholder="t('fde.search')" class="w-full rounded-lg border border-line bg-surface-elevated px-4 py-3 text-base text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent-soft" />
        <div class="mt-2 flex gap-2 overflow-x-auto pb-1" :aria-label="t('fde.sectionFilter')">
          <button v-for="section in sections" :key="section" type="button" :aria-pressed="selectedSection === section" class="shrink-0 rounded-full border px-3 py-1.5 text-sm font-medium" :class="selectedSection === section ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line text-ink-muted'" @click="selectedSection = section">{{ t(`fde.sections.${section}`) }}</button>
        </div>
        <div class="mt-2 flex items-center gap-2 overflow-x-auto pb-1">
          <span class="shrink-0 text-xs font-semibold text-ink-muted">{{ t('fde.jdFilter') }}:</span>
          <button type="button" :aria-pressed="selectedRequirement === 'all'" class="shrink-0 rounded-full border px-2.5 py-1 text-xs" :class="selectedRequirement === 'all' ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line text-ink-muted'" @click="selectedRequirement = 'all'">{{ t('fde.all') }}</button>
          <button v-for="item in data?.requirements || []" :key="item.id" type="button" :aria-pressed="selectedRequirement === item.id" class="shrink-0 rounded-full border px-2.5 py-1 text-xs" :class="selectedRequirement === item.id ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line text-ink-muted'" @click="selectedRequirement = item.id">{{ text(item.title) }}</button>
        </div>
      </div>

      <div class="mt-4 flex items-center justify-between gap-2 text-sm text-ink-muted">
        <p aria-live="polite">{{ t('fde.results', { count: results.length }) }}</p>
        <div class="flex gap-1" :aria-label="t('fde.language')">
          <button v-for="lang in (['en', 'vi', 'both'] as const)" :key="lang" type="button" :aria-pressed="languageMode === lang" class="rounded-lg border px-2.5 py-1.5 text-xs font-bold" :class="languageMode === lang ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line'" @click="languageMode = lang">{{ lang === 'both' ? t('fde.both') : lang.toUpperCase() }}</button>
        </div>
      </div>

      <p v-if="error" role="alert" class="mt-8 text-ink">{{ t('fde.unavailable') }}</p>
      <p v-else-if="status === 'pending'" class="mt-8 text-ink-muted">{{ t('fde.loading') }}</p>
      <p v-else-if="!results.length" class="mt-8 text-ink-muted">{{ t('fde.empty') }}</p>
      <div v-else class="mt-4 space-y-3">
        <InterviewQuestion
          v-for="{ entry, item, snippet } in cards"
          :key="item.id"
          class="scroll-mt-64"
          :item="item"
          :langs="languages()"
          :open="expanded.includes(item.id)"
          short-format="plain"
          :labels="{ show: t('fde.more'), hide: t('fde.less') }"
          :snippet="snippet"
          @toggle="toggle"
        >
          <template #meta>
            <span class="rounded bg-accent-soft px-2 py-1">{{ item.id }}</span>
            <span>{{ t(`fde.sections.${entry.section}`) }}</span>
            <span class="text-ink-muted">{{ requirement(entry) }}</span>
          </template>
          <template #actions>
            <a :href="`#${item.id}`" :aria-label="t('fde.linkTo', { id: item.id })" class="rounded p-2 text-accent-ink hover:bg-accent-soft">#</a>
          </template>
        </InterviewQuestion>
      </div>
      <button v-if="results.length > shownCount" type="button" class="mt-6 w-full rounded-xl border border-line bg-surface-elevated py-3 font-semibold text-accent-ink" @click="shownCount += 30">{{ t('fde.loadMore') }}</button>
    </main>
  </StudyShell>
</template>
