<script setup lang="ts">
import { normalizeIndonesianPhone, normalizePhoneOnBlur } from "../phone";
import { nextTick, onBeforeUnmount, ref, watch } from "vue";
import { api } from "../api";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { RiEyeLine, RiEyeOffLine } from "@remixicon/vue";
import AppAlert from "../components/AppAlert.vue";
import GoogleSignInButton from "../components/GoogleSignInButton.vue";
import PageBackground from "../components/PageBackground.vue";
import { useAuthStore } from "../stores/auth";

const router = useRouter();
const route = useRoute();
const auth = useAuthStore();
const email = ref("");
const password = ref("");
const showPassword = ref(false);

const method = ref(route.query.method === "parent" ? "parent" : "email");
const methods = [{ key: "email", label: "Email" }, { key: "parent", label: "Orang Tua" }];
function focusMethod(value: string) {
  if (auth.loading) return;
  method.value = value;
  document.getElementById(`login-tab-${value}`)?.focus();
}
const phone = ref("");
const code = ref("");
const requested = ref(false);
const requesting = ref(false);
const otpError = ref("");
const retrySeconds = ref(0);
const expiresSeconds = ref(0);
const codeInput = ref<HTMLInputElement>();
let timer: ReturnType<typeof setInterval> | undefined;
let generation = 0;

function resetOtp() {
  generation++;
  clearInterval(timer);
  timer = undefined;
  code.value = "";
  requested.value = false;
  requesting.value = false;
  retrySeconds.value = 0;
  expiresSeconds.value = 0;
  otpError.value = "";
  auth.error = null;
}
watch([phone, method], resetOtp, { flush: "sync" });
onBeforeUnmount(resetOtp);

async function requestOtp() {
  if (requesting.value || auth.loading || retrySeconds.value > 0) return;
  if (!/^\+?[0-9 ()-]+$/.test(phone.value.trim()) || !/^\+?[0-9]{10,15}$/.test(phone.value.trim().replace(/[ ()-]/g, ""))) {
    otpError.value = "Masukkan nomor WhatsApp yang valid, misalnya 081234567890 atau +6281234567890.";
    return;
  }
  phone.value = normalizeIndonesianPhone(phone.value);
  const current = generation;
  requesting.value = true;
  otpError.value = "";
  auth.error = null;
  code.value = "";
  try {
    const result = await api.requestParentOtp(phone.value);
    if (current !== generation) return;
    requested.value = true;
    const retryAt = Date.now() + result.retryAfterSeconds * 1000;
    const expiresAt = Date.now() + result.expiresInSeconds * 1000;
    clearInterval(timer);
    const update = () => {
      retrySeconds.value = Math.max(0, Math.ceil((retryAt - Date.now()) / 1000));
      expiresSeconds.value = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
      if (!expiresSeconds.value) code.value = "";
      if (!retrySeconds.value && !expiresSeconds.value) {
        clearInterval(timer);
        timer = undefined;
      }
    };
    update();
    timer = setInterval(update, 1000);
    requesting.value = false;
    await nextTick();
    if (current === generation) codeInput.value?.focus();
  } catch (error) {
    if (current === generation) otpError.value = error instanceof Error && error.message === "Nomor WhatsApp tidak terdaftar sebagai orang tua."
      ? error.message : "Permintaan kode gagal diproses. Silakan coba lagi.";
  } finally {
    if (current === generation) requesting.value = false;
  }
}

