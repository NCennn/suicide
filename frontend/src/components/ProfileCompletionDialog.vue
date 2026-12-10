<script setup lang="ts">
import { normalizePhoneOnBlur } from "../phone";
import { reactive, ref, watch } from "vue";
import { RiCheckLine, RiCloseLine } from "@remixicon/vue";
import AppAlert from "./AppAlert.vue";
import { api } from "../api";
import { useAuthStore } from "../stores/auth";
import type { PatientProfileData } from "../types";

// Semua isian Profil; usia, fase pengobatan, dan nomor orang tua/wali wajib sebelum tes (server memeriksanya lagi saat tes dimulai).
// <dialog> modal menangani fokus, Esc, dan latar; galat simpan tampil di dalam modal karena dialog SweetAlert berada di bawah <dialog> modal.
const props = defineProps<{ profile: PatientProfileData | null }>();
const emit = defineEmits<{ saved: [profile: PatientProfileData] }>();
const auth = useAuthStore();
const dialog = ref<HTMLDialogElement | null>(null);
const form = reactive({
  fullName: "",
  studentId: "",
  sex: "" as "" | "male" | "female",
  age: "" as number | string,
  activity: "",
  phone: "",
  parentWhatsapp: ""
});
type Key = keyof typeof form;
const saving = ref(false);
const error = ref<string | null>(null);

// Urutan dan kata-kata sama dengan halaman Profil; half = sebaris berdua mulai sm.
const fields: Array<{ key: Key; label: string; hint?: string; half?: boolean; options?: Array<{ value: string; label: string }>; attrs: Record<string, string | number | boolean> }> = [
  { key: "fullName", label: "Nama lengkap", attrs: { autocomplete: "name", maxlength: 120, required: true } },
  { key: "age", label: "Usia", half: true, attrs: { type: "number", min: 10, max: 18, placeholder: "Contoh: 15", required: true } },
  {
    key: "sex",
    label: "Jenis kelamin",
    half: true,
    options: [
      { value: "", label: "Tidak diisi" },
      { value: "male", label: "Laki-laki" },
      { value: "female", label: "Perempuan" }
    ],
    attrs: {}
  },
  {
    key: "activity",
    label: "Fase pengobatan saat ini",
    options: [
      { value: "", label: "Pilih fase pengobatan" },
      { value: "Baru didiagnosis", label: "Baru didiagnosis" },
      { value: "Kemoterapi", label: "Kemoterapi" },
      { value: "Radioterapi", label: "Radioterapi" },
      { value: "Pascaoperasi", label: "Pascaoperasi" },
      { value: "Pemeliharaan", label: "Pemeliharaan" },
      { value: "Relaps", label: "Relaps" },
      { value: "Paliatif", label: "Paliatif" },
      { value: "Remisi", label: "Remisi" }
    ],
    attrs: { required: true }
  },
  { key: "phone", label: "No. handphone", attrs: { type: "tel", inputmode: "tel", maxlength: 32, autocomplete: "tel" } },
  {
    key: "parentWhatsapp",
    label: "No. WhatsApp orang tua/wali",
    hint: "Orang tua/walimu akan diminta menyetujui lewat nomor ini sebelum kamu mulai. Mereka diberi tahu bila kamu butuh dukungan, tanpa skor dan tanpa isi jawabanmu.",
    attrs: {
      type: "tel",
      inputmode: "tel",
      maxlength: 20,
      placeholder: "08xxxxxxxxxx",
      autocomplete: "off",
      pattern: "\\+?[0-9][0-9 \\(\\)\\-]{8,19}",
      title: "Contoh: 0812-3456-7890 atau +62 812-3456-7890",
      required: true
    }
  }
];
const filled = (key: Key) => String(form[key]).trim() !== "";

// Isian yang sudah ada menjadi nilai awal; yang sudah diketik tetap ada bila modal ditutup lalu dibuka lagi.
watch(
  () => props.profile,
  (profile) =>
    Object.assign(form, {
      fullName: auth.user?.fullName ?? "",
      studentId: profile?.studentId ?? "",
      sex: profile?.sex ?? "",
      age: profile?.age ?? "",
      activity: profile?.activity ?? "",
      phone: profile?.phone ?? "",
      parentWhatsapp: profile?.parentWhatsapp ?? ""
    }),
  { immediate: true }
);

