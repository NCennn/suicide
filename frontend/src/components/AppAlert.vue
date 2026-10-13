<script setup lang="ts">
import { computed } from "vue";
import { RiCheckboxCircleLine, RiErrorWarningLine, RiInformationLine, RiAlertLine } from "@remixicon/vue";

type Tone = "info" | "success" | "warning" | "danger";

const props = withDefaults(defineProps<{ tone?: Tone; title?: string }>(), { tone: "info", title: undefined });

// Status selalu disertai ikon dan teks, bukan warna saja.
const styles: Record<Tone, { box: string; icon: string; component: typeof RiInformationLine }> = {
  info: { box: "border-info/30 bg-infoLight", icon: "text-info", component: RiInformationLine },
  success: { box: "border-success/40 bg-successLight", icon: "text-success", component: RiCheckboxCircleLine },
  warning: { box: "border-warning/60 bg-warningLight", icon: "text-neutral-800", component: RiAlertLine },
  danger: { box: "border-danger/30 bg-dangerLight", icon: "text-danger", component: RiErrorWarningLine }
};

const style = computed(() => styles[props.tone]);
const role = computed(() => (props.tone === "danger" ? "alert" : "status"));
</script>

<template>
  <div class="flex gap-3 rounded-surface border p-4 text-body-md text-neutral-800" :class="style.box" :role="role">
    <component :is="style.component" class="mt-0.5 h-5 w-5 shrink-0" :class="style.icon" aria-hidden="true" />
    <div class="min-w-0 space-y-1">
      <p v-if="title" class="text-title-sm text-neutral-950">{{ title }}</p>
      <slot />
    </div>
  </div>
</template>
