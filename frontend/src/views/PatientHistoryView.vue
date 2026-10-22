<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { RiEdit2Line } from "@remixicon/vue";
import AppAlert from "../components/AppAlert.vue";
import PageHeader from "../components/PageHeader.vue";
import ResultScores from "../components/ResultScores.vue";
import ScoreTrendChart from "../components/ScoreTrendChart.vue";
import { api } from "../api";
import { alertDialog } from "../dialog";
import { formatDateTime, modelLabel } from "../format";
import { followUpStatusLabels, roleNames } from "../roleLabels";
import { useAuthStore } from "../stores/auth";
import type { FollowUpNote, FollowUpStatus, PatientRecord } from "../types";
import { mainResult, reportTemplates } from "../videoReportTemplates";

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();
const record = ref<PatientRecord | null>(null);
const error = ref<string | null>(null);

// Satu formulir catatan aktif sekaligus: baru (per laporan) atau ubah (per catatan).
const editor = reactive({ reportId: null as string | null, noteId: null as string | null, status: "no_action" as FollowUpStatus, note: "" });
const saving = ref(false);
const statusOptions = Object.entries(followUpStatusLabels) as Array<[FollowUpStatus, string]>;

const classLabel = (label: string) => reportTemplates[label]?.label ?? modelLabel(label);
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

const tabs = [
  { key: "dass", label: "DASS-21" },
  { key: "video", label: "Rekaman video" }
] as const;
// Tab disimpan di URL agar muat ulang dan tombol kembali dari laporan membuka tab yang sama.
const tab = computed(() => (route.query.tab === "video" ? "video" : "dass"));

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
  try {
    const payload = { status: editor.status, note: editor.note };
    if (editor.noteId) await api.updateFollowUp(auth.token, editor.noteId, payload);
    else await api.createFollowUp(auth.token, editor.reportId, payload);
    closeEditor();
    await load();
  } catch (caught) {
    alertDialog("error", caught instanceof Error ? caught.message : "Catatan gagal disimpan.");
  } finally {
    saving.value = false;
  }
}

onMounted(load);
</script>

<template>
  <PageHeader
    title-id="history-title"
    :title="record ? `Riwayat tes ${record.patient.fullName}` : 'Riwayat tes'"
    :to="`/pasien/${route.params.id}`"
    back-label="Kembali ke pasien"
  />
  <section class="page [&>:first-child]:mt-0" aria-labelledby="history-title">
    <AppAlert v-if="error" class="mt-8" tone="danger">{{ error }}</AppAlert>
    <p v-else-if="!record" class="mt-8 text-body-lg text-neutral-500" role="status">Memuat riwayat tes…</p>

    <template v-if="record">
      <div class="mt-4 inline-grid grid-cols-2 gap-1 rounded-control bg-neutral-light p-1" role="tablist" aria-label="Jenis tes">
        <button
          v-for="item in tabs"
          :id="`tab-${item.key}`"
          :key="item.key"
          type="button"
          role="tab"
          :aria-selected="tab === item.key"
          :aria-controls="`panel-${item.key}`"
          class="min-h-10 rounded-control px-4 text-label-md transition-colors"
          :class="tab === item.key ? 'bg-white text-primary-800 shadow-sm' : 'text-neutral-600 hover:text-neutral-950'"
          @click="router.replace({ query: { tab: item.key } })"
        >
          {{ item.label }} ({{ item.key === "video" ? record.videos.length : record.reports.length }})
        </button>
      </div>

      <div v-if="tab === 'dass'" id="panel-dass" role="tabpanel" aria-labelledby="tab-dass">
        <section v-if="record.reports.length > 1" class="mt-8" aria-labelledby="patient-trend-title">
          <h3 id="patient-trend-title" class="text-title-lg text-neutral-950">Perkembangan</h3>
          <div class="mt-4 grid gap-4 md:grid-cols-3">
            <ScoreTrendChart v-for="series in trend" :key="series.key" :label="series.label" :max-score="series.maxScore" :points="series.points" />
          </div>
        </section>

        <section class="mt-8" aria-label="Hasil DASS-21 dan pendampingan">
          <p v-if="record.reports.length === 0" class="mt-2 text-body-lg text-neutral-600">Pasien belum mengisi kuesioner.</p>

          <article v-for="report in record.reports" :key="report.id" class="mt-6 border-t border-neutral-100 pt-6" :aria-labelledby="`report-${report.id}`">
            <div class="flex flex-wrap items-baseline justify-between gap-2">
              <h3 :id="`report-${report.id}`" class="text-title-lg text-neutral-950">{{ formatDateTime(report.createdAt) }}</h3>
              <span v-if="report.prediction" class="badge bg-primary-light text-primary-900">Prediksi: {{ report.prediction.label }}</span>
            </div>
            <RouterLink :to="`/pasien/${record.patient.id}/hasil/${report.id}`" class="btn-outline btn-sm mt-4">Lihat laporan lengkap</RouterLink>
            <ResultScores class="mt-4" :results="report.results" />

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
      </div>

      <section v-else id="panel-video" role="tabpanel" aria-labelledby="tab-video" class="mt-8">
        <p v-if="record.videos.length === 0" class="mt-2 text-body-lg text-neutral-600">Belum ada laporan rekaman video.</p>

        <article v-for="video in record.videos" :key="video.id" class="mt-6 border-t border-neutral-100 pt-6" :aria-labelledby="`video-${video.id}`">
          <div class="flex flex-wrap items-baseline justify-between gap-2">
            <h3 :id="`video-${video.id}`" class="text-title-lg text-neutral-950">{{ video.recordedAt ? formatDateTime(video.recordedAt) : "–" }}</h3>
            <span v-if="mainResult(video.results)" class="badge bg-primary-light text-primary-900">
              Prediksi: {{ classLabel(mainResult(video.results)!.prediction) }}
            </span>
          </div>
          <p class="mt-2 text-body-sm text-neutral-500">Model eksperimen, belum tervalidasi. {{ video.disclaimer }}</p>
          <RouterLink :to="`/pasien/${record.patient.id}/hasil/video/${video.id}`" class="btn-outline btn-sm mt-4">Lihat laporan lengkap</RouterLink>
        </article>
      </section>
    </template>
  </section>
</template>
