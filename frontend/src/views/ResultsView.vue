<script setup lang="ts">
import { onMounted, ref } from "vue";
import { RouterLink } from "vue-router";
import { RiArrowRightSLine, RiFileList3Line } from "@remixicon/vue";
import AppLoading from "../components/AppLoading.vue";
import AppAlert from "../components/AppAlert.vue";
import PageBackground from "../components/PageBackground.vue";
import PageHeader from "../components/PageHeader.vue";
import StatusHistory from "../components/StatusHistory.vue";
import { api } from "../api";
import { formatDateTime } from "../format";
import { useAuthStore } from "../stores/auth";
import type { DepressionStatusChange, VideoReportSummary } from "../types";
import { mainResult, reportTemplate } from "../videoReportTemplates";

const auth = useAuthStore();
// Satu baris per tes (rekaman yang sudah diskrining), terbaru dulu.
const videos = ref<VideoReportSummary[]>([]);
const statusChanges = ref<DepressionStatusChange[]>([]);
const loading = ref(true);
const error = ref<string | null>(null);

// Status terkini: perubahan terbaru oleh profesional, atau hasil awal model.
function currentLabel(video: VideoReportSummary) {
  const status = (video.simulation ? null : changesFor(video.id)[0]?.to) ?? mainResult(video.results)?.prediction;
  return reportTemplate(status)?.label ?? null;
}

function changesFor(videoId: string) {
  return statusChanges.value.filter((change) => String(change.videoSessionId) === String(videoId));
}

onMounted(async () => {
  if (!auth.token) return;
  try {
    const data = await api.myVideoReports(auth.token);
    videos.value = data.videos;
    statusChanges.value = data.statusChanges;
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Hasil tidak dapat dimuat. Muat ulang halaman.";
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div class="relative isolate min-h-[calc(100dvh-4rem)] overflow-x-clip">
    <PageBackground variant="chat" overlay="hero-scrim" />
    <PageHeader title-id="results-title" title="Hasil skrining" />
    <section class="page [&>:first-child]:mt-0" aria-labelledby="results-title">
      <AppLoading v-if="loading" class="hero-text mt-8 text-body-lg">Memuat hasil…</AppLoading>
      <AppAlert v-else-if="error" class="mt-8" tone="danger">{{ error }}</AppAlert>

      <div v-else-if="videos.length === 0" class="card mt-8 flex flex-col items-center gap-3 border-dashed border-neutral-200 p-10 text-center">
        <RiFileList3Line class="h-8 w-8 text-neutral-400" aria-hidden="true" />
        <p class="text-body-lg text-neutral-700">Belum ada hasil. Ikuti tes untuk melihat hasil pertamamu.</p>
        <RouterLink to="/tes" class="btn-primary">Mulai tes</RouterLink>
      </div>

      <template v-else>
        <section class="mt-10" aria-labelledby="history-title">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <h2 id="history-title" class="hero-heading text-headline-sm">Riwayat</h2>
            <RouterLink to="/tes" class="btn-outline btn-sm bg-white/95 shadow-sm">Ulangi tes</RouterLink>
          </div>
        <ul class="card mt-4 divide-y divide-neutral-100 overflow-hidden">
          <li v-for="video in videos" :key="video.id">
            <RouterLink
              :to="`/hasil/video/${video.id}`"
              class="group flex items-center gap-4 p-5 transition-colors hover:bg-primary-light focus-visible:-outline-offset-2"
            >
              <span class="min-w-0 flex-1">
                <span class="block text-title-md text-neutral-950">{{ video.recordedAt ? formatDateTime(video.recordedAt) : "–" }}</span>
                <span v-if="video.simulation" class="block text-label-sm text-neutral-800">Simulasi — bukan hasil klinis</span>
                <span v-if="currentLabel(video)" class="block text-body-md text-neutral-600">{{ currentLabel(video) }}</span>
              </span>
              <RiArrowRightSLine class="h-5 w-5 shrink-0 text-neutral-400 group-hover:text-primary-dark" aria-hidden="true" />
            </RouterLink>
            <StatusHistory class="px-5 pb-5" :changes="changesFor(video.id)" :report-path="`/hasil/video/${video.id}`" />
          </li>
        </ul>
      </section>
    </template>
    </section>
  </div>
</template>
