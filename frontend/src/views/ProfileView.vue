<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import AppLoading from "../components/AppLoading.vue";
import AppAlert from "../components/AppAlert.vue";
import PageHeader from "../components/PageHeader.vue";
import { api } from "../api";
import { alertDialog } from "../dialog";
import { useAuthStore } from "../stores/auth";

const auth = useAuthStore();
const isPatient = ref(false);
// Profesional (bukan pasien/admin) dapat menerima notifikasi WhatsApp.
const isProfessional = ref(false);
// Nomor dosen juga dipakai mahasiswa untuk terhubung sebagai dosen pendamping (/dosen).
const isLecturer = ref(false);
const loading = ref(true);
const loadError = ref<string | null>(null);

const form = reactive({ fullName: "", studentId: "", university: "", faculty: "", studyProgram: "", sex: "" as "" | "male" | "female", phone: "", parentWhatsapp: "", whatsapp: "" });
const saving = ref(false);

const passwords = reactive({ currentPassword: "", newPassword: "", confirm: "" });
const changing = ref(false);

onMounted(async () => {
  await auth.restore();
  if (!auth.token) {
    loadError.value = "Sesi tidak ditemukan. Silakan masuk kembali.";
    loading.value = false;
    return;
  }
  try {
    const result = await api.profile(auth.token);
    isPatient.value = result.user.role === "patient";
    isProfessional.value = !isPatient.value && result.user.role !== "admin";
    isLecturer.value = result.user.role === "lecturer";
    Object.assign(form, {
      fullName: result.user.fullName,
      whatsapp: result.user.whatsapp ?? "",
      studentId: result.profile?.studentId ?? "",
      university: result.profile?.university ?? "",
      faculty: result.profile?.faculty ?? "",
      studyProgram: result.profile?.studyProgram ?? "",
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
  try {
    const payload = isPatient.value
      ? {
          fullName: form.fullName,
          studentId: form.studentId,
          university: form.university,
          faculty: form.faculty,
          studyProgram: form.studyProgram,
          sex: form.sex || null,
          phone: form.phone,
          parentWhatsapp: form.parentWhatsapp
        }
      : isProfessional.value
        ? { fullName: form.fullName, whatsapp: form.whatsapp }
        : { fullName: form.fullName };
    const result = await api.updateProfile(auth.token, payload);
    if (auth.user) auth.user.fullName = result.user.fullName;
    // Tampilkan nomor yang sudah dinormalisasi server (628…).
    form.whatsapp = result.user.whatsapp ?? "";
    alertDialog("success", "Profil tersimpan.");
  } catch (caught) {
    alertDialog("error", caught instanceof Error ? caught.message : "Profil gagal disimpan.");
  } finally {
    saving.value = false;
  }
}

async function changePassword() {
  if (!auth.token) return;
  if (passwords.newPassword !== passwords.confirm) {
    alertDialog("error", "Konfirmasi password tidak sama. Ketik ulang password baru.");
    return;
  }
  changing.value = true;
  try {
    await api.changePassword(auth.token, { currentPassword: passwords.currentPassword, newPassword: passwords.newPassword });
    Object.assign(passwords, { currentPassword: "", newPassword: "", confirm: "" });
    alertDialog("success", "Password diganti. Gunakan password baru saat masuk berikutnya.");
  } catch (caught) {
    alertDialog("error", caught instanceof Error ? caught.message : "Password gagal diganti.");
  } finally {
    changing.value = false;
  }
}
</script>

<template>
  <PageHeader title-id="profile-title" title="Profil" />
  <section class="page [&>:first-child]:mt-0" aria-labelledby="profile-title">

    <AppLoading v-if="loading" class="mt-8 text-body-lg">Memuat profil…</AppLoading>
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
          <div class="grid gap-5 sm:grid-cols-2">
            <div class="field">
              <label for="profile-faculty" class="field-label">Fakultas</label>
              <input id="profile-faculty" v-model="form.faculty" class="input" maxlength="160" autocomplete="off" aria-describedby="profile-unit-hint" required />
            </div>
            <div class="field">
              <label for="profile-study-program" class="field-label">Program studi</label>
              <input id="profile-study-program" v-model="form.studyProgram" class="input" maxlength="160" autocomplete="off" aria-describedby="profile-unit-hint" required />
            </div>
          </div>
          <p id="profile-unit-hint" class="field-hint">Wajib sebelum tes. Menentukan dekan dan kaprodi yang menerima notifikasi hasil tesmu; tulis sesuai nama resmi.</p>
          <div class="field">
            <label for="profile-phone" class="field-label">No. handphone</label>
            <input id="profile-phone" v-model="form.phone" class="input" type="tel" maxlength="32" autocomplete="tel" aria-describedby="profile-phone-hint" />
            <p id="profile-phone-hint" class="field-hint">Hanya terlihat olehmu, profesional yang ditugaskan kepadamu, dan admin.</p>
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
              Wajib. Setiap perubahan tahap konsultasi dan status hasil tesmu dikirim otomatis ke nomor ini. Skor tidak dikirim.
            </p>
          </div>
        </template>
        <div v-if="isProfessional" class="field">
          <label for="profile-wa" class="field-label">No. WhatsApp</label>
          <input
            id="profile-wa"
            v-model="form.whatsapp"
            class="input"
            type="tel"
            inputmode="tel"
            maxlength="20"
            placeholder="08xxxxxxxxxx"
            autocomplete="tel"
            aria-describedby="profile-wa-hint"
          />
          <p id="profile-wa-hint" class="field-hint">
            <template v-if="isLecturer">Mahasiswa memasukkan nomor ini setelah tes untuk terhubung dengan Anda sebagai dosen pendamping; jika dikosongkan, mahasiswa tidak dapat terhubung. </template>
            Untuk notifikasi WhatsApp saat Anda mendapat pasien baru dan saat ada pesan chat yang belum dibaca lebih dari 1 jam. Kosongkan untuk berhenti
            menerima.
          </p>
        </div>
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
        <button class="btn-outline" type="submit" :disabled="changing">{{ changing ? "Mengganti…" : "Ganti password" }}</button>
      </form>
    </template>
  </section>
</template>
