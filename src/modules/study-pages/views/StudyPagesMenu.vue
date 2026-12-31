<script setup lang="ts">
import AppTopBar from '@/modules/core/components/AppTopBar/AppTopBar.vue'
import LocaleToggle from '@/modules/core/components/LocaleToggle/LocaleToggle.vue'
import ThemeToggle from '@/modules/core/components/ThemeToggle/ThemeToggle.vue'
import { pickLocale, contentLang } from '@/modules/content/utils/pick-locale.util'
import { STUDY_PAGE_MENU_ENTRIES } from '../constants/study-pages.constant'
import {
  mergeStudyMenu,
  toPackMenuCards,
} from '../utils/study-pages-merge.util'

const { locale } = useI18n()

const { data, status } = useFetch<unknown>('/api/study-pages', { key: 'study-pages-menu', lazy: true })

const listState = computed(() => {
  if (status.value === 'success') {
    return toPackMenuCards(data.value) === null ? 'error' : 'ready'
  }
  if (status.value === 'error') return 'error'
  return 'loading'
})

const packs = computed(() => {
  if (status.value !== 'success') return []
  return toPackMenuCards(data.value) ?? []
})

const entries = computed(() => mergeStudyMenu(STUDY_PAGE_MENU_ENTRIES, packs.value))

function showVietnameseOnly(entry: (typeof STUDY_PAGE_MENU_ENTRIES)[number]) {
  return contentLang(locale.value) === 'en' && entry.contentLanguage === 'vi'
}

const reload = () => window.location.reload()
</script>

<template>
  <div class="mx-auto min-h-screen max-w-hub pb-10">
    <AppTopBar :title="$t('studyPages.title')">
      <template #actions>
        <LocaleToggle />
        <ThemeToggle />
      </template>
    </AppTopBar>

    <div class="flex flex-col gap-4 px-4 pt-5 sm:px-6 sm:pt-8">
      <p v-if="entries.length === 0 && listState === 'ready'" class="text-ink-muted">
        {{ $t('studyPages.empty') }}
      </p>
      <ul v-if="entries.length > 0" class="flex flex-col gap-4" role="list">
        <li
          v-for="entry in entries"
          :key="entry.path"
          class="rounded-2xl border border-line bg-surface-elevated p-5 shadow-sm sm:p-6"
        >
          <div class="flex flex-wrap items-start justify-between gap-2">
            <h2 class="min-w-0 break-words text-xl font-bold text-ink">
              {{ pickLocale(entry.title, locale) }}
            </h2>
            <span
              v-if="entry.locked"
              class="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent-ink"
            >{{ $t('studyPages.locked') }}</span>
          </div>
          <p class="mt-2 break-words text-sm leading-relaxed text-ink-muted sm:text-base">
            {{ pickLocale(entry.description, locale) }}
          </p>
          <p
            v-if="showVietnameseOnly(entry)"
            class="mt-2 text-sm text-ink-faint"
          >
            {{ $t('studyPages.vietnameseOnly') }}
          </p>
          <a
            :href="entry.path"
            class="mt-4 inline-flex min-h-11 items-center justify-center rounded-lg border border-line bg-surface px-4 text-sm font-semibold text-accent-ink transition hover:border-accent"
          >
            {{ $t('studyPages.open') }}
          </a>
        </li>
      </ul>
      <div
        v-if="listState === 'loading'"
        class="rounded-2xl border border-line bg-surface-elevated p-5 shadow-sm sm:p-6"
        role="status"
      >
        {{ $t('studyPages.listLoading') }}
      </div>
      <div
        v-else-if="listState === 'error'"
        class="rounded-2xl border border-line bg-surface-elevated p-5 shadow-sm sm:p-6"
        role="alert"
      >
        <p>{{ $t('studyPages.listError') }}</p>
        <button
          type="button"
          class="mt-4 inline-flex min-h-11 items-center justify-center rounded-lg border border-line bg-surface px-4 text-sm font-semibold text-accent-ink transition hover:border-accent"
          @click="reload"
        >
          {{ $t('common.retry') }}
        </button>
      </div>
    </div>
  </div>
</template>