import { computed, ref } from "vue";
import { defineStore } from "pinia";

const STORAGE_KEY = "kalbu_theme_music_muted";

function readMutedPreference(): boolean {
  try {
    return typeof window !== "undefined" && window.localStorage.getItem(STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function writeMutedPreference(muted: boolean) {
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, muted ? "true" : "false");
    }
  } catch {
    // Abaikan jika penyimpanan browser tidak tersedia.
  }
}

export const useThemeMusicStore = defineStore("themeMusic", () => {
  const muted = ref(readMutedPreference());
  const playing = ref(false);
  const needsInteraction = ref(false);
  const volume = ref(0.3);
  const suspendedReasons = ref<string[]>([]);

  const isSuspended = computed(() => suspendedReasons.value.length > 0);
  const shouldPlay = computed(() => !muted.value && !isSuspended.value);

  function setMuted(value: boolean) {
    muted.value = value;
    writeMutedPreference(value);
  }

  function toggleMute() {
    setMuted(!muted.value);
  }

  function suspend(reason: string) {
    if (!suspendedReasons.value.includes(reason)) {
      suspendedReasons.value = [...suspendedReasons.value, reason];
    }
  }

  function resume(reason: string) {
    if (suspendedReasons.value.includes(reason)) {
      suspendedReasons.value = suspendedReasons.value.filter((item) => item !== reason);
    }
  }

  function setPlaying(value: boolean) {
    playing.value = value;
  }

  function setNeedsInteraction(value: boolean) {
    needsInteraction.value = value;
  }

  return {
    muted,
    playing,
    needsInteraction,
    volume,
    suspendedReasons,
    isSuspended,
    shouldPlay,
    setMuted,
    toggleMute,
    suspend,
    resume,
    setPlaying,
    setNeedsInteraction
  };
});
