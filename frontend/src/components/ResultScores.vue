<script setup lang="ts">
import type { SubscaleResult } from "../types";

defineProps<{ results: SubscaleResult[] }>();

function percent(result: SubscaleResult) {
  return result.maxScore ? Math.min(100, (result.score / result.maxScore) * 100) : 0;
}
</script>

<template>
  <!-- Kartu tanpa elemen yang bisa difokus, jadi baris gesernya sendiri yang difokus agar bisa digeser dengan keyboard. -->
  <ul class="card-scroller" tabindex="0" aria-label="Skor DASS-21">
    <li v-for="result in results" :key="result.key" class="card p-5">
      <p class="text-label-md text-neutral-600">{{ result.label }}</p>
      <p class="mt-1 text-headline-md text-neutral-950">
        {{ result.score }}<span v-if="result.maxScore" class="text-body-md text-neutral-500"> / {{ result.maxScore }}</span>
      </p>
      <div
        v-if="result.maxScore"
        class="mt-3 h-2 overflow-hidden rounded-full bg-primary-100"
        role="meter"
        :aria-valuenow="result.score"
        aria-valuemin="0"
        :aria-valuemax="result.maxScore"
        :aria-label="`Skor ${result.label}`"
      >
        <div class="h-full rounded-full bg-primary" :style="{ width: `${percent(result)}%` }" />
      </div>
      <p class="mt-3 text-body-md text-neutral-600">
        Kategori: <span class="text-label-md text-neutral-950">{{ result.category ?? "Belum ditetapkan" }}</span>
      </p>
    </li>
  </ul>
</template>
