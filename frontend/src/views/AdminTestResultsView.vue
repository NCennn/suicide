<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { RouterLink } from "vue-router";
import { RiArrowRightSLine, RiBarChartBoxLine, RiSearchLine } from "@remixicon/vue";
import AppAlert from "../components/AppAlert.vue";
import AppLoading from "../components/AppLoading.vue";
import PageBackground from "../components/PageBackground.vue";
import PageHeader from "../components/PageHeader.vue";
import StatusBadge from "../components/StatusBadge.vue";
import { api } from "../api";
import { formatDateTime } from "../format";
import { useAuthStore } from "../stores/auth";
import type { AdminTestResultItem } from "../types";
import { reportTemplate } from "../videoReportTemplates";

const auth = useAuthStore();
const results = ref<AdminTestResultItem[]>([]);
const loading = ref(true);
const error = ref<string | null>(null);
const search = ref("");
const statusFilter = ref<"all" | "tidak_krisis" | "krisis" | "percobaan_bunuh_diri">("all");

function effectiveStatus(item: AdminTestResultItem): string | null {
  return (item.simulation ? item.simulation.prediction : item.depressionStatus ?? item.initialPrediction) ?? null;
}

const counts = computed(() => {
  const map = { total: results.value.length, tidak_krisis: 0, krisis: 0, percobaan_bunuh_diri: 0 };
  for (const item of results.value) {
    const status = effectiveStatus(item);
    if (status === "tidak_krisis" || status === "krisis" || status === "percobaan_bunuh_diri") {
      map[status]++;
    }
  }
  return map;
});

const filtered = computed(() => {
  const term = search.value.trim().toLocaleLowerCase("id-ID");
  return results.value.filter((item) => {
    const status = effectiveStatus(item);
    if (statusFilter.value !== "all" && status !== statusFilter.value) return false;
    if (!term) return true;
    return (
      item.patient.fullName.toLocaleLowerCase("id-ID").includes(term) ||
      item.patient.email.toLocaleLowerCase("id-ID").includes(term)
    );
  });
});

onMounted(async () => {
  if (!auth.token) {
    loading.value = false;
    return;
  }
  try {
    results.value = (await api.adminTestResults(auth.token)).results;
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Daftar hasil tes tidak dapat dimuat.";
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div class="relative isolate min-h-[calc(100dvh-4rem)] overflow-x-clip">
    <PageBackground variant="chat" overlay="hero-scrim" />
    <PageHeader title-id="admin-results-title" title="Hasil tes" />
    <section class="page [&>:first-child]:mt-0" aria-labelledby="admin-results-title">
      <AppLoading v-if="loading" class="hero-text mt-8 text-body-lg">Memuat hasil tes…</AppLoading>
      <AppAlert v-else-if="error" class="mt-8" tone="danger">{{ error }}</AppAlert>
      <div
        v-else-if="results.length === 0"
        class="card mt-8 flex flex-col items-center gap-2 border-dashed border-neutral-200 p-10 text-center"
      >
      <RiBarChartBoxLine class="h-8 w-8 text-neutral-400" aria-hidden="true" />
      <p class="text-body-lg text-neutral-600">Belum ada hasil tes yang tersimpan.</p>
    </div>

    <template v-else>
      <dl class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div class="card p-5">
          <dt class="text-body-md text-neutral-600">Total hasil tes</dt>
          <dd class="mt-1 text-headline-lg text-neutral-950">{{ counts.total }}</dd>
        </div>
        <div class="card p-5">
          <dt class="text-body-md text-neutral-600">Tidak krisis</dt>
          <dd class="mt-1 text-headline-lg text-neutral-950">{{ counts.tidak_krisis }}</dd>
        </div>
        <div class="card p-5">
          <dt class="text-body-md text-neutral-600">Krisis</dt>
          <dd class="mt-1 text-headline-lg text-neutral-950">{{ counts.krisis }}</dd>
        </div>
        <div class="card p-5">
          <dt class="text-body-md text-neutral-600">Percobaan bunuh diri</dt>
          <dd class="mt-1 text-headline-lg text-neutral-950">{{ counts.percobaan_bunuh_diri }}</dd>
        </div>
      </dl>

      <div class="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div class="relative flex-1 sm:max-w-sm">
          <label for="admin-results-search" class="sr-only">Cari nama atau email pasien</label>
          <RiSearchLine class="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
          <input
            id="admin-results-search"
            v-model="search"
            class="input pl-10"
            type="search"
            placeholder="Cari nama atau email pasien"
          />
        </div>
        <div class="sm:w-56">
          <label for="admin-results-status" class="sr-only">Filter status hasil</label>
          <select id="admin-results-status" v-model="statusFilter" class="input">
            <option value="all">Semua status</option>
            <option value="tidak_krisis">Tidak krisis</option>
            <option value="krisis">Krisis</option>
            <option value="percobaan_bunuh_diri">Percobaan bunuh diri</option>
          </select>
        </div>
      </div>

      <ul class="card mt-4 divide-y divide-neutral-100 overflow-hidden">
        <li
          v-for="item in filtered"
          :key="item.id"
          class="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div class="min-w-0 flex-1 space-y-2">
            <div class="flex flex-wrap items-baseline justify-between gap-2">
              <div class="min-w-0">
                <p class="truncate text-title-md text-neutral-950">{{ item.patient.fullName }}</p>
                <p class="truncate text-body-sm text-neutral-500">{{ item.patient.email }}</p>
              </div>
              <span class="text-body-sm text-neutral-500">{{ item.recordedAt ? formatDateTime(item.recordedAt) : "–" }}</span>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <StatusBadge v-if="effectiveStatus(item)" :tone="reportTemplate(effectiveStatus(item) ?? undefined)?.tone ?? 'info'">
                {{ reportTemplate(effectiveStatus(item) ?? undefined)?.label ?? effectiveStatus(item) }}
              </StatusBadge>
              <span v-if="item.simulation" class="badge bg-warningLight text-neutral-900">
                Simulasi — bukan hasil klinis
              </span>
              <span v-if="item.reviewed" class="badge bg-primary-light text-primary-900">
                Ditinjau profesional
              </span>
              <span v-if="item.phq9TotalScore !== null" class="badge bg-neutral-light text-neutral-700">
                PHQ-9: {{ item.phq9TotalScore }}/27
              </span>
              <span v-if="item.phq9Question9Positive" class="badge bg-warningLight text-neutral-900">
                Q9 perlu ditinjau
              </span>
            </div>
          </div>

          <div class="flex shrink-0 flex-wrap items-center gap-2">
            <RouterLink
              :to="`/pasien/${item.patient.id}/riwayat`"
              class="btn-outline btn-sm"
            >
              Riwayat
            </RouterLink>
            <RouterLink
              :to="`/pasien/${item.patient.id}/hasil/video/${item.id}?dari=hasil-tes`"
              class="btn-primary btn-sm"
            >
              Lihat laporan
              <RiArrowRightSLine class="h-4 w-4" aria-hidden="true" />
            </RouterLink>
          </div>
        </li>
        <li v-if="filtered.length === 0" class="p-6 text-center text-body-md text-neutral-600">
          Tidak ada hasil tes yang cocok dengan filter.
        </li>
      </ul>
    </template>
    </section>
  </div>
</template>
