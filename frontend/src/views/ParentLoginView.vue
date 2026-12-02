<script setup lang="ts">
import { onBeforeUnmount, ref } from "vue";
import { RouterLink, useRouter } from "vue-router";
import AppAlert from "../components/AppAlert.vue";
import { api } from "../api";
import { useAuthStore } from "../stores/auth";

const router = useRouter();
const auth = useAuthStore();
const phone = ref("");
const code = ref("");
const challengeId = ref("");
const message = ref("");
const error = ref("");
const loading = ref(false);
const cooldown = ref(0);
const timer = setInterval(() => { if (cooldown.value > 0) cooldown.value--; }, 1000);
onBeforeUnmount(() => clearInterval(timer));

async function requestCode() {
  if (loading.value || cooldown.value) return;
  loading.value = true;
  error.value = "";
  try {
    const result = await api.requestParentOtp(phone.value);
    challengeId.value = result.challengeId;
    message.value = result.message;
    code.value = "";
    cooldown.value = 60;
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Kode gagal diminta. Coba lagi.";
  } finally { loading.value = false; }
}
async function verify() {
  if (loading.value) return;
  loading.value = true;
  error.value = "";
  try {
    auth.setSession(await api.verifyParentOtp(challengeId.value, code.value));
    await router.push("/dashboard");
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Login gagal. Coba lagi.";
  } finally { loading.value = false; }
}
function changeNumber() {
  challengeId.value = "";
  code.value = "";
  message.value = "";
  error.value = "";
}
</script>

<template>
  <section class="mx-auto w-full max-w-md px-4 py-12 sm:py-16" aria-labelledby="parent-login-title">
    <h1 id="parent-login-title" class="page-title">Masuk sebagai Orang Tua</h1>
    <p class="page-lead">Gunakan nomor WhatsApp akun orang tua yang didaftarkan oleh admin.</p>
    <form class="card mt-8 space-y-5 p-6 sm:p-8" @submit.prevent="challengeId ? verify() : requestCode()">
      <div class="field">
        <label for="parent-phone" class="field-label">Nomor WhatsApp</label>
        <input id="parent-phone" v-model="phone" class="input" type="tel" autocomplete="tel" placeholder="081234567890" maxlength="32" required :readonly="!!challengeId" :disabled="loading" />
      </div>
      <AppAlert v-if="message" tone="info" role="status">{{ message }}</AppAlert>
      <div v-if="challengeId" class="field">
        <label for="parent-otp" class="field-label">Kode OTP</label>
        <input id="parent-otp" v-model="code" class="input" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" minlength="6" maxlength="6" required :disabled="loading" aria-describedby="otp-help" />
        <p id="otp-help" class="text-body-sm text-neutral-600">Masukkan 6 digit kode dari WhatsApp. Berlaku 5 menit sejak diminta.</p>
      </div>
      <AppAlert v-if="error" tone="danger" role="alert">{{ error }}</AppAlert>
      <button class="btn-primary w-full" type="submit" :disabled="loading || (!challengeId && cooldown > 0)">{{ loading ? "Memproses…" : challengeId ? "Verifikasi dan masuk" : "Kirim kode OTP" }}</button>
      <template v-if="challengeId">
        <button class="btn-outline w-full" type="button" :disabled="loading || cooldown > 0" @click="requestCode">{{ cooldown > 0 ? `Kirim ulang dalam ${cooldown} detik` : "Kirim ulang kode" }}</button>
        <button class="text-label-md text-primary-800 underline" type="button" :disabled="loading" @click="changeNumber">Ganti nomor</button>
      </template>
    </form>
    <p class="mt-6 text-center text-body-md text-neutral-600"><RouterLink to="/login" class="text-label-md text-primary-800 underline">Kembali ke login email</RouterLink></p>
  </section>
</template>
