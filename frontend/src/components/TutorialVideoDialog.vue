<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { RiCloseLine } from "@remixicon/vue";
import AppLoading from "./AppLoading.vue";
import { useAuthStore } from "../stores/auth";
import { roleNames } from "../roleLabels";
import { tutorialVideoIds } from "../tutorialVideos";

// <dialog> modal menangani fokus, Esc, dan latar; induk melepas komponen saat close sehingga video ikut berhenti.
const emit = defineEmits<{ close: [] }>();
const auth = useAuthStore();
const dialog = ref<HTMLDialogElement | null>(null);
// Pemutar YouTube butuh beberapa detik; spinner menutupi kotak hitam sampai iframe selesai dimuat.
const loaded = ref(false);
const role = computed(() => auth.user?.role ?? "patient");

onMounted(() => dialog.value?.showModal());
</script>

<template>
  <!-- Ponsel: sheet dari bawah selebar layar; mulai sm (tablet): kartu di tengah layar. -->
  <dialog
    ref="dialog"
    class="mb-0 max-h-[90dvh] w-full max-w-none overflow-y-auto rounded-t-surface bg-white p-0 shadow-lg backdrop:bg-neutral-950/40 sm:mb-auto sm:max-w-3xl sm:rounded-surface"
    aria-labelledby="tutorial-dialog-title"
    @close="emit('close')"
  >
    <div class="space-y-4 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6">
      <div class="flex items-start justify-between gap-4">
        <div>
          <h2 id="tutorial-dialog-title" class="text-title-lg text-neutral-950">Video panduan {{ roleNames[role] }}</h2>
          <p class="mt-1 text-body-md text-neutral-600">Tonton cara memakai Cemilan Kalbu. Video ini bisa dibuka lagi dari menu dashboard.</p>
        </div>
        <button class="icon-btn" type="button" aria-label="Tutup" title="Tutup" @click="dialog?.close()">
          <RiCloseLine aria-hidden="true" />
        </button>
      </div>
      <div class="relative aspect-video overflow-hidden rounded-control bg-neutral-950">
        <AppLoading v-if="!loaded" class="absolute inset-0 justify-center text-body-md !text-neutral-300">Memuat video…</AppLoading>
        <iframe
          class="h-full w-full"
          @load="loaded = true"
          :src="`https://www.youtube-nocookie.com/embed/${tutorialVideoIds[role]}`"
          :title="`Video panduan ${roleNames[role]}`"
          allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowfullscreen
          referrerpolicy="strict-origin-when-cross-origin"
        ></iframe>
      </div>
    </div>
  </dialog>
</template>
