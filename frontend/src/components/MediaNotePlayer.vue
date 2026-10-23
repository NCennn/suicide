<script setup lang="ts">
import { onBeforeUnmount, ref } from "vue";
import { RiPlayCircleLine } from "@remixicon/vue";
import { api } from "../api";
import { useAuthStore } from "../stores/auth";
import type { ChatMessage } from "../types";

const props = defineProps<{ conversationId: string; message: ChatMessage }>();
const auth = useAuthStore();
const url = ref<string | null>(null);
const loading = ref(false);
const failed = ref(false);

// Dimuat saat diputar (bukan semua sekaligus); blob karena <audio>/<video src> tidak bisa mengirim header Authorization.
async function play() {
  if (!auth.token) return;
  loading.value = true;
  failed.value = false;
  try {
    url.value = URL.createObjectURL(await api.messageMedia(auth.token, props.conversationId, props.message.id));
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

onBeforeUnmount(() => {
  if (url.value) URL.revokeObjectURL(url.value);
});
</script>

<template>
  <audio v-if="url && message.mediaKind === 'voice'" :src="url" controls autoplay class="w-64 max-w-full" aria-label="Voice note" />
  <video v-else-if="url" :src="url" controls autoplay playsinline class="max-h-72 w-full rounded-control bg-black" aria-label="Video note" />
  <button v-else type="button" class="inline-flex min-h-10 items-center gap-2 text-label-lg" :disabled="loading" @click="play">
    <RiPlayCircleLine class="h-6 w-6" aria-hidden="true" />{{ loading ? "Memuat…" : message.mediaKind === "voice" ? "Putar voice note" : "Putar video note" }}
  </button>
  <p v-if="failed" class="text-body-sm">Rekaman tidak dapat dimuat. Coba putar lagi.</p>
</template>
