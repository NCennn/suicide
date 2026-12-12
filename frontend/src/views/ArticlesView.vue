<script setup lang="ts">
import { onMounted, ref } from "vue";
import { RouterLink } from "vue-router";
import { RiArrowRightLine, RiBookOpenLine } from "@remixicon/vue";
import AppLoading from "../components/AppLoading.vue";
import AppAlert from "../components/AppAlert.vue";
import PageBackground from "../components/PageBackground.vue";
import { api } from "../api";
import { useAuthStore } from "../stores/auth";
import type { Article } from "../types";

const auth = useAuthStore();
const articles = ref<Article[]>([]);
const error = ref<string | null>(null);
const loading = ref(true);

onMounted(async () => {
  try {
    articles.value = (await api.articles()).articles;
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Artikel tidak dapat dimuat";
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div>
    <section class="relative isolate overflow-hidden border-b border-primary-200/40" aria-labelledby="articles-title">
      <PageBackground variant="hero" overlay="hero-scrim" />
      <div class="page">
        <div class="text-center">
          <h1 id="articles-title" class="text-headline-lg text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)] md:text-display-sm">
            Artikel Kesehatan Mental
          </h1>
          <p class="mx-auto mt-3 max-w-reading text-title-lg font-normal text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)]">Temukan wawasan dan tips untuk meningkatkan kesejahteraan mentalmu</p>
        </div>

        <AppAlert v-if="error" class="mt-6" tone="danger">{{ error }}</AppAlert>

        <AppLoading v-if="loading" class="mt-8 justify-center text-body-lg text-white">Memuat artikel…</AppLoading>
        <ul v-else-if="articles.length" class="mt-10 grid gap-6 md:grid-cols-6">
          <li v-for="(article, index) in articles" :key="article.id" :class="index < 2 ? 'md:col-span-3' : 'md:col-span-2'">
            <article class="card flex h-full flex-col overflow-hidden shadow-sm">
              <img v-if="article.coverImageUrl" :src="article.coverImageUrl" alt="" class="aspect-[16/10] w-full object-cover" loading="lazy" />
              <div class="flex flex-1 flex-col p-6">
                <h2 class="text-headline-sm text-neutral-950">{{ article.title }}</h2>
                <p class="mt-3 line-clamp-4 flex-1 text-body-lg text-neutral-600">{{ article.excerpt }}</p>
                <RouterLink :to="`/edukasi/${article.slug}`" class="btn-primary mt-6 self-start" :aria-label="`Baca selengkapnya: ${article.title}`">
                  Baca Selengkapnya<RiArrowRightLine aria-hidden="true" />
                </RouterLink>
              </div>
            </article>
          </li>
        </ul>
        <div v-else-if="!error" class="mx-auto mt-8 flex max-w-3xl flex-col items-center gap-2 rounded-surface border border-dashed border-neutral-200 bg-white/90 p-10 text-center">
          <RiBookOpenLine class="h-6 w-6 text-neutral-400" aria-hidden="true" />
          <p class="text-body-lg text-neutral-600">Belum ada artikel yang diterbitkan.</p>
        </div>
      </div>
    </section>

    <section v-if="!auth.user" class="relative isolate overflow-hidden px-4 py-14 text-center text-white" aria-labelledby="join-title">
      <PageBackground variant="chat" overlay="hero-scrim" />
      <h2 id="join-title" class="text-headline-md">Jaga Kesehatan Mentalmu</h2>
      <p class="mt-3 text-title-lg font-normal text-primary-100">Langkah kecil hari ini untuk kesejahteraan mental yang lebih baik</p>
      <RouterLink to="/register" class="btn mt-6 bg-white text-primary-900 hover:bg-primary-light">Bergabung Sekarang</RouterLink>
    </section>
  </div>
</template>
