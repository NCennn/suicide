<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import { RiCloseLine, RiEyeLine, RiEyeOffLine, RiFileCopyLine, RiRefreshLine } from "@remixicon/vue";
import AppAlert from "./AppAlert.vue";
import AppLoading from "./AppLoading.vue";
import { api } from "../api";
import { alertDialog } from "../dialog";
import { roleNames } from "../roleLabels";
import { useAuthStore } from "../stores/auth";
import type { AdminUser } from "../types";

const props = defineProps<{ user: AdminUser }>();
const emit = defineEmits<{ close: []; updated: [userId: string] }>();

const auth = useAuthStore();
const dialog = ref<HTMLDialogElement | null>(null);
const loading = ref(true);
const loadError = ref<string | null>(null);
const currentPassword = ref<string | null>(null);
const showCurrent = ref(false);
const showNew = ref(false);
const copiedField = ref<"current" | "new" | null>(null);
const saving = ref(false);
const formError = ref<string | null>(null);
const form = reactive({ newPassword: "", confirm: "" });

async function loadPassword() {
  if (!auth.token) {
    loading.value = false;
    return;
  }
  loading.value = true;
  loadError.value = null;
  try {
    const result = await api.adminGetUserPassword(auth.token, props.user.id);
    currentPassword.value = result.password;
  } catch (caught) {
    loadError.value = caught instanceof Error ? caught.message : "Password tidak dapat dimuat.";
  } finally {
    loading.value = false;
  }
}

function generatePassword() {
  const groups = [
    "ABCDEFGHJKLMNPQRSTUVWXYZ",
    "abcdefghijkmnopqrstuvwxyz",
    "23456789",
    "!@#$%^&*-_"
  ];
  const all = groups.join("");
  const bytes = new Uint32Array(16);
  crypto.getRandomValues(bytes);
  const chars = groups.map((group, idx) => group[bytes[idx] % group.length]);
  for (let i = chars.length; i < 16; i++) {
    chars.push(all[bytes[i] % all.length]);
  }
  // Acak urutan karakter agar posisi kategori tidak tetap.
  const shuffle = new Uint32Array(chars.length);
  crypto.getRandomValues(shuffle);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = shuffle[i] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  const generated = chars.join("");
  form.newPassword = generated;
  form.confirm = generated;
  showNew.value = true;
  formError.value = null;
}

async function copyValue(value: string, field: "current" | "new") {
  if (!value) return;
  try {
    await navigator.clipboard.writeText(value);
    copiedField.value = field;
    setTimeout(() => {
      if (copiedField.value === field) copiedField.value = null;
    }, 2000);
  } catch {
    alertDialog("error", "Gagal menyalin ke clipboard.");
  }
}

async function save() {
  if (!auth.token) return;
  formError.value = null;
  if (form.newPassword.trim() === "" || form.newPassword.length < 12) {
    formError.value = "Password baru minimal 12 karakter.";
    return;
  }
  if (form.newPassword !== form.confirm) {
    formError.value = "Konfirmasi password tidak sama.";
    return;
  }
  saving.value = true;
  try {
    await api.adminUpdateUserPassword(auth.token, props.user.id, form.newPassword);
    currentPassword.value = form.newPassword;
    showCurrent.value = true;
    form.newPassword = "";
    form.confirm = "";
    emit("updated", props.user.id);
    alertDialog("success", "Password pengguna berhasil diperbarui dan langsung aktif.");
  } catch (caught) {
    alertDialog("error", caught instanceof Error ? caught.message : "Password gagal diperbarui.");
  } finally {
    saving.value = false;
  }
}

function handleClose() {
  currentPassword.value = null;
  form.newPassword = "";
  form.confirm = "";
  formError.value = null;
  emit("close");
}

function closeOnBackdrop(event: MouseEvent) {
  if (event.target === dialog.value) dialog.value?.close();
}

onMounted(() => {
  dialog.value?.showModal();
  void loadPassword();
});
</script>

