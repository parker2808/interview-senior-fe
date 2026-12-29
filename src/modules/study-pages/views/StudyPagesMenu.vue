<script setup lang="ts">
import AppTopBar from '@/modules/core/components/AppTopBar/AppTopBar.vue'
import LocaleToggle from '@/modules/core/components/LocaleToggle/LocaleToggle.vue'
import ThemeToggle from '@/modules/core/components/ThemeToggle/ThemeToggle.vue'
import { STUDY_PAGE_MENU_ENTRIES } from '../constants/study-pages.constant'
import { pickLocale, contentLang } from '@/modules/content/utils/pick-locale.util'

const { locale } = useI18n()

const entries = computed(() =>
  [...STUDY_PAGE_MENU_ENTRIES].sort((a, b) => a.order - b.order),
)

function showVietnameseOnly(entry: (typeof STUDY_PAGE_MENU_ENTRIES)[number]) {
  return contentLang(locale.value) === 'en' && entry.contentLanguage === 'vi'
}
</script>

<template>
  <div class="mx-auto min-h-screen max-w-hub pb-10">
    <AppTopBar :title="$t('studyPages.title')">
      <template #actions>
        <LocaleToggle />
        <ThemeToggle />
      </template>
    </AppTopBar>

    <div class="px-4 pt-5 sm:px-6 sm:pt-8">
      <p v-if="entries.length === 0" class="text-ink-muted">
        {{ $t('studyPages.empty') }}
      </p>
      <ul v-else class="flex flex-col gap-4" role="list">
        <li
          v-for="entry in entries"
          :key="entry.path"
          class="rounded-2xl border border-line bg-surface-elevated p-5 shadow-sm sm:p-6"
        >
          <h2 class="text-xl font-bold text-ink">
            {{ pickLocale(entry.title, locale.value) }}
          </h2>
          <p class="mt-2 text-sm leading-relaxed text-ink-muted sm:text-base">
            {{ pickLocale(entry.description, locale.value) }}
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
    </div>
  </div>
</template>