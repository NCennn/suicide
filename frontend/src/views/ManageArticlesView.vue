<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { RouterLink } from "vue-router";
import { RiAddLine, RiDeleteBinLine, RiEdit2Line, RiExternalLinkLine } from "@remixicon/vue";
import AppLoading from "../components/AppLoading.vue";
import AppAlert from "../components/AppAlert.vue";
import PageBackground from "../components/PageBackground.vue";
import { api } from "../api";
import { alertDialog, confirmDialog } from "../dialog";
import { formatDate } from "../format";
import { useAuthStore } from "../stores/auth";
import type { Article } from "../types";

const auth = useAuthStore();
const isAdmin = computed(() => auth.user?.role === "admin");
const articles = ref<Article[]>([]);
const error = ref<string | null>(null);
const loading = ref(true);

async function load() {
  if (!auth.token) return;
  try {
    articles.value = (await api.myArticles(auth.token)).articles;
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Artikel tidak dapat dimuat";
  } finally {
    loading.value = false;
  }
}

async function remove(article: Article) {
  if (!auth.token || !(await confirmDialog(`Hapus artikel "${article.title}"?`, "Tindakan ini tidak dapat dibatalkan.", "Hapus"))) return;
  error.value = null;
  try {
    await api.deleteArticle(auth.token, article.id);
    await load();
  } catch (caught) {
    alertDialog("error", caught instanceof Error ? caught.message : "Artikel gagal dihapus");
  }
}

onMounted(load);
</script>

<template>
  <div class="relative isolate min-h-[calc(100dvh-4rem)] overflow-x-clip">
    <PageBackground variant="chat" overlay="hero-scrim" />
    <section class="page" aria-labelledby="manage-title">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 id="manage-title" class="sr-only">Kelola artikel</h1>
        </div>
        <RouterLink to="/kelola-artikel/baru" class="btn-primary shadow-sm"><RiAddLine aria-hidden="true" />Tambah artikel</RouterLink>
      </div>

      <AppAlert v-if="error" class="mt-6" tone="danger">{{ error }}</AppAlert>
      <AppLoading v-if="loading" class="hero-text mt-8 text-body-lg">Memuat artikel…</AppLoading>
      <p v-else-if="!articles.length && !error" class="card mt-8 border-dashed border-neutral-200 p-10 text-center text-body-lg text-neutral-800">
        Belum ada artikel. Klik "Tambah artikel" untuk menulis yang pertama.
      </p>
    <div v-else-if="articles.length" class="card mt-8 overflow-x-auto">
      <table class="w-full min-w-[44rem] text-left text-body-md">
        <thead class="border-b border-neutral-100 text-label-md text-neutral-600">
          <tr>
            <th scope="col" class="px-5 py-3">Judul</th>
            <th scope="col" class="px-5 py-3">Status</th>
            <th scope="col" class="px-5 py-3">Diterbitkan</th>
            <th scope="col" class="px-5 py-3">Diperbarui</th>
            <th scope="col" class="px-5 py-3 text-right">Aksi</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-neutral-100 text-neutral-800">
          <tr v-for="article in articles" :key="article.id">
            <td class="px-5 py-3">
              <span class="flex items-center gap-3">
                <img v-if="article.coverImageUrl" :src="article.coverImageUrl" alt="" class="h-10 w-14 shrink-0 rounded-control object-cover" loading="lazy" />
                <span class="text-label-md text-neutral-950">{{ article.title }}</span>
              </span>
            </td>
            <td class="px-5 py-3">
              <span
                class="badge"
                :class="article.status === 'published' ? 'bg-successLight text-neutral-800' : 'bg-neutral-light text-neutral-700'"
              >{{ article.status === "published" ? "Terbit" : "Draft" }}</span>
            </td>
            <td class="px-5 py-3">{{ formatDate(article.publishedAt, "-") }}</td>
            <td class="px-5 py-3">{{ formatDate(article.updatedAt, "-") }}</td>
            <td class="px-5 py-3">
              <span class="flex justify-end gap-1">
                <RouterLink
                  v-if="article.status === 'published'"
                  :to="`/edukasi/${article.slug}`"
                  class="icon-btn"
                  :aria-label="`Lihat artikel ${article.title}`"
                  title="Lihat"
                ><RiExternalLinkLine aria-hidden="true" /></RouterLink>
                <RouterLink :to="`/kelola-artikel/${article.id}`" class="icon-btn" :aria-label="`Edit artikel ${article.title}`" title="Edit">
                  <RiEdit2Line aria-hidden="true" />
                </RouterLink>
                <button
                  v-if="isAdmin"
                  type="button"
                  class="icon-btn hover:!text-danger"
                  :aria-label="`Hapus artikel ${article.title}`"
                  title="Hapus"
                  @click="remove(article)"
                ><RiDeleteBinLine aria-hidden="true" /></button>
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    </section>
  </div>
</template>
