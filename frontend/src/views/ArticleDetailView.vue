<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { RouterLink, useRoute } from "vue-router";
import { RiArrowLeftLine, RiQuillPenLine } from "@remixicon/vue";
import AppLoading from "../components/AppLoading.vue";
import AppAlert from "../components/AppAlert.vue";
import ArticleBody from "../components/ArticleBody.vue";
import PageBackground from "../components/PageBackground.vue";
import { api } from "../api";
import { formatDate } from "../format";
import { useAuthStore } from "../stores/auth";
import type { Article } from "../types";

const route = useRoute();
const auth = useAuthStore();
const article = ref<Article | null>(null);
const others = ref<Article[]>([]);
const error = ref<string | null>(null);
const related = computed(() => others.value.filter((item) => item.slug !== article.value?.slug).slice(0, 3));

watch(
  () => route.params.slug,
  async (slug) => {
    article.value = null;
    error.value = null;
    try {
      article.value = (await api.article(String(slug))).article;
    } catch (caught) {
      error.value = caught instanceof Error ? caught.message : "Artikel tidak ditemukan";
    }
    // Artikel terkait hanya pelengkap; kegagalannya tidak menggagalkan halaman.
    if (!others.value.length) others.value = (await api.articles().catch(() => ({ articles: [] }))).articles;
  },
  { immediate: true }
);
</script>

<template>
  <div>
    <div class="relative isolate overflow-x-clip border-b border-primary-200/40">
      <PageBackground variant="dashboard" overlay="hero-scrim" />
      <article class="page">
        <RouterLink to="/edukasi" class="hero-text inline-flex items-center gap-1 text-label-lg underline-offset-4 hover:underline"><RiArrowLeftLine class="h-5 w-5" aria-hidden="true" />Kembali ke edukasi</RouterLink>
        <AppAlert v-if="error" class="mt-8" tone="danger">{{ error }}</AppAlert>
        <AppLoading v-else-if="!article" class="hero-text mt-8 text-body-lg">Memuat artikel…</AppLoading>

        <template v-if="article">
          <header class="card mt-8 p-6 sm:p-8">
          <h1 class="text-headline-lg text-primary-dark md:text-display-sm">
            {{ article.title }}
          </h1>
          <div class="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span v-if="article.sourceName" class="flex items-center gap-2 text-label-lg text-neutral-600">
              <span class="flex h-9 w-9 items-center justify-center rounded-full bg-neutral-light">
                <RiQuillPenLine class="h-5 w-5 text-primary-dark" aria-hidden="true" />
              </span>
              Sumber: <span class="text-primary-800">{{ article.sourceName }}</span>
            </span>
            <span class="text-body-md text-neutral-500">{{ formatDate(article.publishedAt) }}</span>
          </div>
          <img
            v-if="article.coverImageUrl"
            :src="article.coverImageUrl"
            alt=""
            class="mt-6 max-h-[400px] w-full rounded-surface object-cover"
          />
        </header>

        <div class="mt-10 grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-start">
          <div class="card p-6 shadow-sm md:p-8">
            <ArticleBody :body="article.body ?? ''" />
          </div>

          <aside v-if="related.length" class="card p-6 shadow-sm lg:sticky lg:top-24" aria-labelledby="related-title">
            <h2 id="related-title" class="text-headline-sm text-neutral-950">Artikel Terkait</h2>
            <ul class="mt-5 space-y-4">
              <li v-for="item in related" :key="item.id">
                <RouterLink :to="`/edukasi/${item.slug}`" class="group flex gap-3">
                  <img
                    v-if="item.coverImageUrl"
                    :src="item.coverImageUrl"
                    alt=""
                    class="h-[60px] w-20 shrink-0 rounded-control object-cover"
                    loading="lazy"
                  />
                  <span class="min-w-0">
                    <span class="block text-title-sm text-neutral-950 group-hover:text-primary-800">{{ item.title }}</span>
                    <span class="mt-0.5 line-clamp-2 text-body-sm text-neutral-500">{{ item.excerpt }}</span>
                  </span>
                </RouterLink>
              </li>
            </ul>
            <RouterLink to="/edukasi" class="btn-outline mt-6 w-full">Lihat Semua Artikel</RouterLink>
          </aside>
        </div>
      </template>
      </article>
    </div>

    <section v-if="article" class="relative isolate overflow-hidden px-4 py-14 text-center text-white" aria-labelledby="help-title">
      <PageBackground variant="hero" overlay="hero-scrim" />
      <h2 id="help-title" class="text-headline-md">Butuh Bantuan Lebih Lanjut?</h2>
      <p class="mx-auto mt-3 max-w-reading text-title-lg font-normal text-primary-100">
        Jangan ragu untuk mencari bantuan profesional jika Anda merasa kekhawatiran Anda mengganggu kehidupan sehari-hari
      </p>
      <div class="mt-6 flex flex-wrap justify-center gap-3">
        <RouterLink to="/tes" class="btn bg-white text-primary-900 hover:bg-primary-light">Lakukan Tes Kesehatan Mental</RouterLink>
        <RouterLink v-if="!auth.user" to="/register" class="btn border border-white text-white hover:bg-white/10">Daftar Sekarang</RouterLink>
      </div>
    </section>
  </div>
</template>
