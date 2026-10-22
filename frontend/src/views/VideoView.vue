<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import { RiArrowRightLine, RiCheckLine, RiRecordCircleFill, RiStopCircleLine, RiVideoOnLine } from "@remixicon/vue";
import AppAlert from "../components/AppAlert.vue";
import PageHeader from "../components/PageHeader.vue";
import ScreeningLoading from "../components/ScreeningLoading.vue";
import { useAuthStore } from "../stores/auth";
import { RouterLink, useRouter } from "vue-router";
import { api } from "../api";
import type { ExpressionSummary } from "../types";
import { chooseEngine, startTranscriber, type TranscriptEngine, type Transcriber } from "../speech";
import { videoQuestionSet } from "../videoQuestions";
import type { Expression } from "../expression";

const auth = useAuthStore();
const router = useRouter();
const preview = ref<HTMLVideoElement | null>(null);
const stage = ref<HTMLElement | null>(null);
const fab = ref<HTMLButtonElement | null>(null);
// Jeda setelah ganti pertanyaan, agar ketukan ganda tidak melompati satu pertanyaan.
const advancing = ref(false);
const stream = ref<MediaStream | null>(null);
const recorder = ref<MediaRecorder | null>(null);
const chunks: Blob[] = [];
// Potongan dikirim berurutan selama merekam agar server bisa mentranskripsi lebih dulu; berhenti setelah gagal
// (urutan rusak), laporan tetap dibuat dari video final, hanya lebih lama.
let chunkUploads: Promise<boolean> = Promise.resolve(true);
const sessionId = ref<string | null>(null);
const recordingStartedAt = ref<number | null>(null);
const recording = ref(false);
const error = ref<string | null>(null);
const message = ref<string | null>(null);
const localVideoUrl = ref<string | null>(null);
// Uji coba model lokal; nyalakan bersama SCREENING_DATASET_DIR di backend. Jangan aktifkan di produksi.
const screeningEnabled = import.meta.env.VITE_SCREENING_ENABLED === "true";
const savedSessionId = ref<string | null>(null);
const screeningRunning = ref(false);
const expression = ref<Expression | null>(null);
let stopExpression: (() => void) | null = null;
let expressionCounts: ExpressionSummary = {};
let transcriber: Transcriber | null = null;
const engine = ref<TranscriptEngine | null>(null);
const transcript = ref("");
const interim = ref("");
const transcriptWarning = ref<string | null>(null);
const questions = videoQuestionSet.questions;
const questionIndex = ref(0);
// Kapan tiap pertanyaan tampil (ms sejak rekaman mulai); disimpan agar rekaman bisa dipotong per pertanyaan.
const questionTimeline = ref<{ index: number; shownAtMs: number }[]>([]);
const currentQuestion = computed(() => questions[questionIndex.value]);
const isLastQuestion = computed(() => questionIndex.value === questions.length - 1);
const sawCrisisQuestion = computed(() => questionTimeline.value.some(({ index }) => "crisisHelp" in questions[index]));
// Overlay hanya menampilkan ujung transkrip final, dipotong di batas kata, diikuti teks sementara.
const captionTail = computed(() => {
  const text = transcript.value;
  return text.length > 120 ? text.slice(text.indexOf(" ", text.length - 120) + 1) : text;
});

function stopStream() {
  stopExpression?.();
  stopExpression = null;
  expression.value = null;
  stream.value?.getTracks().forEach((track) => track.stop());
  stream.value = null;
  if (preview.value) preview.value.srcObject = null;
}

function exitFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
}

function failIfHidden() {
  if (document.hidden && recording.value) {
    error.value = "Rekaman dihentikan karena tab tidak aktif.";
    recorder.value?.stop();
  }
}

