<script setup lang="ts">
import { RiCheckLine, RiSkipForwardLine } from "@remixicon/vue";
import type { Consultation, ConsultationStepState } from "../types";

defineProps<{ consultation: Consultation }>();

const stateText: Record<ConsultationStepState, string> = {
  done: "selesai",
  current: "tahap saat ini",
  upcoming: "belum dimulai",
  skipped: "tidak diperlukan"
};
</script>

<template>
  <!-- Vertikal di layar kecil, horizontal mulai sm. -->
  <ol class="flex flex-col gap-4 sm:flex-row sm:gap-0" aria-label="Tahapan konsultasi">
    <li
      v-for="(step, index) in consultation.steps"
      :key="step.label"
      class="relative flex items-center gap-3 sm:flex-1 sm:flex-col sm:text-center"
      :aria-current="step.state === 'current' ? 'step' : undefined"
    >
      <span
        v-if="index > 0"
        class="absolute hidden h-0.5 sm:block sm:left-[-50%] sm:right-1/2 sm:top-4"
        :class="step.state === 'upcoming' ? 'bg-neutral-200' : 'bg-primary'"
        aria-hidden="true"
      />
      <span
        class="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-label-md"
        :class="{
          'border-primary bg-primary text-white': step.state === 'done',
          'border-primary bg-white text-primary-900 ring-4 ring-primary-100': step.state === 'current',
          'border-neutral-200 bg-white text-neutral-500': step.state === 'upcoming',
          'border-neutral-200 bg-neutral-light text-neutral-500': step.state === 'skipped'
        }"
        aria-hidden="true"
      >
        <RiCheckLine v-if="step.state === 'done'" class="h-4 w-4" />
        <RiSkipForwardLine v-else-if="step.state === 'skipped'" class="h-4 w-4" />
        <template v-else>{{ index + 1 }}</template>
      </span>
      <span class="sm:mt-2">
        <span
          class="block text-label-md"
          :class="step.state === 'upcoming' || step.state === 'skipped' ? 'text-neutral-500' : 'text-neutral-950'"
          >{{ step.label }}</span
        >
        <span class="block text-body-sm text-neutral-500">{{ stateText[step.state] }}</span>
      </span>
    </li>
  </ol>
</template>
