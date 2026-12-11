<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { RouterLink } from "vue-router";
import {
  RiArrowRightSLine,
  RiBarChartBoxLine,
  RiChat3Line,
  RiEdit2Line,
  RiFileList3Line,
  RiPlayCircleLine,
  RiUserHeartLine,
  RiUserSettingsLine,
  RiUserStarLine
} from "@remixicon/vue";
import AppLoading from "../components/AppLoading.vue";
import AppAlert from "../components/AppAlert.vue";
import TutorialVideoDialog from "../components/TutorialVideoDialog.vue";
import { api } from "../api";
import { formatDate } from "../format";
import type { CarePatientSummary } from "../types";
import { reportTemplates } from "../videoReportTemplates";
import { useAuthStore } from "../stores/auth";
import { dashboardTitle } from "../roleLabels";

const auth = useAuthStore();

const title = computed(() => dashboardTitle(auth.user?.role));
const role = computed(() => auth.user?.role ?? "");

const isProfessional = computed(() => ["psychologist", "external_psychologist", "psychiatrist", "psychiatric_nurse"].includes(role.value));
const canViewCarePatients = computed(() => isProfessional.value);

// Video panduan terbuka otomatis sampai pertama kali ditutup; setelah itu lewat menu "Video panduan".
const showTutorial = ref(auth.user?.tutorialSeen === false && role.value !== "parent");

function closeTutorial() {
  showTutorial.value = false;
  if (!auth.token || !auth.user || auth.user.tutorialSeen) return;
  auth.user.tutorialSeen = true;
  // Gagal simpan hanya membuat video terbuka lagi di login berikutnya.
  api.markTutorialSeen(auth.token).catch(() => undefined);
}

const actions = computed(() =>
  [
    { to: "/tes", icon: RiFileList3Line, title: "Mulai tes", body: "Rekaman video sambil menjawab pertanyaan, minimal 5 menit dalam satu sesi.", visible: role.value === "patient" },
    { to: "/hasil", icon: RiBarChartBoxLine, title: "Hasil skrining", body: "Lihat riwayat dan perkembangan hasilmu.", visible: role.value === "patient" },
    { to: "/pasien", icon: RiUserHeartLine, title: "Remaja saya", body: "Lihat hasil remaja yang ditugaskan dan catat pendampingan.", visible: canViewCarePatients.value },
    { to: "/hasil-tes", icon: RiBarChartBoxLine, title: "Hasil tes", body: "Lihat semua hasil tes pengguna.", visible: role.value === "admin" },
    { to: "/pengguna", icon: RiUserStarLine, title: "Pengguna", body: "Buat akun, lihat dan ganti password pengguna, serta kelola daftar pengguna.", visible: role.value === "admin" },
    { to: role.value === "patient" ? "/pilih-pendamping" : "/chat", icon: RiChat3Line, title: "Chat", body: role.value === "patient" ? "Pilih pendamping dan mulai konsultasi lewat chat." : "Balas pesan dari pasien.", visible: role.value !== "admin" },
    { to: "/kelola-artikel", icon: RiEdit2Line, title: "Kelola artikel edukasi", body: "Tulis, perbarui, dan terbitkan artikel.", visible: role.value !== "patient" && role.value !== "parent" },
    { to: "/profil", icon: RiUserSettingsLine, title: "Profil", body: auth.user?.role === "parent" ? "Perbarui data diri dan lihat nomor WhatsApp terdaftar." : "Perbarui data diri dan ganti password.", visible: true }
  ].filter((action) => action.visible)
);

// Ringkasan per peran; pasien tidak punya ringkasan karena halaman Hasil sudah memuatnya.
const stats = ref<Array<{ label: string; value: number }>>([]);
const recent = ref<CarePatientSummary[]>([]);
// Pasien dari notifikasi penugasan yang belum dibaca; ditandai dibaca saat halaman Pasien saya dibuka.
const newPatients = ref<CarePatientSummary[]>([]);
const overviewError = ref<string | null>(null);
const loading = ref(false);
const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

