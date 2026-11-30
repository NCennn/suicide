<script setup lang="ts">
import { ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { RiEyeLine, RiEyeOffLine } from "@remixicon/vue";
import AppAlert from "../components/AppAlert.vue";
import { api } from "../api";

const route = useRoute();
const router = useRouter();

const initialEmail = typeof route.query.email === "string" ? route.query.email : "";
const initialCode = typeof route.query.code === "string" ? route.query.code : "";

const step = ref<"request" | "reset">(initialEmail && initialCode ? "reset" : "request");
const email = ref(initialEmail);
const code = ref(initialCode);
const newPassword = ref("");
const confirmPassword = ref("");
const showPassword = ref(false);
const showConfirmPassword = ref(false);
const loading = ref(false);
const error = ref<string | null>(null);
const info = ref<string | null>(null);

async function sendCode() {
  loading.value = true;
  error.value = null;
  info.value = null;
  try {
    const res = await api.forgotPassword(email.value.trim());
    info.value = res.message;
    step.value = "reset";
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Gagal mengirim kode verifikasi.";
  } finally {
    loading.value = false;
  }
}

async function submitReset() {
  error.value = null;
  if (newPassword.value.length < 12) {
    error.value = "Password baru minimal 12 karakter.";
    return;
  }
  if (newPassword.value !== confirmPassword.value) {
    error.value = "Konfirmasi password tidak cocok.";
    return;
  }
  loading.value = true;
  try {
    await api.resetPassword({
      email: email.value.trim(),
      code: code.value.trim(),
      newPassword: newPassword.value
    });
    await router.push({ path: "/login", query: { reset: "1" } });
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Gagal mengatur ulang password.";
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <section class="mx-auto w-full max-w-md px-4 py-12 sm:py-16" aria-labelledby="forgot-title">
    <h1 id="forgot-title" class="page-title">Reset Password</h1>
    <p class="page-lead">
      {{ step === "request" ? "Masukkan email/Gmail akunmu untuk menerima kode verifikasi." : "Masukkan kode verifikasi 6 digit dari emailmu dan buat password baru." }}
    </p>

    <form v-if="step === 'request'" class="card mt-8 space-y-5 p-6 sm:p-8" @submit.prevent="sendCode">
      <div class="field">
        <label for="forgot-email" class="field-label">Email / Gmail</label>
        <input id="forgot-email" v-model="email" class="input" type="email" autocomplete="email" required />
      </div>
      <AppAlert v-if="error" tone="danger">{{ error }}</AppAlert>
      <button class="btn-primary w-full" type="submit" :disabled="loading">{{ loading ? "Mengirim…" : "Kirim kode verifikasi" }}</button>
    </form>

    <form v-else class="card mt-8 space-y-5 p-6 sm:p-8" @submit.prevent="submitReset">
      <AppAlert v-if="info" tone="success">{{ info }}</AppAlert>
      <div class="field">
        <label for="reset-email" class="field-label">Email / Gmail</label>
        <input id="reset-email" v-model="email" class="input" type="email" autocomplete="email" required />
      </div>
      <div class="field">
        <label for="reset-code" class="field-label">Kode verifikasi (6 digit)</label>
        <input id="reset-code" v-model="code" class="input tracking-widest" type="text" inputmode="numeric" pattern="\d{6}" maxlength="6" placeholder="123456" required />
      </div>
      <div class="field">
        <label for="reset-password" class="field-label">Password baru</label>
        <div class="relative">
          <input
            id="reset-password"
            v-model="newPassword"
            class="input pr-11"
            :type="showPassword ? 'text' : 'password'"
            autocomplete="new-password"
            minlength="12"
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
        <p class="field-hint">Minimal 12 karakter.</p>
      </div>
      <div class="field">
        <label for="reset-confirm" class="field-label">Konfirmasi password baru</label>
        <div class="relative">
          <input
            id="reset-confirm"
            v-model="confirmPassword"
            class="input pr-11"
            :type="showConfirmPassword ? 'text' : 'password'"
            autocomplete="new-password"
            minlength="12"
            required
          />
          <button
            type="button"
            class="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-control text-neutral-600 transition-colors hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700"
            :aria-label="showConfirmPassword ? 'Sembunyikan konfirmasi sandi' : 'Tampilkan konfirmasi sandi'"
            :aria-pressed="showConfirmPassword"
            @click="showConfirmPassword = !showConfirmPassword"
          >
            <RiEyeOffLine v-if="showConfirmPassword" class="h-5 w-5" aria-hidden="true" />
            <RiEyeLine v-else class="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>
      <AppAlert v-if="error" tone="danger">{{ error }}</AppAlert>
      <button class="btn-primary w-full" type="submit" :disabled="loading">{{ loading ? "Menyimpan…" : "Simpan password baru" }}</button>
      <button type="button" class="btn-secondary w-full" :disabled="loading" @click="sendCode">Kirim ulang kode</button>
    </form>

    <p class="mt-6 text-center text-body-md text-neutral-600">
      Ingat passwordmu? <RouterLink to="/login" class="text-label-md text-primary-800 underline-offset-4 hover:underline">Masuk</RouterLink>
    </p>
  </section>
</template>
