<script setup lang="ts">
import { computed } from "vue";
import { RouterLink, RouterView, useRoute, useRouter } from "vue-router";
import { RiBookOpenLine, RiHomeLine, RiInformationLine, RiArticleLine, RiLogoutBoxRLine, RiUser3Line } from "@remixicon/vue";
import AppBottomNav from "./components/AppBottomNav.vue";
import BrandLogo from "./components/BrandLogo.vue";
import ChangePasswordDialog from "./components/ChangePasswordDialog.vue";
import PageBackground from "./components/PageBackground.vue";
import ThemeMusicPlayer from "./components/ThemeMusicPlayer.vue";
import ThemeMusicToggle from "./components/ThemeMusicToggle.vue";
import { useAuthStore } from "./stores/auth";
import { isProfessionalRole } from "./types";

const auth = useAuthStore();
const router = useRouter();
const route = useRoute();
// Editor artikel memakai layar penuh tanpa header/footer aplikasi.
const fullscreen = computed(() => route.meta.fullscreen === true);
// Halaman laporan punya header sendiri; navbar disembunyikan di mobile & tablet (< lg).
const report = computed(() => route.meta.report === true);
// Halaman tidak dirender sampai password awal diganti: server menolak datanya (PASSWORD_CHANGE_REQUIRED).
const mustChangePassword = computed(() => auth.user?.mustChangePassword === true);
const isEditor = computed(() => auth.user?.role === "admin" || isProfessionalRole(auth.user?.role));

async function logout() {
  await auth.logout();
  await router.push("/");
}

const navLink =
  "flex min-h-11 items-center gap-2 rounded-control px-3 text-label-md text-neutral-700 transition-colors hover:bg-neutral-light hover:text-neutral-950";
const navActive = "!text-primary-800 bg-primary-light";
</script>

<template>
  <ThemeMusicPlayer />
  <ChangePasswordDialog v-if="mustChangePassword" @logout="logout" />
  <RouterView v-if="fullscreen && !mustChangePassword" />
  <div v-else-if="!fullscreen" class="flex min-h-screen flex-col print:pb-0 lg:pb-0" :class="{ 'pb-[calc(4rem+env(safe-area-inset-bottom))]': !report }">
    <header class="sticky top-0 z-30 border-b print:hidden border-neutral-100 bg-white/95 backdrop-blur" :class="{ 'max-lg:hidden': report }">
      <div class="mx-auto flex h-16 max-w-page items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <RouterLink to="/" class="inline-flex min-h-11 items-center rounded-control">
          <BrandLogo />
        </RouterLink>

        <div class="flex items-center gap-1 lg:hidden">
          <ThemeMusicToggle />
          <button v-if="auth.user" class="icon-btn" type="button" aria-label="Keluar" title="Keluar" @click="logout">
            <RiLogoutBoxRLine aria-hidden="true" />
          </button>
        </div>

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
            <ThemeMusicToggle />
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

    <footer class="relative isolate overflow-hidden border-t border-primary-200/40 print:hidden">
      <PageBackground variant="chat" overlay="hero-scrim" />
      <div class="mx-auto flex max-w-page flex-col gap-4 px-4 py-8 text-body-md sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
        <div class="max-w-reading">
          <div class="mb-3 inline-flex rounded-control bg-white/95 px-3 py-1.5 shadow-sm">
            <BrandLogo />
          </div>
          <p class="hero-text">&copy; 2026 Lenntera. Pendampingan untuk remaja dengan kanker. Bukan pengganti penilaian psikolog atau psikiater.</p>
        </div>
        <nav aria-label="Tautan footer" class="hero-text flex gap-6 font-medium">
          <RouterLink :to="{ path: '/', hash: '#tentang' }" class="hover:text-white hover:underline">Tentang</RouterLink>
          <RouterLink to="/edukasi" class="hover:text-white hover:underline">Edukasi mental</RouterLink>
        </nav>
      </div>
    </footer>

    <AppBottomNav :class="{ hidden: report }" />
  </div>
</template>
