<script setup lang="ts">
import AppTopBar from '@/modules/core/components/AppTopBar/AppTopBar.vue'
import LocaleToggle from '@/modules/core/components/LocaleToggle/LocaleToggle.vue'
import ThemeToggle from '@/modules/core/components/ThemeToggle/ThemeToggle.vue'

defineProps<{ title: string; backTo?: string; backLabel?: string }>()
</script>

<template>
  <div>
    <AppTopBar :title="title" lock-visible :back-to="backTo" :back-label="backLabel">
      <template #actions>
        <LocaleToggle />
        <ThemeToggle />
      </template>
    </AppTopBar>
    <slot />
  </div>
</template>