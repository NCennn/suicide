<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { RiChat3Line, RiSearchLine, RiUserHeartLine } from "@remixicon/vue";
import AppAlert from "../components/AppAlert.vue";
import AppLoading from "../components/AppLoading.vue";
import PageHeader from "../components/PageHeader.vue";
import { api } from "../api";
import { alertDialog } from "../dialog";
import { roleNames } from "../roleLabels";
import { useAuthStore } from "../stores/auth";

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();
const loadingCompanions = ref(true);
const startingId = ref<string | null>(null);
const searchQuery = ref("");
const selectedCategory = ref<"all" | "nurse" | "psychologist" | "psychiatrist">("all");
const parentWhatsapp = ref<string | null>(null);
const parents = ref<Array<{ id: string; fullName: string; role: string }>>([]);
const professionals = ref<Array<{ id: string; fullName: string; role: string }>>([]);
const resultId = computed(() => (typeof route.query.hasil === "string" ? route.query.hasil : null));

const categoryOptions = [
  { key: "all" as const, label: "Semua" },
  { key: "nurse" as const, label: "Perawat" },
  { key: "psychologist" as const, label: "Psikolog" },
  { key: "psychiatrist" as const, label: "Psikiater" }
];

const filteredProfessionals = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return professionals.value.filter((pro) => {
    if (selectedCategory.value === "nurse" && pro.role !== "psychiatric_nurse") return false;
    if (selectedCategory.value === "psychologist" && pro.role !== "psychologist" && pro.role !== "external_psychologist") return false;
    if (selectedCategory.value === "psychiatrist" && pro.role !== "psychiatrist") return false;
    if (q && !pro.fullName.toLowerCase().includes(q)) return false;
    return true;
  });
});

async function openChat(participantId: string) {
  if (!auth.token || startingId.value) return;
  startingId.value = participantId;
  try {
    const { conversationId } = await api.startConversation(auth.token, participantId);
    await router.push({ path: "/chat", query: { c: conversationId } });
  } catch (caught) {
    alertDialog("error", caught instanceof Error ? caught.message : "Percakapan gagal dibuka.");
  } finally {
    startingId.value = null;
  }
}

async function openParentProfileChat() {
  if (!auth.token || startingId.value) return;
  startingId.value = "parent-profile";
  try {
    const { conversationId } = await api.startParentChat(auth.token);
    await router.push({ path: "/chat", query: { c: conversationId } });
  } catch (caught) {
    alertDialog("error", caught instanceof Error ? caught.message : "Percakapan gagal dibuka.");
  } finally {
    startingId.value = null;
  }
}

onMounted(async () => {
  if (!auth.token) {
    loadingCompanions.value = false;
    return;
  }
  try {
    const res = await api.companions(auth.token);
    parentWhatsapp.value = res.parentWhatsapp;
    parents.value = res.parents;
    professionals.value = res.professionals;
  } catch {
    // Biarkan state kosong jika gagal memuat.
  } finally {
    loadingCompanions.value = false;
  }
});
</script>

