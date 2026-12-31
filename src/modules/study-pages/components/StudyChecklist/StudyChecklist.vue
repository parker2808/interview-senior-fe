<script setup lang="ts">
import type { StudyClosingView } from '@/modules/study-pages/types/entities/study-section-view.type'
import { readStudyChecklist, writeStudyChecklist } from '@/modules/study-pages/utils/study-checklist-storage.util'

// The checklist of a pack as boxes. Which ones are ticked is kept in this browser, and only this component
// reads or saves it. Item text is pack text, written as text.
const props = defineProps<{ slug: string; items: StudyClosingView['checklist'] }>()

const ticked = ref<string[]>([])
// The server has no storage, so the boxes are read after mount and take no press before that.
const ready = ref(false)
const ids = () => props.items.map((item) => item.id)

onMounted(() => {
  ticked.value = readStudyChecklist(props.slug, ids())
  ready.value = true
})

// The box follows the press even when the browser does not save it.
function save(next: string[]) {
  ticked.value = next
  writeStudyChecklist(props.slug, ids(), next)
}

function toggle(id: string) {
  save(ticked.value.includes(id) ? ticked.value.filter((other) => other !== id) : [...ticked.value, id])
}
</script>

<template>
  <ul class="mt-2 break-words">
    <li v-for="item in items" :key="item.id">
      <label class="flex min-h-11 cursor-pointer items-start gap-2.5 py-2">
        <input type="checkbox" autocomplete="off" class="mt-0.5 h-5 w-5 shrink-0 accent-[var(--accent)]" :checked="ticked.includes(item.id)" :disabled="!ready" @change="toggle(item.id)" />
        <span class="min-w-0 text-base leading-relaxed text-ink">{{ item.text }}</span>
      </label>
    </li>
  </ul>
</template>
