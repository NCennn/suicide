<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { RouterLink, useRoute } from "vue-router";
import { RiArrowLeftLine, RiArrowRightSLine, RiBookOpenLine, RiChat3Line, RiDownload2Line } from "@remixicon/vue";
import AppLoading from "../components/AppLoading.vue";
import AppAlert from "../components/AppAlert.vue";
import ConsultationStepper from "../components/ConsultationStepper.vue";
import PatientBio from "../components/PatientBio.vue";
import ReportScoreProfile from "../components/ReportScoreProfile.vue";
import ReportSheet from "../components/ReportSheet.vue";
import { api } from "../api";
import { formatDateTime, formatDuration } from "../format";
import { printReport } from "../printReport";
import { roleNames } from "../roleLabels";
import { reportBands } from "../scoreScale";
import { useAuthStore } from "../stores/auth";
import type { CategoryBand, DepressionStatusChange, PatientProfileData, QuestionnaireReport, QuestionnaireVersion, VideoSessionDetail } from "../types";
import { detectKeywords, mainResult, reportTemplate, videoReportTemplateVersion, wellbeingTips } from "../videoReportTemplates";

// Halaman pasien (/pasien/:id) menyematkan laporan tes terakhir: id dari props, header dan navigasi bawah milik halaman itu.
const props = defineProps<{ patientId?: string; id?: string; embedded?: boolean; shared?: boolean }>();
const route = useRoute();
const auth = useAuthStore();
// Laporan untuk WhatsApp orang tua dan pimpinan kampus (/laporan/whatsapp, Docs/06 keputusan M): data disisipkan worker sebelum
// halaman dimuat, jadi tanpa login dan tanpa API. Server hanya mengirim data hasil; bagian indikator video, rekaman, dan transkrip disembunyikan.
type SharedReport = {
  session: VideoSessionDetail;
  report: QuestionnaireReport | null;
  questionnaire: QuestionnaireVersion | null;
  patient: { fullName: string; email: string } & Partial<PatientProfileData>;
  // Pesan perubahan status: perubahan yang dilaporkan, beserta catatan profesional.
  statusChange: DepressionStatusChange | null;
};
const sharedReport = props.shared ? ((window as Window & { __KALBU_REPORT__?: SharedReport }).__KALBU_REPORT__ ?? null) : null;
const session = ref<VideoSessionDetail | null>(null);
// Laporan DASS-21 dari tes yang sama; menentukan hasil tes.
const report = ref<QuestionnaireReport | null>(null);
const bands = ref<Record<string, CategoryBand[]> | null>(null);
const error = ref<string | null>(null);
const videoUrl = ref<string | null>(null);
const videoLoading = ref(false);
const videoError = ref<string | null>(null);
// Diisi saat dibuka profesional dari halaman pasien (/pasien/:patientId/hasil/video/:id).
const patientId = props.patientId ?? (route.params.patientId ? String(route.params.patientId) : null);
// Laporan video adalah hasil tes; TestView membuka halaman ini dengan ?baru=1 setelah kuesioner dikirim.
const justSaved = computed(() => route.query.baru === "1");