<template>
  <dialog
    ref="dialog"
    class="mb-0 max-h-[90dvh] w-full max-w-none overflow-y-auto rounded-t-surface bg-white p-0 shadow-lg backdrop:bg-neutral-950/40 sm:mb-auto sm:max-w-lg sm:rounded-surface"
    aria-labelledby="admin-password-dialog-title"
    @click="closeOnBackdrop"
    @close="handleClose"
  >
    <div class="space-y-5 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6">
      <div class="flex items-start justify-between gap-4">
        <div class="min-w-0">
          <h2 id="admin-password-dialog-title" class="text-title-lg text-neutral-950">Kelola password pengguna</h2>
          <p class="mt-1 truncate text-body-md text-neutral-700">
            {{ user.fullName }} &middot; {{ roleNames[user.role] }}
          </p>
          <p class="truncate text-body-sm text-neutral-500">{{ user.email }}</p>
        </div>
        <button class="icon-btn shrink-0" type="button" aria-label="Tutup" title="Tutup" @click="dialog?.close()">
          <RiCloseLine aria-hidden="true" />
        </button>
      </div>

      <AppAlert v-if="user.role === 'parent'" tone="info">
        Akun Orang Tua masuk menggunakan OTP WhatsApp, bukan password.
      </AppAlert>

      <section class="rounded-control border border-neutral-200 bg-neutral-light/60 p-4" aria-labelledby="current-password-title">
        <h3 id="current-password-title" class="text-label-lg text-neutral-900">Password saat ini</h3>
        <AppLoading v-if="loading" class="mt-2 text-body-md">Memuat password…</AppLoading>
        <AppAlert v-else-if="loadError" class="mt-2" tone="danger">{{ loadError }}</AppAlert>
        <div v-else-if="currentPassword !== null" class="mt-2 flex flex-wrap items-center gap-2">
          <input
            :type="showCurrent ? 'text' : 'password'"
            :value="currentPassword"
            readonly
            class="input h-10 min-w-0 flex-1 bg-white font-mono text-body-md"
            aria-label="Password pengguna saat ini"
          />
          <button
            class="btn-outline h-10 px-3 text-label-sm"
            type="button"
            :aria-label="showCurrent ? 'Sembunyikan password saat ini' : 'Tampilkan password saat ini'"
            @click="showCurrent = !showCurrent"
          >
            <component :is="showCurrent ? RiEyeOffLine : RiEyeLine" class="h-4 w-4" aria-hidden="true" />
            {{ showCurrent ? "Sembunyikan" : "Tampilkan" }}
          </button>
          <button
            class="btn-outline h-10 px-3 text-label-sm"
            type="button"
            @click="copyValue(currentPassword, 'current')"
          >
            <RiFileCopyLine class="h-4 w-4" aria-hidden="true" />
            {{ copiedField === "current" ? "Tersalin" : "Salin" }}
          </button>
        </div>
        <p v-else class="mt-2 text-body-sm text-neutral-600">
          Password akun lama belum tersimpan untuk ditampilkan (misalnya dibuat sebelum fitur ini aktif atau masuk lewat Google). Anda dapat mengatur password baru di bawah ini.
        </p>
      </section>

      <form class="space-y-4 border-t border-neutral-100 pt-4" @submit.prevent="save">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-label-lg text-neutral-900">Ganti password</h3>
          <button class="btn-ghost btn-sm" type="button" @click="generatePassword">
            <RiRefreshLine aria-hidden="true" />Buat acak
          </button>
        </div>

        <div class="field">
          <label for="admin-new-password" class="field-label">Password baru</label>
          <div class="flex flex-wrap items-center gap-2">
            <input
              id="admin-new-password"
              v-model="form.newPassword"
              class="input min-w-0 flex-1"
              :type="showNew ? 'text' : 'password'"
              autocomplete="new-password"
              minlength="12"
              maxlength="256"
              aria-describedby="admin-new-password-hint"
              required
            />
            <button
              class="btn-outline h-11 px-3 text-label-sm"
              type="button"
              :aria-label="showNew ? 'Sembunyikan password baru' : 'Tampilkan password baru'"
              @click="showNew = !showNew"
            >
              <component :is="showNew ? RiEyeOffLine : RiEyeLine" class="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              v-if="form.newPassword"
              class="btn-outline h-11 px-3 text-label-sm"
              type="button"
              @click="copyValue(form.newPassword, 'new')"
            >
              <RiFileCopyLine class="h-4 w-4" aria-hidden="true" />
              {{ copiedField === "new" ? "Tersalin" : "Salin" }}
            </button>
          </div>
          <p id="admin-new-password-hint" class="field-hint">Minimal 12 karakter. Password langsung aktif tanpa paksa ganti saat login.</p>
        </div>

        <div class="field">
          <label for="admin-confirm-password" class="field-label">Konfirmasi password baru</label>
          <input
            id="admin-confirm-password"
            v-model="form.confirm"
            class="input"
            :type="showNew ? 'text' : 'password'"
            autocomplete="new-password"
            minlength="12"
            maxlength="256"
            required
          />
        </div>

        <AppAlert v-if="formError" tone="danger">{{ formError }}</AppAlert>

        <div class="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
          <button class="btn-outline" type="button" @click="dialog?.close()">Tutup</button>
          <button class="btn-primary" type="submit" :disabled="saving">
            {{ saving ? "Menyimpan…" : "Simpan password" }}
          </button>
        </div>
      </form>
    </div>
  </dialog>
</template>
