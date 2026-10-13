<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { RouterLink } from "vue-router";
import { RiArrowRightSLine, RiFileList3Line } from "@remixicon/vue";
import AppAlert from "../components/AppAlert.vue";
import ScoreTrendChart from "../components/ScoreTrendChart.vue";
import { api } from "../api";
import { formatDateTime } from "../format";
import { useAuthStore } from "../stores/auth";
import type { QuestionnaireReport } from "../types";

const auth = useAuthStore();
const reports = ref<QuestionnaireReport[]>([]);
const loading = ref(true);
const error = ref<string | null>(null);

// Grafik memakai 10 laporan terakhir, diurutkan dari yang paling lama.
const trend = computed(() => {
  const recent = reports.value.slice(0, 10).reverse();
  const keys = recent[recent.length - 1]?.results ?? [];
  return keys.map((subscale) => ({
    key: subscale.key,
    label: subscale.label,
    maxScore: subscale.maxScore,
    points: recent.flatMap((report) => {
      const result = report.results.find((item) => item.key === subscale.key);
      return result ? [{ date: report.createdAt, score: result.score, category: result.category }] : [];
    })
  }));
});

onMounted(async () => {
  if (!auth.token) return;
  try {
    reports.value = (await api.myQuestionnaireReports(auth.token)).reports;
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Hasil tidak dapat dimuat. Muat ulang halaman.";
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <section class="page max-w-4xl" aria-labelledby="results-title">
    <h1 id="results-title" class="page-title">Hasil skrining</h1>
    <p class="page-lead">Riwayat hasil kuesioner DASS-21 milikmu. Hasil ini membantu memahami kondisi, bukan diagnosis.</p>

    <p v-if="loading" class="mt-8 text-body-lg text-neutral-500" role="status">Memuat hasil…</p>
    <AppAlert v-else-if="error" class="mt-8" tone="danger">{{ error }}</AppAlert>

    <div v-else-if="reports.length === 0" class="mt-8 flex flex-col items-center gap-3 rounded-surface border border-dashed border-neutral-200 p-10 text-center">
      <RiFileList3Line class="h-8 w-8 text-neutral-400" aria-hidden="true" />
      <p class="text-body-lg text-neutral-600">Belum ada hasil. Isi kuesioner untuk melihat hasil pertamamu.</p>
      <RouterLink to="/questionnaire" class="btn-primary">Isi kuesioner</RouterLink>
    </div>

    <template v-else>
      <section class="mt-10" aria-labelledby="trend-title">
        <h2 id="trend-title" class="section-title">Perkembangan</h2>
        <p v-if="reports.length < 2" class="mt-2 text-body-lg text-neutral-600">Grafik perkembangan muncul setelah kamu mengisi kuesioner minimal dua kali.</p>
        <template v-else>
          <p class="mt-1 text-body-md text-neutral-500">{{ Math.min(reports.length, 10) }} hasil terakhir. Arahkan atau fokuskan titik untuk melihat detail.</p>
          <div class="mt-4 grid gap-4 md:grid-cols-3">
            <ScoreTrendChart v-for="series in trend" :key="series.key" :label="series.label" :max-score="series.maxScore" :points="series.points" />
          </div>
        </template>
      </section>

      <section class="mt-12" aria-labelledby="history-title">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h2 id="history-title" class="section-title">Riwayat</h2>
          <RouterLink to="/questionnaire" class="btn-outline btn-sm">Isi kuesioner lagi</RouterLink>
        </div>
        <ul class="card mt-4 divide-y divide-neutral-100 overflow-hidden">
          <li v-for="report in reports" :key="report.id">
            <RouterLink :to="`/hasil/${report.id}`" class="group flex items-center gap-4 p-5 transition-colors hover:bg-primary-light focus-visible:-outline-offset-2">
              <span class="min-w-0 flex-1">
                <span class="block text-title-md text-neutral-950">{{ formatDateTime(report.createdAt) }}</span>
                <span v-if="report.prediction" class="block text-body-md text-neutral-600">{{ report.prediction.label }}</span>
                <span class="mt-2 flex flex-wrap gap-2">
                  <span v-for="result in report.results" :key="result.key" class="badge bg-neutral-light text-neutral-700">
                    {{ result.label }} {{ result.score }}<template v-if="result.category">, {{ result.category }}</template>
                  </span>
                </span>
              </span>
              <RiArrowRightSLine class="h-5 w-5 shrink-0 text-neutral-400 group-hover:text-primary" aria-hidden="true" />
            </RouterLink>
          </li>
        </ul>
      </section>
    </template>
  </section>
</template>
