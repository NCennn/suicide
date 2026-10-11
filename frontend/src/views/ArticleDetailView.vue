<script setup lang="ts">
import { onMounted, ref } from "vue";
import { RouterLink, useRoute } from "vue-router";
import { api } from "../api";
import type { Article } from "../types";

const route = useRoute();
const article = ref<Article | null>(null);
const error = ref<string | null>(null);

onMounted(async () => {
  try {
    article.value = (await api.article(String(route.params.slug))).article;
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Artikel tidak ditemukan";
  }
});
</script>

<template>
  <article class="article-detail"><RouterLink to="/edukasi" class="back-link"><i class="ri-arrow-left-line" aria-hidden="true"></i> Kembali ke edukasi</RouterLink><p v-if="error" class="error">{{ error }}</p><template v-if="article"><p class="landing-kicker">{{ article.publishedAt ? new Date(article.publishedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Edukasi mental' }}</p><h1>{{ article.title }}</h1><p class="article-lead">{{ article.excerpt }}</p><div class="article-body">{{ article.body }}</div></template></article>
</template>
