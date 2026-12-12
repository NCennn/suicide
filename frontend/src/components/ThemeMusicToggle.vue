<script setup lang="ts">
import { computed } from "vue";
import { RiVolumeMuteLine, RiVolumeUpLine } from "@remixicon/vue";
import { useThemeMusicStore } from "../stores/themeMusic";

const props = withDefaults(defineProps<{ compact?: boolean }>(), { compact: false });

const music = useThemeMusicStore();

const label = computed(() => {
  if (music.muted) return "Putar musik latar";
  if (music.isSuspended) return "Musik latar dijeda sementara";
  if (music.needsInteraction && !music.playing) return "Ketuk untuk memutar musik latar";
  return "Bisukan musik latar";
});
</script>

<template>
  <button
    type="button"
    :class="
      props.compact
        ? 'inline-flex h-10 items-center gap-1.5 rounded-full border border-primary-200 bg-white/90 px-3 text-label-sm text-primary-900 shadow-sm backdrop-blur-md transition-colors hover:bg-primary-light'
        : 'icon-btn relative'
    "
    :aria-label="label"
    :aria-pressed="!music.muted"
    :title="label"
    @click="music.toggleMute()"
  >
    <RiVolumeMuteLine v-if="music.muted" class="h-5 w-5" aria-hidden="true" />
    <RiVolumeUpLine v-else class="h-5 w-5 text-primary-dark" aria-hidden="true" />
    <span v-if="props.compact" class="hidden sm:inline">{{ music.muted ? "Musik mati" : "Musik" }}</span>
    <span
      v-if="!music.muted && music.playing && !music.isSuspended"
      class="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary-dark"
      aria-hidden="true"
    />
  </button>
</template>
