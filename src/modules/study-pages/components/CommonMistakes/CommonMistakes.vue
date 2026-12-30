<script setup lang="ts">
import { renderFdeDetail } from '@/modules/study-pages/utils/study-markdown.util'

// One item for each mistake. StudySection gives the heading and the look. Pack text reaches the page as
// markup only through this renderer, which prints raw HTML as text.
defineProps<{ items: string[] }>()
</script>

<template>
  <ul>
    <li v-for="(item, index) in items" :key="index" class="[&>*+*]:mt-2" v-html="renderFdeDetail(item)" />
  </ul>
</template>
