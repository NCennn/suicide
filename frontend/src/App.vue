<script setup lang="ts">
import { ref } from "vue";
import { RouterLink, RouterView } from "vue-router";
import { RiCloseLine, RiHomeLine, RiLogoutBoxRLine, RiMenuLine, RiMentalHealthLine, RiUser3Line } from "@remixicon/vue";
import { useAuthStore } from "./stores/auth";

const auth = useAuthStore();
const menuOpen = ref(false);

function closeMenu() {
  menuOpen.value = false;
}
</script>

<template>
  <header class="site-header">
    <div class="site-header__inner">
      <RouterLink to="/" class="brand" @click="closeMenu"><span class="brand__mark">K</span><span>Kalbu</span></RouterLink>
      <button class="icon-button menu-toggle" type="button" :aria-expanded="menuOpen" aria-label="Buka navigasi" @click="menuOpen = !menuOpen">
        <RiCloseLine v-if="menuOpen" aria-hidden="true" />
        <RiMenuLine v-else aria-hidden="true" />
      </button>
      <nav class="site-nav" :class="{ 'site-nav--open': menuOpen }" aria-label="Navigasi utama">
        <RouterLink to="/" @click="closeMenu"><RiHomeLine aria-hidden="true" /> Beranda</RouterLink>
        <RouterLink to="/edukasi" @click="closeMenu"><RiMentalHealthLine aria-hidden="true" /> Edukasi mental</RouterLink>
        <a href="/#about" @click="closeMenu">Tentang</a>
        <RouterLink v-if="!auth.user" class="button button--compact" to="/login" @click="closeMenu">Masuk</RouterLink>
        <RouterLink v-if="auth.user" class="button button--compact" to="/dashboard" @click="closeMenu"><RiUser3Line aria-hidden="true" /> Dashboard</RouterLink>
        <button v-if="auth.user" class="icon-button" type="button" aria-label="Logout" title="Logout" @click="auth.logout()"><RiLogoutBoxRLine aria-hidden="true" /></button>
      </nav>
    </div>
  </header>
  <main class="app-main">
    <RouterView />
  </main>
</template>
