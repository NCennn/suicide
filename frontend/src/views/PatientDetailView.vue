<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { RiArrowLeftLine, RiChat3Line, RiCheckboxCircleLine, RiHistoryLine, RiUserSharedLine } from "@remixicon/vue";
import AppAlert from "../components/AppAlert.vue";
import ConsultationStepper from "../components/ConsultationStepper.vue";
import { api } from "../api";
import { alertDialog, confirmDialog } from "../dialog";
import { formatDateTime, modelLabel } from "../format";
import { useAuthStore } from "../stores/auth";
import type { Consultation, PatientRecord } from "../types";
import { mainResult, reportTemplates } from "../videoReportTemplates";

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();
const record = ref<PatientRecord | null>(null);
const error = ref<string | null>(null);
const saving = ref(false);

const classLabel = (label: string) => reportTemplates[label]?.label ?? modelLabel(label);
const sexLabel = computed(() => ({ male: "Laki-laki", female: "Perempuan" })[record.value?.patient.sex ?? "male"]);

// Kategori Depresi DASS-21 dipetakan ke kelas laporan video agar label dan warna status seragam (sama dengan questionnaireInterpretation).
const dassClass: Record<string, string> = { normal: "tidak_depresi", ringan: "ringan", sedang: "sedang_berat", berat: "sedang_berat", "sangat berat": "sedang_berat" };

// Status dan alur konsultasi dari tes terbaru, DASS-21 atau rekaman video; keduanya sudah terurut terbaru dulu dari server.
const latestStatus = computed(() => {
  const report = record.value?.reports[0];
  const video = record.value?.videos.find((item) => item.recordedAt && mainResult(item.results));
  const depression = report?.results.find((item) => item.key === "depression");
  const fromDass = report && {
    source: "Kuesioner DASS-21",
    consultation: report.consultation,
    date: report.createdAt,
    template: reportTemplates[dassClass[depression?.category?.toLowerCase() ?? ""]],
    label: report.prediction?.label ?? "Kategori belum ditetapkan",
    detail: depression ? `Skor depresi ${depression.score}${depression.maxScore ? ` / ${depression.maxScore}` : ""}, kategori ${depression.category ?? "belum ditetapkan"}.` : ""
  };
  const prediction = video && mainResult(video.results)!.prediction;
  const fromVideo = video && {
    source: "Rekaman video",
    consultation: video.consultation,
    date: video.recordedAt!,
    template: reportTemplates[prediction!],
    label: classLabel(prediction!),
    detail: "Model eksperimen, belum tervalidasi."
  };
  if (!fromDass || !fromVideo) return fromDass || fromVideo || null;
  return new Date(fromVideo.date) > new Date(fromDass.date) ? fromVideo : fromDass;
});

async function load() {
  if (!auth.token) return;
  try {
    record.value = await api.patientRecord(auth.token, String(route.params.id));
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Data pasien tidak ditemukan.";
  }
}

// Aksi tahap hanya untuk profesional di tahap aktif; server tetap memvalidasi ulang.
// Rujukan berjenjang (hanya hasil sedang-berat): dosen -> psikolog internal -> psikolog -> psikiater.
function nextStage(consultation: Consultation): keyof typeof recommendApi | null {
  if (consultation.track !== "lecturer_then_psychologist") return null;
  if (auth.user?.role === "lecturer" && consultation.status === "with_lecturer") return "psikolog internal";
  if (auth.user?.role === "psychologist" && consultation.status === "with_psychologist") return "psikolog";
  if (auth.user?.role === "external_psychologist" && consultation.status === "with_external_psychologist") return "psikiater";
  return null;
}

const recommendApi = {
  "psikolog internal": api.recommendPsychologist,
  psikolog: api.recommendExternalPsychologist,
  psikiater: api.recommendPsychiatrist
};

function canRecommend(consultation: Consultation) {
  return nextStage(consultation) !== null;
}

const stageByRole: Partial<Record<string, Consultation["status"]>> = {
  lecturer: "with_lecturer",
  psychologist: "with_psychologist",
  external_psychologist: "with_external_psychologist",
  psychiatrist: "with_psychiatrist"
};

function canComplete(consultation: Consultation) {
  return consultation.status === stageByRole[auth.user?.role ?? ""];
}

async function advance(consultation: Consultation, action: "recommend" | "complete") {
  if (!auth.token) return;
  const confirmed =
    action === "recommend"
      ? await confirmDialog(`Rekomendasikan pasien ini ke ${nextStage(consultation)}?`, "Pasien dan orang tua/wali akan diberi tahu.", "Rekomendasikan")
      : await confirmDialog("Tandai konsultasi selesai?", "Alur berakhir di tahap ini (tidak dirujuk lebih lanjut). Pasien dan orang tua/wali akan diberi tahu.", "Tandai selesai");
  if (!confirmed) return;
  saving.value = true;
  try {
    const stage = nextStage(consultation);
    if (action === "recommend" && stage) await recommendApi[stage](auth.token, consultation.id);
    else if (action === "complete") await api.completeConsultation(auth.token, consultation.id);
    await load();
  } catch (caught) {
    alertDialog("error", caught instanceof Error ? caught.message : "Tahap konsultasi gagal diperbarui.");
  } finally {
    saving.value = false;
  }
}

