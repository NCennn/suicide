<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { useAuthStore } from "../stores/auth";
import { api } from "../api";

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
  error.value = null;
  message.value = null;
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
  if (!currentSessionId || !token || chunks.length === 0) return;

  const blob = new Blob(chunks, { type: chunks[0].type || "video/webm" });
  if (localVideoUrl.value) URL.revokeObjectURL(localVideoUrl.value);
  localVideoUrl.value = URL.createObjectURL(blob);
  try {
    await api.uploadVideoMedia(token, currentSessionId, blob);
    await api.recordVideoSession(token, currentSessionId, {
      mimeType: blob.type,
      durationMs: Math.max(1, Date.now() - (recordingStartedAt.value ?? Date.now())),
      byteSize: blob.size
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
  <section class="video-page" aria-labelledby="video-title">
    <p class="eyebrow">Tahap 3</p>
    <h1 id="video-title">Rekaman video</h1>
    <p class="muted">Rekaman ini adalah satu video panjang. Fitur inferensi AI dan upload privat belum aktif.</p>
    <div class="notice">
      <strong>Consent video</strong>
      <p>Dengan mulai, Anda menyetujui perekaman kamera dan mikrofon untuk pengembangan fitur skrining. Retensi dan tujuan produksi harus disahkan sebelum rilis.</p>
    </div>
    <video ref="preview" autoplay muted playsinline class="video-preview" aria-label="Pratinjau kamera" />
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-if="message" class="success" role="status">{{ message }}</p>
    <div class="video-actions">
      <button v-if="!recording" type="button" @click="start">Setujui dan mulai rekam</button>
      <button v-else type="button" @click="stop">Hentikan rekaman</button>
    </div>
    <video v-if="localVideoUrl" :src="localVideoUrl" controls class="video-preview" aria-label="Pratinjau rekaman lokal" />
  </section>
</template>
