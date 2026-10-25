<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { RiArrowLeftLine, RiChat3Line, RiCheckboxCircleLine, RiDownload2Line, RiHistoryLine, RiUserSharedLine } from "@remixicon/vue";
import AppLoading from "../components/AppLoading.vue";
import AppAlert from "../components/AppAlert.vue";
import { api } from "../api";
import { alertDialog, noteDialog } from "../dialog";
import { formatDateTime, modelLabel } from "../format";
import { printReport } from "../printReport";
import { resultRows } from "../resultRows";
import { useAuthStore } from "../stores/auth";
import type { Consultation, DepressionStatus, PatientRecord } from "../types";
import { mainResult, reportTemplates } from "../videoReportTemplates";
import ResultDetailView from "./ResultDetailView.vue";
import VideoResultView from "./VideoResultView.vue";

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();
const patientId = String(route.params.id);
const record = ref<PatientRecord | null>(null);
const error = ref<string | null>(null);
const saving = ref(false);
// Laporan yang disematkan memuat datanya sendiri; kunci baru membuatnya memuat ulang setelah tahap atau status berubah.
const reportKey = ref(0);

const classLabel = (label: string) => reportTemplates[label]?.label ?? modelLabel(label);

// Kategori Depresi DASS-21 dipetakan ke kelas laporan video agar label dan warna status seragam (sama dengan questionnaireInterpretation).
const dassClass: Record<string, string> = { normal: "tidak_depresi", ringan: "ringan", sedang: "sedang_berat", berat: "sedang_berat", "sangat berat": "sedang_berat" };

