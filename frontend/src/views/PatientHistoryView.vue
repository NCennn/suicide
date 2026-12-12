<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { RouterLink, useRoute } from "vue-router";
import { RiArrowDownSLine, RiEdit2Line } from "@remixicon/vue";
import AppLoading from "../components/AppLoading.vue";
import AppAlert from "../components/AppAlert.vue";
import FollowUpNoteCard from "../components/FollowUpNoteCard.vue";
import PageBackground from "../components/PageBackground.vue";
import PageHeader from "../components/PageHeader.vue";
import StatusHistory from "../components/StatusHistory.vue";
import { api } from "../api";
import { alertDialog } from "../dialog";
import { formatDateTime } from "../format";
import { followUpStatusLabels } from "../roleLabels";
import { useAuthStore } from "../stores/auth";
import type { FollowUpNote, FollowUpStatus, PatientRecord, VideoReportSummary } from "../types";
import { mainResult, reportTemplate } from "../videoReportTemplates";

const auth = useAuthStore();
const route = useRoute();
const record = ref<PatientRecord | null>(null);
const error = ref<string | null>(null);

// Admin hanya membaca (keputusan 2026-10-28): tanpa formulir catatan pendampingan; server juga menolaknya.
const isAdmin = computed(() => auth.user?.role === "admin");
// Satu formulir catatan aktif sekaligus: baru (per tes) atau ubah (per catatan).
const editor = reactive({ videoSessionId: null as string | null, noteId: null as string | null, status: "no_action" as FollowUpStatus, note: "" });
const saving = ref(false);
const statusOptions = Object.entries(followUpStatusLabels) as Array<[FollowUpStatus, string]>;

// Satu baris per tes (rekaman yang sudah diskrining); catatan pendampingan dan riwayat status per rekaman.
const rows = computed(() => record.value?.videos ?? []);

// Status terkini: perubahan terbaru oleh profesional, atau hasil awal model.
function currentLabel(video: VideoReportSummary) {
  const status = (video.simulation ? null : changesFor(video.id)[0]?.to) ?? mainResult(video.results)?.prediction;
  return reportTemplate(status)?.label ?? null;
}

function notesFor(videoId: string) {
  return record.value?.followUps.filter((note) => String(note.videoSessionId) === String(videoId)) ?? [];
}

function changesFor(videoId: string) {
  return record.value?.statusChanges.filter((change) => String(change.videoSessionId) === String(videoId)) ?? [];
}

// Tab per tes di ponsel/tablet: riwayat status bila status tes pernah diubah, selain itu catatan pendampingan.
const panels = reactive<Record<string, "status" | "catatan">>({});

function panelFor(videoId: string) {
  return panels[videoId] ?? (changesFor(videoId).length ? "status" : "catatan");
}

// Label "Catatan" (bukan "Catatan pendampingan") agar dua tab muat satu baris di ponsel 360px.
function tabsFor(videoId: string) {
  return [
    { key: "status", label: "Riwayat status", count: changesFor(videoId).length },
    { key: "catatan", label: "Catatan", count: notesFor(videoId).length }
  ] as const;
}

function isAuthor(note: FollowUpNote) {
  return String(note.author?.id) === String(auth.user?.id);
}

function openNew(videoSessionId: string) {
  Object.assign(editor, { videoSessionId, noteId: null, status: "no_action", note: "" });
}

function openEdit(note: FollowUpNote) {
  Object.assign(editor, { videoSessionId: note.videoSessionId, noteId: note.id, status: note.status, note: note.note });
}

