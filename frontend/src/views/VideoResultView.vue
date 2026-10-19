<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { RouterLink, useRoute } from "vue-router";
import {
  RiArrowLeftLine,
  RiBookOpenLine,
  RiChat3Line,
  RiCheckboxCircleFill,
  RiDownload2Line,
  RiEmotionFill,
  RiFileTextLine,
  RiHeartLine,
  RiLightbulbLine,
  RiMessage2Fill,
  RiPlayCircleLine,
  RiRobot2Line,
  RiSearchLine,
  RiTeamLine,
  RiTimeLine,
  RiVideoOnLine
} from "@remixicon/vue";
import AppAlert from "../components/AppAlert.vue";
import ScreeningLoading from "../components/ScreeningLoading.vue";
import { api } from "../api";
import { formatDateTime, formatDuration, modelLabel } from "../format";
import { useAuthStore } from "../stores/auth";
import type { VideoSessionDetail } from "../types";
import { detectKeywords, reportTemplate, reportTemplates, videoReportTemplateVersion, wellbeingTips } from "../videoReportTemplates";

const route = useRoute();
const auth = useAuthStore();
const session = ref<VideoSessionDetail | null>(null);
const error = ref<string | null>(null);
const videoUrl = ref<string | null>(null);
const videoLoading = ref(false);
const videoError = ref<string | null>(null);
const screeningEnabled = import.meta.env.VITE_SCREENING_ENABLED === "true";
const screeningRunning = ref(false);
const screeningError = ref<string | null>(null);

const results = computed(() => session.value?.screeningReport?.results ?? []);
const main = computed(() => results.value.find((r) => r.model.startsWith("multiclass")) ?? results.value[0]);
const others = computed(() => results.value.filter((r) => r !== main.value));
const percent = (p: number) => Math.round(p * 100);
const template = computed(() => reportTemplate(main.value?.prediction));
const transcript = computed(() => session.value?.screeningReport?.transcript || session.value?.transcript || "");
const transcriptSource = computed(() => {
  const report = session.value?.screeningReport;
  if (report?.transcript) return `Whisper ${report.whisper_model ?? "large-v3"} (server)`;
  const engine = session.value?.transcriptEngine;
  return engine === "on-device" ? "Browser, di perangkat" : engine === "cloud" ? "Browser, cloud" : "–";
});
const classLabel = (label: string) => reportTemplates[label]?.label ?? modelLabel(label);
const tipIcons = [RiTimeLine, RiHeartLine, RiTeamLine];

// Ekspor memakai dialog cetak browser ("Simpan sebagai PDF"); judul dokumen menjadi nama file default.
function exportPdf() {
  const title = document.title;
  const date = session.value?.recordedAt ? new Date(session.value.recordedAt).toISOString().slice(0, 10) : "";
  document.title = `Laporan Video Kalbu ${date}`.trim();
  window.addEventListener("afterprint", () => (document.title = title), { once: true });
  window.print();
}

// Persentase tiap ekspresi dari seluruh sampel overlay, terbesar dulu.
const expressions = computed(() => {
  const counts = Object.entries(session.value?.expressionSummary ?? {}) as [string, number][];
  const total = counts.reduce((sum, [, n]) => sum + n, 0);
  return total ? counts.map(([label, n]) => ({ label, share: Math.round((n / total) * 100) })).sort((a, b) => b.share - a.share) : [];
});
const keywords = computed(() => detectKeywords(transcript.value));
const keywordTotal = computed(() => keywords.value.filter((hit) => !hit.crisis).reduce((sum, hit) => sum + hit.count, 0));
const hasCrisisWords = computed(() => keywords.value.some((hit) => hit.crisis));
// Hanya ekspresi bermakna; Netral/Tidak terdeteksi bukan indikator.
const expressionIndicators = computed(() => expressions.value.filter((item) => ["Senang", "Sedih", "Marah"].includes(item.label) && item.share > 0));
const expressionTone: Record<string, string> = {
  Senang: "border-success/30 bg-successLight text-neutral-800",
  Sedih: "border-info/30 bg-infoLight text-info",
  Marah: "border-warning/50 bg-warningLight text-neutral-800"
};

onMounted(async () => {
  if (!auth.token) return;
  try {
    session.value = (await api.myVideoSession(auth.token, String(route.params.id))).session;
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Hasil rekaman tidak ditemukan.";
  }
});

// Untuk rekaman lama yang belum punya laporan, atau bila pembuatan otomatis gagal.
async function createReport() {
  if (!auth.token || !session.value) return;
  screeningRunning.value = true;
  screeningError.value = null;
  try {
    session.value.screeningReport = (await api.screenVideo(auth.token, session.value.id)).screening;
  } catch (caught) {
    screeningError.value = caught instanceof Error ? caught.message : "Laporan gagal dibuat.";
  } finally {
    screeningRunning.value = false;
  }
}

