<script setup lang="ts">
import { computed } from "vue";
import { RouterLink } from "vue-router";
import {
  RiArticleLine,
  RiBarChartBoxLine,
  RiBookOpenLine,
  RiChat3Line,
  RiFileList3Line,
  RiHomeLine,
  RiLoginBoxLine,
  RiTeamLine,
  RiUser3Line,
  RiUserAddLine,
  RiUserHeartLine,
  RiUserStarLine
} from "@remixicon/vue";
import { useAuthStore } from "../stores/auth";

const auth = useAuthStore();

// Tab bawah di ponsel, maksimal 5 per peran.
const tabs = computed(() => {
  const home = { to: "/dashboard", label: "Beranda", icon: RiHomeLine };
  const profile = { to: "/profil", label: "Profil", icon: RiUser3Line };
  const education = { to: "/edukasi", label: "Edukasi", icon: RiBookOpenLine };
  const manageArticles = { to: "/kelola-artikel", label: "Artikel", icon: RiArticleLine };
  switch (auth.user?.role) {
    case "parent":
      return [home, education, profile];
    case "patient":
      return [home, { to: "/tes", label: "Tes", icon: RiFileList3Line }, { to: "/hasil", label: "Hasil", icon: RiBarChartBoxLine }, { to: "/chat", label: "Chat", icon: RiChat3Line }, profile];
    case "lecturer":
    case "psychologist":
    case "external_psychologist":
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
  <nav
    aria-label="Navigasi utama"
    class="fixed inset-x-0 bottom-0 z-30 border-t border-neutral-100 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur print:hidden lg:hidden"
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
</template>
