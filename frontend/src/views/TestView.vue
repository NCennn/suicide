<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { onBeforeRouteLeave, useRouter } from "vue-router";
import { RiCheckLine } from "@remixicon/vue";
import AppAlert from "../components/AppAlert.vue";
import PageHeader from "../components/PageHeader.vue";
import ProfileCompletionDialog from "../components/ProfileCompletionDialog.vue";
import { api } from "../api";
import { alertDialog, confirmDialog } from "../dialog";
import { useAuthStore } from "../stores/auth";
import type { PatientProfileData } from "../types";
import QuestionnaireView from "./QuestionnaireView.vue";
import VideoView from "./VideoView.vue";

const auth = useAuthStore();
const router = useRouter();
// Tes terpadu: pengantar -> tahap 1 rekaman video -> tahap 2 kuesioner, dalam satu sesi tanpa jeda.
// State hanya di memori: keluar atau memuat ulang halaman berarti mengulang dari tahap 1 (server menolak setelah 60 menit).
const stage = ref<"intro" | "video" | "questionnaire">("intro");
const videoSessionId = ref<string | null>(null);
const finished = ref(false);
const loading = ref(true);
const error = ref<string | null>(null);
const profile = ref<PatientProfileData | null>(null);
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
  { key: "questionnaire", label: "Kuesioner DASS-21" }
] as const;
const currentIndex = computed(() => stages.findIndex((item) => item.key === stage.value));

onMounted(async () => {
  if (!auth.token) return;
  try {
    profile.value = (await api.profile(auth.token)).profile;
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Profil tidak dapat dimuat. Muat ulang halaman.";
  } finally {
    loading.value = false;
  }
  // Pengguna baru: data wajib langsung diminta lewat modal, tanpa pindah ke halaman Profil.
  if (!error.value && missing.value.length) profileDialog.value?.open();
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
  stage.value = "questionnaire";
  window.scrollTo({ top: 0 });
}

// Setelah tes pasien memasukkan nomor HP dosen pendamping; halaman itu menautkan ke laporan hasil tes (laporan video).
async function onSubmitted() {
  finished.value = true;
  await router.push({ path: "/dosen", query: { hasil: videoSessionId.value } });
}
</script>

<template>
  <PageHeader title-id="test-title" title="Tes kesehatan mental" />
  <section class="page [&>:first-child]:mt-0" aria-labelledby="test-title">
    <!-- Gaya sama dengan ConsultationStepper: vertikal di layar kecil, horizontal mulai sm. -->
    <ol class="mt-8 flex flex-col gap-4 sm:flex-row sm:gap-0" aria-label="Tahapan tes">
      <li
        v-for="(item, index) in stages"
        :key="item.key"
        class="relative flex items-center gap-3 sm:flex-1 sm:flex-col sm:text-center"
        :aria-current="stage === item.key ? 'step' : undefined"
      >
        <span v-if="index > 0" class="absolute hidden h-0.5 bg-primary sm:block sm:left-[-50%] sm:right-1/2 sm:top-4" aria-hidden="true" />
        <span
          class="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-primary text-label-md"
          :class="index < currentIndex ? 'bg-primary text-white' : 'bg-white text-primary-900 ring-4 ring-primary-100'"
          aria-hidden="true"
        >
          <RiCheckLine v-if="index < currentIndex" class="h-4 w-4" />
          <template v-else>{{ index + 1 }}</template>
        </span>
        <span class="sm:mt-2">
          <span class="block text-label-md text-neutral-950">{{ item.label }}</span>
          <span class="block text-body-sm text-neutral-500">{{ index < currentIndex ? "selesai" : index === currentIndex ? "tahap saat ini" : "berikutnya" }}</span>
        </span>
      </li>
    </ol>

    <div v-if="stage === 'intro'" class="card mt-8 p-6 sm:p-8">
      <h2 class="section-title">Sebelum mulai</h2>
      <ul class="mt-4 space-y-2 text-body-lg text-neutral-700">
        <li class="flex gap-3"><RiCheckLine class="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />Estimasi waktu pengerjaan minimal 5 menit.</li>
        <li class="flex gap-3">
          <RiCheckLine class="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />Tes terdiri dari 2 tahap: 1. Rekaman video, lalu 2. Kuesioner DASS-21.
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
          <RiCheckLine class="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />Hasil diproses setelah kedua tahap selesai, lalu laporan hasil tes dikirim lewat
          WhatsApp ke orang tua/wali dan pimpinan kampus (tanpa rekaman dan transkrip).
        </li>
        <li class="flex gap-3">
          <RiCheckLine class="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />Setelah tes, masukkan nomor HP dosen pendampingmu untuk mulai konsultasi lewat chat.
        </li>
      </ul>
      <AppAlert class="mt-6" tone="warning" title="Persetujuan rekaman">
        <p>Dengan mulai, kamu menyetujui perekaman kamera dan mikrofon untuk pengembangan fitur skrining. Rekaman beserta laporannya (termasuk transkrip) dapat dilihat oleh dosen, psikolog, atau psikiater yang ditugaskan kepadamu. Retensi dan tujuan produksi harus disahkan sebelum rilis.</p>
        <p>
          Ucapanmu juga diubah menjadi transkrip teks secara langsung dan disimpan bersama rekaman. Jika browser mendukung, proses ini berjalan di
          perangkatmu; jika tidak, audio dikirim ke layanan pengenalan suara milik browser (misalnya Google pada Chrome/Edge).
        </p>
        <p>
          Kamu juga menyetujui bahwa laporan hasil tes yang sama dengan yang kamu lihat (biodata, hasil skrining, skor DASS-21, rekomendasi, serta tahap
          konsultasi dan profesional pendampingnya; tanpa indikator video, rekaman, dan transkrip) dikirim lewat WhatsApp ke orang tua/wali dan pimpinan
          kampus (rektorat, dekan, dan kaprodi sesuai fakultas/prodimu), begitu pula setiap perubahan tahap konsultasi. Setiap kali status diperbarui oleh
          psikolog internal, psikolog, atau psikiater, yang dikirim adalah laporan peninjauan berisi status baru dan alasan perubahan yang ditulis
          profesional tersebut (tanpa skor DASS-21, indikator video, rekaman, dan transkrip).
        </p>
      </AppAlert>
      <AppAlert v-if="error" class="mt-6" tone="danger">{{ error }}</AppAlert>
      <AppAlert v-else-if="missing.length" class="mt-6" tone="warning" title="Lengkapi profil terlebih dahulu">
        <p>Wajib diisi sebelum tes: {{ missing.join(", ") }}.</p>
        <button class="text-link mt-2" type="button" @click="profileDialog?.open()">Lengkapi sekarang</button>
      </AppAlert>
      <!-- Data wajib belum lengkap: tombol membuka modal profil (bukan tombol mati). -->
      <button class="btn-primary mt-6" type="button" :disabled="loading || Boolean(error)" @click="missing.length ? profileDialog?.open() : (stage = 'video')">
        Setujui dan mulai
      </button>
      <ProfileCompletionDialog ref="profileDialog" :profile="profile" @saved="onProfileSaved" />
    </div>

    <VideoView v-else-if="stage === 'video'" @recorded="onRecorded" />
    <QuestionnaireView v-else-if="videoSessionId" :video-session-id="videoSessionId" @submitted="onSubmitted" />
  </section>
</template>
