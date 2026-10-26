<script setup lang="ts">
import { computed } from "vue";
import { RouterLink, RouterView, useRoute, useRouter } from "vue-router";
import { RiBookOpenLine, RiHomeLine, RiInformationLine, RiArticleLine, RiLogoutBoxRLine, RiUser3Line } from "@remixicon/vue";
import AppBottomNav from "./components/AppBottomNav.vue";
import ChangePasswordDialog from "./components/ChangePasswordDialog.vue";
import { useAuthStore } from "./stores/auth";

const auth = useAuthStore();
const router = useRouter();
const route = useRoute();
// Editor artikel memakai layar penuh tanpa header/footer aplikasi.
const fullscreen = computed(() => route.meta.fullscreen === true);
// Halaman laporan punya header sendiri; navbar disembunyikan di mobile & tablet (< lg).
const report = computed(() => route.meta.report === true);
// Halaman tidak dirender sampai password awal diganti: server menolak datanya (PASSWORD_CHANGE_REQUIRED).
const mustChangePassword = computed(() => auth.user?.mustChangePassword === true);
const isEditor = computed(() => ["admin", "lecturer", "psychologist", "external_psychologist", "psychiatrist"].includes(auth.user?.role ?? ""));

async function logout() {
  await auth.logout();
  await router.push("/");
}

const navLink =
  "flex min-h-11 items-center gap-2 rounded-control px-3 text-label-md text-neutral-700 transition-colors hover:bg-neutral-light hover:text-neutral-950";
const navActive = "!text-primary-800 bg-primary-light";
</script>

<template>
  <ChangePasswordDialog v-if="mustChangePassword" @logout="logout" />
  <RouterView v-if="fullscreen && !mustChangePassword" />
  <div v-else-if="!fullscreen" class="flex min-h-screen flex-col print:pb-0 lg:pb-0" :class="{ 'pb-[calc(4rem+env(safe-area-inset-bottom))]': !report }">
    <header class="sticky top-0 z-30 border-b print:hidden border-neutral-100 bg-white/95 backdrop-blur" :class="{ 'max-lg:hidden': report }">
      <div class="mx-auto flex h-16 max-w-page items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <RouterLink to="/" class="flex items-center gap-2.5 rounded-control text-title-md text-neutral-950">
          <span class="grid h-9 w-9 place-items-center rounded-control bg-primary text-title-md text-white" aria-hidden="true">K</span>
          <span>Cemilan Kalbu</span>
        </RouterLink>

        <button v-if="auth.user" class="icon-btn lg:hidden" type="button" aria-label="Keluar" title="Keluar" @click="logout">
          <RiLogoutBoxRLine aria-hidden="true" />
        </button>

        <nav aria-label="Navigasi utama" class="hidden items-center gap-1 lg:flex">
          <RouterLink to="/" :class="navLink" :exact-active-class="navActive">
            <RiHomeLine class="h-5 w-5" aria-hidden="true" />Beranda
          </RouterLink>
          <RouterLink to="/edukasi" :class="navLink" :active-class="navActive">
            <RiBookOpenLine class="h-5 w-5" aria-hidden="true" />Edukasi mental
          </RouterLink>
          <RouterLink v-if="isEditor" to="/kelola-artikel" :class="navLink" :active-class="navActive">
            <RiArticleLine class="h-5 w-5" aria-hidden="true" />Kelola artikel
          </RouterLink>
          <RouterLink :to="{ path: '/', hash: '#tentang' }" :class="navLink">
            <RiInformationLine class="h-5 w-5" aria-hidden="true" />Tentang
          </RouterLink>
          <div class="ml-3 flex items-center gap-2">
            <RouterLink v-if="!auth.user" class="btn-primary btn-sm" to="/login">Masuk</RouterLink>
            <template v-else>
              <RouterLink class="btn-primary btn-sm" to="/dashboard">
                <RiUser3Line aria-hidden="true" />Dashboard
              </RouterLink>
              <button class="icon-btn" type="button" aria-label="Keluar" title="Keluar" @click="logout">
                <RiLogoutBoxRLine aria-hidden="true" />
              </button>
            </template>
          </div>
        </nav>
      </div>
    </header>

    <main class="flex-1">
      <RouterView v-if="!mustChangePassword" />
    </main>

    <footer class="border-t border-neutral-100 bg-neutral-light print:hidden">
      <div class="mx-auto flex max-w-page flex-col gap-4 px-4 py-8 text-body-md text-neutral-600 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
        <p>&copy; 2026 Cemilan Kalbu. Skrining awal kesehatan mental mahasiswa, bukan pengganti diagnosis profesional.</p>
        <nav aria-label="Tautan footer" class="flex gap-6">
          <RouterLink :to="{ path: '/', hash: '#tentang' }" class="hover:text-primary-800">Tentang</RouterLink>
          <RouterLink to="/edukasi" class="hover:text-primary-800">Edukasi mental</RouterLink>
        </nav>
      </div>
    </footer>

    <AppBottomNav :class="{ hidden: report }" />
  </div>
</template>
