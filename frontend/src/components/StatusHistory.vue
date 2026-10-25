<script setup lang="ts">
import { RouterLink } from "vue-router";
import { RiArrowRightLine } from "@remixicon/vue";
import StatusBadge from "./StatusBadge.vue";
import { formatDateTime } from "../format";
import { roleNames } from "../roleLabels";
import type { DepressionStatusChange } from "../types";
import { reportTemplates } from "../videoReportTemplates";

// Riwayat perubahan status depresi satu tes, terbaru dulu (urutan dari server); badge memakai warna status yang sama dengan laporan.
// reportPath: laporan video tes ini. Tombol "Laporan sebelumnya" membuka laporan sebelum perubahan itu: laporan peninjauan perubahan
// sebelumnya atau, untuk perubahan pertama, laporan hasil tes awal (?perubahan=awal).
// tabbed: di Riwayat tes judul ini diganti tab pada ponsel/tablet, jadi hanya tampil di desktop.
defineProps<{ changes: DepressionStatusChange[]; reportPath?: string; tabbed?: boolean }>();
</script>

<template>
  <div v-if="changes.length">
    <p class="text-label-md text-neutral-600" :class="{ 'hidden lg:block': tabbed }">Riwayat status</p>
    <ol class="space-y-2" :class="tabbed ? 'lg:mt-2' : 'mt-2'">
      <!-- Kartu per perubahan; tombol di kanan, di ponsel turun ke bawah kartu dan tetap rata kanan. -->
      <li
        v-for="(change, index) in changes"
        :key="change.id"
        class="rounded-surface border border-neutral-100 bg-neutral-light/50 p-3 sm:flex sm:items-center sm:gap-4 sm:p-4"
      >
        <div class="min-w-0 flex-1">
          <p class="flex flex-wrap items-center gap-1.5">
            <StatusBadge :tone="reportTemplates[change.from]?.tone ?? 'info'">{{ reportTemplates[change.from]?.label ?? change.from }}</StatusBadge>
            <!-- Panah ikut status baru saat badge turun baris di ponsel. -->
            <span class="flex items-center gap-1.5">
              <RiArrowRightLine class="h-4 w-4 shrink-0 text-neutral-400" aria-hidden="true" /><span class="sr-only">menjadi</span>
              <StatusBadge :tone="reportTemplates[change.to]?.tone ?? 'info'">{{ reportTemplates[change.to]?.label ?? change.to }}</StatusBadge>
            </span>
          </p>
          <p class="mt-1.5 text-body-sm text-neutral-500">
            {{ formatDateTime(change.changedAt) }}<template v-if="change.changedBy"> · {{ change.changedBy.fullName }} ({{ roleNames[change.changedBy.role] }})</template>
          </p>
        </div>
        <div v-if="reportPath" class="mt-3 flex justify-end sm:mt-0 sm:shrink-0">
          <RouterLink :to="{ path: reportPath, query: { perubahan: changes[index + 1]?.id ?? 'awal' } }" class="btn-outline btn-sm">Laporan sebelumnya</RouterLink>
        </div>
      </li>
    </ol>
  </div>
</template>
