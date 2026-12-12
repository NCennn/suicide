<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import {
  RiArrowLeftLine,
  RiChat3Line,
  RiCloseLine,
  RiDownload2Line,
  RiEdit2Line,
  RiHistoryLine,
  RiStickyNoteLine
} from "@remixicon/vue";
import AppLoading from "../components/AppLoading.vue";
import AppAlert from "../components/AppAlert.vue";
import FollowUpNoteCard from "../components/FollowUpNoteCard.vue";
import PageBackground from "../components/PageBackground.vue";
import { api } from "../api";
import { alertDialog, choiceNoteDialog } from "../dialog";
import { formatDateTime } from "../format";
import { printReport } from "../printReport";
import { useAuthStore } from "../stores/auth";
import type { DepressionStatus, PatientRecord, VideoReportSummary } from "../types";
import { reportTemplates } from "../videoReportTemplates";
import VideoResultView from "./VideoResultView.vue";

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();
const patientId = String(route.params.id);
const record = ref<PatientRecord | null>(null);
const error = ref<string | null>(null);
const saving = ref(false);
// Laporan yang disematkan memuat datanya sendiri; kunci baru membuatnya memuat ulang setelah status berubah.
const reportKey = ref(0);

// Halaman pasien = laporan tes terakhir (baris teratas Riwayat tes; server mengurutkan terbaru dulu).
const latest = computed(() => record.value?.videos[0] ?? null);

// Catatan pendampingan profesional lain untuk tes yang ditampilkan; catatan sendiri tetap di Riwayat tes.
const otherNotes = computed(() =>
  (record.value?.followUps ?? []).filter((note) => String(note.videoSessionId) === String(latest.value?.id) && String(note.author?.id) !== String(auth.user?.id))
);
// Admin hanya membaca: tanpa chat; bilah aksi tidak muncul.
const isAdmin = computed(() => auth.user?.role === "admin");
const canChatAuthors = computed(() => !isAdmin.value);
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

const depressionStatuses: DepressionStatus[] = ["tidak_krisis", "krisis", "percobaan_bunuh_diri"];

function canChangeStatus(session: VideoReportSummary) {
  return session.depressionStatus !== null && ["psychologist", "psychiatrist"].includes(auth.user?.role ?? "");
}

// Tombol di bilah bawah membuka modal berisi daftar status baru dan alasan; status saat ini tidak ditawarkan karena server mengabaikannya.
async function changeStatus(session: VideoReportSummary) {
  const current = session.depressionStatus;
  if (!auth.token || !current) return;
  const picked = await choiceNoteDialog(
    "Ubah status risiko",
    `Status saat ini: ${reportTemplates[current].label}. Tulis alasan perubahan dari peninjauan rekaman video dan transkrip. Alasan ini dicantumkan di laporan peninjauan yang dapat dilihat pasien dan dikirim ke orang tua/wali serta pimpinan kampus.`,
    "Status baru",
    depressionStatuses.filter((key) => key !== current).map((value) => ({ value, label: reportTemplates[value].label })),
    "Ubah status"
  );
  if (!picked) return;
  saving.value = true;
  try {
    await api.updateDepressionStatus(auth.token, session.id, picked.choice, picked.note);
    await load();
    alertDialog("success", "Status risiko diperbarui.");
  } catch (caught) {
    alertDialog("error", caught instanceof Error ? caught.message : "Status risiko gagal diperbarui.");
  } finally {
    saving.value = false;
  }
}

// Chat pasien (header) atau penulis catatan (kartu catatan).
async function openChat(participantId: string) {
  if (!auth.token) return;
  notesSheet.value?.close();
  try {
    const { conversationId } = await api.startConversation(auth.token, participantId);
    await router.push({ path: "/chat", query: { c: String(conversationId) } });
  } catch (caught) {
    alertDialog("error", caught instanceof Error ? caught.message : "Chat tidak dapat dibuka.");
  }
}

function closeOnBackdrop(event: MouseEvent) {
  if (event.target === notesSheet.value) notesSheet.value?.close();
}

