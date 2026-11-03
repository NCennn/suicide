<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { onBeforeRouteLeave, RouterLink, useRouter } from "vue-router";
import { RiCheckLine } from "@remixicon/vue";
import AppAlert from "../components/AppAlert.vue";
import PageHeader from "../components/PageHeader.vue";
import ProfileCompletionDialog from "../components/ProfileCompletionDialog.vue";
import ScreeningLoading from "../components/ScreeningLoading.vue";
import { api } from "../api";
import { alertDialog, confirmDialog } from "../dialog";
import { useAuthStore } from "../stores/auth";
import type { PatientProfileData, VideoReportSummary } from "../types";
import VideoView from "./VideoView.vue";

const auth = useAuthStore();
const router = useRouter();
// Tes: pengantar -> tahap 1 rekaman video -> tahap 2 analisis model (hasil tes), dalam satu sesi tanpa jeda.
// State hanya di memori: keluar atau memuat ulang halaman berarti mengulang dari tahap 1.
const stage = ref<"intro" | "video" | "screening">("intro");
const screening = ref(false);
const screeningError = ref<string | null>(null);
const videoSessionId = ref<string | null>(null);
const finished = ref(false);
const loading = ref(true);
const error = ref<string | null>(null);
const profile = ref<PatientProfileData | null>(null);
// Satu tes per periode konsultasi: tes yang alurnya belum ditutup profesional menahan tes baru (server juga menolak).
const openReport = ref<VideoReportSummary | null>(null);
// Hasil dikirim ke orang tua dan pimpinan kampus sesuai fakultas/prodi; server juga menolak tes tanpa data ini.
const missing = computed(() =>
  loading.value
    ? []
    : [
        !profile.value?.parentWhatsapp && "nomor WhatsApp orang tua/wali",
        !profile.value?.faculty && "fakultas",
        !profile.value?.studyProgram && "program studi"
      ].filter((item): item is string => Boolean(item))
);
const profileDialog = ref<InstanceType<typeof ProfileCompletionDialog> | null>(null);
const inProgress = computed(() => stage.value !== "intro" && !finished.value);
const stages = [
  { key: "video", label: "Rekaman video" },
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
    openReport.value = reportData.videos.find((video) => video.consultation && video.consultation.status !== "completed") ?? null;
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
  if (inProgress.value) event.preventDefault();
};
window.addEventListener("beforeunload", beforeUnload);
onBeforeUnmount(() => window.removeEventListener("beforeunload", beforeUnload));

function onRecorded(sessionId: string) {
  videoSessionId.value = sessionId;
  stage.value = "screening";
  window.scrollTo({ top: 0 });
  void runScreening();
}

// Hasil tes = kelas model; server membuka alur konsultasi saat skrining berhasil. Coba ulang aman: hasil yang sudah tersimpan dikembalikan.
// Setelah tes pasien memasukkan nomor HP dosen pendamping; halaman itu menautkan ke laporan hasil tes.
async function runScreening() {
  if (!auth.token || !videoSessionId.value) return;
  screening.value = true;
  screeningError.value = null;
  try {
    await api.screenVideo(auth.token, videoSessionId.value);
    finished.value = true;
    await router.push({ path: "/dosen", query: { hasil: videoSessionId.value } });
  } catch (caught) {
    screeningError.value = caught instanceof Error ? caught.message : "Analisis rekaman gagal.";
  } finally {
    screening.value = false;
  }
}
</script>

<template>
  <PageHeader title-id="test-title" title="Tes kesehatan mental" />
  <section class="page [&>:first-child]:mt-0" aria-labelledby="test-title">
    <!-- Dua tahap: horizontal di semua ukuran layar (ConsultationStepper tetap vertikal di ponsel karena tahapnya bisa banyak).
         Selesai = lingkaran ungu muda bercentang; saat ini = lingkaran ungu penuh dengan lingkar cahaya; berikutnya = abu-abu. -->
    <ol class="mt-8 flex" aria-label="Tahapan tes">
      <li
        v-for="(item, index) in stages"
        :key="item.key"
        class="relative flex flex-1 flex-col items-center text-center"
        :aria-current="stepState(index) === 'current' ? 'step' : undefined"
      >
        <!-- Garis ke tahap sebelumnya: ungu bila tahap ini sudah dicapai. -->
        <span
          v-if="index > 0"
          class="absolute left-[-50%] right-1/2 top-4 h-0.5 -translate-y-1/2"
          :class="index <= currentIndex ? 'bg-primary' : 'bg-neutral-200'"
          aria-hidden="true"
        />
        <span
          class="relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 text-label-md transition-colors"
          :class="{
            'border-primary-100 bg-primary-100 text-primary-800': stepState(index) === 'done',
            'border-primary bg-primary text-white ring-4 ring-primary-100': stepState(index) === 'current',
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
        <li class="flex gap-3"><RiCheckLine class="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />Estimasi waktu pengerjaan minimal 5 menit.</li>
        <li class="flex gap-3">
          <RiCheckLine class="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />Tes terdiri dari 2 tahap: 1. Rekaman video sambil menjawab pertanyaan, lalu 2. Analisis rekaman oleh sistem.
        </li>
        <li class="flex gap-3">
          <RiCheckLine class="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />Cari tempat yang tenang dengan pencahayaan cukup, lalu izinkan akses kamera dan
          mikrofon saat diminta.
        </li>
        <li class="flex gap-3">
          <RiCheckLine class="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />Tes harus diselesaikan dalam satu sesi (paling lama 60 menit) dan tidak dapat dijeda.
          Jika keluar atau memuat ulang halaman, tes diulang dari tahap 1.
        </li>
        <li class="flex gap-3">
          <RiCheckLine class="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />Hasil diproses dari rekamanmu, lalu laporan hasil tes dikirim lewat
          WhatsApp ke orang tua/wali dan pimpinan kampus (tanpa rekaman dan transkrip).
        </li>
        <li class="flex gap-3">
          <RiCheckLine class="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />Setelah tes, masukkan nomor HP dosen pendampingmu untuk mulai konsultasi lewat chat.
        </li>
      </ul>
      <AppAlert class="mt-6" tone="warning" title="Persetujuan rekaman">
        <p>
          Dengan memulai tes, kamu menyetujui perekaman kamera dan mikrofon serta penyimpanan rekaman dan transkrip yang dapat diakses oleh dosen, psikolog, atau psikiater yang ditugaskan. Admin Cemilan Kalbu juga dapat membaca seluruh data dan laporan tesmu, tanpa mengubahnya. Kamu juga menyetujui pengiriman laporan hasil tes melalui WhatsApp kepada orang tua/wali dan pimpinan kampus, serta laporan peninjauan status dan alasan perubahan yang ditulis profesional terkait, tanpa indikator video, rekaman, dan transkrip. Hasil tes ditetapkan oleh model analisis rekaman video dan bukan diagnosis. Pemrosesan transkrip dilakukan di server aplikasi, di perangkat, atau melalui layanan pengenalan suara browser.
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
</template>
