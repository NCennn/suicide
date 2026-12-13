<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { RouterLink } from "vue-router";
import { RiBookOpenLine, RiFileList3Line, RiInformationLine, RiLineChartLine, RiLightbulbLine } from "@remixicon/vue";
import AppLoading from "../components/AppLoading.vue";
import PageBackground from "../components/PageBackground.vue";
import { api } from "../api";
import type { Article } from "../types";
import { useAuthStore } from "../stores/auth";
import { useThemeMusicStore } from "../stores/themeMusic";
import { formatDate } from "../format";

const auth = useAuthStore();
const themeMusic = useThemeMusicStore();
const INTRO_VIDEO_SUSPEND_REASON = "intro-video";
const articles = ref<Article[]>([]);
const articlesLoading = ref(true);

function onIntroVideoPlay() {
  themeMusic.suspend(INTRO_VIDEO_SUSPEND_REASON);
}

function onIntroVideoStop() {
  themeMusic.resume(INTRO_VIDEO_SUSPEND_REASON);
}

onBeforeUnmount(onIntroVideoStop);

const startTarget = computed(() => (auth.user ? "/tes" : "/register"));
const startLabel = computed(() => (auth.user ? "Mulai skrining" : "Daftar dan mulai skrining"));

const services = [
  {
    icon: RiFileList3Line,
    title: "Sesi deteksi berkala",
    body: "Jawab beberapa pertanyaan sambil merekam video; sistem membantu mengenali tanda krisis sejak dini agar kamu cepat didampingi."
  },
  {
    icon: RiLineChartLine,
    title: "Pendamping setiap hari",
    body: "Setiap laporan tersimpan sehingga tim klinis dapat memantau perubahan dari waktu ke waktu."
  },
  {
    icon: RiLightbulbLine,
    title: "Tim yang menjaga",
    body: "Psikolog yang ditugaskan membaca hasilmu dan menentukan langkah berikutnya bersama kamu dan orang tuamu."
  }
];

onMounted(async () => {
  try {
    articles.value = (await api.articles()).articles.slice(0, 3);
  } catch {
    articles.value = [];
  } finally {
    articlesLoading.value = false;
  }
});
</script>

