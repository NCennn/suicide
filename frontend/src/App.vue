<script setup lang="ts">
import { computed } from "vue";
import { RouterLink, RouterView, useRoute, useRouter } from "vue-router";
import {
  RiBarChartBoxLine,
  RiBookOpenLine,
  RiChat3Line,
  RiFileList3Line,
  RiHomeLine,
  RiInformationLine,
  RiArticleLine,
  RiLoginBoxLine,
  RiLogoutBoxRLine,
  RiTeamLine,
  RiUser3Line,
  RiUserAddLine,
  RiUserHeartLine,
  RiUserStarLine
} from "@remixicon/vue";
import { useAuthStore } from "./stores/auth";

const auth = useAuthStore();
const router = useRouter();
const route = useRoute();
// Editor artikel memakai layar penuh tanpa header/footer aplikasi.
const fullscreen = computed(() => route.meta.fullscreen === true);
const isEditor = computed(() => ["admin", "lecturer", "psychologist", "psychiatrist"].includes(auth.user?.role ?? ""));

async function logout() {
  await auth.logout();
  await router.push("/");
}

const navLink =
  "flex min-h-11 items-center gap-2 rounded-control px-3 text-label-md text-neutral-700 transition-colors hover:bg-neutral-light hover:text-neutral-950";
const navActive = "!text-primary-800 bg-primary-light";

// Tab bawah di ponsel, maksimal 5 per peran.
const tabs = computed(() => {
  const home = { to: "/dashboard", label: "Beranda", icon: RiHomeLine };
  const profile = { to: "/profil", label: "Profil", icon: RiUser3Line };
  const education = { to: "/edukasi", label: "Edukasi", icon: RiBookOpenLine };
  const manageArticles = { to: "/kelola-artikel", label: "Artikel", icon: RiArticleLine };
  switch (auth.user?.role) {
    case "patient":
      return [home, { to: "/questionnaire", label: "Kuesioner", icon: RiFileList3Line }, { to: "/hasil", label: "Hasil", icon: RiBarChartBoxLine }, { to: "/chat", label: "Chat", icon: RiChat3Line }, profile];
    case "lecturer":
    case "psychologist":
    case "psychiatrist":
      return [home, { to: "/pasien", label: "Pasien", icon: RiUserHeartLine }, { to: "/chat", label: "Chat", icon: RiChat3Line }, manageArticles, profile];
    case "admin":
      return [home, { to: "/pengguna", label: "Pengguna", icon: RiUserStarLine }, { to: "/penugasan", label: "Penugasan", icon: RiTeamLine }, manageArticles, profile];
    default:
      return [
        { to: "/", label: "Beranda", icon: RiHomeLine },
        education,
        { to: "/login", label: "Masuk", icon: RiLoginBoxLine },
        { to: "/register", label: "Daftar", icon: RiUserAddLine }
      ];
  }
});
</script>

<template>
  <RouterView v-if="fullscreen" />
  <div v-else class="flex min-h-screen flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] print:pb-0 md:pb-0">
    <header class="sticky top-0 z-30 border-b print:hidden border-neutral-100 bg-white/95 backdrop-blur">
      <div class="mx-auto flex h-16 max-w-page items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <RouterLink to="/" class="flex items-center gap-2.5 rounded-control text-title-md text-neutral-950">
          <span class="grid h-9 w-9 place-items-center rounded-control bg-primary text-title-md text-white" aria-hidden="true">K</span>
          <span>Cemilan Kalbu</span>
        </RouterLink>

        <button v-if="auth.user" class="icon-btn md:hidden" type="button" aria-label="Keluar" title="Keluar" @click="logout">
          <RiLogoutBoxRLine aria-hidden="true" />
        </button>

        <nav aria-label="Navigasi utama" class="hidden items-center gap-1 md:flex">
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
      <RouterView />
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

    <nav
      aria-label="Navigasi utama"
      class="fixed inset-x-0 bottom-0 z-30 border-t border-neutral-100 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur print:hidden md:hidden"
    >
      <ul class="flex">
        <li v-for="tab in tabs" :key="tab.to" class="flex-1">
          <RouterLink
            :to="tab.to"
            class="flex h-16 flex-col items-center justify-center gap-1 text-label-sm text-neutral-600 transition-colors focus-visible:-outline-offset-2"
            :active-class="['/', '/dashboard'].includes(tab.to) ? '' : '!text-primary-800'"
            exact-active-class="!text-primary-800"
          >
            <component :is="tab.icon" class="h-6 w-6" aria-hidden="true" />
            {{ tab.label }}
          </RouterLink>
        </li>
      </ul>
    </nav>
  </div>
</template>