async function openChat() {
  if (!auth.token || !record.value) return;
  try {
    const { conversationId } = await api.startConversation(auth.token, record.value.patient.id);
    await router.push({ path: "/chat", query: { c: String(conversationId) } });
  } catch (caught) {
    alertDialog("error", caught instanceof Error ? caught.message : "Chat tidak dapat dibuka.");
  }
}

onMounted(load);
</script>

<template>
  <section class="page" aria-labelledby="patient-title">
    <RouterLink to="/pasien" class="text-link"><RiArrowLeftLine class="h-5 w-5" aria-hidden="true" />Pasien saya</RouterLink>

    <AppAlert v-if="error" class="mt-8" tone="danger">{{ error }}</AppAlert>
    <p v-else-if="!record" class="mt-8 text-body-lg text-neutral-500" role="status">Memuat data pasien…</p>

    <template v-if="record">
      <div class="mt-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 id="patient-title" class="page-title">{{ record.patient.fullName }}</h1>
          <p class="page-lead">{{ record.patient.email }}</p>
        </div>

      </div>

      <dl class="card mt-6 grid gap-x-6 gap-y-4 p-6 sm:grid-cols-2">
        <div><dt class="text-label-md text-neutral-500">Nomor mahasiswa</dt><dd class="text-body-lg text-neutral-950">{{ record.patient.studentId ?? "Belum diisi" }}</dd></div>
        <div><dt class="text-label-md text-neutral-500">Universitas</dt><dd class="text-body-lg text-neutral-950">{{ record.patient.university ?? "Belum diisi" }}</dd></div>
        <div><dt class="text-label-md text-neutral-500">Jenis kelamin</dt><dd class="text-body-lg text-neutral-950">{{ record.patient.sex ? sexLabel : "Belum diisi" }}</dd></div>
        <div><dt class="text-label-md text-neutral-500">No. handphone</dt><dd class="text-body-lg text-neutral-950">{{ record.patient.phone ?? "Belum diisi" }}</dd></div>
      </dl>

      <section class="mt-6" aria-labelledby="patient-status-title">
        <h2 id="patient-status-title" class="sr-only">Status depresi terakhir</h2>
        <AppAlert v-if="latestStatus" :tone="latestStatus.template?.tone ?? 'info'" :title="`Status depresi terakhir: ${latestStatus.template?.label ?? latestStatus.label}`">
          <p>Dari {{ latestStatus.source }}, {{ formatDateTime(latestStatus.date) }}. {{ latestStatus.detail }}</p>
        </AppAlert>
        <AppAlert v-else tone="info" title="Status depresi terakhir: belum ada">
          <p>Pasien belum mengisi DASS-21 atau merekam video.</p>
        </AppAlert>
        <div v-if="latestStatus?.consultation" class="card mt-4 p-5">
          <h3 class="text-title-md text-neutral-950">Alur konsultasi</h3>
          <p class="mt-1 text-body-sm text-neutral-500">Mengikuti tes terakhir ({{ latestStatus.source }}).</p>
          <ConsultationStepper class="mt-4" :consultation="latestStatus.consultation" />
          <div v-if="canRecommend(latestStatus.consultation) || canComplete(latestStatus.consultation)" class="mt-5 grid gap-3 lg:grid-flow-col lg:auto-cols-fr">
            <RouterLink :to="`/pasien/${record.patient.id}/riwayat`" class="btn-outline"><RiHistoryLine aria-hidden="true" />Riwayat tes</RouterLink>
            <button class="btn-outline" type="button" @click="openChat"><RiChat3Line aria-hidden="true" />Chat pasien</button>
            <button
              v-if="canRecommend(latestStatus.consultation)"
              class="btn-outline btn-sm"
              type="button"
              :disabled="saving"
              @click="advance(latestStatus.consultation, 'recommend')"
            >
              <RiUserSharedLine aria-hidden="true" />Rekomendasikan ke {{ nextStage(latestStatus.consultation) }}
            </button>
            <button
              v-if="canComplete(latestStatus.consultation)"
              class="btn-outline btn-sm"
              type="button"
              :disabled="saving"
              @click="advance(latestStatus.consultation, 'complete')"
            >
              <RiCheckboxCircleLine aria-hidden="true" />{{ canRecommend(latestStatus.consultation) ? "Selesai tanpa rujukan" : "Tandai selesai" }}
            </button>
          </div>
        </div>
      </section>
    </template>
  </section>
</template>
