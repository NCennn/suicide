<script setup lang="ts">
import { formatDateTime } from "../format";
import { followUpTagLabels, roleNames } from "../roleLabels";
import type { FollowUpNote } from "../types";

defineProps<{ note: FollowUpNote }>();
</script>

<template>
  <!-- Kartu catatan pendampingan (Riwayat tes dan halaman pasien); aksi halaman (ubah catatan, chat penulis) lewat slot. -->
  <div class="rounded-surface border border-neutral-100 bg-neutral-light p-4">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <span class="badge bg-white text-neutral-800">{{ followUpTagLabels[note.status] }}</span>
      <span class="text-body-sm text-neutral-500">
        {{ note.author ? `${note.author.fullName} (${roleNames[note.author.role]})` : "" }}, {{ formatDateTime(note.updatedAt) }}
      </span>
    </div>
    <p class="mt-2 whitespace-pre-line text-body-lg text-neutral-800">{{ note.note }}</p>
    <slot />
  </div>
</template>
