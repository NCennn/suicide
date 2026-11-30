<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { api } from "../api";
import { useAuthStore } from "../stores/auth";
import type { PatientProfileData } from "../types";

type Bio = { fullName: string; email: string } & Partial<PatientProfileData>;
// patientId diisi saat dibuka profesional; tanpa itu, biodata pasien yang sedang masuk.
// patient: biodata yang sudah tersedia (laporan untuk WhatsApp orang tua dan pimpinan kampus), jadi tidak dimuat ulang.
const props = defineProps<{ patientId: string | null; patient?: Bio | null }>();
const auth = useAuthStore();
const patient = ref<Bio | null>(props.patient ?? null);
const sexLabels = { male: "Laki-laki", female: "Perempuan" };
const rows = computed(() => {
  const p = patient.value;
  if (!p) return [];
  return [
    { label: "Nama", value: p.fullName },
    { label: "Usia", value: p.age != null ? `${p.age} tahun` : "Belum diisi" },
    { label: "Aktivitas", value: p.activity ?? "Belum diisi" },
    { label: "Jenis kelamin", value: p.sex ? sexLabels[p.sex] : "Belum diisi" },
    { label: "Email", value: p.email },
    { label: "No. handphone", value: p.phone ?? "Belum diisi" }
  ];
});

onMounted(async () => {
  if (props.patient || !auth.token) return;
  try {
    // shortcut: patientRecord memuat seluruh rekam pasien hanya untuk biodata; buat endpoint biodata sendiri bila terasa lambat.
    if (props.patientId) patient.value = (await api.patientRecord(auth.token, props.patientId)).patient;
    else {
      const { user, profile } = await api.profile(auth.token);
      patient.value = { ...user, ...profile };
    }
  } catch {
    // Biodata hanya pelengkap; laporan tetap tampil bila gagal dimuat.
  }
});
</script>

<template>
  <section v-if="patient" class="break-inside-avoid" aria-labelledby="bio-title">
    <h2 id="bio-title" class="report-heading">Identitas pasien</h2>
    <!-- Satu kolom: nama, email, dan universitas sering panjang. -->
    <dl>
      <div v-for="row in rows" :key="row.label" class="report-row">
        <dt class="text-label-md text-neutral-600">{{ row.label }}</dt>
        <dd class="break-words text-body-md text-neutral-950">{{ row.value }}</dd>
      </div>
    </dl>
  </section>
</template>
