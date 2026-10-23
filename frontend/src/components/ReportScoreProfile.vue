<script setup lang="ts">
import { computed } from "vue";
import { scoreScale } from "../scoreScale";
import type { CategoryBand, SubscaleResult } from "../types";

// bands null (versi skoring berbeda/tidak tersedia): meter biasa tanpa pita kategori.
const props = defineProps<{ results: SubscaleResult[]; bands: Record<string, CategoryBand[]> | null }>();

// Ramp ordinal satu hue, terang → gelap = makin berat; lolos cek ordinal dataviz (L monoton, ΔL ≥ 0,06, ujung terang ≥ 2:1).
const ramp = ["bg-primary-400", "bg-primary-500", "bg-primary", "bg-primary-800", "bg-primary-950"];

const rows = computed(() =>
  props.results.map((result) => {
    const scale = scoreScale(result, (result.maxScore && props.bands?.[result.key]) || []);
    return { ...result, position: scale.position, segments: scale.segments.map((segment, index) => ({ ...segment, color: ramp[Math.min(index, ramp.length - 1)] })) };
  })
);
// Label kategori sama untuk semua subskala, jadi keterangan cukup satu.
const legend = computed(() => rows.value.find((row) => row.segments.length)?.segments ?? []);

function range(band: CategoryBand) {
  return band.max === null ? `≥ ${band.min}` : `${band.min}–${band.max}`;
}
</script>

<template>
  <div>
    <div class="hidden grid-cols-[9rem_5.5rem_8rem_minmax(0,1fr)] gap-x-4 border-b border-neutral-200 py-2 text-label-md text-neutral-600 sm:grid" aria-hidden="true">
      <span>Subskala</span><span>Skor</span><span>Kategori</span><span>Posisi skor</span>
    </div>
    <ul class="divide-y divide-neutral-100">
      <li v-for="row in rows" :key="row.key" class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-3.5 sm:grid-cols-[9rem_5.5rem_8rem_minmax(0,1fr)]">
        <span class="text-label-lg text-neutral-950">{{ row.label }}</span>
        <span class="text-right text-body-md tabular-nums text-neutral-500 sm:text-left">
          <span class="sr-only">Skor </span><span class="text-title-md text-neutral-950">{{ row.score }}</span><template v-if="row.maxScore"> / {{ row.maxScore }}</template>
        </span>
        <span class="text-label-md text-neutral-950 max-sm:order-last max-sm:col-span-2">
          <span class="text-neutral-600 sm:sr-only">Kategori </span>{{ row.category ?? "Belum ditetapkan" }}
        </span>
        <div v-if="row.maxScore" class="relative col-span-2 h-5 sm:col-span-1" role="img" :aria-label="`Skor ${row.label} ${row.score} dari ${row.maxScore}`">
          <template v-if="row.segments.length">
            <!-- Celah 2px warna kertas memisahkan pita; penanda bercincin putih agar tetap terbaca di pita gelap. -->
            <span
              v-for="(segment, index) in row.segments"
              :key="segment.band.label"
              class="absolute top-1 h-3"
              :class="[segment.color, { 'rounded-l': index === 0, 'rounded-r': index === row.segments.length - 1, 'border-l-2 border-white': index > 0 }]"
              :style="{ left: `${segment.left}%`, width: `${segment.width}%` }"
              :title="`${segment.band.label}: ${range(segment.band)}`"
            />
            <span class="absolute top-0 h-5 w-5 -translate-x-1/2 rounded-full border-2 border-white bg-neutral-950" :style="{ left: `${row.position}%` }" />
          </template>
          <template v-else>
            <span class="absolute inset-x-0 top-1 h-3 rounded bg-primary-100" />
            <span class="absolute left-0 top-1 h-3 rounded bg-primary" :style="{ width: `${Math.min(100, (row.score / row.maxScore) * 100)}%` }" />
          </template>
        </div>
      </li>
    </ul>
    <ul v-if="legend.length" class="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-body-sm text-neutral-600" aria-label="Keterangan warna kategori">
      <li v-for="segment in legend" :key="segment.band.label" class="flex items-center gap-1.5">
        <span class="h-3 w-4 rounded-sm" :class="segment.color" aria-hidden="true" />{{ segment.band.label }}
      </li>
      <li class="flex items-center gap-1.5"><span class="h-3 w-3 rounded-full bg-neutral-950" aria-hidden="true" />Skor</li>
    </ul>
  </div>
</template>
