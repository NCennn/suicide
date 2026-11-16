<!-- Layar tunggu saat model skrining (Whisper large-v3-turbo di CPU, ±1× durasi rekaman) membuat laporan. -->
<template>
  <div class="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-white/95 px-6 text-center" role="status" aria-live="polite">
    <span class="h-12 w-12 animate-spin rounded-full border-4 border-primary-dark/30 border-t-primary-dark motion-reduce:animate-none" aria-hidden="true" />
    <p class="text-title-lg text-neutral-950">Menyusun laporan…</p>
    <p class="max-w-md text-body-md text-neutral-500">Model sedang mentranskripsi dan menganalisis rekamanmu. Biasanya kurang dari setengah menit; jangan tutup halaman ini.</p>
  </div>
</template>
