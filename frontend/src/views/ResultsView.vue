<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { RouterLink } from "vue-router";
import { RiArrowRightSLine, RiFileList3Line } from "@remixicon/vue";
import AppLoading from "../components/AppLoading.vue";
import AppAlert from "../components/AppAlert.vue";
import PageHeader from "../components/PageHeader.vue";
import ScoreTrendChart from "../components/ScoreTrendChart.vue";
import StatusHistory from "../components/StatusHistory.vue";
import { api } from "../api";
import { formatDateTime, formatDuration } from "../format";
import { resultRows } from "../resultRows";
import { useAuthStore } from "../stores/auth";
import type { DepressionStatusChange, QuestionnaireReport, VideoSession } from "../types";

const auth = useAuthStore();
const reports = ref<QuestionnaireReport[]>([]);
const videos = ref<VideoSession[]>([]);
const statusChanges = ref<DepressionStatusChange[]>([]);
const loading = ref(true);
const error = ref<string | null>(null);
// Satu baris per tes yang membuka laporan video; hasilnya dari DASS-21.
const rows = computed(() => resultRows(reports.value, videos.value));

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

function changesFor(reportId: string) {
  return statusChanges.value.filter((change) => String(change.reportId) === String(reportId));
}

onMounted(async () => {
  if (!auth.token) return;
  try {
    const [questionnaire, video] = await Promise.all([api.myQuestionnaireReports(auth.token), api.myVideoSessions(auth.token)]);
    reports.value = questionnaire.reports;
    statusChanges.value = questionnaire.statusChanges;
    videos.value = video.sessions.filter((session) => session.status === "recorded");
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Hasil tidak dapat dimuat. Muat ulang halaman.";
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <PageHeader title-id="results-title" title="Hasil skrining" />
  <section class="page [&>:first-child]:mt-0" aria-labelledby="results-title">
    <AppLoading v-if="loading" class="mt-8 text-body-lg">Memuat hasil…</AppLoading>
    <AppAlert v-else-if="error" class="mt-8" tone="danger">{{ error }}</AppAlert>

    <div v-else-if="rows.length === 0" class="mt-8 flex flex-col items-center gap-3 rounded-surface border border-dashed border-neutral-200 p-10 text-center">
      <RiFileList3Line class="h-8 w-8 text-neutral-400" aria-hidden="true" />
      <p class="text-body-lg text-neutral-600">Belum ada hasil. Ikuti tes untuk melihat hasil pertamamu.</p>
      <RouterLink to="/tes" class="btn-primary">Mulai tes</RouterLink>
    </div>

    <template v-else>
      <section v-if="reports.length" class="mt-10" aria-labelledby="trend-title">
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
          <RouterLink to="/tes" class="btn-outline btn-sm">Ulangi tes</RouterLink>
        </div>
        <ul class="card mt-4 divide-y divide-neutral-100 overflow-hidden">
          <li v-for="row in rows" :key="row.key">
            <!-- Laporan DASS-21 tanpa rekaman (sebelum tes terpadu) tidak punya halaman lagi (/hasil/:id dihapus): cukup ringkasan di baris ini. -->
            <component
              :is="row.videoId ? RouterLink : 'div'"
              :to="row.videoId ? `/hasil/video/${row.videoId}` : undefined"
              class="group flex items-center gap-4 p-5"
              :class="{ 'transition-colors hover:bg-primary-light focus-visible:-outline-offset-2': row.videoId }"
            >
              <span class="min-w-0 flex-1">
                <span class="block text-title-md text-neutral-950">{{ row.date ? formatDateTime(row.date) : "–" }}</span>
                <span v-if="row.report?.prediction" class="block text-body-md text-neutral-600">{{ row.report.prediction.label }}</span>
                <span class="mt-2 flex flex-wrap gap-2">
                  <span v-for="result in row.report?.results ?? []" :key="result.key" class="badge bg-neutral-light text-neutral-700">
                    {{ result.label }} {{ result.score }}<template v-if="result.category">, {{ result.category }}</template>
                  </span>
                  <span v-if="row.video" class="badge bg-neutral-light text-neutral-700">Durasi {{ formatDuration(row.video.durationMs) }}</span>
                </span>
              </span>
              <RiArrowRightSLine v-if="row.videoId" class="h-5 w-5 shrink-0 text-neutral-400 group-hover:text-primary" aria-hidden="true" />
            </component>
            <StatusHistory
              v-if="row.report"
              class="px-5 pb-5"
              :changes="changesFor(row.report.id)"
              :report-path="row.videoId ? `/hasil/video/${row.videoId}` : undefined"
            />
          </li>
        </ul>
      </section>
    </template>
  </section>
</template>
