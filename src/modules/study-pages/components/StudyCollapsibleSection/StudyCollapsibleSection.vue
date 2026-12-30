<script setup lang="ts">
import { openStudyTarget } from '@/modules/study-pages/utils/study-reveal.util'
import type { LocaleCode } from '@/modules/content/types'

const props = withDefaults(defineProps<{
  id: string
  title: string
  titleClass?: string
  titleLang?: LocaleCode
  defaultOpen?: boolean
}>(), {
  titleClass: 'text-lg font-bold text-ink',
  titleLang: undefined,
  defaultOpen: false,
})

const route = useRoute()
const root = ref<HTMLElement | null>(null)
const disclosure = ref<HTMLDetailsElement | null>(null)
const isOpen = ref(props.defaultOpen)

function sync() {
  if (disclosure.value) isOpen.value = disclosure.value.open
}

function openForHash() {
  if (!root.value || !route.hash) return
  let id: string
  try {
    id = decodeURIComponent(route.hash.slice(1))
  } catch {
    return
  }
  const target = document.getElementById(id)
  if (target && root.value.contains(target)) openStudyTarget(target)
}

onMounted(() => {
  sync()
  openForHash()
})
watch(() => route.hash, openForHash, { flush: 'post' })
</script>

<template>
  <section :id="id" ref="root" tabindex="-1" :aria-labelledby="`${id}__title`" class="scroll-mt-[calc(var(--app-header-h)+4rem)]">
    <details ref="disclosure" data-study-section class="group/section" v-bind="isOpen ? { open: true } : {}" @toggle="sync">
      <summary class="relative isolate flex cursor-pointer select-text list-none flex-wrap before:absolute before:inset-x-0 before:bottom-0 before:-z-10 before:h-full before:min-h-11 active:opacity-60 [&::-webkit-details-marker]:hidden">
        <h2 :id="`${id}__title`" :lang="titleLang" :class="titleClass" class="min-w-0 basis-full break-words pr-7">{{ title }}</h2>
        <slot name="meta" />
        <span aria-hidden="true" class="absolute right-1 top-1.5 print:hidden">
          <span class="block h-[9px] w-[9px] rotate-45 border-b-[2.5px] border-r-[2.5px] border-ink-muted group-open/section:-rotate-[135deg]" />
        </span>
      </summary>
      <div>
        <slot />
      </div>
    </details>
  </section>
</template>

<style>
@media print {
  [data-study-section]::details-content {
    content-visibility: visible;
    display: block;
  }
}
</style>
