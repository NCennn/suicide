<script setup lang="ts">
import { onMounted, ref } from "vue";
import { api } from "../api";
import { useAuthStore } from "../stores/auth";
import type { PatientProfileData } from "../types";

// patientId diisi saat dibuka profesional; tanpa itu, biodata pasien yang sedang masuk.
const props = defineProps<{ patientId: string | null }>();
const auth = useAuthStore();
const patient = ref<({ fullName: string; email: string } & Partial<PatientProfileData>) | null>(null);
const sexLabels = { male: "Laki-laki", female: "Perempuan" };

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
  <section v-if="patient" class="card break-inside-avoid p-5 sm:p-6" aria-labelledby="bio-title">
    <h2 id="bio-title" class="text-title-lg text-neutral-950">Biodata pasien</h2>
    <dl class="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-3">
      <div><dt class="text-label-md text-neutral-500">Nama</dt><dd class="text-body-lg text-neutral-950">{{ patient.fullName }}</dd></div>
      <div><dt class="text-label-md text-neutral-500">Email</dt><dd class="break-all text-body-lg text-neutral-950">{{ patient.email }}</dd></div>
      <div><dt class="text-label-md text-neutral-500">Nomor mahasiswa</dt><dd class="text-body-lg text-neutral-950">{{ patient.studentId ?? "Belum diisi" }}</dd></div>
      <div><dt class="text-label-md text-neutral-500">Universitas</dt><dd class="text-body-lg text-neutral-950">{{ patient.university ?? "Belum diisi" }}</dd></div>
      <div><dt class="text-label-md text-neutral-500">Jenis kelamin</dt><dd class="text-body-lg text-neutral-950">{{ patient.sex ? sexLabels[patient.sex] : "Belum diisi" }}</dd></div>
      <div><dt class="text-label-md text-neutral-500">No. handphone</dt><dd class="text-body-lg text-neutral-950">{{ patient.phone ?? "Belum diisi" }}</dd></div>
    </dl>
  </section>
</template>