// Video baru diunduh saat diminta: ukurannya bisa puluhan MB.
async function loadVideo() {
  if (!auth.token || !session.value) return;
  videoLoading.value = true;
  videoError.value = null;
  try {
    videoUrl.value = URL.createObjectURL(await api.videoMedia(auth.token, session.value.id));
  } catch (caught) {
    videoError.value = caught instanceof Error ? caught.message : "Video tidak dapat dimuat.";
  } finally {
    videoLoading.value = false;
  }
}

onBeforeUnmount(() => {
  if (videoUrl.value) URL.revokeObjectURL(videoUrl.value);
});
</script>

<template>
  <section class="page max-w-5xl [print-color-adjust:exact] print:max-w-none print:px-0 print:py-0" aria-labelledby="video-result-title">
    <RouterLink :to="{ path: '/hasil', query: { tab: 'video' } }" class="text-link print:hidden">
      <RiArrowLeftLine class="h-5 w-5" aria-hidden="true" />Semua rekaman
    </RouterLink>

    <AppAlert v-if="error" class="mt-8" tone="danger">{{ error }}</AppAlert>
    <p v-else-if="!session" class="mt-8 text-body-lg text-neutral-500" role="status">Memuat hasil rekaman…</p>

    <template v-if="session">
      <header
        class="mt-6 flex flex-col gap-4 rounded-surface bg-gradient-to-br from-primary-950 via-primary-900 to-primary p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-8"
      >
        <div>
          <h1 id="video-result-title" class="flex items-center gap-3 text-headline-md md:text-headline-lg">
            <RiVideoOnLine class="h-8 w-8 shrink-0" aria-hidden="true" />Hasil Rekaman Video
          </h1>
          <p class="mt-2 text-body-lg text-primary-100">
            Direkam {{ session.recordedAt ? formatDateTime(session.recordedAt) : "–" }} · durasi {{ formatDuration(session.durationMs) }}
          </p>
        </div>
        <div class="flex shrink-0 flex-wrap gap-3 print:hidden">
          <button class="btn bg-white text-primary-800 hover:bg-primary-light" type="button" @click="exportPdf">
            <RiDownload2Line aria-hidden="true" />Unduh PDF
          </button>
          <RouterLink to="/video" class="btn border border-white/40 text-white hover:bg-white/10">Rekam lagi</RouterLink>
        </div>
      </header>

      <AppAlert class="mt-6" tone="warning" title="Laporan eksperimen">
        Model belum tervalidasi: skornya pada data uji mendekati tebakan acak. Jangan gunakan hasil ini untuk mengambil keputusan.
      </AppAlert>

      <AppAlert v-if="template" class="mt-4" :tone="template.tone" :title="template.title">{{ template.message }}</AppAlert>
      <AppAlert v-if="template?.urgent || hasCrisisWords" class="mt-4" tone="danger" title="Butuh bantuan sekarang?">
        Jika kamu memiliki pikiran untuk menyakiti diri, segera hubungi layanan darurat 112 atau layanan kesehatan jiwa Kemenkes di 119 ekstensi 8.
      </AppAlert>

      <div class="mt-6 grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div class="space-y-6">
          <section class="card break-inside-avoid p-5 sm:p-6" aria-labelledby="model-title">
            <h2 id="model-title" class="flex items-center gap-2 text-title-lg text-neutral-950">
              <RiRobot2Line class="h-5 w-5 text-primary" aria-hidden="true" />Prediksi model
            </h2>
            <div v-if="!main" class="mt-3">
              <p class="text-body-md text-neutral-500">Laporan model belum tersedia untuk rekaman ini.</p>
              <button v-if="screeningEnabled && session.hasMedia" class="btn-primary mt-4 print:hidden" type="button" @click="createReport">
                Buat laporan
              </button>
              <AppAlert v-if="screeningError" class="mt-4" tone="danger">{{ screeningError }}</AppAlert>
            </div>
            <div v-else class="mt-4 grid gap-6 sm:grid-cols-[12rem_1fr] sm:items-center">
              <div class="text-center">
                <p class="text-headline-md text-primary-800">{{ classLabel(main.prediction) }}</p>
                <p class="mt-1 text-label-md text-neutral-950">Keyakinan {{ percent(main.probabilities[main.prediction]) }}%</p>
                <p class="mt-1 text-body-sm text-neutral-500">Kelas dengan peluang tertinggi</p>
              </div>
              <dl class="space-y-3">
                <div v-for="(p, label) in main.probabilities" :key="label">
                  <div class="flex justify-between text-body-md">
                    <dt class="text-neutral-800">{{ classLabel(String(label)) }}</dt>
                    <dd class="text-label-md tabular-nums text-neutral-950">{{ percent(p) }}%</dd>
                  </div>
                  <div class="mt-1 h-2 overflow-hidden rounded-full bg-primary-100" aria-hidden="true">
                    <div class="h-full rounded-full" :class="label === main.prediction ? 'bg-primary' : 'bg-primary-300'" :style="{ width: `${percent(p)}%` }" />
                  </div>
                </div>
              </dl>
            </div>
            <div v-for="item in others" :key="item.model" class="mt-6 border-t border-neutral-100 pt-4">
              <p class="text-body-md text-neutral-600">
                Model biner: <span class="text-label-md text-neutral-950">{{ modelLabel(item.prediction) }}</span>
                ({{ percent(item.probabilities[item.prediction]) }}%)
              </p>
            </div>
            <p v-for="item in results" :key="`score-${item.model}`" class="mt-2 text-body-sm text-neutral-500">
              {{ item.model }} · skor data uji: {{ Object.entries(item.model_test_scores).map(([k, v]) => `${k} ${v}`).join(" · ") }}
            </p>
          </section>

          <section class="card break-inside-avoid p-5 sm:p-6" aria-labelledby="indicator-title">
            <h2 id="indicator-title" class="flex items-center gap-2 text-title-lg text-neutral-950">
              <RiSearchLine class="h-5 w-5 text-primary" aria-hidden="true" />Indikator yang terdeteksi
            </h2>
            <p class="mt-1 text-body-md text-neutral-500">
              Kata kunci dari transkrip (daftar draf) dan perkiraan ekspresi dari overlay kamera. Keduanya eksperimen, bukan pengukuran klinis.
            </p>
            <ul v-if="keywords.length || expressionIndicators.length" class="mt-4 flex flex-wrap gap-2">
              <li v-if="keywordTotal" class="badge border border-primary-200 bg-primary-light text-primary-800">
                <RiMessage2Fill class="h-4 w-4" aria-hidden="true" />Kata bernuansa depresi ({{ keywordTotal }} kata)
              </li>
              <li
                v-for="hit in keywords"
                :key="hit.keyword"
                class="badge border"
                :class="hit.crisis ? 'border-danger/40 bg-dangerLight text-danger' : 'border-primary-200 bg-primary-light text-primary-800'"
              >
                <RiMessage2Fill class="h-4 w-4" aria-hidden="true" />Kata kunci: "{{ hit.keyword }}" ({{ hit.count }}×)
              </li>
              <li v-for="item in expressionIndicators" :key="item.label" class="badge border" :class="expressionTone[item.label]">
                <RiEmotionFill class="h-4 w-4" aria-hidden="true" />Ekspresi {{ item.label === "Marah" ? "marah/kesal" : item.label.toLowerCase() }} terdeteksi ({{ item.share }}%)
              </li>
            </ul>
            <p v-else class="mt-4 text-body-md text-neutral-500">Tidak ada indikator yang terdeteksi pada rekaman ini.</p>
          </section>

          <section v-if="template" class="card break-inside-avoid p-5 sm:p-6" aria-labelledby="recommendation-title">
            <h2 id="recommendation-title" class="flex items-center gap-2 text-title-lg text-neutral-950">
              <RiLightbulbLine class="h-5 w-5 text-primary" aria-hidden="true" />Rekomendasi
            </h2>
            <ul class="mt-4 space-y-2">
              <li v-for="item in template.recommendations" :key="item" class="flex gap-2 text-body-md text-neutral-800">
                <RiCheckboxCircleFill class="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden="true" />{{ item }}
              </li>
            </ul>
          </section>

          <section class="card p-5 sm:p-6 print:hidden" aria-labelledby="media-title">
            <h2 id="media-title" class="flex items-center gap-2 text-title-lg text-neutral-950">
              <RiPlayCircleLine class="h-5 w-5 text-primary" aria-hidden="true" />Rekaman
            </h2>
            <video v-if="videoUrl" :src="videoUrl" controls class="mt-4 aspect-video w-full rounded-surface bg-black" aria-label="Rekaman video" />
            <template v-else-if="session.hasMedia">
              <button class="btn-outline mt-4" type="button" :disabled="videoLoading" @click="loadVideo">
                {{ videoLoading ? "Memuat video…" : "Putar rekaman" }}
              </button>
              <AppAlert v-if="videoError" class="mt-4" tone="danger">{{ videoError }}</AppAlert>
            </template>
            <p v-else class="mt-4 text-body-md text-neutral-500">File video tidak tersedia.</p>
          </section>
        </div>

        <aside class="h-fit space-y-6">
          <section v-if="template" class="card break-inside-avoid p-5 sm:p-6" aria-labelledby="interpretation-title">
            <h2 id="interpretation-title" class="flex items-center gap-2 text-title-lg text-neutral-950">
              <RiLightbulbLine class="h-5 w-5 text-primary" aria-hidden="true" />Interpretasi hasil
            </h2>
            <div class="mt-4 border-l-4 border-primary bg-primary-light p-4">
              <h3 class="text-label-lg text-neutral-950">Gambaran umum</h3>
              <p class="mt-1 text-body-md text-neutral-800">{{ template.overview }}</p>
            </div>
            <div class="mt-4 border-l-4 border-primary bg-primary-light p-4">
              <h3 class="text-label-lg text-neutral-950">Perlu diperhatikan</h3>
              <ul class="mt-1 list-disc space-y-1 pl-5 text-body-md text-neutral-800">
                <li v-for="item in template.attention" :key="item">{{ item }}</li>
              </ul>
            </div>
          </section>

          <section class="card break-inside-avoid p-5 sm:p-6" aria-labelledby="transcript-title">
            <h2 id="transcript-title" class="flex items-center gap-2 text-title-lg text-neutral-950">
              <RiFileTextLine class="h-5 w-5 text-primary" aria-hidden="true" />Transkrip
            </h2>
            <div class="mt-4 border-l-4 border-primary bg-primary-light p-4">
              <p v-if="transcript" class="max-h-96 overflow-y-auto whitespace-pre-line print:max-h-none text-body-md text-neutral-800">{{ transcript }}</p>
              <p v-else class="text-body-md text-neutral-500">Tidak ada ucapan yang tertangkap.</p>
            </div>
            <details v-if="session.screeningReport?.transcript && session.transcript" class="mt-3 text-body-sm text-neutral-600 print:hidden">
              <summary class="cursor-pointer text-label-md text-primary-800">Transkrip browser (langsung)</summary>
              <p class="mt-2 max-h-60 overflow-y-auto whitespace-pre-line">{{ session.transcript }}</p>
            </details>
            <dl class="mt-4 space-y-1 text-body-sm text-neutral-600">
              <div class="flex justify-between gap-2"><dt>Mesin transkrip</dt><dd>{{ transcriptSource }}</dd></div>
              <div class="flex justify-between gap-2"><dt>Pertanyaan dijawab</dt><dd>{{ session.questionTimeline?.length ?? "–" }}</dd></div>
            </dl>
          </section>
        </aside>
      </div>

      <section class="card mt-6 break-inside-avoid p-5 sm:p-6" aria-labelledby="tips-title">
        <h2 id="tips-title" class="section-title">Tips kesehatan mental</h2>
        <div class="mt-4 grid gap-4 sm:grid-cols-3">
          <div v-for="(tip, index) in wellbeingTips" :key="tip.title" class="rounded-surface border border-neutral-100 p-4 shadow-sm">
            <h3 class="flex items-center gap-2 text-title-md text-neutral-950">
              <component :is="tipIcons[index]" class="h-5 w-5 text-primary" aria-hidden="true" />{{ tip.title }}
            </h3>
            <ul class="mt-3 space-y-1.5">
              <li v-for="item in tip.items" :key="item" class="flex gap-2 text-body-md text-neutral-800">
                <RiCheckboxCircleFill class="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />{{ item }}
              </li>
            </ul>
          </div>
        </div>
      </section>

      <AppAlert class="mt-6" tone="info">
        {{ session.screeningReport?.disclaimer ?? "Bukan diagnosis. Untuk penanganan lebih lanjut, konsultasikan dengan psikolog atau psikiater profesional." }}
      </AppAlert>

      <div class="card mt-6 flex flex-col gap-4 bg-primary-light p-6 print:hidden sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 class="text-title-lg text-primary-950">Ingin membicarakan hasil ini?</h2>
          <p class="mt-1 text-body-lg text-neutral-700">Kirim pesan ke dosen pendamping, atau baca materi kesehatan mental di Edukasi.</p>
        </div>
        <div class="flex shrink-0 flex-wrap gap-3">
          <RouterLink to="/edukasi" class="btn-outline"><RiBookOpenLine aria-hidden="true" />Edukasi mental</RouterLink>
          <RouterLink to="/chat" class="btn-primary"><RiChat3Line aria-hidden="true" />Buka chat</RouterLink>
        </div>
      </div>
      <p class="mt-6 text-body-sm text-neutral-400">
        Template laporan {{ videoReportTemplateVersion }} (draf, belum ditinjau tenaga profesional) · dicetak dari Kalbu
      </p>
    </template>
    <ScreeningLoading v-if="screeningRunning" />
  </section>
</template>
