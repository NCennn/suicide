<script setup lang="ts">
import { RouterLink } from "vue-router";
import { RiArrowLeftLine } from "@remixicon/vue";

withDefaults(defineProps<{ title: string; titleId: string; to?: string; backLabel?: string }>(), { to: "/dashboard", backLabel: "Kembali ke beranda" });
</script>

<template>
  <!-- Glass selebar layar, menempel tepat di bawah navbar (h-16); isinya sejajar dengan konten navbar. -->
  <header class="sticky top-16 z-20 border-b border-white/60 bg-white/70 shadow-sm backdrop-blur-md">
    <div class="mx-auto flex h-16 max-w-page items-center gap-3 px-4 sm:px-6 lg:px-8">
      <RouterLink :to="to" class="btn-ghost btn-sm shrink-0" :aria-label="backLabel">
        <RiArrowLeftLine class="h-5 w-5" aria-hidden="true" />
      </RouterLink>
      <h1 :id="titleId" class="truncate text-title-lg text-neutral-950 md:text-headline-sm">{{ title }}</h1>
    </div>
  </header>
</template>