// Prediksi model video tidak ditampilkan di laporan; hanya dipakai untuk memunculkan kontak darurat.
const main = computed(() => mainResult(session.value?.screeningReport?.results ?? []));
// Laporan peninjauan (Docs/06 keputusan P dan Q): setelah psikolog internal/psikolog/psikiater mengubah status, laporan tes dibuka sebagai
// laporan perubahan terbaru (yang lain lewat ?perubahan=id dari Riwayat tes): dengan alasan, tanpa skor DASS-21, indikator video,
// rekaman, dan transkrip. ?perubahan=awal: laporan hasil tes sebelum perubahan pertama.
const change = computed(() => {
  if (props.shared) return sharedReport?.statusChange ?? null;
  if (route.query.perubahan === "awal") return null;
  const changes = session.value?.statusChanges ?? [];
  return changes.find((item) => String(item.id) === route.query.perubahan) ?? changes[0] ?? null;
});
// Hasil tes dari DASS-21, kecuali di laporan peninjauan.
const template = computed(() => reportTemplate(change.value?.to ?? report.value?.prediction?.status));
const title = computed(() => (change.value ? "Laporan peninjauan profesional" : "Laporan hasil tes"));
const reviewer = computed(() => {
  const by = change.value?.changedBy;
  return by ? `${by.fullName} (${roleNames[by.role]})` : "profesional pendamping";
});
// Catatan penutup satu paragraf; disclaimer DASS-21 tidak dipakai di laporan peninjauan.
const closingNote = computed(() => {
  const disclaimer = "Bukan diagnosis. Untuk penanganan lebih lanjut, konsultasikan dengan psikolog atau psikiater profesional.";
  return change.value ? `Dokumen ini disusun berdasarkan analisis yang dilakukan oleh ${reviewer.value}. ${disclaimer}` : report.value?.disclaimer || disclaimer;
});
const transcript = computed(() => session.value?.screeningReport?.transcript || session.value?.transcript || "");
const transcriptSource = computed(() => {
  const report = session.value?.screeningReport;
  if (report?.transcript) return `Whisper ${report.whisper_model ?? "large-v3"} (server)`;
  const engine = session.value?.transcriptEngine;
  return engine === "on-device" ? "Browser, di perangkat" : engine === "cloud" ? "Browser, cloud" : "–";
});
const recordedAt = computed(() => (session.value?.recordedAt ? formatDateTime(session.value.recordedAt) : "–"));
const meta = computed(() => [
  // Satu tes bisa punya beberapa laporan peninjauan; nomornya dibedakan dengan id perubahan.
  { label: "No. laporan", value: change.value ? `${session.value?.id}-${change.value.id}` : (session.value?.id ?? "–") },
  { label: "Tanggal tes", value: recordedAt.value },
  ...(change.value ? [{ label: "Tanggal peninjauan", value: formatDateTime(change.value.changedAt) }] : [])
]);

// Persentase tiap ekspresi dari seluruh sampel overlay, terbesar dulu.
const expressions = computed(() => {
  const counts = Object.entries(session.value?.expressionSummary ?? {}) as [string, number][];
  const total = counts.reduce((sum, [, n]) => sum + n, 0);
  return total ? counts.map(([label, n]) => ({ label, share: Math.round((n / total) * 100) })).sort((a, b) => b.share - a.share) : [];
});
const keywords = computed(() => detectKeywords(transcript.value));
const keywordTotal = computed(() => keywords.value.filter((hit) => !hit.crisis).reduce((sum, hit) => sum + hit.count, 0));
const hasCrisisWords = computed(() => keywords.value.some((hit) => hit.crisis));
// Hanya ekspresi bermakna; Netral/Tidak terdeteksi bukan indikator.
const expressionList = computed(() =>
  expressions.value
    .filter((item) => ["Senang", "Sedih", "Marah"].includes(item.label) && item.share > 0)
    .map((item) => `${item.label === "Marah" ? "Marah/kesal" : item.label} ${item.share}%`)
    .join(", ")
);
// Kontak darurat juga muncul bila model video (tidak ditampilkan) menandai wajib penanganan.
const urgent = computed(() => Boolean(template.value?.urgent || reportTemplate(main.value?.prediction)?.urgent || hasCrisisWords.value || main.value?.rule?.group === "perlu_perhatian"));

function hitList(crisis: boolean) {
  return keywords.value
    .filter((hit) => hit.crisis === crisis)
    .map((hit) => `“${hit.keyword}” (${hit.count}×)`)
    .join(", ");
}

