<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import AppAlert from "../components/AppAlert.vue";
import { api } from "../api";
import { roleNames } from "../roleLabels";
import { useAuthStore } from "../stores/auth";
import type { SafeUser } from "../types";

const auth = useAuthStore();
const user = ref<SafeUser | null>(null);
const isPatient = ref(false);
const loading = ref(true);
const loadError = ref<string | null>(null);

const form = reactive({ fullName: "", studentId: "", university: "", sex: "" as "" | "male" | "female", phone: "", parentWhatsapp: "" });
const saving = ref(false);
const profileMessage = ref<{ tone: "success" | "danger"; text: string } | null>(null);

const passwords = reactive({ currentPassword: "", newPassword: "", confirm: "" });
const changing = ref(false);
const passwordMessage = ref<{ tone: "success" | "danger"; text: string } | null>(null);

onMounted(async () => {
  if (!auth.token) return;
  try {
    const result = await api.profile(auth.token);
    user.value = result.user;
    isPatient.value = result.user.role === "patient";
    Object.assign(form, {
      fullName: result.user.fullName,
      studentId: result.profile?.studentId ?? "",
      university: result.profile?.university ?? "",
      sex: result.profile?.sex ?? "",
      phone: result.profile?.phone ?? "",
      parentWhatsapp: result.profile?.parentWhatsapp ?? ""
    });
  } catch (caught) {
    loadError.value = caught instanceof Error ? caught.message : "Profil tidak dapat dimuat. Muat ulang halaman.";
  } finally {
    loading.value = false;
  }
});

async function saveProfile() {
  if (!auth.token) return;
  saving.value = true;
  profileMessage.value = null;
  try {
    const payload = isPatient.value
      ? { fullName: form.fullName, studentId: form.studentId, university: form.university, sex: form.sex || null, phone: form.phone, parentWhatsapp: form.parentWhatsapp }
      : { fullName: form.fullName };
    const result = await api.updateProfile(auth.token, payload);
    user.value = result.user;
    if (auth.user) auth.user.fullName = result.user.fullName;
    profileMessage.value = { tone: "success", text: "Profil tersimpan." };
  } catch (caught) {
    profileMessage.value = { tone: "danger", text: caught instanceof Error ? caught.message : "Profil gagal disimpan." };
  } finally {
    saving.value = false;
  }
}

async function changePassword() {
  if (!auth.token) return;
  passwordMessage.value = null;
  if (passwords.newPassword !== passwords.confirm) {
    passwordMessage.value = { tone: "danger", text: "Konfirmasi password tidak sama. Ketik ulang password baru." };
    return;
  }
  changing.value = true;
  try {
    await api.changePassword(auth.token, { currentPassword: passwords.currentPassword, newPassword: passwords.newPassword });
    Object.assign(passwords, { currentPassword: "", newPassword: "", confirm: "" });
    passwordMessage.value = { tone: "success", text: "Password diganti. Gunakan password baru saat masuk berikutnya." };
  } catch (caught) {
    passwordMessage.value = { tone: "danger", text: caught instanceof Error ? caught.message : "Password gagal diganti." };
  } finally {
    changing.value = false;
  }
}
</script>

<template>
  <section class="page max-w-2xl" aria-labelledby="profile-title">
    <h1 id="profile-title" class="page-title">Profil</h1>
    <p v-if="user" class="page-lead">{{ user.email }}, {{ roleNames[user.role] }}</p>

    <p v-if="loading" class="mt-8 text-body-lg text-neutral-500" role="status">Memuat profil…</p>
    <AppAlert v-else-if="loadError" class="mt-8" tone="danger">{{ loadError }}</AppAlert>

    <template v-else>
      <form class="card mt-8 space-y-5 p-6 sm:p-8" aria-labelledby="data-title" @submit.prevent="saveProfile">
        <h2 id="data-title" class="section-title">Data diri</h2>
        <div class="field">
          <label for="profile-name" class="field-label">Nama lengkap</label>
          <input id="profile-name" v-model="form.fullName" class="input" autocomplete="name" maxlength="120" required />
        </div>
        <template v-if="isPatient">
          <div class="grid gap-5 sm:grid-cols-2">
            <div class="field">
              <label for="profile-student-id" class="field-label">Nomor mahasiswa</label>
              <input id="profile-student-id" v-model="form.studentId" class="input" maxlength="64" autocomplete="off" />
            </div>
            <div class="field">
              <label for="profile-sex" class="field-label">Jenis kelamin</label>
              <select id="profile-sex" v-model="form.sex" class="input">
                <option value="">Tidak diisi</option>
                <option value="male">Laki-laki</option>
                <option value="female">Perempuan</option>
              </select>
            </div>
          </div>
          <div class="field">
            <label for="profile-university" class="field-label">Universitas</label>
            <input id="profile-university" v-model="form.university" class="input" maxlength="160" autocomplete="organization" />
          </div>
          <div class="field">
            <label for="profile-phone" class="field-label">No. handphone</label>
            <input id="profile-phone" v-model="form.phone" class="input" type="tel" maxlength="32" autocomplete="tel" aria-describedby="profile-phone-hint" />
            <p id="profile-phone-hint" class="field-hint">Hanya terlihat olehmu dan profesional yang ditugaskan kepadamu.</p>
          </div>
          <div class="field">
            <label for="profile-parent-wa" class="field-label">No. WhatsApp orang tua/wali</label>
            <input
              id="profile-parent-wa"
              v-model="form.parentWhatsapp"
              class="input"
              type="tel"
              inputmode="tel"
              maxlength="20"
              placeholder="08xxxxxxxxxx"
              aria-describedby="profile-parent-wa-hint"
              required
            />
            <p id="profile-parent-wa-hint" class="field-hint">
              Wajib. Setiap perubahan tahap konsultasimu dikirim otomatis ke nomor ini. Skor dan hasil skrining tidak dikirim.
            </p>
          </div>
        </template>
        <AppAlert v-if="profileMessage" :tone="profileMessage.tone">{{ profileMessage.text }}</AppAlert>
        <button class="btn-primary" type="submit" :disabled="saving">{{ saving ? "Menyimpan…" : "Simpan profil" }}</button>
      </form>

      <form class="card mt-6 space-y-5 p-6 sm:p-8" aria-labelledby="password-title" @submit.prevent="changePassword">
        <h2 id="password-title" class="section-title">Ganti password</h2>
        <div class="field">
          <label for="current-password" class="field-label">Password saat ini</label>
          <input id="current-password" v-model="passwords.currentPassword" class="input" type="password" autocomplete="current-password" required />
        </div>
        <div class="grid gap-5 sm:grid-cols-2">
          <div class="field">
            <label for="new-password" class="field-label">Password baru</label>
            <input id="new-password" v-model="passwords.newPassword" class="input" type="password" autocomplete="new-password" minlength="12" aria-describedby="new-password-hint" required />
            <p id="new-password-hint" class="field-hint">Minimal 12 karakter.</p>
          </div>
          <div class="field">
            <label for="confirm-password" class="field-label">Ulangi password baru</label>
            <input id="confirm-password" v-model="passwords.confirm" class="input" type="password" autocomplete="new-password" minlength="12" required />
          </div>
        </div>
        <AppAlert v-if="passwordMessage" :tone="passwordMessage.tone">{{ passwordMessage.text }}</AppAlert>
        <button class="btn-outline" type="submit" :disabled="changing">{{ changing ? "Mengganti…" : "Ganti password" }}</button>
      </form>
    </template>
  </section>
</template>
