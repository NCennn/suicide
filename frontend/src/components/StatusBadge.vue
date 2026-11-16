<!-- Badge status berkode warna: titik warna token (Docs/DESIGN.md §3) di latar terang seperti AppAlert; label teks tetap wajib agar status tidak dibedakan lewat warna saja. -->
<script setup lang="ts">
type Tone = "primary" | "info" | "success" | "warning" | "danger";

defineProps<{ tone: Tone }>();

const styles: Record<Tone, { box: string; dot: string }> = {
  primary: { box: "border-primary-200 bg-primary-100", dot: "bg-primary-dark" },
  info: { box: "border-info/30 bg-infoLight", dot: "bg-info" },
  success: { box: "border-success/40 bg-successLight", dot: "bg-success" },
  warning: { box: "border-warning/60 bg-warningLight", dot: "bg-warning" },
  danger: { box: "border-danger/30 bg-dangerLight", dot: "bg-danger" }
};
</script>

<template>
  <span class="badge border text-neutral-800" :class="styles[tone].box">
    <span class="h-2 w-2 shrink-0 rounded-full" :class="styles[tone].dot" aria-hidden="true" />
    <slot />
  </span>
</template>
