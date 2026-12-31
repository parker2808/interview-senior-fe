<script setup lang="ts">
// One code example of a lesson. The code is text as the pack wrote it: nothing runs or highlights it, and the
// pack's `lang` is not read. The box scrolls sideways, not the page, and takes focus so the keys can scroll it.
// It has no frame of its own: the lesson gives it the look of its other code blocks.
defineProps<{ code: string }>()
</script>

<template>
  <pre class="max-w-full overflow-x-auto" tabindex="0"><code translate="no">{{ code }}</code></pre>
</template>
