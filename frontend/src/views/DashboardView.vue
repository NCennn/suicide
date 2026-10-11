<script setup lang="ts">
import { computed } from "vue";
import { RouterLink } from "vue-router";
import { useAuthStore } from "../stores/auth";
import { dashboardTitle } from "../roleLabels";

const auth = useAuthStore();

const title = computed(() => dashboardTitle(auth.user?.role));
</script>

<template>
  <section class="dashboard" aria-labelledby="dashboard-title">
    <p class="eyebrow">{{ auth.user?.role }}</p>
    <h1 id="dashboard-title">{{ title }}</h1>
    <p v-if="auth.user">Halo, {{ auth.user.fullName }}.</p>
    <div class="notice">
      <strong>Status tahap:</strong>
      Fondasi autentikasi dan otorisasi tersedia. Kuesioner DASS-21 sudah memiliki API dan UI awal, namun instrumen aktif masih menunggu validasi redaksi/skoring.
    </div>
    <RouterLink v-if="auth.user?.role === 'patient'" class="primary-link" to="/questionnaire">Buka kuesioner</RouterLink>
    <RouterLink v-if="auth.user?.role === 'patient'" class="primary-link" to="/video">Uji rekaman video</RouterLink>
    <RouterLink class="primary-link" to="/collaboration">Komunikasi dan assignment</RouterLink>
    <RouterLink v-if="['admin', 'lecturer', 'psychologist'].includes(auth.user?.role ?? '')" class="primary-link" to="/edukasi">Kelola artikel edukasi</RouterLink>
  </section>
</template>
