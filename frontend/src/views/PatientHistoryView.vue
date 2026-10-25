<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { RouterLink, useRoute } from "vue-router";
import { RiArrowDownSLine, RiEdit2Line } from "@remixicon/vue";
import AppLoading from "../components/AppLoading.vue";
import AppAlert from "../components/AppAlert.vue";
import PageHeader from "../components/PageHeader.vue";
import ResultScores from "../components/ResultScores.vue";
import ScoreTrendChart from "../components/ScoreTrendChart.vue";
import StatusHistory from "../components/StatusHistory.vue";
import { api } from "../api";
import { alertDialog } from "../dialog";
import { formatDateTime } from "../format";
import { resultRows } from "../resultRows";
import { followUpStatusLabels, roleNames } from "../roleLabels";
import { useAuthStore } from "../stores/auth";
import type { FollowUpNote, FollowUpStatus, PatientRecord } from "../types";

const auth = useAuthStore();
const route = useRoute();
const record = ref<PatientRecord | null>(null);
const error = ref<string | null>(null);

// Satu formulir catatan aktif sekaligus: baru (per laporan) atau ubah (per catatan).
const editor = reactive({ reportId: null as string | null, noteId: null as string | null, status: "no_action" as FollowUpStatus, note: "" });
const saving = ref(false);
const statusOptions = Object.entries(followUpStatusLabels) as Array<[FollowUpStatus, string]>;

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

// Satu baris per tes yang membuka laporan video; hasil dan catatan pendampingan per laporan DASS-21.
const rows = computed(() => (record.value ? resultRows(record.value.reports, record.value.videos) : []));

function notesFor(reportId: string) {
  return record.value?.followUps.filter((note) => String(note.reportId) === String(reportId)) ?? [];
}

function changesFor(reportId: string) {
  return record.value?.statusChanges.filter((change) => String(change.reportId) === String(reportId)) ?? [];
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
    <AppLoading v-else-if="!record" class="mt-8 text-body-lg">Memuat riwayat tes…</AppLoading>

    <template v-if="record">
      <section v-if="record.reports.length > 1" class="mt-8" aria-labelledby="patient-trend-title">
        <h3 id="patient-trend-title" class="text-title-lg text-neutral-950">Perkembangan</h3>
        <div class="mt-4 grid gap-4 md:grid-cols-3">
          <ScoreTrendChart v-for="series in trend" :key="series.key" :label="series.label" :max-score="series.maxScore" :points="series.points" />
        </div>
      </section>

      <section class="mt-8" aria-label="Hasil tes dan pendampingan">
        <p v-if="rows.length === 0" class="mt-2 text-body-lg text-neutral-600">Pasien belum mengikuti tes.</p>

        <!-- Akordeon per tes (pola details seperti ChatView); tes terakhir (baris pertama) terbuka saat halaman dibuka. -->
        <details v-for="(row, index) in rows" :key="row.key" class="group mt-6 border-t border-neutral-100 pt-6" :open="index === 0" :aria-labelledby="row.key">
          <!-- Panah selalu di kanan wadah, juga saat tanggal dan hasil turun menjadi dua baris di ponsel. -->
          <summary class="relative flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 pr-8 [&::-webkit-details-marker]:hidden">
            <h3 :id="row.key" class="text-title-lg text-neutral-950">{{ row.date ? formatDateTime(row.date) : "–" }}</h3>
            <span v-if="row.report?.prediction" class="badge bg-primary-light text-primary-900">Hasil: {{ row.report.prediction.label }}</span>
            <RiArrowDownSLine class="absolute right-0 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-500 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div class="mt-4 flex justify-end">
            <RouterLink
              :to="row.videoId ? `/pasien/${record.patient.id}/hasil/video/${row.videoId}` : `/pasien/${record.patient.id}/hasil/${row.report?.id}`"
              class="btn-outline btn-sm"
            >
              Lihat laporan lengkap
            </RouterLink>
          </div>

          <template v-if="row.report">
            <ResultScores class="mt-4" :results="row.report.results" />
            <StatusHistory
              class="mt-5"
              :changes="changesFor(row.report.id)"
              :report-path="row.videoId ? `/pasien/${record.patient.id}/hasil/video/${row.videoId}` : undefined"
            />

            <div class="mt-5 space-y-3">
              <div v-for="note in notesFor(row.report.id)" :key="note.id" class="rounded-surface border border-neutral-100 bg-neutral-light p-4">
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

            <form v-if="editor.reportId === row.report.id" class="card mt-4 space-y-4 p-5" @submit.prevent="saveNote">
              <h4 class="text-title-md text-neutral-950">{{ editor.noteId ? "Ubah catatan pendampingan" : "Catatan pendampingan baru" }}</h4>
              <div class="field sm:max-w-sm">
                <label :for="`status-${row.report.id}`" class="field-label">Status tindak lanjut</label>
                <select :id="`status-${row.report.id}`" v-model="editor.status" class="input">
                  <option v-for="[value, label] in statusOptions" :key="value" :value="value">{{ label }}</option>
                </select>
              </div>
              <div class="field">
                <label :for="`note-${row.report.id}`" class="field-label">Hasil pendampingan</label>
                <textarea :id="`note-${row.report.id}`" v-model="editor.note" class="input" maxlength="5000" required />
                <p class="field-hint">Hanya terlihat oleh profesional yang ditugaskan kepada pasien ini.</p>
              </div>
              <div class="flex flex-wrap gap-3">
                <button class="btn-primary" type="submit" :disabled="saving || !editor.note.trim()">{{ saving ? "Menyimpan…" : "Simpan catatan" }}</button>
                <button class="btn-outline" type="button" @click="closeEditor">Batal</button>
              </div>
            </form>
            <button v-else class="btn-outline btn-sm mt-4" type="button" @click="openNew(row.report!.id)">Tambah catatan pendampingan</button>
          </template>
        </details>
      </section>
    </template>
  </section>
</template>
