<script setup lang="ts">
import { normalizePhoneOnBlur } from "../phone";
import { ref } from "vue";
import { RouterLink, useRouter } from "vue-router";
import AppAlert from "../components/AppAlert.vue";
import GoogleSignInButton from "../components/GoogleSignInButton.vue";
import { useAuthStore } from "../stores/auth";

const router = useRouter();
const auth = useAuthStore();
const fullName = ref("");
const email = ref("");
const studentId = ref("");
const parentWhatsapp = ref("");
const password = ref("");

async function submit() {
  try {
    await auth.register({
      fullName: fullName.value,
      email: email.value,
      studentId: studentId.value || undefined,
      parentWhatsapp: parentWhatsapp.value,
      password: password.value
    });
    await router.push("/dashboard");
  } catch {
    // Pesan kesalahan sudah tersedia di auth.error.
  }
}
</script>

<template>
  <section class="mx-auto w-full max-w-md px-4 py-12 sm:py-16" aria-labelledby="register-title">
    <h1 id="register-title" class="page-title">Daftar</h1>
    <p class="page-lead">Akun ini dipakai untuk mengisi skrining dan melihat riwayat hasilmu.</p>
    <form class="card mt-8 space-y-5 p-6 sm:p-8" @submit.prevent="submit">
      <div class="field">
        <label for="register-name" class="field-label">Nama lengkap</label>
        <input id="register-name" v-model="fullName" class="input" type="text" autocomplete="name" required />
      </div>
      <div class="field">
        <label for="register-email" class="field-label">Email</label>
        <input id="register-email" v-model="email" class="input" type="email" autocomplete="email" required />
      </div>
      <div class="field">
        <label for="register-student-id" class="field-label">Nomor mahasiswa <span class="text-neutral-500">(opsional)</span></label>
        <input id="register-student-id" v-model="studentId" class="input" type="text" autocomplete="off" />
      </div>
      <div class="field">
        <label for="register-parent-wa" class="field-label">No. WhatsApp orang tua/wali</label>
        <input
          id="register-parent-wa"
          v-model="parentWhatsapp"
          class="input"
          type="tel" @blur="normalizePhoneOnBlur"
          inputmode="tel"
          maxlength="20"
          placeholder="08xxxxxxxxxx"
          aria-describedby="register-parent-wa-hint"
          required
        />
        <p id="register-parent-wa-hint" class="field-hint">
          Setiap perubahan tahap konsultasimu (misalnya "Konsultasi dosen" atau "Konsultasi psikolog") dikirim otomatis ke nomor ini. Skor dan hasil skrining tidak dikirim.
        </p>
      </div>
      <div class="field">
        <label for="register-password" class="field-label">Password</label>
        <input
          id="register-password"
          v-model="password"
          class="input"
          type="password"
          autocomplete="new-password"
          minlength="12"
          aria-describedby="register-password-hint"
          required
        />
        <p id="register-password-hint" class="field-hint">Minimal 12 karakter.</p>
      </div>
      <AppAlert v-if="auth.error" tone="danger">{{ auth.error }}</AppAlert>
      <button class="btn-primary w-full" type="submit" :disabled="auth.loading">{{ auth.loading ? "Memproses…" : "Daftar" }}</button>
    </form>
    <GoogleSignInButton text="signup_with" />
    <p class="mt-6 text-center text-body-md text-neutral-600">
      Sudah punya akun? <RouterLink to="/login" class="text-label-md text-primary-800 underline-offset-4 hover:underline">Masuk</RouterLink>
    </p>
  </section>
</template>
