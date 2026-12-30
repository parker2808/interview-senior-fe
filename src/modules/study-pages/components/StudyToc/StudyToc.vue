<script setup lang="ts">
import type { StudyTocItem } from '@/modules/study-pages/types/entities/study-toc-item.type'
import { revealStudyTarget } from '@/modules/study-pages/utils/study-reveal.util'

/**
 * A side list from `md` up; on a phone, a bar under the header that opens the same list.
 * Pass only the entries whose blocks are on the page, with the current one marked.
 */
const props = defineProps<{ items: StudyTocItem[] }>()
const emit = defineEmits<{ select: [id: string] }>()
const { t } = useI18n()

// A section or topic id cannot hold `_`, so none can collide with this one.
const LIST_ID = 'study_toc_list'
const open = ref(false)
const toggle = ref<HTMLButtonElement | null>(null)
const current = computed(() => props.items.find((item) => item.current))
const nav = ref<HTMLElement | null>(null)
const list = ref<HTMLUListElement | null>(null)

// Scrolls the list alone, never the page, and only when the current entry is out of its view.
function showCurrent() {
  const box = list.value
  const entry = box?.querySelector<HTMLElement>('[aria-current="true"]')
  if (!box || !entry) return
  const top = entry.offsetTop
  if (top >= box.scrollTop && top + entry.offsetHeight <= box.scrollTop + box.clientHeight) return
  box.scrollTop = top - (box.clientHeight - entry.offsetHeight) / 2
}
// After the update, when an opened list has its size.
watch([open, () => current.value?.id], showCurrent, { flush: 'post' })

// Not every browser focuses a clicked button, and Escape is heard only from inside.
function press(event: MouseEvent) {
  ;(event.currentTarget as HTMLElement).focus({ preventScroll: true })
  open.value = !open.value
}

// A press on the page closes the list. One inside it is left alone, so a tap on a link lands.
function outside(event: PointerEvent) {
  if (open.value && !nav.value?.contains(event.target as Node)) open.value = false
}
onMounted(() => {
  document.addEventListener('pointerdown', outside)
  showCurrent()
})
onBeforeUnmount(() => document.removeEventListener('pointerdown', outside))

function choose(event: MouseEvent, id: string) {
  // A modified or secondary click opens the link the browser's way.
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  const target = revealStudyTarget(id) as HTMLElement | null
  if (!target) return
  event.preventDefault()
  open.value = false
  target.focus({ preventScroll: true })
  emit('select', id)
}

function dismiss() {
  if (!open.value) return
  open.value = false
  toggle.value?.focus()
}

// The open list lies over the page, so it closes once the focus moves on into the page.
// A tap can focus nothing: closing on that would swallow the tap on a link.
function leave(event: FocusEvent) {
  const next = event.relatedTarget as Node | null
  if (next && !(event.currentTarget as Node).contains(next)) open.value = false
}
</script>

<template>
  <nav
    v-if="items.length"
    ref="nav"
    data-study-toc
    :aria-label="t('studyPages.toc')"
    class="sticky top-[var(--app-header-h)] z-20 md:top-[calc(var(--app-header-h)+1rem)] md:self-start print:hidden"
    @keydown.esc="dismiss"
    @focusout="leave"
  >
    <button
      ref="toggle"
      type="button"
      :aria-expanded="open"
      :aria-controls="LIST_ID"
      class="flex min-h-11 w-full items-center gap-3 rounded-lg border border-line bg-surface-elevated px-3 py-2 text-left text-sm font-semibold text-ink md:hidden"
      @click="press"
    >
      <span class="line-clamp-2 min-w-0 flex-1 break-words">{{ current ? `${t('studyPages.currentSection')}: ${current.title}` : t('studyPages.toc') }}</span>
      <!-- There is no label for closing: `aria-expanded` says it, and this one goes. -->
      <span v-if="!open" class="sr-only">{{ t('studyPages.openToc') }}</span>
      <span aria-hidden="true" class="mr-1 h-2 w-2 shrink-0 border-b-2 border-r-2 border-ink-muted" :class="open ? '-rotate-[135deg]' : 'rotate-45'" />
    </button>
    <ul
      :id="LIST_ID"
      ref="list"
      :class="open ? 'block' : 'hidden'"
      class="absolute inset-x-0 top-full max-h-[55dvh] overflow-y-auto overscroll-contain rounded-lg border border-line bg-surface-elevated p-1 shadow-lg md:static md:block md:max-h-[calc(100dvh-var(--app-header-h)-10rem)] md:shadow-none"
    >
      <li v-for="item in items" :key="item.id">
        <a
          :href="`#${item.id}`"
          :aria-current="item.current ? 'true' : undefined"
          class="flex min-h-11 items-center break-words rounded-md border-l-4 px-3 py-2 text-sm"
          :class="item.current ? 'border-accent bg-accent-soft font-bold text-accent-ink' : 'border-transparent text-ink hover:bg-accent-soft hover:text-accent-ink'"
          @click="choose($event, item.id)"
        ><span class="min-w-0">{{ item.title }}</span></a>
      </li>
    </ul>
  </nav>
</template>

<style>
/* The phone bar lies over the content after it, so what takes focus there is kept clear of it. */
@media not all and (min-width: 768px) {
  [data-study-toc] ~ * :is(summary, a, button, input) { scroll-margin-top: 4rem; }
}
</style>
