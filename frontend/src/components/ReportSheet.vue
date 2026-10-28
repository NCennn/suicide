<script setup lang="ts">
// Lembar dokumen laporan: kop, isi, dan kaki. Di layar berupa kertas di atas latar abu; saat dicetak menjadi halaman A4 (@page report).
// shared: laporan yang dikirim ke orang tua/wali dan pimpinan kampus lewat WhatsApp.
defineProps<{ titleId: string; title: string; subtitle: string; meta: Array<{ label: string; value: string }>; shared?: boolean }>();
</script>

<template>
  <article
    class="mx-auto w-full max-w-3xl rounded-surface border border-neutral-100 bg-white px-4 py-6 shadow-sm [page:report] [print-color-adjust:exact] sm:px-10 sm:py-10 print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none"
    :aria-labelledby="titleId"
  >
    <header>
      <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div class="flex items-center gap-3">
          <span class="grid h-11 w-11 shrink-0 place-items-center rounded-control bg-primary text-title-lg text-white" aria-hidden="true">K</span>
          <div>
            <p class="text-title-md text-neutral-950">Cemilan Kalbu</p>
            <p class="text-body-sm text-neutral-600">Skrining awal kesehatan mental mahasiswa</p>
          </div>
        </div>
        <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-body-sm sm:text-right">
          <template v-for="item in meta" :key="item.label">
            <dt class="text-neutral-500">{{ item.label }}</dt>
            <dd class="text-neutral-950">{{ item.value }}</dd>
          </template>
        </dl>
      </div>
      <!-- Garis kop surat: tebal lalu tipis. -->
      <div class="mt-5 border-t-4 border-primary-900" aria-hidden="true" />
      <div class="mt-0.5 border-t border-primary-900" aria-hidden="true" />
      <h1 :id="titleId" class="mt-6 text-headline-sm text-neutral-950 sm:text-headline-md">{{ title }}</h1>
      <p class="mt-1 text-body-md text-neutral-600">{{ subtitle }}</p>
    </header>

    <slot />

    <footer class="mt-10 space-y-1 border-t border-neutral-200 pt-4 text-body-sm text-neutral-500">
      <p>
        Dokumen ini dibuat otomatis oleh Cemilan Kalbu dan bersifat rahasia:
        {{ shared ? "dikirim kepada orang tua/wali dan pimpinan kampus atas persetujuan pasien." : "hanya untuk pasien, tenaga pendamping yang ditugaskan, dan admin." }}
      </p>
      <slot name="footer" />
    </footer>
  </article>
</template>