<template>
  <PageHeader title-id="lecturer-title" title="Pendamping" />
  <section class="page [&>:first-child]:mt-0" aria-labelledby="lecturer-title">
    <div class="mx-auto max-w-xl space-y-6">
      <AppAlert v-if="resultId" tone="success" title="Tes selesai">
        <p>Jawabanmu tersimpan. Pilih pendamping untuk mulai konsultasi lewat chat.</p>
      </AppAlert>

      <AppLoading v-if="loadingCompanions" class="text-body-lg">Memuat daftar pendamping…</AppLoading>

      <template v-else>
        <section aria-labelledby="professionals-title">
          <h2 id="professionals-title" class="section-title">Profesional</h2>
          <p class="mt-1 text-body-md text-neutral-600">Pilih Psikolog, Psikiater, atau Perawat untuk chat di dalam aplikasi.</p>

          <div class="mt-4 inline-flex rounded-control bg-neutral-100 p-1" role="group" aria-label="Filter kategori profesional">
            <button
              v-for="cat in categoryOptions"
              :key="cat.key"
              type="button"
              class="rounded-md px-3 py-1 text-label-sm transition-all"
              :class="selectedCategory === cat.key ? 'bg-white text-neutral-950 shadow-sm' : 'text-neutral-600 hover:text-neutral-950'"
              @click="selectedCategory = cat.key"
            >
              {{ cat.label }}
            </button>
          </div>

          <div class="relative mt-3">
            <RiSearchLine class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
            <input
              v-model="searchQuery"
              type="search"
              class="input pl-10"
              placeholder="Cari nama profesional…"
              aria-label="Cari nama profesional"
            />
          </div>

          <ul v-if="filteredProfessionals.length" class="card mt-4 divide-y divide-neutral-100 overflow-hidden">
            <li
              v-for="pro in filteredProfessionals"
              :key="pro.id"
              class="flex items-center justify-between gap-3 p-3.5 sm:px-4"
            >
              <div class="flex min-w-0 items-center gap-3">
                <span class="grid h-9 w-9 shrink-0 place-items-center rounded-control bg-primary-light text-primary-dark">
                  <RiChat3Line class="h-4 w-4" aria-hidden="true" />
                </span>
                <div class="min-w-0">
                  <p class="truncate text-label-md text-neutral-950">{{ pro.fullName }}</p>
                  <p class="truncate text-body-xs text-neutral-600">{{ (roleNames as Record<string, string>)[pro.role] ?? pro.role }}</p>
                </div>
              </div>
              <button
                type="button"
                class="btn-primary h-8 shrink-0 px-3 text-label-sm"
                :disabled="startingId === pro.id"
                @click="openChat(pro.id)"
              >
                {{ startingId === pro.id ? "Membuka…" : "Chat" }}
              </button>
            </li>
          </ul>
          <p v-else class="card mt-4 p-6 text-center text-body-md text-neutral-600">
            {{ searchQuery.trim() ? "Profesional tidak ditemukan." : "Belum ada profesional yang tersedia." }}
          </p>
        </section>

        <section aria-labelledby="parent-title">
          <h2 id="parent-title" class="section-title">Orang Tua / Wali</h2>
          <p class="mt-1 text-body-sm text-neutral-600">Hubungi Orang Tua di dalam chat aplikasi.</p>
          <ul class="card mt-3 divide-y divide-neutral-100 overflow-hidden">
            <li
              v-for="parent in parents"
              :key="parent.id"
              class="flex items-center justify-between gap-3 p-3.5 sm:px-4"
            >
              <div class="flex min-w-0 items-center gap-3">
                <span class="grid h-9 w-9 shrink-0 place-items-center rounded-control bg-primary-light text-primary-dark">
                  <RiUserHeartLine class="h-4 w-4" aria-hidden="true" />
                </span>
                <div class="min-w-0">
                  <p class="truncate text-label-md text-neutral-950">{{ parent.fullName }}</p>
                  <p class="truncate text-body-xs text-neutral-600">Orang Tua</p>
                </div>
              </div>
              <button
                type="button"
                class="btn-primary h-8 shrink-0 px-3 text-label-sm"
                :disabled="startingId === parent.id"
                @click="openChat(parent.id)"
              >
                {{ startingId === parent.id ? "Membuka…" : "Chat" }}
              </button>
            </li>
            <li class="flex items-center justify-between gap-3 p-3.5 sm:px-4">
              <div class="flex min-w-0 items-center gap-3">
                <span class="grid h-9 w-9 shrink-0 place-items-center rounded-control bg-primary-light text-primary-dark">
                  <RiUserHeartLine class="h-4 w-4" aria-hidden="true" />
                </span>
                <div class="min-w-0">
                  <p class="text-label-md text-neutral-950">Orang Tua (Profil)</p>
                  <p class="truncate text-body-xs text-neutral-600">
                    {{ parentWhatsapp ? parentWhatsapp : "Belum diisi di profil" }}
                  </p>
                </div>
              </div>
              <button
                v-if="parentWhatsapp"
                type="button"
                class="btn-primary h-8 shrink-0 px-3 text-label-sm"
                :disabled="startingId === 'parent-profile'"
                @click="openParentProfileChat"
              >
                {{ startingId === "parent-profile" ? "Membuka…" : "Chat" }}
              </button>
              <RouterLink v-else to="/profil" class="btn-outline h-8 shrink-0 px-3 text-label-sm">
                Isi di Profil
              </RouterLink>
            </li>
          </ul>
        </section>
      </template>

      <RouterLink v-if="resultId" :to="`/hasil/video/${resultId}?baru=1`" class="btn-outline w-full text-center">
        Lewati, lihat hasil tes
      </RouterLink>
    </div>
  </section>
</template>
