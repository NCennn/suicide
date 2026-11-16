<script setup lang="ts">
import { computed, ref } from "vue";
import { api } from "../api";
import { phq9Options, phq9Questions, phq9Version } from "../phq9";
import { useAuthStore } from "../stores/auth";
import AppAlert from "./AppAlert.vue";

const props = defineProps<{ sessionId: string }>();
const emit = defineEmits<{ submitted: [] }>();
const auth = useAuthStore();
const answers = ref<Array<number | null>>(Array(phq9Questions.length).fill(null));
const answered = computed(() => answers.value.filter((answer) => answer !== null).length);
const saving = ref(false);
const error = ref<string | null>(null);

async function submit() {
  if (!auth.token || saving.value || answered.value !== phq9Questions.length) return;
  saving.value = true;
  error.value = null;
  try {
    await api.submitVideoPhq9(auth.token, props.sessionId, { version: phq9Version, answers: answers.value as number[] });
    emit("submitted");
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Jawaban belum tersimpan. Coba lagi.";
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <form class="card mt-8 p-6 sm:p-8" aria-labelledby="phq9-title" @submit.prevent="submit">
    <h2 id="phq9-title" class="section-title">Kuesioner PHQ-9</h2>
    <p class="mt-3 max-w-reading text-body-lg text-neutral-700">
      Selama <strong>2 minggu terakhir</strong>, seberapa sering kamu terganggu oleh hal-hal berikut? Pilih satu jawaban untuk setiap pertanyaan.
    </p>
    <p class="mt-2 text-body-md text-neutral-600">Jawab sesuai pengalamanmu. Semua pertanyaan perlu diisi sebelum melanjutkan analisis.</p>
    <p class="mt-4 text-label-md text-primary-900" aria-live="polite">{{ answered }} dari {{ phq9Questions.length }} pertanyaan terjawab</p>

    <fieldset v-for="(question, index) in phq9Questions" :key="index" class="mt-6 border-t border-neutral-200 pt-5" :disabled="saving">
      <legend class="max-w-reading text-title-sm text-neutral-950">{{ index + 1 }}. {{ question }}</legend>
      <div class="mt-3 grid gap-3 sm:grid-cols-2">
        <label
          v-for="option in phq9Options"
          :key="option.value"
          class="flex min-h-12 cursor-pointer items-center gap-3 rounded-control border border-neutral-200 px-4 py-3 text-label-lg text-neutral-800 transition-colors hover:border-primary-300 hover:bg-primary-light has-[:checked]:border-primary-dark has-[:checked]:bg-primary-light has-[:checked]:text-primary-900 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary-dark"
        >
          <input v-model="answers[index]" type="radio" :name="'phq9-' + index" :value="option.value" class="h-5 w-5 shrink-0 accent-primary-dark" required />
          {{ option.label }}
        </label>
      </div>
    </fieldset>

    <AppAlert v-if="answers[8] !== null && answers[8] > 0" class="mt-6" tone="warning" title="Kamu berhak mendapat dukungan">
      <p>Jawaban pada pertanyaan 9 perlu dibicarakan dengan tenaga profesional, berapa pun skor totalnya.</p>
      <p>Jika kamu merasa tidak aman saat ini, minta orang tepercaya menemanimu dan cari bantuan langsung di IGD terdekat. Kamu tidak harus menunggu tes selesai.</p>
    </AppAlert>
    <AppAlert v-if="error" class="mt-6" tone="danger" title="Jawaban belum tersimpan">{{ error }}</AppAlert>
    <button class="btn-primary mt-6" type="submit" :disabled="saving || answered !== phq9Questions.length">
      {{ saving ? "Menyimpan jawaban…" : "Simpan dan lanjutkan analisis" }}
    </button>
    <p class="mt-4 max-w-reading text-body-sm text-neutral-600">PHQ-9 adalah skrining, bukan diagnosis. Jawaban dan skor tersimpan bersama sesi tes untuk kamu, pendamping yang berwenang, dan admin.</p>
    <p class="mt-2 max-w-reading text-body-sm text-neutral-500">
      PHQ-9 dikembangkan oleh Robert L. Spitzer, Janet B.W. Williams, Kurt Kroenke, dan kolega dengan dukungan Pfizer.
      Redaksi Indonesia mengacu pada <a class="text-link" href="https://pdskji.org/phq.html" target="_blank" rel="noopener noreferrer">PDSKJI</a>.
    </p>
  </form>
</template>
