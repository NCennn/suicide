<script setup lang="ts">
import { computed } from "vue";
import type { CategoryBand, SubscaleResult } from "../types";

// Acuan kategori DASS-21: rentang skor tiap kategori per subskala; kolom mengikuti urutan subskala pada laporan.
// bands null (versi skoring laporan bukan versi aktif, lihat reportBands) = tidak ditampilkan.
const props = defineProps<{ results: SubscaleResult[]; bands: Record<string, CategoryBand[]> | null }>();

const rows = computed(() => {
  if (!props.bands) return [];
  const columns = props.results.map((result) => props.bands?.[result.key] ?? []);
  const labels = columns[0]?.map((band) => band.label) ?? [];
  return labels.map((label) => ({
    label,
    ranges: columns.map((column) => {
      const band = column.find((item) => item.label === label);
      if (!band) return "–";
      return band.max === null ? `≥ ${band.min}` : `${band.min}–${band.max}`;
    })
  }));
});
</script>

<template>
  <section v-if="rows.length" class="break-inside-avoid" aria-labelledby="bands-title">
    <h2 id="bands-title" class="report-heading">Acuan kategori</h2>
    <!-- Muat empat kolom di ponsel 360px dengan jarak sel lebih rapat; geser horizontal hanya cadangan. -->
    <div class="overflow-x-auto">
      <table class="w-full text-left text-body-md">
        <thead class="border-b border-neutral-200 text-label-md text-neutral-600">
          <tr>
            <th scope="col" class="py-2 pr-1.5 sm:pr-4">Kategori</th>
            <th v-for="result in results" :key="result.key" scope="col" class="px-1.5 py-2 sm:px-4">{{ result.label }}</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-neutral-100 tabular-nums text-neutral-800">
          <tr v-for="row in rows" :key="row.label">
            <th scope="row" class="py-2.5 pr-1.5 text-label-md text-neutral-950 sm:pr-4">{{ row.label }}</th>
            <td v-for="(range, index) in row.ranges" :key="index" class="whitespace-nowrap px-1.5 py-2.5 sm:px-4">{{ range }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