async function submitParent() {
  if (requesting.value || auth.loading) return;
  if (!requested.value) return requestOtp();
  if (!/^[0-9]{6}$/.test(code.value) || !expiresSeconds.value) {
    otpError.value = "Masukkan kode 6 digit yang masih berlaku atau minta kode baru.";
    return;
  }
  otpError.value = "";
  try {
    await auth.loginParent(phone.value, code.value);
    code.value = "";
    await router.push("/dashboard");
  } catch {
    code.value = "";
  }
}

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
  <div class="relative isolate min-h-[calc(100dvh-4rem)] overflow-x-clip">
    <PageBackground variant="chat" overlay="hero-scrim" />
    <section class="mx-auto w-full max-w-md px-4 py-12 sm:py-16" aria-labelledby="login-title">
      <h1 id="login-title" class="hero-heading text-headline-md md:text-headline-lg">Masuk ke Lenntera</h1>
      <p class="hero-text mt-2 max-w-reading text-body-lg">Pilih cara masuk ke akunmu.</p>
      <div
        class="mt-6 grid grid-cols-2 gap-1 rounded-control border border-white/80 bg-white/90 p-1 shadow-sm backdrop-blur-sm" role="tablist" aria-label="Cara masuk"
      @keydown.right.prevent="focusMethod(method === 'email' ? 'parent' : 'email')"
      @keydown.left.prevent="focusMethod(method === 'email' ? 'parent' : 'email')"
      @keydown.home.prevent="focusMethod('email')"
      @keydown.end.prevent="focusMethod('parent')"
    >
      <button
        v-for="item in methods" :id="`login-tab-${item.key}`" :key="item.key"
        type="button" role="tab" :aria-selected="method === item.key" aria-controls="login-panel"
        :tabindex="method === item.key ? 0 : -1" :disabled="auth.loading"
        class="min-h-11 rounded-control px-4 text-label-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700 disabled:opacity-60"
        :class="method === item.key ? 'bg-white text-primary-800 shadow-sm' : 'text-neutral-600 hover:text-neutral-950'"
        @click="method = item.key"
      >{{ item.label }}</button>
    </div>
    <div id="login-panel" role="tabpanel" :aria-labelledby="`login-tab-${method}`">
    <form v-if="method === 'parent'" class="card mt-8 space-y-5 p-6 sm:p-8" @submit.prevent="submitParent">
      <p id="parent-help" class="text-body-md">Khusus akun orang tua yang sudah ada. Gunakan nomor WhatsApp yang telah didaftarkan oleh admin. Tidak membuat akun baru.</p>
      <div class="field">
        <label for="parent-phone" class="field-label">Nomor WhatsApp</label>
        <input id="parent-phone" v-model="phone" class="input" type="tel" @blur="normalizePhoneOnBlur" autocomplete="tel" inputmode="tel" maxlength="32" placeholder="6281234567890" aria-describedby="parent-help phone-help" :disabled="auth.loading" required />
        <p id="phone-help" class="text-body-sm">Gunakan format 08…, 628…, atau +628…. Spasi dan tanda hubung diperbolehkan.</p>
      </div>
      <template v-if="requested">
        <AppAlert>Permintaan kode masuk telah masuk antrean WhatsApp. Pengiriman dapat memerlukan waktu.</AppAlert>
        <div class="field">
          <label for="parent-code" class="field-label">Kode OTP 6 digit</label>
          <input id="parent-code" ref="codeInput" v-model="code" class="input" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" minlength="6" maxlength="6" aria-describedby="code-help" :disabled="auth.loading || requesting || !expiresSeconds" required />
          <p id="code-help" class="text-body-sm">{{ expiresSeconds ? 'Kode berlaku selama 5 menit sejak permintaan diproses.' : 'Kode kedaluwarsa. Silakan minta kode baru.' }}</p>
        </div>
        <button type="button" class="btn-secondary w-full" :disabled="requesting || auth.loading || retrySeconds > 0" @click="requestOtp">{{ retrySeconds ? `Kirim ulang dalam ${retrySeconds} detik` : 'Kirim ulang kode' }}</button>
      </template>
      <AppAlert v-if="otpError || auth.error" tone="danger">{{ otpError || auth.error }}</AppAlert>
      <button class="btn-primary w-full" type="submit" :disabled="requesting || auth.loading || (requested && !expiresSeconds)">{{ requesting || auth.loading ? 'Memproses…' : requested ? 'Masuk' : 'Minta kode OTP' }}</button>
    </form>
    <form v-else class="card mt-8 space-y-5 p-6 sm:p-8" @submit.prevent="submit">
      <AppAlert v-if="route.query.expired && !auth.error" tone="warning">Sesi berakhir. Silakan masuk lagi.</AppAlert>
      <div class="field">
        <label for="login-email" class="field-label">Email</label>
        <input id="login-email" v-model="email" class="input" type="email" autocomplete="email" required />
      </div>
      <div class="field">
        <div class="flex items-center justify-between gap-2">
          <label for="login-password" class="field-label">Password</label>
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
    <GoogleSignInButton v-if="method === 'email'" text="signin_with" />
    <p v-if="method === 'email'" class="hero-text mt-6 text-center text-body-md">
      Belum punya akun? <RouterLink to="/register" class="font-semibold text-white underline underline-offset-4 hover:text-primary-light">Daftar</RouterLink>
    </p>
    </div>
    </section>
  </div>
</template>
