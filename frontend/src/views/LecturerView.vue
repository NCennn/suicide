<script setup lang="ts">
import { computed, ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import AppAlert from "../components/AppAlert.vue";
import PageHeader from "../components/PageHeader.vue";
import { api } from "../api";
import { alertDialog } from "../dialog";
import { useAuthStore } from "../stores/auth";

// Dibuka setelah tes (TestView, ?hasil=<id rekaman>) atau oleh penjaga rute /chat bila pasien belum punya penugasan aktif.
// Nomor yang cocok dengan dosen aktif menugaskan dosen itu lalu membuka chatnya. Nomor salah setelah tes langsung membuka laporan
// hasil tes (chat tetap tertutup; dicoba lagi lewat tombol chat di laporan); dari /chat tidak ada laporan, jadi pasien tetap di sini.
const auth = useAuthStore();
const route = useRoute();
const router = useRouter();
const phone = ref("");
const submitting = ref(false);
const resultId = computed(() => (typeof route.query.hasil === "string" ? route.query.hasil : null));

async function submit() {
  if (!auth.token) return;
  submitting.value = true;
  try {
    const { conversationId } = await api.assignLecturer(auth.token, phone.value);
    await router.replace({ path: "/chat", query: { c: conversationId } });
  } catch (caught) {
    alertDialog("error", caught instanceof Error ? caught.message : "Nomor pendamping gagal diperiksa.");
    if (resultId.value) await router.replace(`/hasil/video/${resultId.value}?baru=1`);
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <PageHeader title-id="lecturer-title" title="Pendamping" />
  <section class="page [&>:first-child]:mt-0" aria-labelledby="lecturer-title">
    <div class="mx-auto max-w-xl space-y-6">
      <AppAlert v-if="resultId" tone="success" title="Tes selesai">
        <p>Jawabanmu tersimpan. Hubungkan pendampingmu untuk mulai konsultasi lewat chat.</p>
      </AppAlert>

      <form class="card space-y-5 p-6 sm:p-8" @submit.prevent="submit">
        <div>
          <h2 class="section-title">Masukkan nomor HP pendamping</h2>
          <p class="mt-2 text-body-lg text-neutral-600">
            Chat terbuka setelah nomor cocok dengan pendamping yang terdaftar di Lenntera. Pendamping itu dapat melihat hasil tes, rekaman, dan transkripmu.
          </p>
        </div>
        <div class="field">
          <label for="lecturer-phone" class="field-label">Nomor HP pendamping</label>
          <input
            id="lecturer-phone"
            v-model="phone"
            class="input"
            type="tel"
            inputmode="tel"
            maxlength="20"
            placeholder="08xxxxxxxxxx"
            autocomplete="off"
            aria-describedby="lecturer-phone-hint"
            required
          />
          <p id="lecturer-phone-hint" class="field-hint">Nomor WhatsApp yang diisi pendamping di profil Lenntera-nya. Tanyakan ke pendampingmu bila belum tahu.</p>
        </div>
        <button class="btn-primary w-full" type="submit" :disabled="submitting">{{ submitting ? "Memverifikasi…" : "Verifikasi" }}</button>
        <RouterLink v-if="resultId" :to="`/hasil/video/${resultId}?baru=1`" class="btn-outline w-full text-center">
          Lewati, lihat hasil tes
        </RouterLink>
      </form>
    </div>
  </section>
</template>
