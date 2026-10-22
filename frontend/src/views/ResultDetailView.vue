<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { RouterLink, useRoute } from "vue-router";
import { RiArrowLeftLine, RiChat3Line } from "@remixicon/vue";
import AppAlert from "../components/AppAlert.vue";
import ConsultationStepper from "../components/ConsultationStepper.vue";
import PatientBio from "../components/PatientBio.vue";
import ResultScores from "../components/ResultScores.vue";
import { api } from "../api";
import { formatDateTime } from "../format";
import { useAuthStore } from "../stores/auth";
import type { CategoryBand, QuestionnaireReport } from "../types";

const route = useRoute();
const auth = useAuthStore();
const report = ref<QuestionnaireReport | null>(null);
const bands = ref<Record<string, CategoryBand[]> | null>(null);
const error = ref<string | null>(null);
const justSaved = computed(() => route.query.baru === "1");
// Diisi saat dibuka profesional dari halaman pasien (/pasien/:patientId/hasil/:id).
const patientId = route.params.patientId ? String(route.params.patientId) : null;

// Kolom tabel kategori mengikuti urutan subskala pada laporan.
const bandRows = computed(() => {
  if (!bands.value || !report.value) return [];
  const columns = report.value.results.map((result) => bands.value?.[result.key] ?? []);
  const labels = columns[0]?.map((band) => band.label) ?? [];
  return labels.map((label) => ({
    label,
    ranges: columns.map((column) => {
      const band = column.find((item) => item.label === label);
      if (!band) return "–";
      return band.max === null ? `≥ ${band.min}` : `${band.min}–${band.max}`;
    })
  }));
});

onMounted(async () => {
  if (!auth.token) return;
  try {
    const [detail, active] = await Promise.all([
      patientId ? api.careReport(auth.token, patientId, String(route.params.id)) : api.myQuestionnaireReport(auth.token, String(route.params.id)),
      api.activeQuestionnaire(auth.token).catch(() => null)
    ]);
    report.value = detail.report;
    // Tabel acuan hanya ditampilkan jika versi skoring laporan sama dengan versi aktif.
    const config = active?.questionnaire;
    if (config && config.scoringVersion === detail.report.scoringVersion && config.scoringConfig.categories) {
      bands.value = config.scoringConfig.categories;
    }
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Hasil tidak ditemukan.";
  }
});
</script>

<template>
  <section class="page" aria-labelledby="result-title">
    <RouterLink :to="patientId ? `/pasien/${patientId}/riwayat` : '/hasil'" class="text-link"><RiArrowLeftLine class="h-5 w-5" aria-hidden="true" />{{ patientId ? "Riwayat tes" : "Semua hasil" }}</RouterLink>

    <AppAlert v-if="error" class="mt-8" tone="danger">{{ error }}</AppAlert>
    <p v-else-if="!report" class="mt-8 text-body-lg text-neutral-500" role="status">Memuat hasil…</p>

    <template v-if="report">
      <PatientBio class="mt-6" :patient-id="patientId" />
      <AppAlert v-if="justSaved" class="mt-6" tone="success">Jawabanmu tersimpan. Berikut hasil skriningmu.</AppAlert>
      <h1 id="result-title" class="page-title mt-6">Hasil {{ report.instrumentTitle ?? "kuesioner" }}</h1>
      <p class="page-lead">{{ formatDateTime(report.createdAt) }}</p>

      <div v-if="report.prediction" class="card mt-8 p-5">
        <p class="text-body-md text-neutral-600">Prediksi kelas</p>
        <p class="mt-1 text-headline-sm text-neutral-950">{{ report.prediction.label }}</p>
      </div>

      <section v-if="report.consultation" class="card mt-6 p-5 sm:p-6" aria-labelledby="consultation-title">
        <h2 id="consultation-title" class="text-title-lg text-neutral-950">Alur konsultasi</h2>
        <p class="mt-1 text-body-md text-neutral-600">
          {{
            report.consultation.track === "lecturer_then_psychologist"
              ? "Kamu didampingi dosen terlebih dahulu. Jika diperlukan, dosen dapat meneruskan ke psikolog internal, lalu ke psikolog dan psikiater. Konsultasi dapat selesai di tahap mana pun."
              : "Kamu akan didampingi oleh dosen pendamping."
          }}
        </p>
        <ConsultationStepper class="mt-6" :consultation="report.consultation" />
      </section>

      <ResultScores class="mt-6" :results="report.results" />

      <AppAlert class="mt-6" tone="info">{{ report.disclaimer }}</AppAlert>

      <section v-if="bandRows.length" class="mt-10" aria-labelledby="bands-title">
        <h2 id="bands-title" class="section-title">Acuan kategori</h2>
        <div class="card mt-4 overflow-x-auto">
          <table class="w-full min-w-[28rem] text-left text-body-md">
            <thead class="border-b border-neutral-100 text-label-md text-neutral-600">
              <tr>
                <th scope="col" class="px-5 py-3">Kategori</th>
                <th v-for="result in report.results" :key="result.key" scope="col" class="px-5 py-3">{{ result.label }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-neutral-100 tabular-nums text-neutral-800">
              <tr v-for="row in bandRows" :key="row.label">
                <th scope="row" class="px-5 py-3 text-label-md text-neutral-950">{{ row.label }}</th>
                <td v-for="(range, index) in row.ranges" :key="index" class="px-5 py-3">{{ range }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <div v-if="!patientId" class="card mt-10 flex flex-col gap-4 bg-primary-light p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 class="text-title-lg text-primary-950">Ingin membicarakan hasil ini?</h2>
          <p class="mt-1 text-body-lg text-neutral-700">Kirim pesan ke dosen pendamping, atau ke psikolog setelah direkomendasikan dosen.</p>
        </div>
        <RouterLink to="/chat" class="btn-primary shrink-0"><RiChat3Line aria-hidden="true" />Buka chat</RouterLink>
      </div>
    </template>
  </section>
</template>
