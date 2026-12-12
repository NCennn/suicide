<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
import { onBeforeRouteLeave, RouterLink, useRoute, useRouter } from "vue-router";
import { RiArrowLeftLine, RiEyeLine, RiPencilLine } from "@remixicon/vue";
import AppLoading from "../components/AppLoading.vue";
import AppAlert from "../components/AppAlert.vue";
import ArticleBody from "../components/ArticleBody.vue";
import BlockEditor from "../components/BlockEditor.vue";
import PageBackground from "../components/PageBackground.vue";
import ThemeMusicToggle from "../components/ThemeMusicToggle.vue";
import { api, type ArticlePayload } from "../api";
import { alertDialog, confirmDialog } from "../dialog";
import { useAuthStore } from "../stores/auth";

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const articleId = ref<number | null>(route.params.id === "baru" ? null : Number(route.params.id));
const slug = ref<string | null>(null);
const form = reactive<ArticlePayload>({ title: "", excerpt: "", body: "", coverImageUrl: "", sourceName: "", status: "draft" });
const saved = ref(JSON.stringify(form));
const dirty = computed(() => JSON.stringify(form) !== saved.value);
const loading = ref(articleId.value !== null);
const saving = ref(false);
const error = ref<string | null>(null);
const notice = ref<string | null>(null);
const preview = ref(false);

onMounted(async () => {
  if (articleId.value === null || !auth.token) return;
  try {
    // shortcut: artikel dicari dari daftar /articles/mine (sudah dibatasi per peran); tambah GET /articles/:id/edit bila daftar membesar.
    const article = (await api.myArticles(auth.token)).articles.find((item) => item.id === articleId.value);
    if (!article) throw new Error("Artikel tidak ditemukan atau Anda tidak berhak mengubahnya.");
    Object.assign(form, {
      title: article.title,
      excerpt: article.excerpt,
      body: article.body ?? "",
      coverImageUrl: article.coverImageUrl ?? "",
      sourceName: article.sourceName ?? "",
      status: article.status ?? "draft"
    });
    slug.value = article.slug;
    saved.value = JSON.stringify(form);
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Artikel tidak dapat dimuat";
  } finally {
    loading.value = false;
  }
});

watch(form, () => (notice.value = null));

async function save(status: ArticlePayload["status"]) {
  if (!auth.token) return;
  saving.value = true;
  error.value = null;
  try {
    const payload = { ...form, status };
    const { article } = articleId.value
      ? await api.updateArticle(auth.token, articleId.value, payload)
      : await api.createArticle(auth.token, payload);
    form.status = status;
    slug.value = article.slug;
    saved.value = JSON.stringify(form);
    notice.value = status === "published" ? "Artikel diterbitkan." : "Draft tersimpan.";
    alertDialog("success", notice.value);
    if (!articleId.value) {
      articleId.value = article.id;
      await router.replace(`/kelola-artikel/${article.id}`);
    }
  } catch (caught) {
    alertDialog("error", caught instanceof Error ? caught.message : "Artikel gagal disimpan");
  } finally {
    saving.value = false;
  }
}

function submit(event: SubmitEvent) {
  const published = (event.submitter as HTMLButtonElement | null)?.value === "published";
  void save(published ? "published" : "draft");
}

// Cegah tulisan hilang saat keluar sebelum disimpan.
onBeforeRouteLeave(() => !dirty.value || confirmDialog("Tinggalkan editor?", "Perubahan belum disimpan.", "Tinggalkan"));
const beforeUnload = (event: BeforeUnloadEvent) => {
  if (dirty.value) event.preventDefault();
};
window.addEventListener("beforeunload", beforeUnload);
onBeforeUnmount(() => window.removeEventListener("beforeunload", beforeUnload));
</script>