onMounted(async () => {
  const token = auth.token;
  if (!token || role.value === "patient") return;
  if (role.value !== "admin" && !canViewCarePatients.value) return;
  loading.value = true;
  try {
    if (role.value === "admin") {
      const [{ users }, testResultData] = await Promise.all([
        api.adminUsers(token),
        api.adminTestResults(token).catch(() => ({ results: [] }))
      ]);
      const active = users.filter((user) => user.status === "active");
      const patients = active.filter((user) => user.role === "patient");
      stats.value = [
        { label: "Pasien aktif", value: patients.length },
        { label: "Profesional aktif", value: active.filter((user) => ["psychologist", "external_psychologist", "psychiatrist", "psychiatric_nurse"].includes(user.role)).length },
        { label: "Total hasil tes", value: testResultData.results.length }
      ];
    } else {
      const [{ patients }, { notifications }] = await Promise.all([
        api.carePatients(token),
        api.notifications(token).catch(() => ({ notifications: [] }))
      ]);
      const unread = new Set(notifications.filter((item) => item.type === "assignment.created" && !item.readAt).map((item) => String(item.payload?.assignmentId)));
      newPatients.value = patients.filter((item) => unread.has(String(item.assignmentId)));
      stats.value = [
        { label: "Pasien ditugaskan", value: patients.length },
        { label: "Mengikuti tes 7 hari terakhir", value: patients.filter((item) => item.lastReportAt && new Date(item.lastReportAt).valueOf() >= weekAgo).length },
        { label: "Belum pernah mengisi", value: patients.filter((item) => !item.reportCount).length }
      ];
      recent.value = patients
        .filter((item) => item.lastReportAt)
        .sort((a, b) => new Date(b.lastReportAt!).valueOf() - new Date(a.lastReportAt!).valueOf())
        .slice(0, 5);
    }
  } catch (caught) {
    overviewError.value = caught instanceof Error ? caught.message : "Ringkasan tidak dapat dimuat.";
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div class="relative isolate min-h-[calc(100dvh-4rem)] overflow-hidden">
    <picture class="pointer-events-none absolute inset-0 -z-20" aria-hidden="true">
      <source media="(min-width: 1024px)" srcset="/dashboard-illustration-1.webp" />
      <source media="(min-width: 768px)" srcset="/dashboard-illustration-2.webp" />
      <img src="/dashboard-illustration-3.webp" alt="" class="h-full w-full object-cover object-center" />
    </picture>
    <section class="page" aria-labelledby="dashboard-title">
    <h1 id="dashboard-title" class="page-title">{{ title }}</h1>
    <p v-if="auth.user" class="page-lead">Halo, {{ auth.user.fullName }}.</p>

    <AppLoading v-if="loading" class="mt-8 text-body-lg">Memuat ringkasan…</AppLoading>
    <AppAlert v-if="overviewError" class="mt-8" tone="danger">{{ overviewError }}</AppAlert>
    <AppAlert v-if="newPatients.length" class="mt-8" tone="info" :title="`${newPatients.length} pasien baru ditugaskan kepadamu`">
      <p>{{ newPatients.map((item) => item.patient.fullName).join(", ") }}.</p>
      <RouterLink to="/pasien" class="text-link mt-1">Lihat pasien</RouterLink>
    </AppAlert>
    <dl v-if="stats.length" class="mt-8 grid gap-4 sm:grid-cols-2" :class="stats.length === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'">
      <div v-for="stat in stats" :key="stat.label" class="card p-5">
        <dt class="text-body-md text-neutral-600">{{ stat.label }}</dt>
        <dd class="mt-1 text-headline-lg text-neutral-950">{{ stat.value }}</dd>
      </div>
    </dl>

    <section v-if="isProfessional && recent.length" class="mt-10" aria-labelledby="recent-title">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h2 id="recent-title" class="section-title">Hasil terbaru pasien</h2>
        <RouterLink to="/pasien" class="text-link">Semua pasien</RouterLink>
      </div>
      <ul class="card mt-4 divide-y divide-neutral-100 overflow-hidden">
        <li v-for="item in recent" :key="item.patient.id">
          <RouterLink :to="`/pasien/${item.patient.id}`" class="group flex items-center gap-4 p-5 transition-colors hover:bg-primary-light focus-visible:-outline-offset-2">
            <span class="min-w-0 flex-1">
              <span class="flex flex-wrap items-baseline justify-between gap-2">
                <span class="text-title-md text-neutral-950">{{ item.patient.fullName }}</span>
                <span class="text-body-sm text-neutral-500">{{ formatDate(item.lastReportAt) }}</span>
              </span>
              <span class="mt-2 flex flex-wrap gap-2">
                <span v-if="item.depressionStatus" class="badge bg-neutral-light text-neutral-700">
                  {{ reportTemplates[item.depressionStatus]?.label ?? item.depressionStatus }}
                </span>
              </span>
            </span>
            <RiArrowRightSLine class="h-5 w-5 shrink-0 text-neutral-400 group-hover:text-primary-dark" aria-hidden="true" />
          </RouterLink>
        </li>
      </ul>
    </section>

    <h2 v-if="role !== 'patient'" class="section-title mt-10">Menu</h2>
    <ul class="card divide-y divide-neutral-100 overflow-hidden" :class="role === 'patient' ? 'mt-8' : 'mt-4'">
      <li v-for="action in actions" :key="action.to">
        <RouterLink :to="action.to" class="group flex items-center gap-4 p-5 transition-colors hover:bg-primary-light focus-visible:-outline-offset-2">
          <span class="grid h-11 w-11 shrink-0 place-items-center rounded-control bg-primary-light text-primary-dark group-hover:bg-white">
            <component :is="action.icon" class="h-6 w-6" aria-hidden="true" />
          </span>
          <span class="min-w-0 flex-1">
            <span class="block text-title-md text-neutral-950">{{ action.title }}</span>
            <span class="block text-body-md text-neutral-600">{{ action.body }}</span>
          </span>
          <RiArrowRightSLine class="h-5 w-5 shrink-0 text-neutral-400 group-hover:text-primary-dark" aria-hidden="true" />
        </RouterLink>
      </li>
      <li v-if="role !== 'parent'">
        <button
          type="button"
          class="group flex w-full items-center gap-4 p-5 text-left transition-colors hover:bg-primary-light focus-visible:-outline-offset-2"
          @click="showTutorial = true"
        >
          <span class="grid h-11 w-11 shrink-0 place-items-center rounded-control bg-primary-light text-primary-dark group-hover:bg-white">
            <RiPlayCircleLine class="h-6 w-6" aria-hidden="true" />
          </span>
          <span class="min-w-0 flex-1">
            <span class="block text-title-md text-neutral-950">Video panduan</span>
            <span class="block text-body-md text-neutral-600">Tonton lagi cara memakai Lenntera.</span>
          </span>
          <RiArrowRightSLine class="h-5 w-5 shrink-0 text-neutral-400 group-hover:text-primary-dark" aria-hidden="true" />
        </button>
      </li>
    </ul>
    <TutorialVideoDialog v-if="showTutorial" @close="closeTutorial" />
  </section>
  </div>
</template>
