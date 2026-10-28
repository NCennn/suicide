<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import {
  RiArrowLeftLine,
  RiChat3Line,
  RiCheckboxCircleLine,
  RiCloseLine,
  RiDownload2Line,
  RiEdit2Line,
  RiHistoryLine,
  RiStickyNoteLine,
  RiUserSharedLine
} from "@remixicon/vue";
import AppLoading from "../components/AppLoading.vue";
import AppAlert from "../components/AppAlert.vue";
import FollowUpNoteCard from "../components/FollowUpNoteCard.vue";
import { api } from "../api";
import { alertDialog, choiceNoteDialog, noteDialog } from "../dialog";
import { formatDateTime } from "../format";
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

// Alur konsultasi (berisi status depresi) dari tes terbaru, DASS-21 atau rekaman video; keduanya sudah terurut terbaru dulu dari server.
const latestStatus = computed(() => {
  const report = record.value?.reports[0];
  const video = record.value?.videos.find((item) => item.recordedAt && mainResult(item.results));
  const fromDass = report && { consultation: report.consultation, date: report.createdAt };
  const fromVideo = video && { consultation: video.consultation, date: video.recordedAt! };
  if (!fromDass || !fromVideo) return fromDass || fromVideo || null;
  return new Date(fromVideo.date) > new Date(fromDass.date) ? fromVideo : fromDass;
});

// Halaman pasien = laporan tes terakhir; satu tes = laporan DASS-21 + rekaman video (sama dengan baris teratas Riwayat tes).
const latest = computed(() => (record.value ? (resultRows(record.value.reports, record.value.videos)[0] ?? null) : null));

