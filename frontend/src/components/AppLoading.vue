<!-- Penanda memuat data: spinner + teks; jarak dan ukuran teks diberikan pemanggil lewat class. -->
<template>
  <p class="flex items-center gap-3 text-neutral-500" role="status">
    <span class="h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-primary-dark/30 border-t-primary-dark motion-reduce:animate-none" aria-hidden="true" />
    <slot />
  </p>
</template>
