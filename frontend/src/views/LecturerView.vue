<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { RouterLink, useRoute } from "vue-router";
import { RiChat3Line } from "@remixicon/vue";
import AppAlert from "../components/AppAlert.vue";
import PageHeader from "../components/PageHeader.vue";
import { api } from "../api";
import { useAuthStore } from "../stores/auth";

const auth = useAuthStore();
const route = useRoute();
const loadingCompanions = ref(true);
const parentWhatsapp = ref<string | null>(null);
const professionals = ref<Array<{ id: string; fullName: string; role: string; whatsapp: string }>>([]);
const resultId = computed(() => (typeof route.query.hasil === "string" ? route.query.hasil : null));

const companionWindows = computed(() => {
  const nurse = professionals.value.find((p) => p.role === "psychiatric_nurse");
  const psychologist = professionals.value.find((p) => p.role === "psychologist" || p.role === "external_psychologist");
  const psychiatrist = professionals.value.find((p) => p.role === "psychiatrist");

  return [
    {
      key: "parent",
      label: "Orang Tua",
      sub: parentWhatsapp.value ? parentWhatsapp.value : "Belum diisi di profil",
      whatsapp: parentWhatsapp.value,
      emptyTo: "/profil",
      emptyLabel: "Isi di Profil"
    },
    {
      key: "nurse",
      label: "Perawat",
      sub: nurse ? `${nurse.fullName} · ${nurse.whatsapp}` : "Belum tersedia",
      whatsapp: nurse?.whatsapp ?? null
    },
    {
      key: "psychologist",
      label: "Psikolog",
      sub: psychologist ? `${psychologist.fullName} · ${psychologist.whatsapp}` : "Belum tersedia",
      whatsapp: psychologist?.whatsapp ?? null
    },
    {
      key: "psychiatrist",
      label: "Psikiater",
      sub: psychiatrist ? `${psychiatrist.fullName} · ${psychiatrist.whatsapp}` : "Belum tersedia",
      whatsapp: psychiatrist?.whatsapp ?? null
    }
  ];
});

function waLink(number: string) {
  const digits = number.replace(/\D/g, "");
  const normalized = digits.startsWith("0") ? `62${digits.slice(1)}` : digits;
  return `https://wa.me/${normalized}`;
}

onMounted(async () => {
  if (!auth.token) {
    loadingCompanions.value = false;
    return;
  }
  try {
    const res = await api.companions(auth.token);
    parentWhatsapp.value = res.parentWhatsapp;
    professionals.value = res.professionals;
  } catch {
    // Tetap tampilkan form verifikasi jika daftar pendamping gagal dimuat.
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
        <p>Jawabanmu tersimpan. Hubungkan pendampingmu untuk mulai konsultasi lewat chat.</p>
      </AppAlert>

      <section v-if="!loadingCompanions" aria-labelledby="companion-options-title">
        <h2 id="companion-options-title" class="section-title">Pilih pendamping</h2>
        <p class="mt-1 text-body-md text-neutral-600">Pilih pendamping untuk memulai chat lewat WhatsApp.</p>
        <ul class="card mt-4 divide-y divide-neutral-100 overflow-hidden">
          <li
            v-for="item in companionWindows"
            :key="item.key"
            class="flex items-center justify-between gap-4 p-4 sm:px-5"
          >
            <div class="flex min-w-0 items-center gap-3.5">
              <span class="grid h-10 w-10 shrink-0 place-items-center rounded-control bg-primary-light text-primary-dark">
                <RiChat3Line class="h-5 w-5" aria-hidden="true" />
              </span>
              <div class="min-w-0">
                <p class="text-title-md text-neutral-950">{{ item.label }}</p>
                <p class="truncate text-body-sm text-neutral-600">{{ item.sub }}</p>
              </div>
            </div>
            <a
              v-if="item.whatsapp"
              :href="waLink(item.whatsapp)"
              target="_blank"
              rel="noopener noreferrer"
              class="btn-primary h-9 shrink-0 gap-1.5 px-3.5 text-label-sm"
            >
              Chat
            </a>
            <RouterLink
              v-else-if="item.emptyTo"
              :to="item.emptyTo"
              class="btn-outline h-9 shrink-0 px-3.5 text-label-sm"
            >
              {{ item.emptyLabel }}
            </RouterLink>
            <button
              v-else
              type="button"
              disabled
              class="btn-outline h-9 shrink-0 cursor-not-allowed px-3.5 text-label-sm opacity-50"
            >
              Chat
            </button>
          </li>
        </ul>
      </section>

      <RouterLink v-if="resultId" :to="`/hasil/video/${resultId}?baru=1`" class="btn-outline w-full text-center">
        Lewati, lihat hasil tes
      </RouterLink>
    </div>
  </section>
</template>
