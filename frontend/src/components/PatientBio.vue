<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { api } from "../api";
import { useAuthStore } from "../stores/auth";
import type { PatientProfileData } from "../types";

// patientId diisi saat dibuka profesional; tanpa itu, biodata pasien yang sedang masuk.
const props = defineProps<{ patientId: string | null }>();
const auth = useAuthStore();
const patient = ref<({ fullName: string; email: string } & Partial<PatientProfileData>) | null>(null);
const sexLabels = { male: "Laki-laki", female: "Perempuan" };
const rows = computed(() => {
  const p = patient.value;
  if (!p) return [];
  return [
    { label: "Nama", value: p.fullName },
    { label: "Nomor mahasiswa", value: p.studentId ?? "Belum diisi" },
    { label: "Universitas", value: p.university ?? "Belum diisi" },
    { label: "Jenis kelamin", value: p.sex ? sexLabels[p.sex] : "Belum diisi" },
    { label: "Email", value: p.email },
    { label: "No. handphone", value: p.phone ?? "Belum diisi" }
  ];
});

onMounted(async () => {
  if (!auth.token) return;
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