async function save() {
  if (!auth.token) return;
  saving.value = true;
  error.value = null;
  try {
    const { user, profile } = await api.updateProfile(auth.token, { ...form, sex: form.sex || null, age: form.age === "" ? null : Number(form.age) });
    if (auth.user) auth.user.fullName = user.fullName;
    dialog.value?.close();
    if (profile) emit("saved", profile);
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Profil gagal disimpan. Coba lagi.";
  } finally {
    saving.value = false;
  }
}

// Ketuk latar di luar isi modal menutupnya, sama dengan sheet di halaman pasien.
function closeOnBackdrop(event: MouseEvent) {
  if (event.target === dialog.value) dialog.value?.close();
}

defineExpose({ open: () => dialog.value?.showModal() });
</script>

<template>
  <!-- Ponsel: sheet dari bawah selebar layar; mulai sm (tablet): kartu di tengah layar. -->
  <dialog
    ref="dialog"
    class="mb-0 max-h-[90dvh] w-full max-w-none overflow-y-auto rounded-t-surface bg-white p-0 shadow-lg backdrop:bg-neutral-950/40 sm:mb-auto sm:max-w-xl sm:rounded-surface"
    aria-labelledby="profile-dialog-title"
    aria-describedby="profile-dialog-desc"
    @click="closeOnBackdrop"
  >
    <form class="space-y-5 px-5 pt-5 sm:px-6 sm:pt-6" @submit.prevent="save">
      <div class="flex items-start justify-between gap-3">
        <div>
          <!-- Fokus awal di judul, bukan tombol tutup: pembaca layar mulai dari sini dan tombol tutup tidak tersorot. -->
          <h2 id="profile-dialog-title" tabindex="-1" autofocus class="text-title-lg text-neutral-950 focus:outline-none">Lengkapi profil sebelum tes</h2>
          <p id="profile-dialog-desc" class="mt-1 text-body-md text-neutral-600">
            Lengkami profilmu sebelum memulai test!
          </p>
        </div>
        <button class="icon-btn -mr-2 -mt-2 shrink-0" type="button" aria-label="Tutup" @click="dialog?.close()"><RiCloseLine aria-hidden="true" /></button>
      </div>

      <div class="grid gap-5 sm:grid-cols-2">
        <div v-for="field in fields" :key="field.key" class="field" :class="{ 'sm:col-span-2': !field.half }">
          <label :for="`profile-dialog-${field.key}`" class="field-label">
            {{ field.label }}<span v-if="!field.attrs.required" class="text-neutral-500"> (opsional)</span>
          </label>
          <!-- Terisi: garis dan latar hijau muda plus centang, jadi tidak hanya dibedakan warna. -->
          <div class="relative">
            <select
              v-if="field.options"
              :id="`profile-dialog-${field.key}`"
              v-model="form[field.key]"
              class="input pr-11"
              :class="{ '!border-success/60 bg-successLight/40': filled(field.key) }"
            >
              <option v-for="option in field.options" :key="option.value" :value="option.value">{{ option.label }}</option>
            </select>
            <input
              v-else
              @blur="normalizePhoneOnBlur"
              :id="`profile-dialog-${field.key}`"
              v-model="form[field.key]"
              class="input pr-11"
              :class="{ '!border-success/60 bg-successLight/40': filled(field.key) }"
              v-bind="field.attrs"
              :aria-describedby="field.hint ? `profile-dialog-${field.key}-hint` : undefined"
            />
            <RiCheckLine
              v-if="filled(field.key)"
              class="pointer-events-none absolute top-1/2 h-5 w-5 -translate-y-1/2 text-success"
              :class="field.options ? 'right-9' : 'right-3.5'"
              aria-hidden="true"
            />
          </div>
          <p v-if="field.hint" :id="`profile-dialog-${field.key}-hint`" class="field-hint">{{ field.hint }}</p>
        </div>
      </div>

      <AppAlert v-if="error" tone="danger">{{ error }}</AppAlert>
      <!-- Tombol menempel di bawah modal saat isian digulir (isian panjang); ponsel: selebar sheet, simpan di atas; mulai sm sebaris di kanan. -->
      <div
        class="sticky bottom-0 -mx-5 flex flex-col-reverse gap-3 border-t border-neutral-100 bg-white px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 sm:-mx-6 sm:flex-row sm:justify-end sm:px-6 sm:pb-6"
      >
        <button class="btn-ghost" type="button" @click="dialog?.close()">Nanti saja</button>
        <button class="btn-primary" type="submit" :disabled="saving">{{ saving ? "Menyimpan…" : "Simpan profil" }}</button>
      </div>
    </form>
  </dialog>
</template>
