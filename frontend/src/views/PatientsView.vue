<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { RouterLink } from "vue-router";
import { RiArrowRightSLine, RiSearchLine, RiUserHeartLine } from "@remixicon/vue";
import AppAlert from "../components/AppAlert.vue";
import { api } from "../api";
import { formatDate } from "../format";
import { useAuthStore } from "../stores/auth";
import type { CarePatientSummary } from "../types";

const auth = useAuthStore();
const patients = ref<CarePatientSummary[]>([]);
const loading = ref(true);
const error = ref<string | null>(null);
const search = ref("");

const filtered = computed(() => {
  const term = search.value.trim().toLocaleLowerCase("id-ID");
  if (!term) return patients.value;
  return patients.value.filter(({ patient }) =>
    [patient.fullName, patient.studentId ?? "", patient.university ?? ""].some((value) => value.toLocaleLowerCase("id-ID").includes(term))
  );
});

onMounted(async () => {
  if (!auth.token) return;
  try {
    patients.value = (await api.carePatients(auth.token)).patients;
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Daftar pasien tidak dapat dimuat.";
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <section class="page max-w-4xl" aria-labelledby="patients-title">
    <h1 id="patients-title" class="page-title">Pasien saya</h1>
    <p class="page-lead">Pasien yang ditugaskan kepadamu oleh admin. Kamu hanya dapat melihat hasil dan catatan pasien di daftar ini.</p>

    <p v-if="loading" class="mt-8 text-body-lg text-neutral-500" role="status">Memuat pasien…</p>
    <AppAlert v-else-if="error" class="mt-8" tone="danger">{{ error }}</AppAlert>
    <div v-else-if="patients.length === 0" class="mt-8 flex flex-col items-center gap-2 rounded-surface border border-dashed border-neutral-200 p-10 text-center">
      <RiUserHeartLine class="h-8 w-8 text-neutral-400" aria-hidden="true" />
      <p class="text-body-lg text-neutral-600">Belum ada pasien yang ditugaskan kepadamu. Hubungi admin untuk penugasan.</p>
    </div>

    <template v-else>
      <div class="relative mt-8 max-w-sm">
        <label for="patient-search" class="sr-only">Cari pasien</label>
        <RiSearchLine class="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
        <input id="patient-search" v-model="search" class="input pl-10" type="search" placeholder="Cari nama, NIM, atau universitas" />
      </div>
      <ul class="card mt-4 divide-y divide-neutral-100 overflow-hidden">
        <li v-for="item in filtered" :key="item.assignmentId">
          <RouterLink :to="`/pasien/${item.patient.id}`" class="group flex items-center gap-4 p-5 transition-colors hover:bg-primary-light focus-visible:-outline-offset-2">
            <span class="min-w-0 flex-1">
              <span class="block text-title-md text-neutral-950">{{ item.patient.fullName }}</span>
              <span class="block text-body-md text-neutral-600">
                {{ [item.patient.studentId, item.patient.university].filter(Boolean).join(", ") || "Data mahasiswa belum diisi" }}
              </span>
              <span class="mt-1 block text-body-sm text-neutral-500">
                {{ item.reportCount ? `${item.reportCount} hasil, terakhir ${formatDate(item.lastReportAt)}` : "Belum mengisi kuesioner" }}
              </span>
            </span>
            <RiArrowRightSLine class="h-5 w-5 shrink-0 text-neutral-400 group-hover:text-primary" aria-hidden="true" />
          </RouterLink>
        </li>
        <li v-if="filtered.length === 0" class="p-6 text-center text-body-md text-neutral-600">Tidak ada pasien yang cocok dengan pencarian.</li>
      </ul>
    </template>
  </section>
</template>
