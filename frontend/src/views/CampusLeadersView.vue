<script setup lang="ts">
import { normalizePhoneOnBlur } from "../phone";
import { onMounted, reactive, ref } from "vue";
import { RiDeleteBinLine, RiUserAddLine } from "@remixicon/vue";
import AppLoading from "../components/AppLoading.vue";
import AppAlert from "../components/AppAlert.vue";
import { api } from "../api";
import { alertDialog, confirmDialog } from "../dialog";
import { useAuthStore } from "../stores/auth";
import type { CampusLeaderContact } from "../types";

const auth = useAuthStore();
const contacts = ref<CampusLeaderContact[]>([]);
const loading = ref(true);
const saving = ref(false);
const error = ref<string | null>(null);
const form = reactive({ name: "", level: "rector" as CampusLeaderContact["level"], faculty: "", studyProgram: "", whatsapp: "" });
const levelNames: Record<CampusLeaderContact["level"], string> = { rector: "Rektorat", dean: "Dekan", head_of_program: "Kaprodi" };

async function load() {
  if (!auth.token) return;
  error.value = null;
  try {
    contacts.value = (await api.campusLeaders(auth.token)).contacts;
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Daftar pimpinan kampus tidak dapat dimuat.";
  } finally {
    loading.value = false;
  }
}

async function create() {
  if (!auth.token) return;
  saving.value = true;
  try {
    const { contact } = await api.createCampusLeader(auth.token, {
      name: form.name,
      level: form.level,
      faculty: form.level === "rector" ? null : form.faculty,
      studyProgram: form.level === "head_of_program" ? form.studyProgram : null,
      whatsapp: form.whatsapp
    });
    alertDialog("success", `${contact.name} ditambahkan sebagai penerima notifikasi hasil tes.`);
    Object.assign(form, { name: "", faculty: "", studyProgram: "", whatsapp: "" });
    await load();
  } catch (caught) {
    alertDialog("error", caught instanceof Error ? caught.message : "Kontak gagal disimpan.");
  } finally {
    saving.value = false;
  }
}

async function remove(contact: CampusLeaderContact) {
  if (!auth.token || !(await confirmDialog(`Hapus ${contact.name}?`, "Kontak ini tidak lagi menerima notifikasi hasil tes.", "Hapus"))) return;
  try {
    await api.deleteCampusLeader(auth.token, contact.id);
    await load();
  } catch (caught) {
    alertDialog("error", caught instanceof Error ? caught.message : "Kontak gagal dihapus.");
  }
}

onMounted(load);
</script>

<template>
  <section class="page [&>h1+*]:mt-0" aria-labelledby="leaders-title">
    <h1 id="leaders-title" class="sr-only">Pimpinan kampus</h1>

    <AppAlert v-if="error" class="mt-6" tone="danger">{{ error }}</AppAlert>

    <form class="card mt-8 space-y-5 p-6" aria-labelledby="create-leader-title" @submit.prevent="create">
      <div>
        <h2 id="create-leader-title" class="section-title">Tambah pimpinan kampus</h2>
        <p class="mt-1 text-body-md text-neutral-600">
          Menerima WhatsApp setara orang tua/wali: hasil tes, perubahan tahap konsultasi, dan perubahan status risiko (tanpa rekaman dan transkrip). Rektorat menerima
          semua mahasiswa, dekan sesuai fakultas, kaprodi sesuai fakultas dan prodi. Tulis fakultas/prodi sama persis dengan yang diisi mahasiswa.
        </p>
      </div>
      <div class="grid gap-5 sm:grid-cols-2">
        <div class="field">
          <label for="leader-name" class="field-label">Nama</label>
          <input id="leader-name" v-model="form.name" class="input" maxlength="120" autocomplete="off" required />
        </div>
        <div class="field">
          <label for="leader-level" class="field-label">Jabatan</label>
          <select id="leader-level" v-model="form.level" class="input">
            <option v-for="(label, key) in levelNames" :key="key" :value="key">{{ label }}</option>
          </select>
        </div>
        <div v-if="form.level !== 'rector'" class="field">
          <label for="leader-faculty" class="field-label">Fakultas</label>
          <input id="leader-faculty" v-model="form.faculty" class="input" maxlength="160" autocomplete="off" required />
        </div>
        <div v-if="form.level === 'head_of_program'" class="field">
          <label for="leader-program" class="field-label">Program studi</label>
          <input id="leader-program" v-model="form.studyProgram" class="input" maxlength="160" autocomplete="off" required />
        </div>
        <div class="field">
          <label for="leader-wa" class="field-label">No. WhatsApp</label>
          <input id="leader-wa" v-model="form.whatsapp" class="input" type="tel" @blur="normalizePhoneOnBlur" inputmode="tel" maxlength="20" placeholder="08xxxxxxxxxx" required />
        </div>
      </div>
      <button class="btn-primary" type="submit" :disabled="saving"><RiUserAddLine aria-hidden="true" />{{ saving ? "Menyimpan…" : "Tambah kontak" }}</button>
    </form>

    <section class="mt-10" aria-labelledby="leader-list-title">
      <h2 id="leader-list-title" class="section-title">Penerima notifikasi</h2>
      <AppLoading v-if="loading" class="mt-4 text-body-lg">Memuat…</AppLoading>
      <p v-else-if="contacts.length === 0" class="mt-4 text-body-lg text-neutral-600">Belum ada pimpinan kampus. Hasil tes hanya dikirim ke orang tua/wali.</p>
      <div v-else class="card mt-4 overflow-x-auto">
        <table class="w-full min-w-[40rem] text-left text-body-md">
          <thead class="border-b border-neutral-100 text-label-md text-neutral-600">
            <tr>
              <th scope="col" class="px-5 py-3">Nama</th>
              <th scope="col" class="px-5 py-3">Jabatan</th>
              <th scope="col" class="px-5 py-3">Fakultas / prodi</th>
              <th scope="col" class="px-5 py-3">WhatsApp</th>
              <th scope="col" class="px-5 py-3"><span class="sr-only">Aksi</span></th>
            </tr>
          </thead>
          <tbody class="divide-y divide-neutral-100 text-neutral-800">
            <tr v-for="contact in contacts" :key="contact.id">
              <td class="px-5 py-3 text-label-md text-neutral-950">{{ contact.name }}</td>
              <td class="px-5 py-3">{{ levelNames[contact.level] }}</td>
              <td class="px-5 py-3">{{ [contact.faculty, contact.studyProgram].filter(Boolean).join(" / ") || "Semua mahasiswa" }}</td>
              <td class="px-5 py-3">{{ contact.whatsapp }}</td>
              <td class="px-5 py-3 text-right">
                <button class="icon-btn" type="button" :aria-label="`Hapus ${contact.name}`" @click="remove(contact)"><RiDeleteBinLine aria-hidden="true" /></button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </section>
</template>
