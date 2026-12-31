<script setup lang="ts">
// One pack table. Cells are text, never markup. A row draws every cell it has, past the headers too; a row with
// no cell would only double a line.
defineProps<{ headers: string[]; rows: string[][] }>()
const { t } = useI18n()
</script>

<template>
  <!-- The box scrolls sideways, not the page. It takes focus so the keys can scroll it, clear of the phone bar. -->
  <div
    class="max-w-full scroll-mt-16 overflow-x-auto rounded-[10px] border border-line print:overflow-visible print:[overflow-wrap:anywhere]"
    tabindex="0"
    role="group"
    :aria-label="t('studyPages.explanation')"
  >
    <table class="w-full text-sm text-ink">
      <thead v-if="headers.length">
        <tr>
          <th v-for="(header, column) in headers" :key="column" scope="col" class="bg-surface-elevated px-3 py-2 text-left align-bottom font-semibold">{{ header }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(row, index) in rows.filter((cells) => cells.length)" :key="index" :class="{ 'border-t border-line': headers.length || index }">
          <td v-for="(cell, column) in row" :key="column" class="px-3 py-2 align-top">{{ cell }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
