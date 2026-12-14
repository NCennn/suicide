<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { onBeforeRouteLeave, RouterLink, useRouter } from "vue-router";
import { RiCheckLine } from "@remixicon/vue";
import AppAlert from "../components/AppAlert.vue";
import PageBackground from "../components/PageBackground.vue";
import PageHeader from "../components/PageHeader.vue";
import ProfileCompletionDialog from "../components/ProfileCompletionDialog.vue";
import Phq9Form from "../components/Phq9Form.vue";
import ScreeningLoading from "../components/ScreeningLoading.vue";
import { api, sessionExpired } from "../api";
import { screenVideoWithOnnx } from "../screening";
import { alertDialog, confirmDialog } from "../dialog";
import { useAuthStore } from "../stores/auth";
import { useThemeMusicStore } from "../stores/themeMusic";
import type { PatientProfileData, VideoReportSummary } from "../types";
import VideoView from "./VideoView.vue";

const auth = useAuthStore();
const themeMusic = useThemeMusicStore();
const router = useRouter();
// Tes: rekaman video -> PHQ-9 -> analisis model, dalam satu sesi.
// State hanya di memori: keluar atau memuat ulang halaman berarti mengulang dari tahap 1.
const stage = ref<"intro" | "video" | "phq9" | "screening">("intro");
const screening = ref(false);
const screeningError = ref<string | null>(null);
const videoSessionId = ref<string | null>(null);
const finished = ref(false);
const loading = ref(true);
const error = ref<string | null>(null);
const profile = ref<PatientProfileData | null>(null);
// Satu tes per periode konsultasi: tes yang alurnya belum ditutup profesional menahan tes baru (server juga menolak).
const openReport = ref<VideoReportSummary | null>(null);
// Hasil dikirim ke orang tua/wali; server juga menolak tes tanpa data ini.
const missing = computed(() =>
  loading.value
    ? []
    : [
        !profile.value?.age && "usia",
        !profile.value?.activity?.trim() && "aktivitas",
        !profile.value?.parentWhatsapp && "nomor WhatsApp orang tua/wali"
      ].filter((item): item is string => Boolean(item))
);
const profileDialog = ref<InstanceType<typeof ProfileCompletionDialog> | null>(null);
const inProgress = computed(() => stage.value !== "intro" && !finished.value);
const stages = [
  { key: "video", label: "Rekaman video" },
  { key: "phq9", label: "PHQ-9" },
  { key: "screening", label: "Analisis hasil" }
] as const;
// Pengantar termasuk tahap 1 (persiapan rekaman), jadi selalu ada tepat satu tahap aktif.
const currentIndex = computed(() => Math.max(0, stages.findIndex((item) => item.key === stage.value)));
const stepState = (index: number) => (index < currentIndex.value ? "done" : index === currentIndex.value ? "current" : "upcoming");
// Status juga tertulis, tidak hanya dibedakan warna.
const stepNote = { done: "Selesai", current: "Tahap saat ini", upcoming: "Berikutnya" } as const;

onMounted(async () => {
  if (!auth.token) return;
  try {
    const [profileData, reportData] = await Promise.all([api.profile(auth.token), api.myVideoReports(auth.token)]);
    profile.value = profileData.profile;
    openReport.value = null;
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Profil tidak dapat dimuat. Muat ulang halaman.";
  } finally {
    loading.value = false;
  }
  // Pengguna baru: data wajib langsung diminta lewat modal, tanpa pindah ke halaman Profil.
  if (!error.value && !openReport.value && missing.value.length) profileDialog.value?.open();
});

// Modal tidak memulai tes: persetujuan rekaman tetap lewat tombol "Setujui dan mulai".
function onProfileSaved(saved: PatientProfileData) {
  profile.value = saved;
  alertDialog("success", "Profil lengkap. Baca ketentuan tes, lalu tekan Setujui dan mulai.");
}

onBeforeRouteLeave(
  () =>
    !inProgress.value ||
    confirmDialog("Keluar dari tes?", "Tes tidak dapat dijeda. Jika keluar sekarang, kamu harus mengulang dari tahap 1.", "Keluar dari tes", "Lanjutkan tes")
);
const beforeUnload = (event: BeforeUnloadEvent) => {
  if (inProgress.value && !sessionExpired) event.preventDefault();
};
window.addEventListener("beforeunload", beforeUnload);
watch(stage, (nextStage) => {
  if (nextStage === "video") themeMusic.suspend("video-recording");
  else themeMusic.resume("video-recording");
}, { immediate: true });
onBeforeUnmount(() => {
  window.removeEventListener("beforeunload", beforeUnload);
  themeMusic.resume("video-recording");
});