<template>
  <form class="relative isolate flex min-h-screen flex-col overflow-x-clip" @submit.prevent="submit">
    <PageBackground variant="dashboard" overlay="hero-scrim" />
    <header class="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-neutral-100 bg-white/95 px-3 backdrop-blur sm:px-4">
      <RouterLink to="/kelola-artikel" class="icon-btn" aria-label="Kembali ke kelola artikel" title="Kembali">
        <RiArrowLeftLine aria-hidden="true" />
      </RouterLink>
      <span class="hidden truncate text-title-sm text-neutral-950 sm:block">{{ articleId ? "Edit artikel" : "Artikel baru" }}</span>
      <span class="badge ml-1 shrink-0" :class="form.status === 'published' ? 'bg-successLight text-neutral-800' : 'bg-neutral-light text-neutral-700'">
        {{ form.status === "published" ? "Terbit" : "Draft" }}
      </span>
      <span class="ml-1 hidden text-body-sm text-neutral-500 md:block" role="status">{{ dirty ? "Belum disimpan" : notice }}</span>

      <div class="ml-auto flex items-center gap-2">
        <ThemeMusicToggle />
        <button type="button" class="btn-ghost btn-sm" :aria-pressed="preview" @click="preview = !preview">
          <component :is="preview ? RiPencilLine : RiEyeLine" aria-hidden="true" />
          <span class="hidden sm:inline">{{ preview ? "Editor" : "Pratinjau" }}</span>
        </button>
        <button v-if="slug && form.status === 'published'" type="button" class="btn-ghost btn-sm hidden md:inline-flex" @click="router.push(`/edukasi/${slug}`)">
          Lihat
        </button>
        <button type="submit" value="draft" class="btn-outline btn-sm" :disabled="saving || loading">Simpan draft</button>
        <button type="submit" value="published" class="btn-primary btn-sm" :disabled="saving || loading">
          {{ saving ? "Menyimpan…" : form.status === "published" ? "Perbarui" : "Terbitkan" }}
        </button>
      </div>
    </header>

    <div v-if="loading" class="p-8">
      <AppLoading class="hero-text text-body-lg">Memuat artikel…</AppLoading>
    </div>

    <div v-else class="flex flex-1 flex-col lg:flex-row">
      <main class="min-w-0 flex-1 px-4 py-8 sm:px-8 lg:py-12">
        <div class="mx-auto max-w-3xl rounded-surface border border-neutral-100 bg-white/95 p-6 shadow-sm sm:p-8">
          <AppAlert v-if="error" class="mb-6" tone="danger">{{ error }}</AppAlert>

          <template v-if="preview">
            <h1 class="text-headline-lg text-primary-dark md:text-display-sm">
              {{ form.title || "Tanpa judul" }}
            </h1>
            <img v-if="form.coverImageUrl" :src="form.coverImageUrl" alt="" class="mt-6 max-h-[400px] w-full rounded-surface object-cover" />
            <ArticleBody class="mt-8" :body="form.body" />
          </template>

          <template v-else>
            <label for="article-title" class="sr-only">Judul</label>
            <textarea
              id="article-title"
              v-model="form.title"
              rows="1"
              class="w-full resize-none border-0 bg-transparent p-0 text-headline-lg text-neutral-950 placeholder:text-neutral-300 focus:outline-none focus:ring-0 md:text-display-sm [field-sizing:content]"
              placeholder="Tambahkan judul"
              maxlength="180"
              required
              @keydown.enter.prevent
            />
            <section class="mt-8 min-h-[50vh]" aria-label="Isi artikel">
              <BlockEditor v-model="form.body" />
            </section>
          </template>
        </div>
      </main>

      <aside class="border-t border-neutral-100 bg-white/90 px-4 py-6 backdrop-blur-sm sm:px-6 lg:w-80 lg:shrink-0 lg:border-l lg:border-t-0" aria-labelledby="settings-title">
        <h2 id="settings-title" class="text-title-md text-neutral-950">Pengaturan artikel</h2>
        <div class="mt-5 space-y-5">
          <div class="field">
            <label for="article-excerpt" class="field-label">Ringkasan</label>
            <textarea id="article-excerpt" v-model="form.excerpt" class="input !min-h-28" maxlength="600" aria-describedby="article-excerpt-hint" required />
            <p id="article-excerpt-hint" class="field-hint">Tampil di kartu daftar artikel. Maks. 600 karakter.</p>
          </div>
          <div class="field">
            <label for="article-source" class="field-label">Sumber (opsional)</label>
            <input id="article-source" v-model="form.sourceName" class="input" maxlength="120" />
          </div>
          <div class="field">
            <label for="article-cover" class="field-label">URL gambar sampul (opsional)</label>
            <input id="article-cover" v-model="form.coverImageUrl" class="input" maxlength="255" aria-describedby="article-cover-hint" />
            <p id="article-cover-hint" class="field-hint">https://… atau /articles/nama-file.webp</p>
            <img v-if="form.coverImageUrl" :src="form.coverImageUrl" alt="" class="mt-2 aspect-[16/10] w-full rounded-control object-cover" />
          </div>
        </div>
      </aside>
    </div>
  </form>
</template>