onMounted(load);
</script>

<template>
  <div class="relative isolate min-h-[calc(100dvh-4rem)] overflow-x-clip">
    <PageBackground variant="dashboard" overlay="hero-scrim" />
    <header class="sticky top-0 z-20 border-b border-white/60 bg-white/70 shadow-sm backdrop-blur-md lg:top-16 print:hidden">
    <div class="mx-auto flex max-w-page flex-wrap items-center gap-2 px-4 py-3 sm:px-6 lg:px-8">
      <RouterLink :to="isAdmin ? '/hasil-tes' : '/pasien'" class="btn-ghost btn-sm shrink-0" :aria-label="isAdmin ? 'Kembali ke semua hasil tes' : 'Kembali ke daftar pasien'">
        <RiArrowLeftLine class="h-5 w-5" aria-hidden="true" />
      </RouterLink>
      <div class="hidden min-w-[9rem] flex-1 lg:block">
        <p class="truncate text-title-md text-neutral-950">Laporan Hasil Tes</p>
        <p class="truncate text-body-sm text-neutral-600">{{ latest?.recordedAt ? formatDateTime(latest.recordedAt) : "–" }}</p>
      </div>
      <div class="ml-auto flex items-center gap-1">
        <button v-if="latest" class="icon-btn" type="button" aria-label="Unduh PDF" title="Unduh PDF" @click="printReport(latest.recordedAt)">
          <RiDownload2Line aria-hidden="true" />
        </button>
        <RouterLink :to="`/pasien/${patientId}/riwayat`" class="icon-btn" aria-label="Riwayat tes" title="Riwayat tes">
          <RiHistoryLine aria-hidden="true" />
        </RouterLink>
        <button v-if="latest" class="icon-btn lg:hidden" type="button" aria-label="Catatan profesional" title="Catatan profesional" @click="notesSheet?.showModal()">
          <RiStickyNoteLine aria-hidden="true" />
        </button>
        <button v-if="!isAdmin" class="btn-primary btn-sm ml-1" type="button" aria-label="Chat pasien" :disabled="!record" @click="record && openChat(record.patient.id)">
          <RiChat3Line aria-hidden="true" /><span class="sm:hidden">Chat</span><span class="hidden sm:inline">Chat pasien</span>
        </button>
      </div>
    </div>
  </header>

  <div v-if="!record || !latest" class="mx-auto max-w-3xl px-4 py-8">
    <AppAlert v-if="error" tone="danger">{{ error }}</AppAlert>
    <AppLoading v-else-if="!record" class="hero-text text-body-lg">Memuat laporan…</AppLoading>
    <AppAlert v-else tone="info" :title="`${record.patient.fullName} belum mengikuti tes`">
      <p>Laporan tampil di sini setelah pasien menyelesaikan tes rekaman video.</p>
    </AppAlert>
  </div>

  <template v-else>
    <AppAlert v-if="latest.simulation" class="mx-auto mt-6 max-w-3xl print:hidden" tone="warning" title="Simulasi — bukan hasil klinis">
      <p>Laporan ini berasal dari aturan simulasi pengujian aplikasi.</p>
    </AppAlert>
    <VideoResultView :id="latest.id" :key="reportKey" :patient-id="patientId" embedded>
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
    </VideoResultView>
  </template>

  <div
    v-if="latest && canChangeStatus(latest)"
    class="sticky bottom-0 z-20 border-t border-white/60 bg-white/70 pb-[env(safe-area-inset-bottom)] shadow-[0_-1px_2px_rgb(0_0_0/0.05)] backdrop-blur-md print:hidden"
  >
    <div class="mx-auto grid max-w-page gap-2 px-4 py-3 sm:auto-cols-fr sm:grid-flow-col sm:px-6 lg:px-8">
      <button class="btn-outline" type="button" :disabled="saving" @click="changeStatus(latest)">
        <RiEdit2Line aria-hidden="true" />Ubah status risiko
      </button>
    </div>
  </div>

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
  </div>
</template>
