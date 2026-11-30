<script setup lang="ts">
import { ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { RiEyeLine, RiEyeOffLine } from "@remixicon/vue";
import AppAlert from "../components/AppAlert.vue";
import GoogleSignInButton from "../components/GoogleSignInButton.vue";
import { useAuthStore } from "../stores/auth";

const router = useRouter();
const route = useRoute();
const auth = useAuthStore();
const email = ref("");
const password = ref("");
const showPassword = ref(false);

async function submit() {
  try {
    await auth.login(email.value, password.value);
    await router.push("/dashboard");
  } catch {
    // Pesan kesalahan sudah tersedia di auth.error.
  }
}
</script>

<template>
  <section class="mx-auto w-full max-w-md px-4 py-12 sm:py-16" aria-labelledby="login-title">
    <h1 id="login-title" class="page-title">Masuk ke Lenntera</h1>
    <p class="page-lead">Gunakan email dan password akunmu.</p>
    <form class="card mt-8 space-y-5 p-6 sm:p-8" @submit.prevent="submit">
      <AppAlert v-if="route.query.expired && !auth.error" tone="warning">Sesi berakhir. Silakan masuk lagi.</AppAlert>
      <AppAlert v-if="route.query.reset" tone="success">Password berhasil diperbarui. Silakan masuk dengan password baru.</AppAlert>
      <div class="field">
        <label for="login-email" class="field-label">Email</label>
        <input id="login-email" v-model="email" class="input" type="email" autocomplete="email" required />
      </div>
      <div class="field">
        <div class="flex items-center justify-between gap-2">
          <label for="login-password" class="field-label">Password</label>
          <RouterLink to="/lupa-password" class="text-label-sm text-primary-800 underline-offset-4 hover:underline">Lupa password?</RouterLink>
        </div>
        <div class="relative">
          <input
            id="login-password"
            v-model="password"
            class="input pr-11"
            :type="showPassword ? 'text' : 'password'"
            autocomplete="current-password"
            required
          />
          <button
            type="button"
            class="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-control text-neutral-600 transition-colors hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700"
            :aria-label="showPassword ? 'Sembunyikan sandi' : 'Tampilkan sandi'"
            :aria-pressed="showPassword"
            @click="showPassword = !showPassword"
          >
            <RiEyeOffLine v-if="showPassword" class="h-5 w-5" aria-hidden="true" />
            <RiEyeLine v-else class="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>
      <AppAlert v-if="auth.error" tone="danger">{{ auth.error }}</AppAlert>
      <button class="btn-primary w-full" type="submit" :disabled="auth.loading">{{ auth.loading ? "Memproses…" : "Masuk" }}</button>
    </form>
    <GoogleSignInButton text="signin_with" />
    <p class="mt-6 text-center text-body-md text-neutral-600">
      Belum punya akun? <RouterLink to="/register" class="text-label-md text-primary-800 underline-offset-4 hover:underline">Daftar</RouterLink>
    </p>
  </section>
</template>
