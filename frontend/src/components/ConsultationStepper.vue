<script setup lang="ts">
import { computed } from "vue";
import { RiCheckLine } from "@remixicon/vue";
import type { Consultation } from "../types";

const props = defineProps<{ consultation: Consultation }>();

// Ringkas: hanya tahap yang sudah selesai dan tahap saat ini; tahap mendatang dan yang dilewati disembunyikan.
const steps = computed(() => props.consultation.steps.filter((step) => step.state === "done" || step.state === "current"));
</script>

<template>
  <!-- Vertikal di layar kecil, horizontal mulai sm. -->
  <ol class="flex flex-col gap-4 sm:flex-row sm:gap-0" aria-label="Tahapan konsultasi">
    <li
      v-for="(step, index) in steps"
      :key="step.label"
      class="relative flex items-center gap-3 sm:flex-1 sm:flex-col sm:text-center"
      :aria-current="step.state === 'current' ? 'step' : undefined"
    >
      <span v-if="index > 0" class="absolute hidden h-0.5 bg-primary-dark sm:block sm:left-[-50%] sm:right-1/2 sm:top-4" aria-hidden="true" />
      <span
        class="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-primary-dark text-label-md"
        :class="step.state === 'done' ? 'bg-primary-dark text-white' : 'bg-white text-primary-900 ring-4 ring-primary-100'"
        aria-hidden="true"
      >
        <RiCheckLine v-if="step.state === 'done'" class="h-4 w-4" />
        <template v-else>{{ index + 1 }}</template>
      </span>
      <span class="sm:mt-2">
        <span class="block text-label-md text-neutral-950">{{ step.label }}</span>
        <span class="block text-body-sm text-neutral-500">{{ step.state === "done" ? "selesai" : "tahap saat ini" }}</span>
      </span>
    </li>
  </ol>
</template>
