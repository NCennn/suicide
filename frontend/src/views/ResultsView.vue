<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { RiArrowRightSLine, RiFileList3Line, RiVideoOnLine } from "@remixicon/vue";
import AppAlert from "../components/AppAlert.vue";
import PageHeader from "../components/PageHeader.vue";
import ScoreTrendChart from "../components/ScoreTrendChart.vue";
import { api } from "../api";
import { formatDateTime, formatDuration, modelLabel } from "../format";
import { useAuthStore } from "../stores/auth";
import type { QuestionnaireReport, VideoSession } from "../types";

const auth = useAuthStore();
const reports = ref<QuestionnaireReport[]>([]);
const loading = ref(true);
const error = ref<string | null>(null);
const route = useRoute();
const router = useRouter();
const tabs = [
  { key: "kuesioner", label: "Kuesioner DASS-21" },
  { key: "video", label: "Rekaman video" }
] as const;
// Tab disimpan di URL agar tombol kembali dari detail membuka tab yang sama.
const tab = computed(() => (route.query.tab === "video" ? "video" : "kuesioner"));
const videos = ref<VideoSession[] | null>(null);
const videoError = ref<string | null>(null);

watch(
  tab,
  async (current) => {
    if (current !== "video" || videos.value || !auth.token) return;
    try {
      videos.value = (await api.myVideoSessions(auth.token)).sessions.filter((session) => session.status === "recorded");
    } catch (caught) {
      videoError.value = caught instanceof Error ? caught.message : "Rekaman tidak dapat dimuat. Muat ulang halaman.";
    }
  },
  { immediate: true }
);

function multiclass(session: VideoSession) {
  const results = session.screeningReport?.results ?? [];
  return results.find((result) => result.model.startsWith("demo/")) ?? results.find((result) => result.model.startsWith("multiclass"));
}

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
  <PageHeader title-id="results-title" title="Hasil skrining" />
  <section class="page [&>:first-child]:mt-0" aria-labelledby="results-title">

    <div class="mt-8 inline-grid grid-cols-2 gap-1 rounded-control bg-neutral-light p-1" role="tablist" aria-label="Jenis hasil">
      <button
        v-for="item in tabs"
        :id="`tab-${item.key}`"
        :key="item.key"
        type="button"
        role="tab"
        :aria-selected="tab === item.key"
        :aria-controls="`panel-${item.key}`"
        class="min-h-10 rounded-control px-4 text-label-md transition-colors"
        :class="tab === item.key ? 'bg-white text-primary-800 shadow-sm' : 'text-neutral-600 hover:text-neutral-950'"
        @click="router.replace({ query: { tab: item.key } })"
      >
        {{ item.label }}
      </button>
    </div>

    <div v-if="tab === 'video'" id="panel-video" role="tabpanel" aria-labelledby="tab-video">
      <AppAlert v-if="videoError" class="mt-8" tone="danger">{{ videoError }}</AppAlert>
      <p v-else-if="!videos" class="mt-8 text-body-lg text-neutral-500" role="status">Memuat rekaman…</p>
      <div v-else-if="videos.length === 0" class="mt-8 flex flex-col items-center gap-3 rounded-surface border border-dashed border-neutral-200 p-10 text-center">
        <RiVideoOnLine class="h-8 w-8 text-neutral-400" aria-hidden="true" />
        <p class="text-body-lg text-neutral-600">Belum ada rekaman video.</p>
        <RouterLink to="/video" class="btn-primary">Rekam video</RouterLink>
      </div>
      <section v-else class="mt-8" aria-labelledby="video-history-title">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h2 id="video-history-title" class="section-title">Riwayat rekaman</h2>
          <RouterLink to="/video" class="btn-outline btn-sm">Rekam lagi</RouterLink>
        </div>
        <ul class="card mt-4 divide-y divide-neutral-100 overflow-hidden">
          <li v-for="session in videos" :key="session.id">
            <RouterLink :to="`/hasil/video/${session.id}`" class="group flex items-center gap-4 p-5 transition-colors hover:bg-primary-light focus-visible:-outline-offset-2">
              <span class="min-w-0 flex-1">
                <span class="block text-title-md text-neutral-950">{{ formatDateTime(session.recordedAt ?? session.startedAt) }}</span>
                <span class="mt-2 flex flex-wrap gap-2">
                  <span class="badge bg-neutral-light text-neutral-700">Durasi {{ formatDuration(session.durationMs) }}</span>
                  <span v-if="multiclass(session)" class="badge bg-primary-light text-primary-800">
                    Model: {{ modelLabel(multiclass(session)!.prediction) }}
                  </span>
                  <span v-else class="badge bg-neutral-light text-neutral-500">Belum ada laporan model</span>
                </span>
              </span>
              <RiArrowRightSLine class="h-5 w-5 shrink-0 text-neutral-400 group-hover:text-primary" aria-hidden="true" />
            </RouterLink>
          </li>
        </ul>
      </section>
    </div>

    <div v-else id="panel-kuesioner" role="tabpanel" aria-labelledby="tab-kuesioner">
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
    </div>
  </section>
</template>