// Catatan pendampingan profesional lain untuk tes yang ditampilkan; catatan sendiri tetap di Riwayat tes.
const otherNotes = computed(() =>
  (record.value?.followUps ?? []).filter((note) => String(note.reportId) === String(latest.value?.report?.id) && String(note.author?.id) !== String(auth.user?.id))
);
// Admin hanya membaca (keputusan 2026-10-28): tanpa chat; bilah aksi tahap tidak muncul karena admin tidak punya tahap.
const isAdmin = computed(() => auth.user?.role === "admin");
// Server hanya membuka chat antarprofesional selama alur tes terbaru belum ditutup (rekan pendamping); server tetap memvalidasi.
const canChatAuthors = computed(() => !isAdmin.value && Boolean(latestStatus.value?.consultation && latestStatus.value.consultation.status !== "completed"));
// Sheet bawah berisi catatan profesional lain (ponsel/tablet).
const notesSheet = ref<HTMLDialogElement | null>(null);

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
// catatan pendampingan laporan ini (hanya terlihat profesional yang ditugaskan dan admin, tampil di Riwayat tes).
async function decide(consultation: Consultation, refer: boolean) {
  const stage = refer ? nextStage(consultation) : null;
  if (!auth.token || (refer && !stage)) return;
  const note = await noteDialog(
    stage ? `Rujuk ke ${stage}` : "Selesai tanpa rujukan",
    `${stage ? "Tulis alasan rujukan" : "Tulis kesimpulan pendampingan"}. Catatan hanya terlihat oleh profesional yang ditugaskan dan admin; pasien dan orang tua/wali hanya diberi tahu perubahan tahapnya.`,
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

// Psikolog internal, psikolog, dan psikiater, hanya di tahap aktif mereka (setelah merujuk atau selesai, tidak lagi);
// alur lama tanpa status tidak dapat diubah. Server juga menolak keduanya.
const depressionStatuses: DepressionStatus[] = ["tidak_depresi", "ringan", "sedang_berat"];

function canChangeStatus(consultation: Consultation) {
  return consultation.depressionStatus !== null && ["psychologist", "external_psychologist", "psychiatrist"].includes(auth.user?.role ?? "") && canComplete(consultation);
}

// Tombol di bilah bawah membuka modal berisi daftar status baru dan alasan; status saat ini tidak ditawarkan karena server mengabaikannya.
async function changeStatus(consultation: Consultation) {
  const current = consultation.depressionStatus;
  if (!auth.token || !current) return;
  // Alasan wajib: dicantumkan di laporan peninjauan yang dapat dilihat pasien dan dikirim ke orang tua/wali serta pimpinan kampus.
  const picked = await choiceNoteDialog(
    "Ubah status depresi",
    `Status saat ini: ${reportTemplates[current].label}. Tulis alasan perubahan dari peninjauan rekaman video dan transkrip. Alasan ini dicantumkan di laporan peninjauan yang dapat dilihat pasien dan dikirim ke orang tua/wali serta pimpinan kampus.`,
    "Status baru",
    depressionStatuses.filter((key) => key !== current).map((value) => ({ value, label: reportTemplates[value].label })),
    "Ubah status"
  );
  if (!picked) return;
  saving.value = true;
  try {
    await api.updateDepressionStatus(auth.token, consultation.id, picked.choice, picked.note);
    await load();
    alertDialog("success", "Status depresi diperbarui.");
  } catch (caught) {
    alertDialog("error", caught instanceof Error ? caught.message : "Status depresi gagal diperbarui.");
  } finally {
    saving.value = false;
  }
}

// Chat pasien (header) atau penulis catatan (kartu catatan).
async function openChat(participantId: string) {
  if (!auth.token) return;
  // Sheet modal berada di atas dialog galat SweetAlert, jadi ditutup dulu.
  notesSheet.value?.close();
  try {
    const { conversationId } = await api.startConversation(auth.token, participantId);
    await router.push({ path: "/chat", query: { c: String(conversationId) } });
  } catch (caught) {
    alertDialog("error", caught instanceof Error ? caught.message : "Chat tidak dapat dibuka.");
  }
}

// Ketuk latar di luar isi sheet menutupnya; Esc sudah ditangani <dialog>.
function closeOnBackdrop(event: MouseEvent) {
  if (event.target === notesSheet.value) notesSheet.value?.close();
}

onMounted(load);
</script>

<template>
  <!-- Header glass seperti halaman laporan: menempel di bawah navbar (lg) atau di atas layar, satu baris (turun ke baris kedua
       hanya di layar < 360px). Judul dan tanggal hanya di desktop; di ponsel/tablet ada tombol catatan profesional (sheet bawah). -->
  <header class="sticky top-0 z-20 border-b border-white/60 bg-white/70 shadow-sm backdrop-blur-md lg:top-16 print:hidden">
    <div class="mx-auto flex max-w-page flex-wrap items-center gap-2 px-4 py-3 sm:px-6 lg:px-8">
      <RouterLink to="/pasien" class="btn-ghost btn-sm shrink-0" aria-label="Kembali ke daftar pasien">
        <RiArrowLeftLine class="h-5 w-5" aria-hidden="true" />
      </RouterLink>
      <div class="hidden min-w-[9rem] flex-1 lg:block">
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
        <button v-if="latest" class="icon-btn lg:hidden" type="button" aria-label="Catatan profesional" title="Catatan profesional" @click="notesSheet?.showModal()">
          <RiStickyNoteLine aria-hidden="true" />
        </button>
        <!-- Label pendek di ponsel agar header muat satu baris; nama aksesibel tetap "Chat pasien". -->
        <button v-if="!isAdmin" class="btn-primary btn-sm ml-1" type="button" aria-label="Chat pasien" :disabled="!record" @click="record && openChat(record.patient.id)">
          <RiChat3Line aria-hidden="true" /><span class="sm:hidden">Chat</span><span class="hidden sm:inline">Chat pasien</span>
        </button>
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
    <!-- Catatan profesional lain di kanan laporan pada desktop (w-72 + gap-8 laporan: lembar dan catatan selebar isi header);
         di ponsel/tablet dibuka dari tombol catatan di header. Tidak ikut dicetak. -->
    <section
      v-if="otherNotes.length"
      class="hidden w-72 shrink-0 space-y-4 rounded-surface border border-neutral-100 bg-white p-5 shadow-sm lg:block print:hidden"
      aria-labelledby="professional-notes-title"
    >
      <h2 id="professional-notes-title" class="text-title-md text-neutral-950">Catatan profesional lain</h2>
      <FollowUpNoteCard v-for="note in otherNotes" :key="note.id" :note="note">
        <button v-if="note.author && canChatAuthors" class="btn-outline btn-sm mt-3" type="button" :aria-label="`Chat ${note.author.fullName}`" @click="openChat(note.author.id)">
          <RiChat3Line aria-hidden="true" />Chat
        </button>
      </FollowUpNoteCard>
    </section>
  </component>

  <!-- Bilah bawah: menempel di dasar layar, hanya untuk profesional di tahap aktif; server tetap memvalidasi.
       Tombol memenuhi kontainer selebar header (padding sama), sama lebar per kolom; bertumpuk di ponsel. -->
  <div
    v-if="latestStatus?.consultation && canComplete(latestStatus.consultation)"
    class="sticky bottom-0 z-20 border-t border-white/60 bg-white/70 pb-[env(safe-area-inset-bottom)] shadow-[0_-1px_2px_rgb(0_0_0/0.05)] backdrop-blur-md print:hidden"
  >
    <div class="mx-auto grid max-w-page gap-2 px-4 py-3 sm:auto-cols-fr sm:grid-flow-col sm:px-6 lg:px-8">
      <button v-if="canChangeStatus(latestStatus.consultation)" class="btn-outline" type="button" :disabled="saving" @click="changeStatus(latestStatus.consultation)">
        <RiEdit2Line aria-hidden="true" />Ubah status depresi
      </button>
      <button :class="nextStage(latestStatus.consultation) ? 'btn-outline' : 'btn-primary'" type="button" :disabled="saving" @click="decide(latestStatus.consultation, false)">
        <RiCheckboxCircleLine aria-hidden="true" />Selesai tanpa rujukan
      </button>
      <button v-if="nextStage(latestStatus.consultation)" class="btn-primary" type="button" :disabled="saving" @click="decide(latestStatus.consultation, true)">
        <RiUserSharedLine aria-hidden="true" />Rujuk ke {{ nextStage(latestStatus.consultation) }}
      </button>
    </div>
  </div>

  <!-- Sheet bawah catatan profesional lain (ponsel/tablet); <dialog> modal menangani fokus, Esc, dan latar. -->
  <dialog
    ref="notesSheet"
    class="mb-0 max-h-[85dvh] w-full max-w-none rounded-t-surface bg-white p-0 shadow-lg backdrop:bg-neutral-950/40 sm:max-w-xl"
    aria-labelledby="notes-sheet-title"
    @click="closeOnBackdrop"
  >
    <div class="space-y-4 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
      <div class="flex items-center justify-between gap-2">
        <h2 id="notes-sheet-title" class="text-title-md text-neutral-950">Catatan profesional lain</h2>
        <button class="icon-btn" type="button" aria-label="Tutup" @click="notesSheet?.close()"><RiCloseLine aria-hidden="true" /></button>
      </div>
      <p v-if="!otherNotes.length" class="text-body-lg text-neutral-600">Belum ada catatan dari profesional lain untuk tes ini.</p>
      <FollowUpNoteCard v-for="note in otherNotes" :key="note.id" :note="note">
        <button v-if="note.author && canChatAuthors" class="btn-outline btn-sm mt-3" type="button" :aria-label="`Chat ${note.author.fullName}`" @click="openChat(note.author.id)">
          <RiChat3Line aria-hidden="true" />Chat
        </button>
      </FollowUpNoteCard>
    </div>
  </dialog>
</template>