async function start() {
  if (!auth.token || recording.value) return;
  // Dipanggil langsung dari klik: unduhan model suara on-device butuh aktivasi pengguna.
  const enginePromise = chooseEngine();
  // Juga butuh aktivasi pengguna. Tanpa dukungan (mis. iPhone Safari) lapisan fixed tetap memenuhi jendela.
  stage.value?.requestFullscreen?.().catch(() => undefined);
  error.value = null;
  message.value = null;
  transcript.value = "";
  interim.value = "";
  transcriptWarning.value = null;
  try {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      throw new Error("Browser ini tidak mendukung rekaman video.");
    }
    const camera = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    stream.value = camera;
    if (preview.value) preview.value.srcObject = camera;
    expressionCounts = {};
    if (screeningEnabled && preview.value) {
      const video = preview.value;
      // Impor dinamis: bundle mediapipe (~12 MB wasm) hanya dimuat saat fitur eksperimen aktif.
      import("../expression")
        .then(({ startExpressionDetector }) =>
          startExpressionDetector(video, (e) => {
            expression.value = e;
            // Hanya dihitung selama merekam; kamera sudah aktif sebelum MediaRecorder mulai.
            if (!recording.value) return;
            const key = e ?? "Tidak terdeteksi";
            expressionCounts[key] = (expressionCounts[key] ?? 0) + 1;
          })
        )
        .then((stop) => (stream.value ? (stopExpression = stop) : stop()))
        .catch((caught) => console.warn("expression detector unavailable", caught));
    }
    await api.grantVideoConsent(auth.token);
    const result = await api.startVideoSession(auth.token);
    sessionId.value = result.session.id;
    const mimeType = ["video/webm;codecs=vp9,opus", "video/webm", "video/mp4"].find((type) => MediaRecorder.isTypeSupported(type));
    recorder.value = new MediaRecorder(camera, mimeType ? { mimeType } : undefined);
    chunks.length = 0;
    chunkUploads = Promise.resolve(true);
    const liveSessionId = result.session.id;
    recorder.value.ondataavailable = (event) => {
      if (event.data.size === 0) return;
      chunks.push(event.data);
      const token = auth.token;
      if (screeningEnabled && token) {
        chunkUploads = chunkUploads.then((ok) => ok && api.uploadVideoChunk(token, liveSessionId, event.data).then(
            () => true,
            (caught) => {
              // Hanya pesan server; potongan berikutnya dihentikan agar urutan berkas tidak rusak.
              console.warn("live chunk upload failed", caught instanceof Error ? caught.message : caught);
              return false;
            }
          ));
      }
    };
    recorder.value.onstop = finish;
    recorder.value.start(screeningEnabled ? 5000 : undefined);
    recordingStartedAt.value = Date.now();
    questionIndex.value = 0;
    questionTimeline.value = [{ index: 0, shownAtMs: 0 }];
    recording.value = true;
    nextTick(() => fab.value?.focus());
    engine.value = await enginePromise;
    if (!engine.value) transcriptWarning.value = "Browser ini tidak mendukung transkrip suara. Video tetap direkam.";
    else if (recording.value) {
      transcriber = startTranscriber(
        engine.value,
        (finalText, interimText) => {
          transcript.value = finalText;
          interim.value = interimText;
        },
        (warning) => (transcriptWarning.value = warning)
      );
    }
  } catch (caught) {
    stopStream();
    exitFullscreen();
    error.value = caught instanceof Error ? caught.message : "Kamera tidak dapat digunakan.";
  }
}

async function finish() {
  const currentSessionId = sessionId.value;
  const token = auth.token;
  recording.value = false;
  stopStream();
  exitFullscreen();
  if (transcriber) transcript.value = await transcriber.stop();
  transcriber = null;
  interim.value = "";
  if (!currentSessionId || !token || chunks.length === 0) return;

  const durationMs = Math.max(1, Date.now() - (recordingStartedAt.value ?? Date.now()));
  const blob = new Blob(chunks, { type: chunks[0].type || "video/webm" });
  if (localVideoUrl.value) URL.revokeObjectURL(localVideoUrl.value);
  localVideoUrl.value = URL.createObjectURL(blob);
  try {
    await chunkUploads;
    await api.uploadVideoMedia(token, currentSessionId, blob);
    await api.recordVideoSession(token, currentSessionId, {
      mimeType: blob.type,
      durationMs,
      byteSize: blob.size,
      transcript: transcript.value,
      transcriptEngine: transcript.value ? engine.value : null,
      questionSetVersion: questionTimeline.value.length ? videoQuestionSet.version : null,
      questionTimeline: questionTimeline.value.length ? questionTimeline.value : null,
      expressionSummary: Object.keys(expressionCounts).length ? expressionCounts : null
    });
    savedSessionId.value = currentSessionId;
    message.value = "Rekaman tersimpan di storage privat lokal.";
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Metadata rekaman gagal disimpan.";
    return;
  }
  if (screeningEnabled) await runScreening();
}

async function runScreening() {
  if (!savedSessionId.value || !auth.token) return;
  screeningRunning.value = true;
  error.value = null;
  try {
    await api.screenVideo(auth.token, savedSessionId.value);
    await router.push(`/hasil/video/${savedSessionId.value}`);
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Model skrining gagal dijalankan.";
  } finally {
    screeningRunning.value = false;
  }
}

