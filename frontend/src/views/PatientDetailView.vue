<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { RiArrowLeftLine, RiChat3Line, RiEdit2Line } from "@remixicon/vue";
import AppAlert from "../components/AppAlert.vue";
import ConsultationStepper from "../components/ConsultationStepper.vue";
import ResultScores from "../components/ResultScores.vue";
import ScoreTrendChart from "../components/ScoreTrendChart.vue";
import { api } from "../api";
import { formatDateTime } from "../format";
import { followUpStatusLabels, roleNames } from "../roleLabels";
import { useAuthStore } from "../stores/auth";
import type { Consultation, FollowUpNote, FollowUpStatus, PatientRecord } from "../types";

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();
const record = ref<PatientRecord | null>(null);
const error = ref<string | null>(null);
const actionError = ref<string | null>(null);

// Satu formulir catatan aktif sekaligus: baru (per laporan) atau ubah (per catatan).
const editor = reactive({ reportId: null as string | null, noteId: null as string | null, status: "no_action" as FollowUpStatus, note: "" });
const saving = ref(false);
const statusOptions = Object.entries(followUpStatusLabels) as Array<[FollowUpStatus, string]>;

const sexLabel = computed(() => ({ male: "Laki-laki", female: "Perempuan" })[record.value?.patient.sex ?? "male"]);
const trend = computed(() => {
  const reports = record.value?.reports.slice(0, 10).reverse() ?? [];
  const keys = reports[reports.length - 1]?.results ?? [];
  return keys.map((subscale) => ({
    key: subscale.key,
    label: subscale.label,
    maxScore: subscale.maxScore,
    points: reports.flatMap((report) => {
      const result = report.results.find((item) => item.key === subscale.key);
      return result ? [{ date: report.createdAt, score: result.score, category: result.category }] : [];
    })
  }));
});

function notesFor(reportId: string) {
  return record.value?.followUps.filter((note) => String(note.reportId) === String(reportId)) ?? [];
}

function isAuthor(note: FollowUpNote) {
  return String(note.author?.id) === String(auth.user?.id);
}

function openNew(reportId: string) {
  Object.assign(editor, { reportId, noteId: null, status: "no_action", note: "" });
}

function openEdit(note: FollowUpNote) {
  Object.assign(editor, { reportId: note.reportId, noteId: note.id, status: note.status, note: note.note });
}

function closeEditor() {
  Object.assign(editor, { reportId: null, noteId: null, note: "" });
}

async function load() {
  if (!auth.token) return;
  try {
    record.value = await api.patientRecord(auth.token, String(route.params.id));
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Data pasien tidak ditemukan.";
  }
}

async function saveNote() {
  if (!auth.token || !editor.reportId) return;
  saving.value = true;
  actionError.value = null;
  try {
    const payload = { status: editor.status, note: editor.note };
    if (editor.noteId) await api.updateFollowUp(auth.token, editor.noteId, payload);
    else await api.createFollowUp(auth.token, editor.reportId, payload);
    closeEditor();
    await load();
  } catch (caught) {
    actionError.value = caught instanceof Error ? caught.message : "Catatan gagal disimpan.";
  } finally {
    saving.value = false;
  }
}

// Aksi tahap hanya untuk profesional di tahap aktif; server tetap memvalidasi ulang.
// Rujukan berjenjang: dosen -> psikolog (hanya hasil sedang-berat), psikolog -> psikiater.
function nextStage(consultation: Consultation): "psikolog" | "psikiater" | null {
  if (auth.user?.role === "lecturer" && consultation.track === "lecturer_then_psychologist" && consultation.status === "with_lecturer") return "psikolog";
  if (auth.user?.role === "psychologist" && consultation.status === "with_psychologist") return "psikiater";
  return null;
}

function canRecommend(consultation: Consultation) {
  return nextStage(consultation) !== null;
}

const stageByRole: Partial<Record<string, Consultation["status"]>> = {
  lecturer: "with_lecturer",
  psychologist: "with_psychologist",
  psychiatrist: "with_psychiatrist"
};

