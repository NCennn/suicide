<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { RouterLink } from "vue-router";
import { RiBookOpenLine, RiFileList3Line, RiInformationLine, RiLineChartLine, RiLightbulbLine, RiPlayLargeFill } from "@remixicon/vue";
import AppLoading from "../components/AppLoading.vue";
import { api } from "../api";
import type { Article } from "../types";
import { useAuthStore } from "../stores/auth";
import { formatDate } from "../format";

const auth = useAuthStore();
const articles = ref<Article[]>([]);
const articlesLoading = ref(true);

const startTarget = computed(() => (auth.user ? "/tes" : "/register"));
const startLabel = computed(() => (auth.user ? "Mulai skrining" : "Daftar dan mulai skrining"));

const services = [
  {
    icon: RiFileList3Line,
    title: "Skrining rekaman video",
    body: "Jawab beberapa pertanyaan sambil merekam video; sistem membantu mengenali tanda krisis sejak dini agar kamu cepat didampingi."
  },
  {
    icon: RiLineChartLine,
    title: "Riwayat hasil",
    body: "Setiap laporan tersimpan sehingga kamu bisa melihat perubahan dari waktu ke waktu."
  },
  {
    icon: RiLightbulbLine,
    title: "Tindak lanjut terarah",
    body: "Dosen atau psikolog yang ditugaskan dapat membantu menentukan langkah berikutnya sesuai kebijakan kampus."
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
  <!-- Hero: ilustrasi berlatar hitam, teks di ruang kosong sebelah kiri. -->
  <section class="relative isolate flex flex-col overflow-hidden bg-black text-white lg:min-h-[640px] lg:justify-center" aria-labelledby="hero-title">
    <img
      src="/kalbu-hero.png"
      alt="Dua mahasiswa memegang simbol hati bersama sebagai tanda saling mendukung"
      class="order-last h-80 w-full object-cover object-[82%_center] sm:h-[420px] lg:absolute lg:right-0 lg:top-0 lg:-z-10 lg:h-full lg:w-auto lg:max-w-none lg:object-contain"
    />
    <div class="mx-auto w-full max-w-page px-4 pb-4 pt-14 sm:px-6 lg:px-8 lg:py-24">
      <div class="max-w-xl">
        <h1 id="hero-title" class="text-display-sm sm:text-display-md lg:text-display-lg">Cemilan Kalbu</h1>
        <p class="mt-4 max-w-md text-title-lg text-neutral-200">Kembangkan awareness, luruskan batin, dan ubah diri.</p>
        <p class="mt-4 max-w-md text-body-lg text-neutral-300">
          Ruang skrining awal kesehatan mental untuk mahasiswa, lengkap dengan edukasi dan pendampingan dari profesional kampus.
        </p>
        <div class="mt-8 flex flex-wrap gap-3">
          <RouterLink class="btn-primary" :to="startTarget">{{ startLabel }}</RouterLink>
          <RouterLink class="btn border border-neutral-700 text-white hover:border-neutral-500 hover:bg-white/10 active:bg-white/15" to="/edukasi">
            <RiBookOpenLine aria-hidden="true" />Baca edukasi
          </RouterLink>
        </div>
        <p class="mt-8 flex max-w-md items-start gap-2 text-body-md text-neutral-300">
          <RiInformationLine class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          Hasil skrining membantu kamu memahami kondisi saat ini, bukan menetapkan diagnosis.
        </p>
      </div>
    </div>
  </section>

  <section id="tentang" class="mx-auto grid max-w-page gap-10 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-[5fr_7fr] lg:items-center lg:px-8" aria-labelledby="about-title">
    <div>
      <h2 id="about-title" class="text-headline-md md:text-headline-lg">Apa itu Cemilan Kalbu?</h2>
      <p class="mt-4 max-w-reading text-body-lg text-neutral-600">
        Cemilan Kalbu menyediakan skrining awal, edukasi, dan tindak lanjut dengan batasan yang jelas. Hasilnya membantu memahami kondisi, bukan menetapkan diagnosis.
      </p>
    </div>
    <div class="flex aspect-video flex-col items-center justify-center gap-3 rounded-surface border border-neutral-100 bg-neutral-light text-center" role="img" aria-label="Video pengenalan belum tersedia">
      <span class="grid h-14 w-14 place-items-center rounded-full bg-white text-primary">
        <RiPlayLargeFill class="h-6 w-6" aria-hidden="true" />
      </span>
      <p class="px-6 text-body-md text-neutral-600">Video pengenalan akan tersedia di sini.</p>
    </div>
  </section>

  <section class="border-y border-neutral-100 bg-neutral-light" aria-labelledby="services-title">
    <div class="mx-auto max-w-page px-4 py-16 sm:px-6 md:py-20 lg:px-8">
      <h2 id="services-title" class="text-headline-md md:text-headline-lg">Cara kami membantu</h2>
      <p class="mt-2 max-w-reading text-body-lg text-neutral-600">Tiga hal yang bisa kamu lakukan di Cemilan Kalbu.</p>
      <ul class="mt-10 grid gap-x-10 gap-y-8 md:grid-cols-3">
        <li v-for="service in services" :key="service.title" class="border-t-2 border-primary-200 pt-6">
          <component :is="service.icon" class="h-6 w-6 text-primary" aria-hidden="true" />
          <h3 class="mt-4 text-title-lg text-neutral-950">{{ service.title }}</h3>
          <p class="mt-2 text-body-lg text-neutral-600">{{ service.body }}</p>
        </li>
      </ul>
    </div>
  </section>

  <section class="mx-auto max-w-page px-4 py-16 sm:px-6 md:py-20 lg:px-8" aria-labelledby="education-title">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <h2 id="education-title" class="text-headline-md md:text-headline-lg">Edukasi mental</h2>
      <RouterLink to="/edukasi" class="text-link">Lihat semua artikel</RouterLink>
    </div>
    <AppLoading v-if="articlesLoading" class="mt-8 text-body-lg">Memuat artikel…</AppLoading>
    <ul v-else-if="articles.length" class="mt-8 grid gap-6 md:grid-cols-3">
      <li v-for="article in articles" :key="article.id">
        <RouterLink :to="`/edukasi/${article.slug}`" class="card group flex h-full flex-col p-6 transition-colors hover:border-primary-200">
          <p class="text-body-md text-neutral-500">{{ formatDate(article.publishedAt) }}</p>
          <h3 class="mt-2 text-title-lg text-neutral-950 group-hover:text-primary-800">{{ article.title }}</h3>
          <p class="mt-2 line-clamp-3 text-body-md text-neutral-600">{{ article.excerpt }}</p>
        </RouterLink>
      </li>
    </ul>
    <p v-else class="mt-8 rounded-surface border border-dashed border-neutral-200 p-8 text-center text-body-lg text-neutral-600">
      Artikel edukasi akan segera hadir.
    </p>
  </section>

  <section class="bg-primary-light" aria-labelledby="cta-title">
    <div class="mx-auto flex max-w-page flex-col gap-6 px-4 py-16 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
      <div>
        <h2 id="cta-title" class="text-headline-md text-primary-950 md:text-headline-lg">Ayo lakukan langkah pertama</h2>
        <p class="mt-2 text-body-lg text-neutral-700">Tes rekaman video hanya membutuhkan beberapa menit.</p>
      </div>
      <RouterLink class="btn-primary shrink-0" :to="startTarget">{{ startLabel }}</RouterLink>
    </div>
  </section>
</template>