function closeEditor() {
  Object.assign(editor, { videoSessionId: null, noteId: null, note: "" });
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
  if (!auth.token || !editor.videoSessionId) return;
  saving.value = true;
  try {
    const payload = { status: editor.status, note: editor.note };
    if (editor.noteId) await api.updateFollowUp(auth.token, editor.noteId, payload);
    else await api.createFollowUp(auth.token, editor.videoSessionId, payload);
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
  <div class="relative isolate min-h-[calc(100dvh-4rem)] overflow-x-clip">
    <PageBackground variant="chat" overlay="hero-scrim" />
    <PageHeader
      title-id="history-title"
      :title="record ? `Riwayat tes ${record.patient.fullName}` : 'Riwayat tes'"
      :to="`/pasien/${route.params.id}`"
      back-label="Kembali ke pasien"
    />
    <section class="page [&>:first-child]:mt-0" aria-labelledby="history-title">
      <AppAlert v-if="error" class="mt-8" tone="danger">{{ error }}</AppAlert>
      <AppLoading v-else-if="!record" class="hero-text mt-8 text-body-lg">Memuat riwayat tes…</AppLoading>

      <template v-if="record">
        <section class="mt-8" aria-label="Hasil tes dan pendampingan">
          <p v-if="rows.length === 0" class="card mt-2 p-6 text-body-lg text-neutral-800">Pasien belum mengikuti tes.</p>

        <!-- Akordeon per tes (pola details seperti ChatView); tes terakhir (baris pertama) terbuka saat halaman dibuka. -->
        <details v-for="(row, index) in rows" :key="row.id" class="group mt-6 border-t border-neutral-100 pt-6" :open="index === 0" :aria-labelledby="`test-${row.id}`">
          <!-- Panah selalu di kanan wadah, juga saat tanggal dan hasil turun menjadi dua baris di ponsel. -->
          <summary class="relative flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 pr-8 [&::-webkit-details-marker]:hidden">
            <h3 :id="`test-${row.id}`" class="text-title-lg text-neutral-950">{{ row.recordedAt ? formatDateTime(row.recordedAt) : "–" }}</h3>
            <span v-if="row.simulation" class="block text-label-sm text-neutral-800">Simulasi — bukan hasil klinis</span>
            <span v-if="currentLabel(row)" class="badge bg-primary-light text-primary-900">Hasil: {{ currentLabel(row) }}</span>
            <RiArrowDownSLine class="absolute right-0 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-500 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div class="mt-4 flex justify-end">
            <RouterLink :to="`/pasien/${record.patient.id}/hasil/video/${row.id}`" class="btn-outline btn-sm">
              Lihat laporan lengkap
            </RouterLink>
          </div>

          <template v-if="row">
            <!-- Ponsel/tablet: riwayat status dan catatan pendampingan dipisah tab (pola tab PatientsView); desktop menampilkan keduanya berurutan. -->
            <div class="mt-5 grid grid-cols-2 gap-1 rounded-control bg-neutral-light p-1 sm:inline-grid lg:hidden" role="tablist" aria-label="Riwayat status dan catatan pendampingan">
              <button
                v-for="tab in tabsFor(row.id)"
                :id="`tab-${tab.key}-${row.id}`"
                :key="tab.key"
                type="button"
                role="tab"
                :aria-selected="panelFor(row.id) === tab.key"
                :aria-controls="`panel-${tab.key}-${row.id}`"
                class="min-h-10 rounded-control px-2 text-label-md transition-colors sm:px-4"
                :class="panelFor(row.id) === tab.key ? 'bg-white text-primary-800 shadow-sm' : 'text-neutral-600 hover:text-neutral-950'"
                @click="panels[row.id] = tab.key"
              >
                {{ tab.label }} ({{ tab.count }})
              </button>
            </div>

            <div
              :id="`panel-status-${row.id}`"
              class="mt-4 lg:mt-5"
              :class="{ 'max-lg:hidden': panelFor(row.id) !== 'status' }"
              role="tabpanel"
              :aria-labelledby="`tab-status-${row.id}`"
            >
              <StatusHistory
                tabbed
                :changes="changesFor(row.id)"
                :report-path="`/pasien/${record.patient.id}/hasil/video/${row.id}`"
              />
              <p v-if="!changesFor(row.id).length" class="text-body-md text-neutral-600 lg:hidden">Belum ada perubahan status.</p>
            </div>

            <div
              :id="`panel-catatan-${row.id}`"
              class="mt-4 lg:mt-5"
              :class="{ 'max-lg:hidden': panelFor(row.id) !== 'catatan' }"
              role="tabpanel"
              :aria-labelledby="`tab-catatan-${row.id}`"
            >
              <div class="space-y-3">
                <FollowUpNoteCard v-for="note in notesFor(row.id)" :key="note.id" :note="note">
                  <button v-if="isAuthor(note) && editor.noteId !== note.id" class="btn-ghost btn-sm mt-2" type="button" @click="openEdit(note)">
                    <RiEdit2Line aria-hidden="true" />Ubah catatan
                  </button>
                </FollowUpNoteCard>
              </div>
              <p v-if="!notesFor(row.id).length" class="text-body-md text-neutral-600 lg:hidden">Belum ada catatan pendampingan.</p>

              <form v-if="editor.videoSessionId === row.id" class="card mt-4 space-y-4 p-5" @submit.prevent="saveNote">
                <h4 class="text-title-md text-neutral-950">{{ editor.noteId ? "Ubah catatan pendampingan" : "Catatan pendampingan baru" }}</h4>
                <div class="field sm:max-w-sm">
                  <label :for="`status-${row.id}`" class="field-label">Status tindak lanjut</label>
                  <select :id="`status-${row.id}`" v-model="editor.status" class="input">
                    <option v-for="[value, label] in statusOptions" :key="value" :value="value">{{ label }}</option>
                  </select>
                </div>
                <div class="field">
                  <label :for="`note-${row.id}`" class="field-label">Hasil pendampingan</label>
                  <textarea :id="`note-${row.id}`" v-model="editor.note" class="input" maxlength="5000" required />
                  <p class="field-hint">Hanya terlihat oleh profesional yang ditugaskan kepada pasien ini dan admin.</p>
                </div>
                <div class="flex flex-wrap gap-3">
                  <button class="btn-primary" type="submit" :disabled="saving || !editor.note.trim()">{{ saving ? "Menyimpan…" : "Simpan catatan" }}</button>
                  <button class="btn-outline" type="button" @click="closeEditor">Batal</button>
                </div>
              </form>
              <button v-else-if="!isAdmin" class="btn-outline btn-sm mt-4" type="button" @click="openNew(row.id)">Tambah catatan pendampingan</button>
            </div>
          </template>
        </details>
      </section>
    </template>
    </section>
  </div>
</template>
