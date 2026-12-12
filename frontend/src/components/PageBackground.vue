<script setup lang="ts">
import { computed } from "vue";

export type BackgroundVariant = "hero" | "dashboard" | "chat";
export type BackgroundOverlay = "none" | "hero-scrim" | "dark";

const props = withDefaults(
  defineProps<{
    variant?: BackgroundVariant;
    overlay?: BackgroundOverlay;
    priority?: boolean;
  }>(),
  {
    variant: "dashboard",
    overlay: "hero-scrim",
    priority: false
  }
);

const sources: Record<BackgroundVariant, { desktop: string; tablet: string; mobile: string }> = {
  hero: {
    desktop: "/Hero-ilustration%202.webp",
    tablet: "/Hero-ilustration%203.webp",
    mobile: "/Hero-ilustration%201.webp"
  },
  dashboard: {
    desktop: "/dashboard-illustration-1.webp",
    tablet: "/dashboard-illustration-2.webp",
    mobile: "/dashboard-illustration-3.webp"
  },
  chat: {
    desktop: "/wallpaper-chat-3.webp",
    tablet: "/wallpaper-chat-1.webp",
    mobile: "/wallpaper-chat-2.webp"
  }
};

const overlayClasses: Record<Exclude<BackgroundOverlay, "none">, string> = {
  "hero-scrim": "bg-gradient-to-r from-black/60 via-black/40 to-black/20",
  dark: "bg-primary-950/70"
};

const current = computed(() => sources[props.variant]);
const overlayClass = computed(() => (props.overlay === "none" ? null : overlayClasses[props.overlay]));
</script>

<template>
  <picture class="pointer-events-none absolute inset-0 -z-20 print:hidden" aria-hidden="true">
    <source media="(min-width: 1024px)" :srcset="current.desktop" />
    <source media="(min-width: 768px)" :srcset="current.tablet" />
    <img
      :src="current.mobile"
      alt=""
      :fetchpriority="props.priority ? 'high' : undefined"
      class="h-full w-full object-cover object-center"
    />
  </picture>
  <div v-if="overlayClass" class="pointer-events-none absolute inset-0 -z-10 print:hidden" :class="overlayClass" aria-hidden="true" />
</template>
