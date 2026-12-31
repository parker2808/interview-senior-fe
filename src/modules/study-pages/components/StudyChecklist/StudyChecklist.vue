<script setup lang="ts">
import type { StudyClosingView } from '@/modules/study-pages/types/entities/study-section-view.type'
import { readStudyChecklist, writeStudyChecklist } from '@/modules/study-pages/utils/study-checklist-storage.util'

// The checklist of a pack as boxes. Which ones are ticked is kept in this browser, and only this component
// reads or saves it. Item text is pack text, written as text.
const props = defineProps<{ slug: string; items: StudyClosingView['checklist'] }>()
const { t } = useI18n()

const ticked = ref<string[]>([])
// The server has no storage, so the boxes are read after mount and take no press before that.
const ready = ref(false)
// What the last reset cleared, until it is undone or a box is pressed.
const cleared = ref<string[]>([])
const dialog = ref<HTMLDialogElement | null>(null)
const opener = ref<HTMLButtonElement | null>(null)
const confirmButton = ref<HTMLButtonElement | null>(null)
const cancelButton = ref<HTMLButtonElement | null>(null)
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
  cleared.value = []
  save(ticked.value.includes(id) ? ticked.value.filter((other) => other !== id) : [...ticked.value, id])
}

function ask() {
  dialog.value?.showModal()
  cancelButton.value?.focus()
}

function reset() {
  dialog.value?.close()
  // With nothing ticked there is nothing to clear, and an earlier reset can still be undone.
  if (!ticked.value.length) return
  cleared.value = ticked.value
  save([])
}

function undo() {
  save(cleared.value)
  cleared.value = []
  // The undo button leaves the page, so focus goes back to the reset button.
  opener.value?.focus()
}

// The page behind a modal dialog takes no focus, but Tab could still leave for the browser's own bar.
function stay(event: KeyboardEvent) {
  event.preventDefault()
  ;(event.target === cancelButton.value ? confirmButton : cancelButton).value?.focus()
}

const BUTTON = 'min-h-11 rounded-lg border px-3 py-2 text-sm font-semibold'
const PLAIN = `${BUTTON} border-line text-accent-ink hover:bg-accent-soft`
// The dialog's confirm button is filled, so the two choices do not look alike.
const FILLED = `${BUTTON} border-accent bg-accent text-surface-elevated hover:brightness-110`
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
  <div class="mt-2 flex flex-wrap items-center gap-3 print:hidden">
    <button ref="opener" type="button" :class="PLAIN" :disabled="!ready" @click="ask">{{ t('studyPages.resetChecklist') }}</button>
    <!-- Always in the page, so the message is announced when it arrives. -->
    <p role="status" class="text-sm text-ink">{{ cleared.length ? t('studyPages.resetDone') : '' }}</p>
    <button v-if="cleared.length" type="button" :class="PLAIN" @click="undo">{{ t('studyPages.resetUndo') }}</button>
  </div>
  <!-- Escape closes it. A browser may not return focus to a button that was clicked, so it is returned here. -->
  <dialog ref="dialog" aria-labelledby="checklist-reset-title" aria-describedby="checklist-reset-warning" class="w-[min(440px,92vw)] overscroll-contain rounded-xl border border-line bg-surface-elevated p-5 text-ink backdrop:bg-black/45" @keydown.tab="stay" @close="opener?.focus()">
    <h2 id="checklist-reset-title" class="text-lg font-bold">{{ t('studyPages.resetConfirm') }}</h2>
    <p id="checklist-reset-warning" class="mt-2 text-base leading-relaxed">{{ t('studyPages.resetWarning') }}</p>
    <div class="mt-4 flex flex-wrap gap-3">
      <button ref="confirmButton" type="button" :class="FILLED" @click="reset">{{ t('studyPages.resetChecklist') }}</button>
      <button ref="cancelButton" type="button" :class="PLAIN" @click="dialog?.close()">{{ t('studyPages.resetCancel') }}</button>
    </div>
  </dialog>
</template>
