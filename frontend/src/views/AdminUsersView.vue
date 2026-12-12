<script setup lang="ts">
import { normalizePhoneOnBlur } from "../phone";
import { onMounted, reactive, ref } from "vue";
import { RiKey2Line, RiUserAddLine } from "@remixicon/vue";
import AdminPasswordDialog from "../components/AdminPasswordDialog.vue";
import AppLoading from "../components/AppLoading.vue";
import AppAlert from "../components/AppAlert.vue";
import PageBackground from "../components/PageBackground.vue";
import PageHeader from "../components/PageHeader.vue";
import { api } from "../api";
import { alertDialog, confirmDialog } from "../dialog";
import { formatDate } from "../format";
import { roleNames } from "../roleLabels";
import { useAuthStore } from "../stores/auth";
import type { AdminUser } from "../types";

const auth = useAuthStore();
const users = ref<AdminUser[]>([]);
const loading = ref(true);
const saving = ref(false);
const savingWhatsappId = ref<string | null>(null);
const deletingId = ref<string | null>(null);
const passwordTarget = ref<AdminUser | null>(null);
const whatsappDrafts = reactive<Record<string, string>>({});
const error = ref<string | null>(null);
const form = reactive({
  fullName: "",
  email: "",
  role: "psychologist" as "psychologist" | "psychiatrist" | "psychiatric_nurse" | "parent",
  whatsapp: "",
  password: ""
});

const staffRoles = new Set(["psychologist", "psychiatrist", "psychiatric_nurse", "parent"]);

async function load() {
  if (!auth.token) return;
  error.value = null;
  try {
    users.value = (await api.adminUsers(auth.token)).users;
    for (const u of users.value) {
      whatsappDrafts[u.id] = u.whatsapp ?? "";
    }
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Daftar pengguna tidak dapat dimuat.";
  } finally {
    loading.value = false;
  }
}

async function create() {
  if (!auth.token) return;
  saving.value = true;
  try {
    const { user } = await api.createStaffUser(auth.token, {
      ...form,
      whatsapp: form.whatsapp.trim() || undefined
    });
    alertDialog("success", `Akun ${user.fullName} dibuat. Berikan password awal secara langsung dan minta ia menggantinya di halaman Profil.`);
    Object.assign(form, { fullName: "", email: "", whatsapp: "", password: "" });
    await load();
  } catch (caught) {
    alertDialog("error", caught instanceof Error ? caught.message : "Akun gagal dibuat.");
  } finally {
    saving.value = false;
  }
}

async function saveWhatsapp(userId: string) {
  if (!auth.token) return;
  savingWhatsappId.value = userId;
  try {
    const raw = (whatsappDrafts[userId] ?? "").trim();
    const { user } = await api.updateStaffWhatsapp(auth.token, userId, raw || null);
    whatsappDrafts[userId] = user.whatsapp ?? "";
    const target = users.value.find((u) => u.id === userId);
    if (target) target.whatsapp = user.whatsapp;
    alertDialog("success", "Nomor WhatsApp disimpan.");
  } catch (caught) {
    alertDialog("error", caught instanceof Error ? caught.message : "Nomor WhatsApp gagal disimpan.");
  } finally {
    savingWhatsappId.value = null;
  }
}

async function removeUser(user: AdminUser) {
  if (!auth.token) return;
  const confirmed = await confirmDialog("Hapus akun?", `Akun ${user.fullName} (${user.email}) akan dihapus permanen.`, "Ya, Hapus", "Tidak");
  if (!confirmed) return;
  deletingId.value = user.id;
  try {
    await api.deleteAdminUser(auth.token, user.id);
    users.value = users.value.filter((u) => u.id !== user.id);
    alertDialog("success", `Akun ${user.fullName} dihapus.`);
  } catch (caught) {
    alertDialog("error", caught instanceof Error ? caught.message : "Akun gagal dihapus.");
  } finally {
    deletingId.value = null;
  }
}

function markStoredPassword(userId: string) {
  const target = users.value.find((u) => u.id === userId);
  if (target) target.hasStoredPassword = true;
}

onMounted(load);
</script>