function onRecorded(sessionId: string) {
  videoSessionId.value = sessionId;
  stage.value = "phq9";
  window.scrollTo({ top: 0 });
}

function onPhq9Submitted() {
  stage.value = "screening";
  window.scrollTo({ top: 0 });
  void runScreening();
}

// Hasil tes = kelas model; coba ulang aman: hasil yang sudah tersimpan dikembalikan.
// Setelah tes, pasien diarahkan ke halaman pilihan pendamping untuk memulai chat.
async function runScreening() {
  if (!auth.token || !videoSessionId.value) return;
  screening.value = true;
  screeningError.value = null;
  try {
    await screenVideoWithOnnx(auth.token, videoSessionId.value);
    finished.value = true;
    await router.push({ path: "/pilih-pendamping", query: { hasil: videoSessionId.value } });
  } catch (caught) {
    screeningError.value = caught instanceof Error ? caught.message : "Analisis rekaman gagal.";
  } finally {
    screening.value = false;
  }
}
</script>

<template>
  <div class="relative isolate min-h-[calc(100dvh-4rem)] overflow-x-clip" :class="{ 'z-50': stage === 'video' }">
    <PageBackground variant="dashboard" overlay="hero-scrim" />
    <PageHeader title-id="test-title" title="Tes kesehatan mental" />
    <section class="page [&>:first-child]:mt-0" aria-labelledby="test-title">
      <!-- Tahapan horizontal di semua ukuran layar.
           Selesai = lingkaran sage muda bercentang; saat ini = lingkaran sage gelap dengan lingkar cahaya; berikutnya = abu-abu. -->
      <ol class="card mt-8 grid grid-cols-3 p-4 sm:p-5" dir="ltr" aria-label="Tahapan tes">
      <li
        v-for="(item, index) in stages"
        :key="item.key"
        class="relative flex min-w-0 flex-col items-center text-center"
        :aria-current="stepState(index) === 'current' ? 'step' : undefined"
      >
        <!-- Garis ke tahap sebelumnya: sage bila tahap ini sudah dicapai. -->
        <span
          v-if="index > 0"
          class="absolute left-[-50%] right-1/2 top-4 h-0.5 -translate-y-1/2"
          :class="index <= currentIndex ? 'bg-primary-dark' : 'bg-neutral-200'"
          aria-hidden="true"
        />
        <span
          class="relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 text-label-md transition-colors"
          :class="{
            'border-primary-100 bg-primary-100 text-primary-800': stepState(index) === 'done',
            'border-primary-dark bg-primary-dark text-white ring-4 ring-primary-100': stepState(index) === 'current',
            'border-neutral-300 bg-white text-neutral-500': stepState(index) === 'upcoming'
          }"
          aria-hidden="true"
        >
          <RiCheckLine v-if="stepState(index) === 'done'" class="h-4 w-4" />
          <template v-else>{{ index + 1 }}</template>
        </span>
        <span
          class="mt-2 block px-1 text-label-md"
          :class="{ 'text-neutral-700': stepState(index) === 'done', 'text-primary-900': stepState(index) === 'current', 'text-neutral-500': stepState(index) === 'upcoming' }"
        >
          {{ item.label }}
        </span>
        <span class="block text-body-sm" :class="stepState(index) === 'current' ? 'text-primary-800' : 'text-neutral-500'">{{ stepNote[stepState(index)] }}</span>
      </li>
    </ol>

    <div v-if="stage === 'intro'" class="card mt-8 p-6 sm:p-8">
      <h2 class="section-title">Sebelum mulai</h2>
      <ul class="mt-4 space-y-2 text-body-lg text-neutral-700">
        <li class="flex gap-3"><RiCheckLine class="mt-1 h-5 w-5 shrink-0 text-primary-dark" aria-hidden="true" />Estimasi waktu pengerjaan minimal 5 menit.</li>
        <li class="flex gap-3">
          <RiCheckLine class="mt-1 h-5 w-5 shrink-0 text-primary-dark" aria-hidden="true" />Tes terdiri dari 3 tahap: rekaman video, kuesioner PHQ-9 tentang 2 minggu terakhir, lalu analisis hasil.
        </li>
        <li class="flex gap-3">
          <RiCheckLine class="mt-1 h-5 w-5 shrink-0 text-primary-dark" aria-hidden="true" />Cari tempat yang tenang dengan pencahayaan cukup, lalu izinkan akses kamera dan
          mikrofon saat diminta.
        </li>
        <li class="flex gap-3">
          <RiCheckLine class="mt-1 h-5 w-5 shrink-0 text-primary-dark" aria-hidden="true" />Tes harus diselesaikan dalam satu sesi (paling lama 60 menit) dan tidak dapat dijeda.
          Jika keluar atau memuat ulang halaman, tes diulang dari tahap 1.
        </li>
        <li class="flex gap-3">
          <RiCheckLine class="mt-1 h-5 w-5 shrink-0 text-primary-dark" aria-hidden="true" />Hasil diproses dari rekamanmu, lalu laporan hasil tes dikirim lewat
          WhatsApp ke orang tua/wali (tanpa rekaman dan transkrip).
        </li>
        <li class="flex gap-3">
          <RiCheckLine class="mt-1 h-5 w-5 shrink-0 text-primary-dark" aria-hidden="true" />Setelah tes, pilih pendampingmu untuk mulai konsultasi lewat chat.
        </li>
      </ul>
      <AppAlert class="mt-6" tone="warning" title="Persetujuan tes dan rekaman">
        <p>
          Dengan memulai tes, kamu menyetujui perekaman kamera dan mikrofon serta penyimpanan rekaman, transkrip, jawaban dan skor PHQ-9 yang dapat diakses oleh pendamping, psikolog, atau psikiater yang ditugaskan. Admin Lenntera juga dapat membaca seluruh data dan laporan tesmu, tanpa mengubahnya. Kamu juga menyetujui pengiriman laporan hasil video melalui WhatsApp kepada orang tua/wali, serta laporan peninjauan status dan alasan perubahan yang ditulis profesional terkait, tanpa indikator video, rekaman, transkrip, jawaban dan skor PHQ-9. Hasil analisis video ditetapkan oleh model; skor PHQ-9 disajikan tersendiri. Keduanya merupakan skrining, bukan diagnosis. Pemrosesan transkrip dilakukan di server aplikasi, di perangkat, atau melalui layanan pengenalan suara browser.
        </p>
      </AppAlert>
      <AppAlert v-if="error" class="mt-6" tone="danger">{{ error }}</AppAlert>
      <AppAlert v-else-if="openReport" class="mt-6" tone="info" title="Kamu masih dalam masa konsultasi">
        <p>Tes berikutnya bisa dilakukan setelah profesional pendampingmu menyelesaikan konsultasi dari tes sebelumnya.</p>
        <RouterLink class="text-link mt-2" :to="`/hasil/video/${openReport.id}`">Lihat tahap konsultasi</RouterLink>
      </AppAlert>
      <AppAlert v-else-if="missing.length" class="mt-6" tone="warning" title="Lengkapi profil terlebih dahulu">
        <p>Wajib diisi sebelum tes: {{ missing.join(", ") }}.</p>
        <button class="text-link mt-2" type="button" @click="profileDialog?.open()">Lengkapi sekarang</button>
      </AppAlert>
      <!-- Data wajib belum lengkap: tombol membuka modal profil (bukan tombol mati). -->
      <button class="btn-primary mt-6" type="button" :disabled="loading || Boolean(error) || Boolean(openReport)" @click="missing.length ? profileDialog?.open() : (stage = 'video')">
        Setujui dan mulai
      </button>
      <ProfileCompletionDialog ref="profileDialog" :profile="profile" @saved="onProfileSaved" />
    </div>

    <VideoView v-else-if="stage === 'video'" @recorded="onRecorded" />
    <Phq9Form v-else-if="stage === 'phq9' && videoSessionId" :session-id="videoSessionId" @submitted="onPhq9Submitted" />
    <template v-else-if="stage === 'screening'">
      <ScreeningLoading v-if="screening" />
      <!-- Rekaman sudah tersimpan; coba ulang hanya menjalankan analisis lagi. -->
      <div v-else-if="screeningError" class="card mt-8 p-6 sm:p-8">
        <AppAlert tone="danger" title="Analisis rekaman gagal">
          <p>Rekamanmu sudah tersimpan. Coba jalankan analisis lagi; jika tetap gagal, hubungi admin.</p>
          <p class="text-neutral-600">{{ screeningError }}</p>
        </AppAlert>
        <button class="btn-primary mt-6" type="button" @click="runScreening">Coba analisis lagi</button>
      </div>
    </template>
    </section>
  </div>
</template>