// Status dan alur konsultasi dari tes terbaru, DASS-21 atau rekaman video; keduanya sudah terurut terbaru dulu dari server.
const latestStatus = computed(() => {
  const report = record.value?.reports[0];
  const video = record.value?.videos.find((item) => item.recordedAt && mainResult(item.results));
  const depression = report?.results.find((item) => item.key === "depression");
  // Tes terpadu: status dari alur (awal dari DASS-21, dapat diperbarui psikolog/psikiater); alur lama: dari kategori DASS-21.
  const status = report?.consultation?.depressionStatus;
  const fromDass = report && {
    source: "Kuesioner DASS-21",
    consultation: report.consultation,
    date: report.createdAt,
    template: reportTemplates[status ?? dassClass[depression?.category?.toLowerCase() ?? ""]],
    label: report.prediction?.label ?? "Kategori belum ditetapkan",
    detail:
      (depression ? `Skor depresi ${depression.score}${depression.maxScore ? ` / ${depression.maxScore}` : ""}, kategori ${depression.category ?? "belum ditetapkan"}.` : "") +
      (status && status !== report.prediction?.status ? " Status telah diperbarui oleh profesional." : "")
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

// Halaman pasien = laporan tes terakhir; satu tes = laporan DASS-21 + rekaman video (sama dengan baris teratas Riwayat tes).
const latest = computed(() => (record.value ? (resultRows(record.value.reports, record.value.videos)[0] ?? null) : null));

async function load() {
  if (!auth.token) return;
  try {
    record.value = await api.patientRecord(auth.token, patientId);
    reportKey.value++;
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Data pasien tidak ditemukan.";
  }
}

// Aksi tahap hanya untuk profesional di tahap aktif; server tetap memvalidasi ulang.
// Rujukan berjenjang dosen -> psikolog internal -> psikolog -> psikiater; dosen boleh merujuk hasil apa pun.
function nextStage(consultation: Consultation): keyof typeof recommendApi | null {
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

const stageByRole: Partial<Record<string, Consultation["status"]>> = {
  lecturer: "with_lecturer",
  psychologist: "with_psychologist",
  external_psychologist: "with_external_psychologist",
  psychiatrist: "with_psychiatrist"
};

function canComplete(consultation: Consultation) {
  return consultation.status === stageByRole[auth.user?.role ?? ""];
}

// Bilah bawah: "Rujuk ke …" atau "Selesai tanpa rujukan". Keduanya wajib catatan; server menyimpannya sebagai
// catatan pendampingan laporan ini (hanya terlihat profesional yang ditugaskan, tampil di Riwayat tes).
async function decide(consultation: Consultation, refer: boolean) {
  const stage = refer ? nextStage(consultation) : null;
  if (!auth.token || (refer && !stage)) return;
  const note = await noteDialog(
    stage ? `Rujuk ke ${stage}` : "Selesai tanpa rujukan",
    `${stage ? "Tulis alasan rujukan" : "Tulis kesimpulan pendampingan"}. Catatan hanya terlihat oleh profesional yang ditugaskan; pasien dan orang tua/wali hanya diberi tahu perubahan tahapnya.`,
    stage ? "Rujuk" : "Selesai"
  );
  if (note === null) return;
  saving.value = true;
  try {
    if (stage) await recommendApi[stage](auth.token, consultation.id, note);
    else await api.completeConsultation(auth.token, consultation.id, note);
    await load();
  } catch (caught) {
    alertDialog("error", caught instanceof Error ? caught.message : "Tahap konsultasi gagal diperbarui.");
  } finally {
    saving.value = false;
  }
}

// Psikolog internal, psikolog, dan psikiater; alur lama tanpa status tidak dapat diubah (server juga menolak).
const depressionStatuses: DepressionStatus[] = ["tidak_depresi", "ringan", "sedang_berat"];
const newStatus = ref<DepressionStatus | "">("");

function canChangeStatus(consultation: Consultation) {
  return consultation.depressionStatus !== null && ["psychologist", "external_psychologist", "psychiatrist"].includes(auth.user?.role ?? "");
}

async function changeStatus(consultation: Consultation) {
  const status = newStatus.value;
  if (!auth.token || !status || status === consultation.depressionStatus) return;
  // Alasan wajib: dicantumkan di laporan peninjauan yang dapat dilihat pasien dan dikirim ke orang tua/wali serta pimpinan kampus.
  const note = await noteDialog(
    `Ubah status menjadi ${reportTemplates[status].label}?`,
    "Tulis alasan perubahan dari peninjauan rekaman video dan transkrip. Alasan ini dicantumkan di laporan peninjauan yang dapat dilihat pasien dan dikirim ke orang tua/wali serta pimpinan kampus.",
    "Ubah status"
  );
  if (note === null) return;
  saving.value = true;
  try {
    await api.updateDepressionStatus(auth.token, consultation.id, status, note);
    newStatus.value = "";
    await load();
    alertDialog("success", "Status depresi diperbarui.");
  } catch (caught) {
    alertDialog("error", caught instanceof Error ? caught.message : "Status depresi gagal diperbarui.");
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
  <!-- Header glass seperti halaman laporan: menempel di bawah navbar (lg) atau di atas layar; aksi turun ke baris kedua bila sempit. -->
  <header class="sticky top-0 z-20 border-b border-white/60 bg-white/70 shadow-sm backdrop-blur-md lg:top-16 print:hidden">
    <div class="mx-auto flex max-w-page flex-wrap items-center gap-2 px-4 py-3 sm:px-6 lg:px-8">
      <RouterLink to="/pasien" class="btn-ghost btn-sm shrink-0" aria-label="Kembali ke daftar pasien">
        <RiArrowLeftLine class="h-5 w-5" aria-hidden="true" />
      </RouterLink>
      <div class="min-w-[9rem] flex-1">
        <p class="truncate text-title-md text-neutral-950">Laporan Hasil Tes</p>
        <p class="truncate text-body-sm text-neutral-600">{{ latest?.date ? formatDateTime(latest.date) : "–" }}</p>
      </div>
      <div class="ml-auto flex items-center gap-1">
        <button v-if="latest" class="icon-btn" type="button" aria-label="Unduh PDF" title="Unduh PDF" @click="printReport(latest.date)">
          <RiDownload2Line aria-hidden="true" />
        </button>
        <RouterLink :to="`/pasien/${patientId}/riwayat`" class="icon-btn" aria-label="Riwayat tes" title="Riwayat tes">
          <RiHistoryLine aria-hidden="true" />
        </RouterLink>
        <button class="btn-primary btn-sm ml-1" type="button" :disabled="!record" @click="openChat"><RiChat3Line aria-hidden="true" />Chat pasien</button>
      </div>
    </div>
  </header>

  <div v-if="!record || !latest" class="mx-auto max-w-3xl px-4 py-8">
    <AppAlert v-if="error" tone="danger">{{ error }}</AppAlert>
    <AppLoading v-else-if="!record" class="text-body-lg">Memuat laporan…</AppLoading>
    <AppAlert v-else tone="info" :title="`${record.patient.fullName} belum mengikuti tes`">
      <p>Laporan tampil di sini setelah pasien mengisi DASS-21 atau merekam video.</p>
    </AppAlert>
  </div>

  <component :is="latest.videoId ? VideoResultView : ResultDetailView" v-else :id="latest.videoId ?? latest.report?.id" :key="reportKey" :patient-id="patientId" embedded>
    <!-- Status depresi terkini (dapat diperbarui psikolog/psikiater) beserta formulirnya; tidak ikut dicetak. -->
    <section v-if="latestStatus" class="mx-auto mt-6 max-w-3xl space-y-4 rounded-surface border border-neutral-100 bg-white p-5 shadow-sm print:hidden" aria-labelledby="status-title">
      <h2 id="status-title" class="text-title-md text-neutral-950">Status depresi saat ini</h2>
      <AppAlert :tone="latestStatus.template?.tone ?? 'info'" :title="latestStatus.template?.label ?? latestStatus.label">
        <p>Dari {{ latestStatus.source }}, {{ formatDateTime(latestStatus.date) }}. {{ latestStatus.detail }}</p>
      </AppAlert>
      <form v-if="latestStatus.consultation && canChangeStatus(latestStatus.consultation)" class="flex flex-wrap items-end gap-3" @submit.prevent="changeStatus(latestStatus.consultation)">
        <div class="field min-w-[14rem] flex-1">
          <label for="depression-status" class="field-label">Perbarui status depresi</label>
          <select id="depression-status" v-model="newStatus" class="input" aria-describedby="depression-status-hint">
            <option value="" disabled>Pilih status</option>
            <option v-for="key in depressionStatuses" :key="key" :value="key">{{ reportTemplates[key].label }}</option>
          </select>
          <p id="depression-status-hint" class="field-hint">Wajib disertai alasan. Laporan peninjauan baru (tanpa skor DASS-21) dikirim ke orang tua/wali serta pimpinan kampus.</p>
        </div>
        <button class="btn-outline" type="submit" :disabled="saving || !newStatus || newStatus === latestStatus.consultation.depressionStatus">Simpan status</button>
      </form>
    </section>
  </component>

  <!-- Bilah bawah: menempel di dasar layar, hanya untuk profesional di tahap aktif; server tetap memvalidasi. Bertumpuk di ponsel. -->
  <div
    v-if="latestStatus?.consultation && canComplete(latestStatus.consultation)"
    class="sticky bottom-0 z-20 border-t border-white/60 bg-white/70 pb-[env(safe-area-inset-bottom)] shadow-[0_-1px_2px_rgb(0_0_0/0.05)] backdrop-blur-md print:hidden"
  >
    <div class="mx-auto grid max-w-page gap-2 px-4 py-3 sm:flex sm:justify-end sm:px-6 lg:px-8">
      <button :class="nextStage(latestStatus.consultation) ? 'btn-outline' : 'btn-primary'" type="button" :disabled="saving" @click="decide(latestStatus.consultation, false)">
        <RiCheckboxCircleLine aria-hidden="true" />Selesai tanpa rujukan
      </button>
      <button v-if="nextStage(latestStatus.consultation)" class="btn-primary" type="button" :disabled="saving" @click="decide(latestStatus.consultation, true)">
        <RiUserSharedLine aria-hidden="true" />Rujuk ke {{ nextStage(latestStatus.consultation) }}
      </button>
    </div>
  </div>
</template>