<template>
  <div class="relative isolate min-h-[calc(100dvh-4rem)] overflow-x-clip">
    <PageBackground variant="dashboard" overlay="hero-scrim" />
    <PageHeader title-id="users-title" title="Pengguna" />
    <section class="page [&>:first-child]:mt-0" aria-labelledby="users-title">

    <AppAlert v-if="error" class="mt-6" tone="danger">{{ error }}</AppAlert>

    <form class="card mt-8 space-y-5 p-6" aria-labelledby="create-user-title" @submit.prevent="create">
      <h2 id="create-user-title" class="section-title">Tambah pendamping atau psikolog</h2>
      <div class="grid gap-5 sm:grid-cols-2">
        <div class="field">
          <label for="staff-name" class="field-label">Nama lengkap</label>
          <input id="staff-name" v-model="form.fullName" class="input" maxlength="120" autocomplete="off" required />
        </div>
        <div class="field">
          <label for="staff-email" class="field-label">Email</label>
          <input id="staff-email" v-model="form.email" class="input" type="email" autocomplete="off" required />
        </div>
        <div class="field">
          <label for="staff-role" class="field-label">Peran</label>
          <select id="staff-role" v-model="form.role" class="input">
            <option value="psychologist">Psikolog</option>
            <option value="psychiatrist">Psikiater</option>
            <option value="psychiatric_nurse">Perawat Spesialis Jiwa</option>
            <option value="parent">Orang Tua</option>
          </select>
        </div>
        <div class="field">
          <label for="staff-whatsapp" class="field-label">No. WhatsApp (opsional)</label>
          <input id="staff-whatsapp" v-model="form.whatsapp" class="input" type="tel" @blur="normalizePhoneOnBlur" inputmode="tel" maxlength="20" placeholder="08xxxxxxxxxx" autocomplete="off" />
        </div>
        <div class="field">
          <label for="staff-password" class="field-label">Password awal</label>
          <input id="staff-password" v-model="form.password" class="input" type="password" autocomplete="new-password" minlength="12" aria-describedby="staff-password-hint" required />
          <p id="staff-password-hint" class="field-hint">Minimal 12 karakter.</p>
        </div>
      </div>
      <button class="btn-primary" type="submit" :disabled="saving"><RiUserAddLine aria-hidden="true" />{{ saving ? "Membuat…" : "Buat akun" }}</button>
    </form>

    <section class="mt-10" aria-labelledby="user-list-title">
      <h2 id="user-list-title" class="hero-heading text-headline-sm">Semua pengguna</h2>
      <AppLoading v-if="loading" class="hero-text mt-4 text-body-lg">Memuat…</AppLoading>
      <div v-else class="card mt-4 overflow-x-auto">
        <table class="w-full min-w-[36rem] text-left text-body-md">
          <thead class="border-b border-neutral-100 text-label-md text-neutral-600">
            <tr>
              <th scope="col" class="px-5 py-3">Nama</th>
              <th scope="col" class="px-5 py-3">Email</th>
              <th scope="col" class="px-5 py-3">Peran</th>
              <th scope="col" class="px-5 py-3">No. WhatsApp</th>
              <th scope="col" class="px-5 py-3">Status</th>
              <th scope="col" class="px-5 py-3">Terdaftar</th>
              <th scope="col" class="px-5 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-neutral-100 text-neutral-800">
            <tr v-for="user in users" :key="user.id">
              <td class="px-5 py-3 text-label-md text-neutral-950">{{ user.fullName }}</td>
              <td class="px-5 py-3">{{ user.email }}</td>
              <td class="px-5 py-3">{{ roleNames[user.role] }}</td>
              <td class="px-5 py-3">
                <form v-if="staffRoles.has(user.role)" class="flex items-center gap-2" @submit.prevent="saveWhatsapp(user.id)">
                  <input
                    v-model="whatsappDrafts[user.id]"
                    class="input h-9 w-36 text-body-sm"
                    type="tel" @blur="normalizePhoneOnBlur"
                    inputmode="tel"
                    maxlength="20"
                    placeholder="08xxxxxxxxxx"
                    :aria-label="`No. WhatsApp ${user.fullName}`"
                  />
                  <button class="btn-outline h-9 px-3 text-label-sm" type="submit" :disabled="savingWhatsappId === user.id">
                    {{ savingWhatsappId === user.id ? "…" : "Simpan" }}
                  </button>
                </form>
                <span v-else class="text-neutral-400">-</span>
              </td>
              <td class="px-5 py-3">{{ user.status === "active" ? "Aktif" : "Nonaktif" }}</td>
              <td class="px-5 py-3">{{ formatDate(user.createdAt, "-") }}</td>
              <td class="px-5 py-3 text-right">
                <div class="flex items-center justify-end gap-2">
                  <button
                    v-if="user.role !== 'admin'"
                    type="button"
                    class="btn-outline h-9 px-3 text-label-sm"
                    :aria-label="`Kelola password ${user.fullName}`"
                    @click="passwordTarget = user"
                  >
                    <RiKey2Line class="h-4 w-4" aria-hidden="true" />Password
                  </button>
                  <button
                    v-if="String(user.id) !== String(auth.user?.id)"
                    type="button"
                    class="btn-outline h-9 px-3 text-label-sm text-danger-700 hover:bg-danger-50"
                    :disabled="deletingId === user.id"
                    @click="removeUser(user)"
                  >
                    {{ deletingId === user.id ? "…" : "Hapus" }}
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <AdminPasswordDialog
      v-if="passwordTarget"
      :user="passwordTarget"
      @close="passwordTarget = null"
      @updated="markStoredPassword"
    />
    </section>
  </div>
</template>