<template>
  <section class="relative isolate overflow-hidden border-b border-primary-200" aria-labelledby="hero-title">
    <PageBackground variant="hero" overlay="hero-scrim" priority />
    <div class="mx-auto grid w-full max-w-page items-center gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-2 lg:gap-16 lg:px-8 lg:py-24">
      <div class="max-w-xl">
        <span class="badge bg-secondary px-3 py-1 text-primary-dark">Ruang untuk memahami dirimu</span>
        <h1 id="hero-title" class="mt-5 font-bold text-display-sm text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)] sm:text-display-md">Kenali kondisimu,<br />temukan langkahmu.</h1>
        <p class="mt-5 max-w-md text-body-lg text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)]">
          Ruang aman untuk remaja yang sedang merasa berat : cerita lewat rekaman singkat, didampingi pendamping AI dan tim Profesional Kesehatan Jiwa
        </p>
        <div class="mt-8 flex flex-wrap gap-3">
          <RouterLink class="btn-primary shadow-sm" :to="startTarget">{{ startLabel }}</RouterLink>
          <RouterLink class="btn-outline bg-white/95 shadow-sm" to="/edukasi">
            <RiBookOpenLine aria-hidden="true" />Baca edukasi
          </RouterLink>
        </div>
        <p class="mt-6 flex max-w-md items-start gap-2 text-body-md text-white/95 drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)]">
          <RiInformationLine class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          Hasil skrining membantu kamu memahami kondisi saat ini, bukan menetapkan diagnosis.
        </p>
      </div>
      <div class="relative mx-auto w-full max-w-md">
        <div class="absolute -right-6 -top-6 h-28 w-28 rounded-full bg-tertiary/30" aria-hidden="true" />
        <div class="absolute -bottom-6 -left-6 h-36 w-36 rounded-full bg-primary-200" aria-hidden="true" />
        <div class="card relative p-6 shadow-sm sm:p-8">
          <span class="grid h-14 w-14 place-items-center rounded-surface bg-secondary text-primary-dark" aria-hidden="true">
            <RiLightbulbLine class="h-7 w-7" />
          </span>
          <h2 class="mt-6 text-headline-md text-primary-950">Kamu bisa mulai<br />dari langkah kecil.</h2>
          <p class="mt-3 text-body-md text-neutral-600">Pahami kondisi saat ini dan bicarakan langkah berikutnya dengan pendampingmu.</p>
          <ol class="mt-6 space-y-4">
            <li v-for="(step, index) in ['Jawab pertanyaan lewat rekaman', 'Lihat laporan skrining awal', 'Bicara dengan pendamping AI atau psikolog']" :key="step" class="flex items-center gap-3 text-body-md text-neutral-800">
              <span class="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary-light text-label-md text-primary-dark">{{ index + 1 }}</span>
              {{ step }}
            </li>
          </ol>
        </div>
      </div>
    </div>
  </section>

  <section id="tentang" class="relative isolate overflow-hidden border-b border-primary-200/40" aria-labelledby="about-title">
    <PageBackground variant="dashboard" overlay="hero-scrim" />
    <div class="mx-auto grid max-w-page gap-10 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-[5fr_7fr] lg:items-center lg:px-8">
      <div>
        <h2 id="about-title" class="hero-heading text-headline-md md:text-headline-lg">Apa itu Lenntera?</h2>
        <p class="hero-text mt-4 max-w-reading text-body-lg">
          Lenntera menyediakan skrining awal, edukasi, dan tindak lanjut dengan batasan yang jelas. Hasilnya membantu memahami kondisi, bukan menetapkan diagnosis.
        </p>
      </div>
      <div class="overflow-hidden rounded-surface border border-white/25 bg-black/80 shadow-lg">
        <video
          src="/intro-lenntera.mp4"
          controls
          playsinline
          preload="metadata"
          class="aspect-video w-full bg-black object-contain"
          aria-label="Video pengenalan Lenntera"
          @play="onIntroVideoPlay"
          @pause="onIntroVideoStop"
          @ended="onIntroVideoStop"
        />
      </div>
    </div>
  </section>

  <section class="relative isolate overflow-hidden border-b border-primary-200/40" aria-labelledby="services-title">
    <PageBackground variant="chat" overlay="hero-scrim" />
    <div class="mx-auto max-w-page px-4 py-16 sm:px-6 md:py-20 lg:px-8">
      <h2 id="services-title" class="hero-heading text-headline-md md:text-headline-lg">Cara kami membantu</h2>
      <p class="hero-text mt-2 max-w-reading text-body-lg">Tiga hal yang bisa kamu lakukan di Lenntera.</p>
      <ul class="mt-10 grid gap-x-10 gap-y-8 md:grid-cols-3">
        <li v-for="service in services" :key="service.title" class="card p-6 shadow-sm">
          <span class="grid h-11 w-11 place-items-center rounded-control bg-secondary text-primary-dark">
            <component :is="service.icon" class="h-6 w-6" aria-hidden="true" />
          </span>
          <h3 class="mt-4 text-title-lg text-neutral-950">{{ service.title }}</h3>
          <p class="mt-2 text-body-lg text-neutral-700">{{ service.body }}</p>
        </li>
      </ul>
    </div>
  </section>

  <section class="relative isolate overflow-hidden border-b border-primary-200/40" aria-labelledby="education-title">
    <PageBackground variant="dashboard" overlay="hero-scrim" />
    <div class="mx-auto max-w-page px-4 py-16 sm:px-6 md:py-20 lg:px-8">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <h2 id="education-title" class="hero-heading text-headline-md md:text-headline-lg">Edukasi mental</h2>
        <RouterLink to="/edukasi" class="btn-outline btn-sm bg-white/95 shadow-sm">Lihat semua artikel</RouterLink>
      </div>
      <AppLoading v-if="articlesLoading" class="hero-text mt-8 text-body-lg">Memuat artikel…</AppLoading>
      <ul v-else-if="articles.length" class="mt-8 grid gap-6 md:grid-cols-3">
        <li v-for="article in articles" :key="article.id">
          <RouterLink :to="`/edukasi/${article.slug}`" class="card group flex h-full flex-col p-6 transition-colors hover:border-primary-200">
            <p class="text-body-md text-neutral-600">{{ formatDate(article.publishedAt) }}</p>
            <h3 class="mt-2 text-title-lg text-neutral-950 group-hover:text-primary-800">{{ article.title }}</h3>
            <p class="mt-2 line-clamp-3 text-body-md text-neutral-700">{{ article.excerpt }}</p>
          </RouterLink>
        </li>
      </ul>
      <p v-else class="mt-8 rounded-surface border border-dashed border-neutral-200 bg-white/95 p-8 text-center text-body-lg text-neutral-800 shadow-sm">
        Artikel edukasi akan segera hadir.
      </p>
    </div>
  </section>

  <section class="relative isolate overflow-hidden" aria-labelledby="cta-title">
    <PageBackground variant="hero" overlay="hero-scrim" />
    <div class="mx-auto flex max-w-page flex-col gap-6 px-4 py-16 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
      <div>
        <h2 id="cta-title" class="hero-heading text-headline-md md:text-headline-lg">Ayo lakukan langkah pertama</h2>
        <p class="hero-text mt-2 text-body-lg">Tes rekaman video hanya membutuhkan beberapa menit.</p>
      </div>
      <RouterLink class="btn-primary shrink-0 shadow-sm" :to="startTarget">{{ startLabel }}</RouterLink>
    </div>
  </section>
</template>
