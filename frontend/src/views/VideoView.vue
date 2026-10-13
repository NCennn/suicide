<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { RiRecordCircleFill, RiStopCircleLine, RiVideoOnLine } from "@remixicon/vue";
import AppAlert from "../components/AppAlert.vue";
import { useAuthStore } from "../stores/auth";
import { api } from "../api";
import { chooseEngine, startTranscriber, type TranscriptEngine, type Transcriber } from "../speech";

const auth = useAuthStore();
const preview = ref<HTMLVideoElement | null>(null);
const stream = ref<MediaStream | null>(null);
const recorder = ref<MediaRecorder | null>(null);
const chunks: Blob[] = [];
const sessionId = ref<string | null>(null);
const recordingStartedAt = ref<number | null>(null);
const recording = ref(false);
const error = ref<string | null>(null);
const message = ref<string | null>(null);
const localVideoUrl = ref<string | null>(null);
let transcriber: Transcriber | null = null;
const engine = ref<TranscriptEngine | null>(null);
const transcript = ref("");
const interim = ref("");
const transcriptWarning = ref<string | null>(null);
// Overlay hanya menampilkan ujung transkrip final, dipotong di batas kata, diikuti teks sementara.
const captionTail = computed(() => {
  const text = transcript.value;
  return text.length > 120 ? text.slice(text.indexOf(" ", text.length - 120) + 1) : text;
});

function stopStream() {
  stream.value?.getTracks().forEach((track) => track.stop());
  stream.value = null;
  if (preview.value) preview.value.srcObject = null;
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
    await api.grantVideoConsent(auth.token);
    const result = await api.startVideoSession(auth.token);
    sessionId.value = result.session.id;
    const mimeType = ["video/webm;codecs=vp9,opus", "video/webm", "video/mp4"].find((type) => MediaRecorder.isTypeSupported(type));
    recorder.value = new MediaRecorder(camera, mimeType ? { mimeType } : undefined);
    chunks.length = 0;
    recorder.value.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    recorder.value.onstop = finish;
    recorder.value.start();
    recordingStartedAt.value = Date.now();
    recording.value = true;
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
    error.value = caught instanceof Error ? caught.message : "Kamera tidak dapat digunakan.";
  }
}

async function finish() {
  const currentSessionId = sessionId.value;
  const token = auth.token;
  recording.value = false;
  stopStream();
  if (transcriber) transcript.value = await transcriber.stop();
  transcriber = null;
  interim.value = "";
  if (!currentSessionId || !token || chunks.length === 0) return;

  const blob = new Blob(chunks, { type: chunks[0].type || "video/webm" });
  if (localVideoUrl.value) URL.revokeObjectURL(localVideoUrl.value);
  localVideoUrl.value = URL.createObjectURL(blob);
  try {
    await api.uploadVideoMedia(token, currentSessionId, blob);
    await api.recordVideoSession(token, currentSessionId, {
      mimeType: blob.type,
      durationMs: Math.max(1, Date.now() - (recordingStartedAt.value ?? Date.now())),
      byteSize: blob.size,
      transcript: transcript.value,
      transcriptEngine: transcript.value ? engine.value : null
    });
    message.value = "Rekaman tersimpan di storage privat lokal. Inferensi AI belum dijalankan.";
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Metadata rekaman gagal disimpan.";
  }
}

function stop() {
  if (recorder.value?.state === "recording") recorder.value.stop();
}

onMounted(() => document.addEventListener("visibilitychange", failIfHidden));
onBeforeUnmount(() => {
  document.removeEventListener("visibilitychange", failIfHidden);
  stop();
  stopStream();
  if (localVideoUrl.value) URL.revokeObjectURL(localVideoUrl.value);
});
</script>

<template>
  <section class="page max-w-3xl" aria-labelledby="video-title">
    <h1 id="video-title" class="page-title">Rekaman video</h1>
    <p class="page-lead">Rekam satu video panjang untuk menguji fitur. Inferensi AI dan upload privat belum aktif.</p>

    <AppAlert class="mt-8" tone="warning" title="Persetujuan rekaman">
      <p>Dengan mulai, kamu menyetujui perekaman kamera dan mikrofon untuk pengembangan fitur skrining. Retensi dan tujuan produksi harus disahkan sebelum rilis.</p>
      <p>
        Ucapanmu juga diubah menjadi transkrip teks secara langsung dan disimpan bersama rekaman. Jika browser mendukung, proses ini berjalan di
        perangkatmu; jika tidak, audio dikirim ke layanan pengenalan suara milik browser (misalnya Google pada Chrome/Edge).
      </p>
    </AppAlert>

    <div class="relative mt-6 aspect-video overflow-hidden rounded-surface bg-black">
      <video ref="preview" autoplay muted playsinline class="h-full w-full object-cover" aria-label="Pratinjau kamera" />
      <div v-if="!stream" class="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center text-neutral-300">
        <RiVideoOnLine class="h-8 w-8" aria-hidden="true" />
        <p class="px-6 text-body-md">Pratinjau kamera muncul setelah rekaman dimulai.</p>
      </div>
      <p v-if="recording" class="badge absolute left-4 top-4 bg-white text-neutral-950" role="status">
        <RiRecordCircleFill class="h-4 w-4 text-danger" aria-hidden="true" />Merekam
        <span v-if="engine" class="text-neutral-500">· transkrip {{ engine === "on-device" ? "di perangkat" : "cloud" }}</span>
      </p>
      <!-- Teks realtime bersifat visual; transkrip lengkap ditampilkan setelah rekaman selesai. -->
      <p
        v-if="recording && (captionTail || interim)"
        class="absolute inset-x-4 bottom-4 mx-auto w-fit max-w-[90%] rounded-control bg-black/70 px-4 py-2 text-center text-body-lg text-white"
        aria-hidden="true"
      >
        {{ captionTail }} <span class="text-white/70">{{ interim }}</span>
      </p>
    </div>

    <div class="mt-4 space-y-4">
      <AppAlert v-if="error" tone="danger">{{ error }}</AppAlert>
      <AppAlert v-if="transcriptWarning" tone="warning">{{ transcriptWarning }}</AppAlert>
      <AppAlert v-if="message" tone="success">{{ message }}</AppAlert>
    </div>

    <div class="mt-6 flex flex-wrap gap-3">
      <button v-if="!recording" class="btn-primary" type="button" @click="start">
        <RiRecordCircleFill aria-hidden="true" />Setujui dan mulai rekam
      </button>
      <button v-else class="btn-outline" type="button" @click="stop">
        <RiStopCircleLine aria-hidden="true" />Hentikan rekaman
      </button>
    </div>

    <section v-if="localVideoUrl" class="mt-10" aria-labelledby="recording-title">
      <h2 id="recording-title" class="section-title">Hasil rekaman</h2>
      <video :src="localVideoUrl" controls class="mt-4 aspect-video w-full rounded-surface bg-black" aria-label="Pratinjau rekaman lokal" />
      <h3 class="mt-6 text-title-md text-neutral-950">Transkrip</h3>
      <p v-if="transcript" class="mt-2 whitespace-pre-line rounded-surface bg-neutral-light p-4 text-body-lg text-neutral-800">{{ transcript }}</p>
      <p v-else class="mt-2 text-body-md text-neutral-500">Tidak ada ucapan yang tertangkap.</p>
    </section>
  </section>
</template>