function canComplete(consultation: Consultation) {
  return consultation.status === stageByRole[auth.user?.role ?? ""];
}

async function advance(consultation: Consultation, action: "recommend" | "complete") {
  if (!auth.token) return;
  const question =
    action === "recommend"
      ? `Rekomendasikan pasien ini ke ${nextStage(consultation)}? Pasien dan orang tua/wali akan diberi tahu.`
      : "Tandai konsultasi selesai? Alur berakhir di tahap ini (tidak dirujuk lebih lanjut). Pasien dan orang tua/wali akan diberi tahu.";
  if (!window.confirm(question)) return;
  saving.value = true;
  actionError.value = null;
  try {
    if (action === "recommend" && nextStage(consultation) === "psikiater") await api.recommendPsychiatrist(auth.token, consultation.id);
    else if (action === "recommend") await api.recommendPsychologist(auth.token, consultation.id);
    else await api.completeConsultation(auth.token, consultation.id);
    await load();
  } catch (caught) {
    actionError.value = caught instanceof Error ? caught.message : "Tahap konsultasi gagal diperbarui.";
  } finally {
    saving.value = false;
  }
}

async function openChat() {
  if (!auth.token || !record.value) return;
  actionError.value = null;
  try {
    const { conversationId } = await api.startConversation(auth.token, record.value.patient.id);
    await router.push({ path: "/chat", query: { c: String(conversationId) } });
  } catch (caught) {
    actionError.value = caught instanceof Error ? caught.message : "Chat tidak dapat dibuka.";
  }
}

onMounted(load);
</script>

