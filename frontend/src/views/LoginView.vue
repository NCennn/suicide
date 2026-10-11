<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import { useAuthStore } from "../stores/auth";

const router = useRouter();
const auth = useAuthStore();
const email = ref("");
const password = ref("");

async function submit() {
  await auth.login(email.value, password.value);
  await router.push("/dashboard");
}
</script>

<template>
  <section class="auth-panel" aria-labelledby="login-title">
    <h1 id="login-title">Login Kalbu</h1>
    <form @submit.prevent="submit">
      <label>
        Email
        <input v-model="email" type="email" autocomplete="email" required />
      </label>
      <label>
        Password
        <input v-model="password" type="password" autocomplete="current-password" required />
      </label>
      <p v-if="auth.error" class="error" role="alert">{{ auth.error }}</p>
      <button type="submit" :disabled="auth.loading">{{ auth.loading ? "Memproses..." : "Login" }}</button>
    </form>
  </section>
</template>