onMounted(async () => {
  if (props.shared) {
    if (!sharedReport) error.value = "Data laporan tidak tersedia.";
    else {
      report.value = sharedReport.report;
      bands.value = sharedReport.report ? reportBands(sharedReport.questionnaire, sharedReport.report.scoringVersion) : null;
      session.value = sharedReport.session;
    }
    return;
  }
  if (!auth.token) return;
  try {
    const id = props.id ?? String(route.params.id);
    const detail = (await (patientId ? api.careVideoSession(auth.token, patientId, id) : api.myVideoSession(auth.token, id))).session;
    // DASS-21 dimuat sebelum halaman tampil agar kartu hasil tidak sempat menampilkan "belum tersedia".
    if (detail.reportId) {
      const [dass, active] = await Promise.all([
        patientId ? api.careReport(auth.token, patientId, detail.reportId) : api.myQuestionnaireReport(auth.token, detail.reportId),
        api.activeQuestionnaire(auth.token).catch(() => null)
      ]);
      report.value = dass.report;
      bands.value = reportBands(active?.questionnaire, dass.report.scoringVersion);
    }
    session.value = detail;
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Hasil rekaman tidak ditemukan.";
  }
});

// Video baru diunduh saat diminta: ukurannya bisa puluhan MB.
async function loadVideo() {
  if (!auth.token || !session.value) return;
  videoLoading.value = true;
  videoError.value = null;
  try {
    videoUrl.value = URL.createObjectURL(await (patientId ? api.careVideoMedia : api.videoMedia)(auth.token, session.value.id));
  } catch (caught) {
    videoError.value = caught instanceof Error ? caught.message : "Video tidak dapat dimuat.";
  } finally {
    videoLoading.value = false;
  }
}

onBeforeUnmount(() => {
  if (videoUrl.value) URL.revokeObjectURL(videoUrl.value);
});
</script>