<template>
  <section class="page max-w-4xl" aria-labelledby="patient-title">
    <RouterLink to="/pasien" class="text-link"><RiArrowLeftLine class="h-5 w-5" aria-hidden="true" />Pasien saya</RouterLink>

    <AppAlert v-if="error" class="mt-8" tone="danger">{{ error }}</AppAlert>
    <p v-else-if="!record" class="mt-8 text-body-lg text-neutral-500" role="status">Memuat data pasien…</p>

    <template v-if="record">
      <div class="mt-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 id="patient-title" class="page-title">{{ record.patient.fullName }}</h1>
          <p class="page-lead">{{ record.patient.email }}</p>
        </div>
        <button class="btn-outline" type="button" @click="openChat"><RiChat3Line aria-hidden="true" />Chat pasien</button>
      </div>

      <dl class="card mt-6 grid gap-x-6 gap-y-4 p-6 sm:grid-cols-2">
        <div><dt class="text-label-md text-neutral-500">Nomor mahasiswa</dt><dd class="text-body-lg text-neutral-950">{{ record.patient.studentId ?? "Belum diisi" }}</dd></div>
        <div><dt class="text-label-md text-neutral-500">Universitas</dt><dd class="text-body-lg text-neutral-950">{{ record.patient.university ?? "Belum diisi" }}</dd></div>
        <div><dt class="text-label-md text-neutral-500">Jenis kelamin</dt><dd class="text-body-lg text-neutral-950">{{ record.patient.sex ? sexLabel : "Belum diisi" }}</dd></div>
        <div><dt class="text-label-md text-neutral-500">No. handphone</dt><dd class="text-body-lg text-neutral-950">{{ record.patient.phone ?? "Belum diisi" }}</dd></div>
      </dl>

      <AppAlert v-if="actionError" class="mt-6" tone="danger">{{ actionError }}</AppAlert>

      <section v-if="record.reports.length > 1" class="mt-10" aria-labelledby="patient-trend-title">
        <h2 id="patient-trend-title" class="section-title">Perkembangan</h2>
        <div class="mt-4 grid gap-4 md:grid-cols-3">
          <ScoreTrendChart v-for="series in trend" :key="series.key" :label="series.label" :max-score="series.maxScore" :points="series.points" />
        </div>
      </section>

      <section class="mt-10" aria-labelledby="patient-reports-title">
        <h2 id="patient-reports-title" class="section-title">Hasil kuesioner dan pendampingan</h2>
        <p v-if="record.reports.length === 0" class="mt-2 text-body-lg text-neutral-600">Pasien belum mengisi kuesioner.</p>

        <article v-for="report in record.reports" :key="report.id" class="mt-6 border-t border-neutral-100 pt-6" :aria-labelledby="`report-${report.id}`">
          <div class="flex flex-wrap items-baseline justify-between gap-2">
            <h3 :id="`report-${report.id}`" class="text-title-lg text-neutral-950">{{ formatDateTime(report.createdAt) }}</h3>
            <span v-if="report.prediction" class="badge bg-primary-light text-primary-900">Prediksi: {{ report.prediction.label }}</span>
          </div>
          <ResultScores class="mt-4" :results="report.results" />

          <div v-if="report.consultation" class="card mt-5 p-5">
            <h4 class="text-title-md text-neutral-950">Alur konsultasi</h4>
            <ConsultationStepper class="mt-4" :consultation="report.consultation" />
            <div v-if="canRecommend(report.consultation) || canComplete(report.consultation)" class="mt-5 flex flex-wrap gap-3">
              <button
                v-if="canRecommend(report.consultation)"
                class="btn-primary btn-sm"
                type="button"
                :disabled="saving"
                @click="advance(report.consultation, 'recommend')"
              >
                Rekomendasikan ke {{ nextStage(report.consultation) }}
              </button>
              <button
                v-if="canComplete(report.consultation)"
                class="btn-outline btn-sm"
                type="button"
                :disabled="saving"
                @click="advance(report.consultation, 'complete')"
              >
                {{ canRecommend(report.consultation) ? "Selesai tanpa rujukan" : "Tandai selesai" }}
              </button>
            </div>
          </div>

          <div class="mt-5 space-y-3">
            <div v-for="note in notesFor(report.id)" :key="note.id" class="rounded-surface border border-neutral-100 bg-neutral-light p-4">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="badge bg-white text-neutral-800">{{ followUpStatusLabels[note.status] }}</span>
                <span class="text-body-sm text-neutral-500">
                  {{ note.author ? `${note.author.fullName} (${roleNames[note.author.role]})` : "" }}, {{ formatDateTime(note.updatedAt) }}
                </span>
              </div>
              <p class="mt-2 whitespace-pre-line text-body-lg text-neutral-800">{{ note.note }}</p>
              <button v-if="isAuthor(note) && editor.noteId !== note.id" class="btn-ghost btn-sm mt-2" type="button" @click="openEdit(note)">
                <RiEdit2Line aria-hidden="true" />Ubah catatan
              </button>
            </div>
          </div>

          <form v-if="editor.reportId === report.id" class="card mt-4 space-y-4 p-5" @submit.prevent="saveNote">
            <h4 class="text-title-md text-neutral-950">{{ editor.noteId ? "Ubah catatan pendampingan" : "Catatan pendampingan baru" }}</h4>
            <div class="field sm:max-w-sm">
              <label :for="`status-${report.id}`" class="field-label">Status tindak lanjut</label>
              <select :id="`status-${report.id}`" v-model="editor.status" class="input">
                <option v-for="[value, label] in statusOptions" :key="value" :value="value">{{ label }}</option>
              </select>
            </div>
            <div class="field">
              <label :for="`note-${report.id}`" class="field-label">Hasil pendampingan</label>
              <textarea :id="`note-${report.id}`" v-model="editor.note" class="input" maxlength="5000" required />
              <p class="field-hint">Hanya terlihat oleh profesional yang ditugaskan kepada pasien ini.</p>
            </div>
            <div class="flex flex-wrap gap-3">
              <button class="btn-primary" type="submit" :disabled="saving || !editor.note.trim()">{{ saving ? "Menyimpan…" : "Simpan catatan" }}</button>
              <button class="btn-outline" type="button" @click="closeEditor">Batal</button>
            </div>
          </form>
          <button v-else class="btn-outline btn-sm mt-4" type="button" @click="openNew(report.id)">Tambah catatan pendampingan</button>
        </article>
      </section>
    </template>
  </section>
</template>
