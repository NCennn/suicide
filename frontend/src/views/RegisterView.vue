<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import { useAuthStore } from "../stores/auth";

const router = useRouter();
const auth = useAuthStore();
const fullName = ref("");
const email = ref("");
const studentId = ref("");
const password = ref("");

async function submit() {
  await auth.register({
    fullName: fullName.value,
    email: email.value,
    studentId: studentId.value || undefined,
    password: password.value
  });
  await router.push("/dashboard");
}
</script>

<template>
  <section class="auth-panel" aria-labelledby="register-title">
    <h1 id="register-title">Daftar Pasien</h1>
    <form @submit.prevent="submit">
      <label>
        Nama lengkap
        <input v-model="fullName" type="text" autocomplete="name" required />
      </label>
      <label>
        Email
        <input v-model="email" type="email" autocomplete="email" required />
      </label>
      <label>
        Nomor mahasiswa
        <input v-model="studentId" type="text" autocomplete="off" />
      </label>
      <label>
        Password
        <input v-model="password" type="password" autocomplete="new-password" minlength="12" required />
      </label>
      <p v-if="auth.error" class="error" role="alert">{{ auth.error }}</p>
      <button type="submit" :disabled="auth.loading">{{ auth.loading ? "Memproses..." : "Daftar" }}</button>
    </form>
  </section>
</template>
