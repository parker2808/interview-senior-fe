<script setup lang="ts">
const props = defineProps<{
  open: boolean
  unlocking: boolean
  error: string
  /** Optional texts for a screen other than Interview Q&A; empty keeps the Interview text. */
  title?: string
  hint?: string
  /** Heading id; empty keeps the Interview one. */
  titleId?: string
  /** A block of the page, under its top bar, instead of a modal over the whole window. */
  inline?: boolean
}>()

const emit = defineEmits<{
  submit: [passcode: string]
}>()

const digits = ref('')

// The modal ends the document, so Tab finds it. A field in the page takes focus each time it arrives.
const field = ref<HTMLInputElement | null>(null)
watch(field, (input) => props.inline && input?.focus(), { flush: 'post' })

watch(
  () => props.open,
  (open) => {
    if (open) digits.value = ''
    if (import.meta.client && !props.inline) {
      document.documentElement.classList.toggle('overflow-hidden', open)
      document.body.classList.toggle('overflow-hidden', open)
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  if (import.meta.client) {
    document.documentElement.classList.remove('overflow-hidden')
    document.body.classList.remove('overflow-hidden')
  }
})

function onInput(e: Event) {
  digits.value = String((e.target as HTMLInputElement).value || '')
    .replace(/\D/g, '')
    .slice(0, 6)
}

function onSubmit(e: Event) {
  e.preventDefault()
  if (props.unlocking) return
  emit('submit', digits.value)
}
</script>

<template>
  <Teleport to="body" :disabled="inline">
    <div
      v-if="open"
      :class="inline ? 'flex justify-center' : 'fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4'"
      :role="inline ? undefined : 'dialog'"
      :aria-modal="inline ? undefined : 'true'"
      :aria-labelledby="inline ? undefined : titleId || 'interview-gate-title'"
    >
      <form
        class="w-full max-w-md rounded-2xl border border-line bg-surface-elevated p-5 shadow-xl sm:p-6"
        :aria-labelledby="inline ? titleId || 'interview-gate-title' : undefined"
        @submit="onSubmit"
      >
        <component :is="inline ? 'h1' : 'h2'" :id="titleId || 'interview-gate-title'" class="text-xl font-bold">
          {{ title || $t('interview.pinTitle') }}
        </component>
        <p class="mt-2 text-sm text-ink-muted">
          {{ hint || $t('interview.pinHint') }}
        </p>
        <label class="mt-4 block">
          <span class="mb-1 block text-sm font-medium">{{
            $t('interview.pinLabel')
          }}</span>
          <input
            ref="field"
            type="password"
            inputmode="numeric"
            autocomplete="one-time-code"
            maxlength="6"
            class="min-h-12 w-full rounded-lg border border-line px-3 text-lg tracking-widest"
            placeholder="••••••"
            :value="digits"
            :disabled="unlocking"
            autofocus
            @input="onInput"
          />
        </label>
        <!-- The theme is an attribute on <html>, so Tailwind's dark: variant does not follow it. -->
        <p
          v-if="error"
          class="mt-2 text-sm text-red-700"
          :class="{ '[[data-theme=dark]_&]:text-red-400': inline }"
          role="alert"
        >
          {{ error }}
        </p>
        <button
          type="submit"
          class="mt-5 min-h-11 w-full rounded-lg bg-accent px-4 text-sm font-semibold text-surface-elevated disabled:opacity-50"
          :disabled="unlocking || digits.length !== 6"
        >
          {{ unlocking ? $t('interview.unlocking') : $t('interview.unlock') }}
        </button>
      </form>
    </div>
  </Teleport>
</template>