function stop() {
  if (recorder.value?.state === "recording") recorder.value.stop();
}

function nextQuestion() {
  if (!recording.value || recordingStartedAt.value === null || advancing.value) return;
  if (isLastQuestion.value) return stop();
  advancing.value = true;
  setTimeout(() => (advancing.value = false), 1000);
  questionIndex.value += 1;
  questionTimeline.value.push({ index: questionIndex.value, shownAtMs: Date.now() - recordingStartedAt.value });
}

onMounted(() => document.addEventListener("visibilitychange", failIfHidden));
onBeforeUnmount(() => {
  document.removeEventListener("visibilitychange", failIfHidden);
  stop();
  stopStream();
  exitFullscreen();
  if (localVideoUrl.value) URL.revokeObjectURL(localVideoUrl.value);
});
</script>

<template>
  <PageHeader title-id="video-title" title="Rekaman video" />
  <section class="page [&>:first-child]:mt-0" aria-labelledby="video-title">

    <AppAlert class="mt-8" tone="warning" title="Persetujuan rekaman">
      <p>Dengan mulai, kamu menyetujui perekaman kamera dan mikrofon untuk pengembangan fitur skrining. Rekaman beserta laporannya (termasuk transkrip) dapat dilihat oleh dosen, psikolog, atau psikiater yang ditugaskan kepadamu. Retensi dan tujuan produksi harus disahkan sebelum rilis.</p>
      <p>
        Ucapanmu juga diubah menjadi transkrip teks secara langsung dan disimpan bersama rekaman. Jika browser mendukung, proses ini berjalan di
        perangkatmu; jika tidak, audio dikirim ke layanan pengenalan suara milik browser (misalnya Google pada Chrome/Edge).
      </p>
    </AppAlert>

    <!-- Saat merekam, wadah yang sama menjadi lapisan layar penuh (video tidak dipindah agar stream tetap tersambung). -->
    <div
      ref="stage"
      class="overflow-hidden bg-black"
      :class="recording ? 'fixed inset-0 z-50' : 'relative mt-6 aspect-video rounded-surface'"
      :role="recording ? 'dialog' : undefined"
      :aria-modal="recording ? 'true' : undefined"
      :aria-label="recording ? 'Rekaman video berlangsung' : undefined"
    >
      <!-- Dicerminkan seperti kamera selfie; hanya tampilan, file rekaman tidak ikut dicerminkan. -->
      <video ref="preview" autoplay muted playsinline class="h-full w-full -scale-x-100 object-cover" aria-label="Pratinjau kamera" />
      <div v-if="!stream" class="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center text-neutral-300">
        <RiVideoOnLine class="h-8 w-8" aria-hidden="true" />
        <p class="px-6 text-body-md">Pratinjau kamera muncul setelah rekaman dimulai.</p>
      </div>
      <template v-if="recording">
        <div class="absolute inset-x-4 top-4 flex flex-wrap items-center justify-between gap-3">
          <p class="badge bg-white text-neutral-950" role="status">
            <RiRecordCircleFill class="h-4 w-4 text-danger" aria-hidden="true" />Merekam · Pertanyaan {{ questionIndex + 1 }}/{{ questions.length }}
            <span v-if="engine" class="text-neutral-500">· transkrip {{ engine === "on-device" ? "di perangkat" : "cloud" }}</span>
          </p>
          <!-- Tanpa aria-live: label berganti beberapa kali per detik dan akan membanjiri pembaca layar. -->
          <p v-if="screeningEnabled" class="badge bg-black/70 text-white">
            Ekspresi (eksperimen): {{ expression === "Marah" ? "Marah/Kesal" : expression ?? "wajah tidak terdeteksi" }}
          </p>
          <button class="btn-outline" type="button" @click="stop"><RiStopCircleLine aria-hidden="true" />Hentikan</button>
        </div>

        <!-- Pertanyaan: di tengah agak ke atas, kartu solid agar tetap terbaca di atas video. -->
        <section
          class="absolute left-1/2 top-[18%] w-[min(92%,40rem)] -translate-x-1/2 space-y-3"
          aria-live="polite"
          aria-labelledby="question-title"
        >
          <div :key="questionIndex" class="question-highlight rounded-surface bg-white/95 p-5 shadow-xl ring-4 ring-primary/40 sm:p-6">
            <p class="text-label-md uppercase tracking-wide text-primary-800">Pertanyaan {{ questionIndex + 1 }} dari {{ questions.length }}</p>
            <h2 id="question-title" class="mt-1 text-title-md text-neutral-950">{{ currentQuestion.title }}</h2>
            <p class="mt-2 text-title-lg text-neutral-950 sm:text-headline-md">{{ currentQuestion.text }}</p>
          </div>
          <AppAlert v-if="'crisisHelp' in currentQuestion" tone="info" title="Kamu tidak sendirian">
            <p>
              Jika kamu sedang memiliki pikiran untuk menyakiti diri, kamu boleh menghentikan rekaman kapan saja. Segera hubungi orang yang kamu
              percaya, layanan darurat 112, atau layanan kesehatan jiwa Kemenkes di 119 ekstensi 8.
            </p>
          </AppAlert>
          <AppAlert v-if="transcriptWarning" tone="warning">{{ transcriptWarning }}</AppAlert>
        </section>

        <button
          ref="fab"
          class="absolute bottom-6 right-6 inline-flex h-14 min-w-14 items-center justify-center gap-2 rounded-full bg-primary px-5 text-label-lg text-white shadow-xl transition hover:bg-primary-800 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-60"
          type="button"
          :disabled="advancing"
          :aria-label="isLastQuestion ? 'Selesai dan simpan rekaman' : 'Pertanyaan berikutnya'"
          @click="nextQuestion"
        >
          <RiCheckLine v-if="isLastQuestion" class="h-6 w-6" aria-hidden="true" />
          <RiArrowRightLine v-else class="h-6 w-6" aria-hidden="true" />
          <span>{{ isLastQuestion ? "Selesai" : "Berikutnya" }}</span>
        </button>
      </template>
      <!-- Teks realtime bersifat visual; transkrip lengkap ditampilkan setelah rekaman selesai. -->
      <p
        v-if="recording && (captionTail || interim)"
        class="absolute bottom-6 left-4 right-44 w-fit rounded-control bg-black/70 px-4 py-2 text-body-lg text-white"
        aria-hidden="true"
      >
        {{ captionTail }} <span class="text-white/70">{{ interim }}</span>
      </p>
    </div>

    <div class="mt-4 space-y-4">
      <AppAlert v-if="!recording && sawCrisisQuestion" tone="info" title="Kamu tidak sendirian">
        <p>
          Jika kamu sedang memiliki pikiran untuk menyakiti diri, kamu boleh menghentikan rekaman kapan saja. Segera hubungi orang yang kamu
          percaya, layanan darurat 112, atau layanan kesehatan jiwa Kemenkes di 119 ekstensi 8.
        </p>
      </AppAlert>
      <AppAlert v-if="error" tone="danger">{{ error }}</AppAlert>
      <AppAlert v-if="transcriptWarning && !recording" tone="warning">{{ transcriptWarning }}</AppAlert>
      <AppAlert v-if="message" tone="success">{{ message }}</AppAlert>
    </div>

    <div class="mt-6 flex flex-wrap gap-3">
      <button v-if="!recording" class="btn-primary" type="button" @click="start">
        <RiRecordCircleFill aria-hidden="true" />Setujui dan mulai rekam
      </button>
    </div>

    <section v-if="localVideoUrl" class="mt-10" aria-labelledby="recording-title">
      <h2 id="recording-title" class="section-title">Hasil rekaman</h2>
      <video :src="localVideoUrl" controls class="mt-4 aspect-video w-full rounded-surface bg-black" aria-label="Pratinjau rekaman lokal" />
      <h3 class="mt-6 text-title-md text-neutral-950">Transkrip</h3>
      <p v-if="transcript" class="mt-2 whitespace-pre-line rounded-surface bg-neutral-light p-4 text-body-lg text-neutral-800">{{ transcript }}</p>
      <p v-else class="mt-2 text-body-md text-neutral-500">Tidak ada ucapan yang tertangkap.</p>
    </section>

    <div v-if="savedSessionId && !screeningRunning" class="mt-6 flex flex-wrap gap-3">
      <RouterLink :to="`/hasil/video/${savedSessionId}`" class="btn-outline">Lihat hasil rekaman</RouterLink>
      <button v-if="screeningEnabled && error" class="btn-ghost" type="button" @click="runScreening">Coba buat laporan lagi</button>
    </div>

    <ScreeningLoading v-if="screeningRunning" />
  </section>
</template>
