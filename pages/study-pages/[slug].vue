<script setup lang="ts">
import StudyPackView from '@/modules/study-pages/views/StudyPackView.vue'

const route = useRoute()
const { t } = useI18n()

// The HTML depends on the visitor's session, so it is never stored.
if (import.meta.server) useResponseHeader('cache-control').value = 'private, no-store'

// The title and meta never carry text from the pack.
useHead({
  title: () => t('studyPages.title'),
  meta: [{ name: 'robots', content: 'noindex, nofollow' }],
})
</script>

<template>
  <StudyPackView :slug="String(route.params.slug)" />
</template>
