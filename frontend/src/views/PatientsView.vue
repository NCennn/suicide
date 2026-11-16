<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { RiArrowRightSLine, RiSearchLine, RiUserHeartLine } from "@remixicon/vue";
import AppLoading from "../components/AppLoading.vue";
import AppAlert from "../components/AppAlert.vue";
import PageHeader from "../components/PageHeader.vue";
import StatusBadge from "../components/StatusBadge.vue";
import { api } from "../api";
import { formatDate } from "../format";
import { useAuthStore } from "../stores/auth";
import type { CarePatientSummary } from "../types";

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();
const patients = ref<CarePatientSummary[]>([]);
const loading = ref(true);
const error = ref<string | null>(null);
const search = ref("");
// Admin melihat semua pasien (hanya baca); profesional hanya pasien yang ditugaskan.
const isAdmin = computed(() => auth.user?.role === "admin");
// Penugasan dari notifikasi yang belum dibaca; badge "Baru" bertahan selama halaman ini terbuka.
const newAssignments = ref(new Set<string>());

const tabs = [
  { key: "proses", label: "Dalam proses" },
  { key: "selesai", label: "Selesai" }
] as const;
// Tab disimpan di URL agar muat ulang dan tombol back browser membuka tab yang sama.
const tab = computed(() => (route.query.tab === "selesai" ? "selesai" : "proses"));
const isDone = (item: CarePatientSummary) => item.consultationStatus === "completed";
const inTab = (key: (typeof tabs)[number]["key"]) => patients.value.filter((item) => isDone(item) === (key === "selesai"));

const filtered = computed(() => {
  const term = search.value.trim().toLocaleLowerCase("id-ID");
  if (!term) return inTab(tab.value);
  return inTab(tab.value).filter(({ patient }) =>
    [patient.fullName, patient.studentId ?? "", patient.university ?? ""].some((value) => value.toLocaleLowerCase("id-ID").includes(term))
  );
});

onMounted(async () => {
  if (!auth.token) return;
  try {
    const [{ patients: list }, { notifications }] = await Promise.all([
      api.carePatients(auth.token),
      api.notifications(auth.token).catch(() => ({ notifications: [] }))
    ]);
    patients.value = list;
    newAssignments.value = new Set(notifications.filter((item) => item.type === "assignment.created" && !item.readAt).map((item) => String(item.payload?.assignmentId)));
    if (newAssignments.value.size) api.markNotificationsRead(auth.token).catch(() => undefined);
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Daftar pasien tidak dapat dimuat.";
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <PageHeader title-id="patients-title" :title="isAdmin ? 'Semua pasien' : 'Pasien saya'" />
  <section class="page [&>:first-child]:mt-0" aria-labelledby="patients-title">

    <AppLoading v-if="loading" class="mt-8 text-body-lg">Memuat pasien…</AppLoading>
    <AppAlert v-else-if="error" class="mt-8" tone="danger">{{ error }}</AppAlert>
    <div v-else-if="patients.length === 0" class="mt-8 flex flex-col items-center gap-2 rounded-surface border border-dashed border-neutral-200 p-10 text-center">
      <RiUserHeartLine class="h-8 w-8 text-neutral-400" aria-hidden="true" />
      <p class="text-body-lg text-neutral-600">{{ isAdmin ? "Belum ada pasien terdaftar." : "Belum ada pasien yang ditugaskan kepadamu. Hubungi admin untuk penugasan." }}</p>
    </div>

    <template v-else>
      <div class="mt-8 inline-grid grid-cols-2 gap-1 rounded-control bg-neutral-light p-1" role="tablist" aria-label="Status pasien">
        <button
          v-for="item in tabs"
          :id="`tab-${item.key}`"
          :key="item.key"
          type="button"
          role="tab"
          :aria-selected="tab === item.key"
          aria-controls="panel-patients"
          class="min-h-10 rounded-control px-4 text-label-md transition-colors"
          :class="tab === item.key ? 'bg-white text-primary-800 shadow-sm' : 'text-neutral-600 hover:text-neutral-950'"
          @click="router.replace({ query: { tab: item.key } })"
        >
          {{ item.label }} ({{ inTab(item.key).length }})
        </button>
      </div>
      <div class="relative mt-4 max-w-sm">
        <label for="patient-search" class="sr-only">Cari pasien</label>
        <RiSearchLine class="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
        <input id="patient-search" v-model="search" class="input pl-10" type="search" placeholder="Cari nama, NIM, atau universitas" />
      </div>
      <ul id="panel-patients" class="card mt-4 divide-y divide-neutral-100 overflow-hidden" role="tabpanel" :aria-labelledby="`tab-${tab}`">
        <li v-for="item in filtered" :key="item.patient.id">
          <RouterLink :to="`/pasien/${item.patient.id}`" class="group flex items-center gap-4 p-5 transition-colors hover:bg-primary-light focus-visible:-outline-offset-2">
            <span class="min-w-0 flex-1">
              <span class="flex flex-wrap items-center gap-2 text-title-md text-neutral-950">
                {{ item.patient.fullName }}
                <span v-if="newAssignments.has(String(item.assignmentId))" class="badge bg-primary-light text-primary-900">Baru</span>
                <StatusBadge v-if="isDone(item)" tone="success">Selesai</StatusBadge>
              </span>
              <span class="block text-body-md text-neutral-600">
                {{ [item.patient.studentId, item.patient.university].filter(Boolean).join(", ") || "Data mahasiswa belum diisi" }}
              </span>
              <span class="mt-1 block text-body-sm text-neutral-500">
                {{ item.reportCount ? `${item.reportCount} hasil, terakhir ${formatDate(item.lastReportAt)}` : "Belum mengikuti tes" }}
              </span>
            </span>
            <RiArrowRightSLine class="h-5 w-5 shrink-0 text-neutral-400 group-hover:text-primary-dark" aria-hidden="true" />
          </RouterLink>
        </li>
        <li v-if="filtered.length === 0" class="p-6 text-center text-body-md text-neutral-600">
          {{ search.trim() ? "Tidak ada pasien yang cocok dengan pencarian." : tab === "selesai" ? "Belum ada pasien yang selesai." : "Tidak ada pasien yang masih dalam proses." }}
        </li>
      </ul>
    </template>
  </section>
</template>
