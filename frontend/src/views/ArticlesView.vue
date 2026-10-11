<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { RouterLink } from "vue-router";
import { api } from "../api";
import { useAuthStore } from "../stores/auth";
import type { Article } from "../types";

const auth = useAuthStore();
const isEditor = computed(() => ["admin", "lecturer", "psychologist"].includes(auth.user?.role ?? ""));
const articles = ref<Article[]>([]);
const mine = ref<Article[]>([]);
const error = ref<string | null>(null);
const saving = ref(false);
const editId = ref<number | null>(null);
const form = reactive({ title: "", excerpt: "", body: "", status: "draft" as "draft" | "published" });

async function load() {
  try {
    articles.value = (await api.articles()).articles;
    if (isEditor.value && auth.token) mine.value = (await api.myArticles(auth.token)).articles;
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Artikel tidak dapat dimuat";
  }
}

function edit(article: Article) {
  editId.value = article.id;
  Object.assign(form, { title: article.title, excerpt: article.excerpt, body: article.body ?? "", status: article.status ?? "draft" });
}

function reset() {
  editId.value = null;
  Object.assign(form, { title: "", excerpt: "", body: "", status: "draft" });
}

async function submit() {
  if (!auth.token) return;
  saving.value = true;
  error.value = null;
  try {
    if (editId.value) await api.updateArticle(auth.token, editId.value, form);
    else await api.createArticle(auth.token, form);
    reset();
    await load();
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Artikel gagal disimpan";
  } finally {
    saving.value = false;
  }
}

onMounted(load);
</script>

<template>
  <section class="article-page">
    <div class="article-page-heading"><p class="landing-kicker">Cemilan Kalbu</p><h1>Edukasi Mental</h1><p>Catatan praktis untuk memahami dan merawat kesehatan mental dengan lebih baik.</p></div>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <div class="article-list">
      <RouterLink v-for="article in articles" :key="article.id" :to="`/edukasi/${article.slug}`" class="article-card"><p>{{ article.publishedAt ? new Date(article.publishedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Edukasi mental' }}</p><h2>{{ article.title }}</h2><span>{{ article.excerpt }}</span><b>Baca artikel <i class="ri-arrow-right-line" aria-hidden="true"></i></b></RouterLink>
      <p v-if="!articles.length" class="empty-education">Belum ada artikel yang diterbitkan.</p>
    </div>

    <section v-if="isEditor" class="article-editor" aria-labelledby="editor-title">
      <div><p class="landing-kicker">Dashboard kontributor</p><h2 id="editor-title">{{ editId ? 'Perbarui artikel' : 'Tulis artikel edukasi' }}</h2></div>
      <form @submit.prevent="submit"><label>Judul<input v-model="form.title" maxlength="180" required /></label><label>Ringkasan<textarea v-model="form.excerpt" maxlength="600" required /></label><label>Isi artikel<textarea v-model="form.body" maxlength="20000" required /></label><label>Status<select v-model="form.status"><option value="draft">Draft</option><option value="published">Terbitkan</option></select></label><div class="editor-actions"><button type="submit" :disabled="saving">{{ saving ? 'Menyimpan...' : 'Simpan artikel' }}</button><button v-if="editId" type="button" class="secondary-button" @click="reset">Batal</button></div></form>
      <div v-if="mine.length" class="my-articles"><h3>Artikel saya</h3><button v-for="article in mine" :key="article.id" type="button" @click="edit(article)"><span>{{ article.status === 'published' ? 'Terbit' : 'Draft' }}</span>{{ article.title }}<i class="ri-edit-line" aria-hidden="true"></i></button></div>
    </section>
  </section>
</template>
