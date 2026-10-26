<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { RouterLink, useRoute } from "vue-router";
import { RiArrowLeftLine } from "@remixicon/vue";
import AppLoading from "../components/AppLoading.vue";
import AppAlert from "../components/AppAlert.vue";
import CategoryBandsTable from "../components/CategoryBandsTable.vue";
import ConsultationStepper from "../components/ConsultationStepper.vue";
import PatientBio from "../components/PatientBio.vue";
import ReportScoreProfile from "../components/ReportScoreProfile.vue";
import ReportSheet from "../components/ReportSheet.vue";
import { api } from "../api";
import { formatDateTime } from "../format";
import { roleNames } from "../roleLabels";
import { reportBands } from "../scoreScale";
import { useAuthStore } from "../stores/auth";
import type { CategoryBand, QuestionnaireReport } from "../types";
import { reportTemplate } from "../videoReportTemplates";

// Halaman pasien (/pasien/:id) menyematkan laporan tes terakhir: id dari props, tautan kembali milik halaman itu.
const props = defineProps<{ patientId?: string; id?: string; embedded?: boolean }>();
const route = useRoute();
const auth = useAuthStore();
const report = ref<QuestionnaireReport | null>(null);
const bands = ref<Record<string, CategoryBand[]> | null>(null);
const error = ref<string | null>(null);
// Hanya profesional (/pasien/:patientId/hasil/:id): laporan DASS-21 pasien di /hasil/:id dihapus, hasil tesnya ada di laporan video.
const patientId = props.patientId ?? String(route.params.patientId);
const meta = computed(() =>
  report.value
    ? [
        { label: "No. laporan", value: report.value.id },
        { label: "Tanggal tes", value: formatDateTime(report.value.createdAt) },
        { label: "Versi penilaian", value: report.value.scoringVersion }
      ]
    : []
);

onMounted(async () => {
  if (!auth.token) return;
  try {
    const id = props.id ?? String(route.params.id);
    const [detail, active] = await Promise.all([
      api.careReport(auth.token, patientId, id),
      api.activeQuestionnaire(auth.token).catch(() => null)
    ]);
    report.value = detail.report;
    // Tabel acuan hanya ditampilkan jika versi skoring laporan sama dengan versi aktif.
    bands.value = reportBands(active?.questionnaire, detail.report.scoringVersion);
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Hasil tidak ditemukan.";
  }
});
</script>

<template>
  <!-- Isi slot dari halaman yang menyematkan laporan (halaman pasien: catatan profesional lain) tampil di kanan lembar pada desktop. -->
  <div
    class="bg-neutral-light px-3 pb-12 pt-6 sm:px-6 sm:pt-8 print:bg-white print:p-0"
    :class="{ 'lg:flex lg:items-start lg:justify-center lg:gap-8': $slots.default && report }"
  >
    <div v-if="!embedded" class="mx-auto max-w-3xl print:hidden">
      <RouterLink :to="`/pasien/${patientId}/riwayat`" class="text-link"><RiArrowLeftLine class="h-5 w-5" aria-hidden="true" />Riwayat tes</RouterLink>
    </div>

    <AppAlert v-if="error" class="mx-auto mt-6 max-w-3xl" tone="danger">{{ error }}</AppAlert>
    <AppLoading v-else-if="!report" class="mx-auto mt-6 max-w-3xl text-body-lg">Memuat hasil…</AppLoading>

    <template v-if="report">
      <ReportSheet class="mt-6 print:mt-0" :class="{ 'lg:mx-0 lg:mt-0 lg:min-w-0': $slots.default }" title-id="result-title" :title="`Laporan hasil ${report.instrumentTitle ?? 'kuesioner'}`" subtitle="Rincian skor kuesioner" :meta="meta">
        <PatientBio class="mt-8" :patient-id="patientId" />

        <section v-if="report.prediction" class="mt-8 break-inside-avoid" aria-labelledby="prediction-title">
          <h2 id="prediction-title" class="report-heading">Hasil skrining</h2>
          <AppAlert class="mt-4" :tone="reportTemplate(report.prediction.status)?.tone ?? 'info'">
            <p class="text-headline-sm text-neutral-950">{{ report.prediction.label }}</p>
          </AppAlert>
        </section>

        <section class="mt-8 break-inside-avoid" aria-labelledby="scores-title">
          <h2 id="scores-title" class="report-heading">Skor subskala</h2>
          <ReportScoreProfile :results="report.results" :bands="bands" />
        </section>

        <section v-if="report.consultation" class="mt-8 break-inside-avoid" aria-labelledby="consultation-title">
          <h2 id="consultation-title" class="report-heading">Alur konsultasi</h2>
          <p class="mt-3 text-body-md text-neutral-600">
            {{
              report.consultation.track === "lecturer_then_psychologist"
                ? "Kamu didampingi dosen terlebih dahulu. Jika diperlukan, dosen dapat meneruskan ke psikolog internal, lalu ke psikolog dan psikiater. Konsultasi dapat selesai di tahap mana pun."
                : "Kamu akan didampingi oleh dosen pendamping."
            }}
          </p>
          <ConsultationStepper class="mt-5" :consultation="report.consultation" />
          <dl v-if="report.consultation.status !== 'completed'" class="mt-5">
            <div class="report-row">
              <dt class="text-label-md text-neutral-600">Konsultasi dengan</dt>
              <dd class="text-body-md text-neutral-950">
                {{ report.consultation.professional ? `${report.consultation.professional.fullName} (${roleNames[report.consultation.professional.role]})` : "Belum ditetapkan" }}
              </dd>
            </div>
          </dl>
        </section>

        <CategoryBandsTable class="mt-8" :results="report.results" :bands="bands" />

        <section class="mt-8 break-inside-avoid" aria-labelledby="note-title">
          <h2 id="note-title" class="report-heading">Catatan</h2>
          <p class="mt-3 text-body-md text-neutral-700">{{ report.disclaimer }}</p>
        </section>
      </ReportSheet>
      <!-- Tambahan dari halaman yang menyematkan laporan ini (mis. catatan profesional lain di halaman pasien). -->
      <slot />
    </template>
  </div>
</template>
