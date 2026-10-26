<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import AppAlert from "./AppAlert.vue";
import { api } from "../api";
import { useAuthStore } from "../stores/auth";

// Wajib untuk akun profesional buatan admin: tidak bisa ditutup (Esc, latar) selain dengan mengganti password atau keluar.
// Server juga menolak semua rute lain sampai password diganti.
const emit = defineEmits<{ logout: [] }>();
const auth = useAuthStore();
const dialog = ref<HTMLDialogElement | null>(null);
const form = reactive({ currentPassword: "", newPassword: "", confirm: "" });
const saving = ref(false);
const error = ref<string | null>(null);

async function save() {
  if (!auth.token) return;
  if (form.newPassword !== form.confirm) {
    error.value = "Konfirmasi password tidak sama. Ketik ulang password baru.";
    return;
  }
  saving.value = true;
  error.value = null;
  try {
    await api.changePassword(auth.token, { currentPassword: form.currentPassword, newPassword: form.newPassword });
    if (auth.user) auth.user.mustChangePassword = false;
    dialog.value?.close();
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Password gagal diganti. Coba lagi.";
  } finally {
    saving.value = false;
  }
}

// Chrome mengabaikan preventDefault pada Esc bila belum ada interaksi; dialog dibuka lagi selama password belum diganti.
function reopen() {
  if (auth.user?.mustChangePassword) dialog.value?.showModal();
}

onMounted(() => dialog.value?.showModal());
</script>

<template>
  <!-- Ponsel: sheet dari bawah selebar layar; mulai sm (tablet): kartu di tengah layar. -->
  <dialog
    ref="dialog"
    class="mb-0 max-h-[90dvh] w-full max-w-none overflow-y-auto rounded-t-surface bg-white p-0 shadow-lg backdrop:bg-neutral-950/40 sm:mb-auto sm:max-w-md sm:rounded-surface"
    aria-labelledby="password-dialog-title"
    aria-describedby="password-dialog-desc"
    closedby="none"
    @cancel.prevent
    @close="reopen"
  >
    <form class="space-y-5 px-5 pt-5 sm:px-6 sm:pt-6" @submit.prevent="save">
      <div>
        <h2 id="password-dialog-title" tabindex="-1" autofocus class="text-title-lg text-neutral-950 focus:outline-none">Ganti password</h2>
        <p id="password-dialog-desc" class="mt-1 text-body-md text-neutral-600">
          Ini login pertamamu. Demi keamanan akun, ganti password dari admin dengan password milikmu sendiri sebelum memakai platform.
        </p>
      </div>

      <div class="field">
        <label for="password-dialog-current" class="field-label">Password dari admin</label>
        <input id="password-dialog-current" v-model="form.currentPassword" class="input" type="password" autocomplete="current-password" required />
      </div>
      <div class="field">
        <label for="password-dialog-new" class="field-label">Password baru</label>
        <input
          id="password-dialog-new"
          v-model="form.newPassword"
          class="input"
          type="password"
          autocomplete="new-password"
          minlength="12"
          aria-describedby="password-dialog-new-hint"
          required
        />
        <p id="password-dialog-new-hint" class="field-hint">Minimal 12 karakter dan berbeda dari password admin.</p>
      </div>
      <div class="field">
        <label for="password-dialog-confirm" class="field-label">Ulangi password baru</label>
        <input id="password-dialog-confirm" v-model="form.confirm" class="input" type="password" autocomplete="new-password" minlength="12" required />
      </div>

      <AppAlert v-if="error" tone="danger">{{ error }}</AppAlert>
      <!-- Ponsel: tombol selebar sheet, simpan di atas; mulai sm sebaris di kanan. -->
      <div
        class="sticky bottom-0 -mx-5 flex flex-col-reverse gap-3 border-t border-neutral-100 bg-white px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 sm:-mx-6 sm:flex-row sm:justify-end sm:px-6 sm:pb-6"
      >
        <button class="btn-ghost" type="button" @click="emit('logout')">Keluar</button>
        <button class="btn-primary" type="submit" :disabled="saving">{{ saving ? "Menyimpan…" : "Simpan password baru" }}</button>
      </div>
    </form>
  </dialog>
</template>
