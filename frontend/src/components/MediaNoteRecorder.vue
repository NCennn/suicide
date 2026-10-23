<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref } from "vue";
import { RiCloseLine, RiMicLine, RiSendPlane2Line, RiVideoAddLine } from "@remixicon/vue";
import type { MediaNoteKind } from "../types";

defineProps<{ disabled?: boolean }>();
const emit = defineEmits<{ recorded: [media: Blob]; failed: [message: string] }>();
const kind = ref<MediaNoteKind | null>(null);
const preview = ref<HTMLVideoElement | null>(null);
const cancelButton = ref<HTMLButtonElement | null>(null);
let stream: MediaStream | null = null;
let recorder: MediaRecorder | null = null;
let chunks: Blob[] = [];
let cancelled = false;

async function start(next: MediaNoteKind) {
  try {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error("Browser ini tidak mendukung perekaman.");
    stream = await navigator.mediaDevices.getUserMedia(next === "video" ? { video: true, audio: true } : { audio: true });
    kind.value = next;
    await nextTick();
    if (preview.value) preview.value.srcObject = stream;
    // Tombol rekam hilang saat merekam; fokus ke Batal (aksi paling aman) agar keyboard tetap bisa kirim/batal.
    cancelButton.value?.focus();
    chunks = [];
    cancelled = false;
    const active = new MediaRecorder(stream);
    active.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    active.onstop = () => {
      release();
      if (!cancelled && chunks.length) emit("recorded", new Blob(chunks, { type: active.mimeType || (next === "video" ? "video/webm" : "audio/webm") }));
    };
    active.start();
    recorder = active;
  } catch (caught) {
    release();
    emit("failed", caught instanceof Error ? caught.message : "Mikrofon atau kamera tidak dapat digunakan.");
  }
}

function finish(send: boolean) {
  cancelled = !send;
  if (recorder?.state === "recording") recorder.stop();
  else release();
}

function release() {
  stream?.getTracks().forEach((track) => track.stop());
  stream = null;
  recorder = null;
  kind.value = null;
}

onBeforeUnmount(() => finish(false));
</script>

<template>
  <!-- Video note: overlay menutupi jendela chat di desktop (induknya harus `relative`), layar penuh di ponsel & tablet. -->
  <div v-if="kind === 'video'" class="fixed inset-0 z-50 flex flex-col bg-white lg:absolute lg:z-20" role="dialog" aria-label="Rekam video note" @keydown.esc="finish(false)">
    <!-- Dicerminkan seperti kamera selfie; hanya tampilan, rekaman tidak ikut dicerminkan. Tidak dipotong agar sama dengan yang terekam. -->
    <video ref="preview" autoplay muted playsinline class="min-h-0 w-full flex-1 -scale-x-100 bg-black object-contain" aria-label="Pratinjau kamera" />
    <div class="flex items-center gap-2 border-t border-neutral-100 px-3 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-4">
      <span class="flex-1 text-label-md text-danger" role="status">Merekam video note…</span>
      <button ref="cancelButton" class="icon-btn" type="button" aria-label="Batalkan rekaman" @click="finish(false)"><RiCloseLine aria-hidden="true" /></button>
      <button class="btn-primary !px-4" type="button" aria-label="Kirim rekaman" @click="finish(true)"><RiSendPlane2Line aria-hidden="true" /></button>
    </div>
  </div>
  <div v-else-if="kind" class="flex shrink-0 items-center gap-2" role="status">
    <span class="text-label-md text-danger">Merekam voice note…</span>
    <button ref="cancelButton" class="icon-btn" type="button" aria-label="Batalkan rekaman" @click="finish(false)"><RiCloseLine aria-hidden="true" /></button>
    <button class="btn-primary !px-4" type="button" aria-label="Kirim rekaman" @click="finish(true)"><RiSendPlane2Line aria-hidden="true" /></button>
  </div>
  <template v-else>
    <button class="icon-btn shrink-0" type="button" :disabled="disabled" aria-label="Rekam voice note" title="Voice note" @click="start('voice')">
      <RiMicLine aria-hidden="true" />
    </button>
    <button class="icon-btn shrink-0" type="button" :disabled="disabled" aria-label="Rekam video note" title="Video note" @click="start('video')">
      <RiVideoAddLine aria-hidden="true" />
    </button>
  </template>
</template>
