<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import ThemeMusicToggle from "./ThemeMusicToggle.vue";
import { useThemeMusicStore } from "../stores/themeMusic";

const props = withDefaults(defineProps<{ showFloatingToggle?: boolean }>(), { showFloatingToggle: false });

const music = useThemeMusicStore();
const route = useRoute();
const audioEl = ref<HTMLAudioElement | null>(null);
let unlockBound = false;

const isWhatsappReport = computed(() => route?.path === "/laporan/whatsapp");

function removeUnlockListeners() {
  if (!unlockBound || typeof window === "undefined") return;
  window.removeEventListener("pointerdown", handleUnlock);
  window.removeEventListener("keydown", handleUnlock);
  unlockBound = false;
}

function addUnlockListeners() {
  if (unlockBound || typeof window === "undefined") return;
  window.addEventListener("pointerdown", handleUnlock, { passive: true });
  window.addEventListener("keydown", handleUnlock, { passive: true });
  unlockBound = true;
}

function handleUnlock() {
  removeUnlockListeners();
  void syncPlayback();
}

async function syncPlayback() {
  const el = audioEl.value;
  if (!el) return;

  if (!music.shouldPlay) {
    removeUnlockListeners();
    if (typeof el.pause === "function") el.pause();
    music.setPlaying(false);
    music.setNeedsInteraction(false);
    return;
  }

  el.volume = music.volume;
  if (typeof el.play !== "function") return;
  try {
    await Promise.resolve(el.play());
    music.setPlaying(true);
    music.setNeedsInteraction(false);
    removeUnlockListeners();
  } catch {
    music.setPlaying(false);
    music.setNeedsInteraction(true);
    addUnlockListeners();
  }
}

watch(
  isWhatsappReport,
  (isReport) => {
    if (isReport) music.suspend("whatsapp-report");
    else music.resume("whatsapp-report");
  },
  { immediate: true }
);

watch(() => music.shouldPlay, () => {
  void syncPlayback();
});

onMounted(() => {
  void syncPlayback();
});

onBeforeUnmount(() => {
  removeUnlockListeners();
  if (audioEl.value && typeof audioEl.value.pause === "function") {
    audioEl.value.pause();
  }
  music.setPlaying(false);
});
</script>

<template>
  <audio
    ref="audioEl"
    src="/theme-song.mp3"
    loop
    preload="metadata"
    aria-hidden="true"
    @play="music.setPlaying(true)"
    @pause="music.setPlaying(false)"
  />
  <div v-if="props.showFloatingToggle && !isWhatsappReport" class="fixed right-4 top-3 z-40 print:hidden">
    <ThemeMusicToggle compact />
  </div>
</template>