<template>
  <!-- Bilah aksi glass selebar layar, menempel di bawah navbar (h-16) atau di atas layar saat navbar disembunyikan (< lg). Tidak dicetak; kop ada di lembar laporan. -->
  <header v-if="!embedded" class="sticky top-0 z-20 border-b border-white/60 bg-white/70 shadow-sm backdrop-blur-md lg:top-16 print:hidden">
    <div class="mx-auto flex max-w-page items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
      <div class="flex min-w-0 items-center gap-3">
        <RouterLink
          :to="patientId ? `/pasien/${patientId}/riwayat` : '/hasil'"
          class="btn-ghost btn-sm shrink-0"
          :aria-label="patientId ? 'Kembali ke riwayat tes' : 'Kembali ke semua hasil'"
        >
          <RiArrowLeftLine class="h-5 w-5" aria-hidden="true" />
        </RouterLink>
        <div class="min-w-0">
          <p class="truncate text-title-md text-neutral-950">{{ title }}</p>
          <p v-if="session" class="truncate text-body-sm text-neutral-600">{{ recordedAt }}</p>
        </div>
      </div>
      <div v-if="session" class="flex shrink-0 gap-2 max-lg:hidden">
        <button class="btn-primary btn-sm" type="button" @click="printReport(session.recordedAt)"><RiDownload2Line aria-hidden="true" />Unduh PDF</button>
        <RouterLink v-if="!patientId" to="/tes" class="btn-outline btn-sm">Ulangi tes</RouterLink>
      </div>
    </div>
  </header>

  <!-- Mobile & tablet: aksi header jadi navbar glass di bawah (navigasi bawah disembunyikan di halaman laporan). -->
  <nav
    v-if="session && !embedded"
    class="fixed inset-x-0 bottom-0 z-30 border-t border-white/60 bg-white/70 pb-[env(safe-area-inset-bottom)] shadow-[0_-1px_2px_rgb(0_0_0/0.05)] backdrop-blur-md lg:hidden print:hidden"
    aria-label="Aksi laporan"
  >
    <div class="mx-auto flex max-w-page gap-2 px-4 py-3 sm:px-6">
      <RouterLink v-if="!patientId" to="/tes" class="btn-outline flex-1 whitespace-nowrap">Ulangi tes</RouterLink>
      <button class="btn-primary flex-1 whitespace-nowrap" type="button" @click="printReport(session.recordedAt)">
        <RiDownload2Line aria-hidden="true" />Unduh PDF
      </button>
    </div>
  </nav>

  <!-- Isi slot dari halaman yang menyematkan laporan (halaman pasien: catatan profesional lain) tampil di kanan lembar pada desktop. -->
  <div
    class="bg-neutral-light px-3 pb-28 pt-6 sm:px-6 sm:pt-8 lg:pb-12 print:bg-white print:p-0"
    :class="{ 'lg:flex lg:items-start lg:justify-center lg:gap-8': $slots.default && session }"
  >
    <AppAlert v-if="error" class="mx-auto max-w-3xl" tone="danger">{{ error }}</AppAlert>
    <AppLoading v-else-if="!session" class="mx-auto max-w-3xl text-body-lg">Memuat hasil rekaman…</AppLoading>

    <template v-if="session">
      <AppAlert v-if="justSaved && !patientId" class="mx-auto mb-6 max-w-3xl print:hidden" tone="success">Jawabanmu tersimpan. Berikut hasil tesmu.</AppAlert>

      <ReportSheet
        :class="{ 'lg:mx-0 lg:min-w-0': $slots.default }"
        title-id="video-result-title"
        :title="title"
        :subtitle="change ? 'Status depresi setelah peninjauan rekaman video dan transkrip oleh profesional' : 'Kuesioner DASS-21 dan rekaman video'"
        :meta="meta"
        :shared="shared"
      >
        <PatientBio class="mt-8" :patient-id="patientId" :patient="sharedReport?.patient" />

        <section class="mt-8 break-inside-avoid" aria-labelledby="test-result-title">
          <h2 id="test-result-title" class="report-heading">{{ change ? "Hasil peninjauan" : "Hasil skrining" }}</h2>
          <AppAlert v-if="change" class="mt-4" :tone="template?.tone ?? 'info'">
            <p class="text-headline-sm text-neutral-950">{{ template?.label ?? change.to }}</p>
            <p v-if="template" class="max-w-reading">{{ template.overview }}</p>
            <p class="text-neutral-600">Diperbarui dari {{ reportTemplate(change.from)?.label ?? change.from }} oleh {{ reviewer }} setelah meninjau rekaman video dan transkrip.</p>
          </AppAlert>
          <AppAlert v-else-if="report?.prediction" class="mt-4" :tone="template?.tone ?? 'info'">
            <p class="text-headline-sm text-neutral-950">{{ report.prediction.label }}</p>
            <p v-if="template" class="max-w-reading">{{ template.overview }}</p>
            <p class="text-neutral-600">Ditetapkan dari kuesioner DASS-21.</p>
          </AppAlert>
          <p v-else-if="!report" class="mt-4 text-body-md text-neutral-600">Hasil belum tersedia karena kuesioner DASS-21 untuk rekaman ini belum dikirim.</p>
          <AppAlert v-if="urgent" class="mt-4" tone="danger" title="Kontak darurat">
            Jika kamu memiliki pikiran untuk menyakiti diri, segera hubungi layanan darurat 112 atau layanan kesehatan jiwa Kemenkes di 119 ekstensi 8.
          </AppAlert>
        </section>

        <section v-if="change?.note" class="mt-8 break-inside-avoid" aria-labelledby="reason-title">
          <h2 id="reason-title" class="report-heading">Catatan dari {{ change.changedBy?.fullName ?? "profesional pendamping" }}</h2>
          <!-- Satu paragraf: baris baru dari isian digabung; nama dan tanggal sudah ada di hasil peninjauan, kop, dan catatan. -->
          <p class="mt-3 max-w-reading text-body-md text-neutral-800">{{ change.note }}</p>
        </section>

        <section v-if="report && !change" class="mt-8 break-inside-avoid" aria-labelledby="scores-title">
          <h2 id="scores-title" class="report-heading">Skor DASS-21</h2>
          <ReportScoreProfile :results="report.results" :bands="bands" />
          <RouterLink :to="patientId ? `/pasien/${patientId}/hasil/${report.id}` : `/hasil/${report.id}`" class="text-link mt-4 print:hidden">
            Lihat rincian DASS-21<RiArrowRightSLine class="h-5 w-5" aria-hidden="true" />
          </RouterLink>
        </section>

        <div v-if="template" class="mt-8 grid gap-8 sm:grid-cols-2">
          <section class="break-inside-avoid" aria-labelledby="attention-title">
            <h2 id="attention-title" class="report-heading">Perlu diperhatikan</h2>
            <ul class="mt-3 list-disc space-y-1.5 pl-5 text-body-md text-neutral-800 marker:text-primary">
              <li v-for="item in template.attention" :key="item">{{ item }}</li>
            </ul>
          </section>
          <section class="break-inside-avoid" aria-labelledby="recommendation-title">
            <h2 id="recommendation-title" class="report-heading">Rekomendasi</h2>
            <ul class="mt-3 list-disc space-y-1.5 pl-5 text-body-md text-neutral-800 marker:text-primary">
              <li v-for="item in template.recommendations" :key="item">{{ item }}</li>
            </ul>
          </section>
        </div>

        <section v-if="session.consultation" class="mt-8 break-inside-avoid" aria-labelledby="consultation-title">
          <h2 id="consultation-title" class="report-heading">Alur konsultasi</h2>
          <p class="mt-3 text-body-md text-neutral-600">
            {{
              session.consultation.track === "lecturer_then_psychologist"
                ? "Kamu didampingi dosen terlebih dahulu. Jika diperlukan, dosen dapat meneruskan ke psikolog internal, lalu ke psikolog dan psikiater. Konsultasi dapat selesai di tahap mana pun."
                : "Kamu akan didampingi oleh dosen pendamping."
            }}
          </p>
          <ConsultationStepper class="mt-5" :consultation="session.consultation" />
          <dl v-if="session.consultation.status !== 'completed'" class="mt-5">
            <div class="report-row">
              <dt class="text-label-md text-neutral-600">Konsultasi dengan</dt>
              <dd class="text-body-md text-neutral-950">
                {{ session.consultation.professional ? `${session.consultation.professional.fullName} (${roleNames[session.consultation.professional.role]})` : "Belum ditetapkan" }}
              </dd>
            </div>
          </dl>
        </section>

        <!-- Indikator video, rekaman, dan transkrip hanya di laporan hasil tes di aplikasi; tidak di laporan WhatsApp maupun laporan peninjauan. -->
        <section v-if="!shared && !change" class="mt-8 break-inside-avoid" aria-labelledby="indicator-title">
          <h2 id="indicator-title" class="report-heading">Indikator dari rekaman video</h2>
          <p class="mt-3 text-body-md text-neutral-600">
            Kata kunci dari transkrip (daftar draf) dan perkiraan ekspresi dari overlay kamera. Keduanya eksperimen, bukan pengukuran klinis.
          </p>
          <dl class="mt-2">
            <div v-if="hasCrisisWords" class="report-row">
              <dt class="text-label-md text-neutral-600">Kata krisis</dt>
              <dd class="text-body-md text-neutral-950">{{ hitList(true) }}</dd>
            </div>
            <div class="report-row">
              <dt class="text-label-md text-neutral-600">Kata kunci</dt>
              <dd class="text-body-md text-neutral-950">{{ keywordTotal ? `${keywordTotal} kata bernuansa depresi: ${hitList(false)}` : "Tidak terdeteksi" }}</dd>
            </div>
            <div class="report-row">
              <dt class="text-label-md text-neutral-600">Ekspresi wajah</dt>
              <dd class="text-body-md text-neutral-950">{{ expressionList || "Tidak terdeteksi" }}</dd>
            </div>
          </dl>
        </section>

        <section v-if="!shared && !change" class="mt-8" aria-labelledby="media-title">
          <h2 id="media-title" class="report-heading">Rekaman dan transkrip</h2>
          <dl class="mt-2">
            <div class="report-row">
              <dt class="text-label-md text-neutral-600">Durasi rekaman</dt>
              <dd class="text-body-md text-neutral-950">{{ formatDuration(session.durationMs) }}</dd>
            </div>
            <div class="report-row">
              <dt class="text-label-md text-neutral-600">Pertanyaan dijawab</dt>
              <dd class="text-body-md text-neutral-950">{{ session.questionTimeline?.length ?? "–" }}</dd>
            </div>
            <div class="report-row">
              <dt class="text-label-md text-neutral-600">Mesin transkrip</dt>
              <dd class="text-body-md text-neutral-950">{{ transcriptSource }}</dd>
            </div>
          </dl>
          <div class="mt-4 print:hidden">
            <video v-if="videoUrl" :src="videoUrl" controls class="aspect-video w-full rounded-surface bg-black" aria-label="Rekaman video" />
            <template v-else-if="session.hasMedia">
              <button class="btn-outline" type="button" :disabled="videoLoading" @click="loadVideo">
                {{ videoLoading ? "Memuat video…" : "Putar rekaman" }}
              </button>
              <AppAlert v-if="videoError" class="mt-4" tone="danger">{{ videoError }}</AppAlert>
            </template>
            <p v-else class="text-body-md text-neutral-500">File video tidak tersedia.</p>
          </div>
          <h3 class="mt-5 text-title-sm text-neutral-950">Transkrip</h3>
          <p v-if="transcript" class="mt-2 max-h-96 overflow-y-auto whitespace-pre-line border-l-2 border-primary-200 pl-4 text-body-md text-neutral-800 print:max-h-none">{{ transcript }}</p>
          <p v-else class="mt-2 text-body-md text-neutral-500">Tidak ada ucapan yang tertangkap.</p>
          <details v-if="session.screeningReport?.transcript && session.transcript" class="mt-3 text-body-sm text-neutral-600 print:hidden">
            <summary class="cursor-pointer text-label-md text-primary-800">Transkrip browser (langsung)</summary>
            <p class="mt-2 max-h-60 overflow-y-auto whitespace-pre-line">{{ session.transcript }}</p>
          </details>
        </section>

        <section class="mt-8 break-inside-avoid" aria-labelledby="tips-title">
          <h2 id="tips-title" class="report-heading">Tips kesehatan mental</h2>
          <div class="mt-4 grid gap-6 sm:grid-cols-3">
            <div v-for="tip in wellbeingTips" :key="tip.title">
              <h3 class="text-title-sm text-neutral-950">{{ tip.title }}</h3>
              <ul class="mt-2 list-disc space-y-1 pl-5 text-body-md text-neutral-800 marker:text-primary">
                <li v-for="item in tip.items" :key="item">{{ item }}</li>
              </ul>
            </div>
          </div>
        </section>

        <section class="mt-8 break-inside-avoid" aria-labelledby="note-title">
          <h2 id="note-title" class="report-heading">Catatan</h2>
          <p class="mt-3 text-body-md text-neutral-700">{{ closingNote }}</p>
        </section>

        <template #footer>
          <p>Template laporan {{ videoReportTemplateVersion }} masih draf dan belum ditinjau tenaga profesional.</p>
        </template>
      </ReportSheet>
      <!-- Tambahan dari halaman yang menyematkan laporan ini (mis. catatan profesional lain di halaman pasien). -->
      <slot />

      <div v-if="!patientId" class="card mx-auto mt-6 flex max-w-3xl flex-col gap-4 bg-primary-light p-6 print:hidden sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 class="text-title-lg text-primary-950">Ingin membicarakan hasil ini?</h2>
          <p class="mt-1 text-body-lg text-neutral-700">Kirim pesan ke dosen pendamping, atau baca materi kesehatan mental di Edukasi.</p>
        </div>
        <div class="flex shrink-0 flex-wrap gap-3">
          <RouterLink to="/edukasi" class="btn-outline"><RiBookOpenLine aria-hidden="true" />Edukasi mental</RouterLink>
          <RouterLink to="/chat" class="btn-primary"><RiChat3Line aria-hidden="true" />Buka chat</RouterLink>
        </div>
      </div>
    </template>
  </div>
</template>
