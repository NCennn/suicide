<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref } from "vue";
import { RouterLink, useRouter } from "vue-router";
import { RiArrowLeftLine, RiArrowRightLine, RiCheckLine, RiEdit2Line, RiFileList3Line } from "@remixicon/vue";
import AppAlert from "../components/AppAlert.vue";
import { api } from "../api";
import { useAuthStore } from "../stores/auth";
import type { AnswerOption, QuestionnaireVersion } from "../types";

const auth = useAuthStore();
const router = useRouter();
const loading = ref(true);
const starting = ref(false);
const submitting = ref(false);
const error = ref<string | null>(null);
const questionnaire = ref<QuestionnaireVersion | null>(null);
const openQuestions = ref<string[]>([]);
const reportCount = ref(0);
const needsParentWhatsapp = ref(false);
const sessionId = ref<string | null>(null);
const answers = reactive<Record<string, number>>({});
// Langkah 0..n-1 = pertanyaan; langkah n = tinjauan sebelum disimpan.
const step = ref(0);
const stepHeading = ref<HTMLElement | null>(null);
const confirmDialog = ref<HTMLDialogElement | null>(null);

const questions = computed(() => questionnaire.value?.questions ?? []);
const total = computed(() => questions.value.length);
const reviewing = computed(() => total.value > 0 && step.value === total.value);
const current = computed(() => questions.value[step.value]);
const answeredCount = computed(() => questions.value.filter((question) => answers[question.id] !== undefined).length);
const complete = computed(() => total.value > 0 && answeredCount.value === total.value);

const options = computed<AnswerOption[]>(() => {
  const configured = questionnaire.value?.scoringConfig?.options;
  if (configured?.length) return configured;
  const question = current.value ?? questions.value[0];
  if (!question) return [];
  return Array.from({ length: question.maxScore - question.minScore + 1 }, (_, index) => {
    const value = question.minScore + index;
    return { value, label: String(value) };
  });
});

function optionLabel(value: number | undefined) {
  if (value === undefined) return "Belum dijawab";
  return options.value.find((option) => option.value === value)?.label ?? String(value);
}

async function load() {
  if (!auth.token) return;
  loading.value = true;
  error.value = null;
  try {
    const [active, history, profile] = await Promise.all([
      api.activeQuestionnaire(auth.token),
      api.myQuestionnaireReports(auth.token),
      api.profile(auth.token)
    ]);
    needsParentWhatsapp.value = !profile.profile?.parentWhatsapp;
    questionnaire.value = active.questionnaire;
    openQuestions.value = active.openQuestions;
    reportCount.value = history.reports.length;
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Kuesioner tidak dapat dimuat. Muat ulang halaman.";
  } finally {
    loading.value = false;
  }
}

async function focusStep() {
  await nextTick();
  stepHeading.value?.focus();
}

async function start() {
  if (!auth.token) return;
  starting.value = true;
  error.value = null;
  try {
    await api.grantQuestionnaireConsent(auth.token);
    sessionId.value = (await api.startQuestionnaireSession(auth.token)).session.id;
    step.value = 0;
    await focusStep();
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Sesi kuesioner gagal dimulai.";
  } finally {
    starting.value = false;
  }
}

async function goTo(target: number) {
  step.value = Math.min(Math.max(target, 0), total.value);
  await focusStep();
}

function next() {
  if (current.value && answers[current.value.id] === undefined) return;
  void goTo(step.value + 1);
}

function askToSubmit() {
  if (!complete.value) return;
  confirmDialog.value?.showModal();
}

async function submit() {
  confirmDialog.value?.close();
  if (!auth.token || !sessionId.value || !complete.value) return;
  submitting.value = true;
  error.value = null;
  try {
    const payload = questions.value.map((question) => ({ questionId: question.id, value: answers[question.id] }));
    const { report } = await api.submitQuestionnaire(auth.token, sessionId.value, payload);
    await router.push({ path: `/hasil/${report.id}`, query: { baru: "1" } });
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Jawaban gagal disimpan. Coba kirim lagi.";
  } finally {
    submitting.value = false;
  }
}

onMounted(load);
</script>

<template>
  <section class="page max-w-2xl" aria-labelledby="questionnaire-title">
    <h1 id="questionnaire-title" class="page-title">Kuesioner DASS-21</h1>
    <p class="page-lead">Pilih jawaban yang paling sesuai dengan kondisimu. DASS-21 adalah skrining awal, bukan diagnosis.</p>

    <div class="mt-8 space-y-4">
      <p v-if="loading" class="text-body-lg text-neutral-500" role="status">Memuat kuesioner…</p>
      <AppAlert v-if="error" tone="danger">{{ error }}</AppAlert>
      <AppAlert v-if="!loading && needsParentWhatsapp" tone="warning" title="Lengkapi nomor WhatsApp orang tua/wali">
        <p>Nomor ini wajib diisi sebelum mengisi kuesioner, karena setiap perubahan tahap konsultasi dikirim ke orang tua/wali.</p>
        <RouterLink to="/profil" class="text-link mt-2">Lengkapi di profil</RouterLink>
      </AppAlert>
      <AppAlert v-if="!loading && !questionnaire && !error" tone="warning" title="Kuesioner belum dapat diisi">
        <p>Instrumen DASS-21 belum diaktifkan oleh pengelola.</p>
        <ul v-if="openQuestions.length" class="list-disc space-y-1 pl-5">
          <li v-for="item in openQuestions" :key="item">{{ item }}</li>
        </ul>
      </AppAlert>
    </div>

    <template v-if="questionnaire">
      <!-- Persetujuan -->
      <div v-if="!sessionId" class="card mt-2 p-6 sm:p-8">
        <h2 class="section-title">Sebelum mulai</h2>
        <ul class="mt-4 space-y-2 text-body-lg text-neutral-700">
          <li class="flex gap-3"><RiCheckLine class="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />{{ total }} pertanyaan, satu per halaman.</li>
          <li class="flex gap-3"><RiCheckLine class="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />Kamu bisa kembali ke pertanyaan sebelumnya sebelum menyimpan.</li>
          <li class="flex gap-3"><RiCheckLine class="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />Setelah disimpan, jawaban tidak bisa diubah.</li>
        </ul>
        <AppAlert class="mt-6" tone="info">{{ questionnaire.disclaimer }}</AppAlert>
        <div class="mt-6 flex flex-wrap items-center gap-3">
          <button class="btn-primary" type="button" :disabled="starting || needsParentWhatsapp" @click="start">{{ starting ? "Menyiapkan…" : "Setujui dan mulai" }}</button>
          <RouterLink v-if="reportCount" to="/hasil" class="btn-ghost"><RiFileList3Line aria-hidden="true" />Lihat hasil sebelumnya</RouterLink>
        </div>
      </div>

      <template v-else>
        <!-- Progres -->
        <div class="mt-2">
          <div class="flex items-center justify-between text-label-md text-neutral-600">
            <span>{{ reviewing ? "Tinjau jawaban" : `Pertanyaan ${step + 1} dari ${total}` }}</span>
            <span>{{ answeredCount }}/{{ total }} terjawab</span>
          </div>
          <div
            class="mt-2 h-2 overflow-hidden rounded-full bg-primary-100"
            role="progressbar"
            :aria-valuenow="answeredCount"
            aria-valuemin="0"
            :aria-valuemax="total"
            aria-label="Jumlah pertanyaan terjawab"
          >
            <div class="h-full rounded-full bg-primary transition-[width] duration-300" :style="{ width: `${(answeredCount / total) * 100}%` }" />
          </div>
        </div>

        <!-- Satu pertanyaan -->
        <form v-if="!reviewing && current" class="card mt-6 p-6 sm:p-8" @submit.prevent="next">
          <fieldset :key="current.id">
            <legend class="w-full">
              <span ref="stepHeading" tabindex="-1" class="block text-headline-sm text-neutral-950 focus:outline-none">{{ current.prompt }}</span>
            </legend>
            <div class="mt-6 grid gap-3">
              <label
                v-for="option in options"
                :key="option.value"
                class="flex min-h-12 cursor-pointer items-center gap-3 rounded-control border px-4 py-3 text-label-lg transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary"
                :class="answers[current.id] === option.value ? 'border-primary bg-primary-light text-primary-900' : 'border-neutral-200 text-neutral-800 hover:border-primary-300 hover:bg-primary-light'"
              >
                <input v-model.number="answers[current.id]" class="h-5 w-5 accent-primary" type="radio" :name="`q-${current.id}`" :value="option.value" />
                {{ option.label }}
              </label>
            </div>
          </fieldset>
          <div class="mt-8 flex items-center justify-between gap-3">
            <button class="btn-ghost" type="button" :disabled="step === 0" @click="goTo(step - 1)"><RiArrowLeftLine aria-hidden="true" />Sebelumnya</button>
            <button class="btn-primary" type="submit" :disabled="answers[current.id] === undefined">
              {{ step === total - 1 ? "Tinjau jawaban" : "Berikutnya" }}<RiArrowRightLine aria-hidden="true" />
            </button>
          </div>
        </form>

        <!-- Tinjauan -->
        <div v-else class="mt-6">
          <h2 ref="stepHeading" tabindex="-1" class="section-title focus:outline-none">Tinjau jawabanmu</h2>
          <ol class="card mt-4 divide-y divide-neutral-100">
            <li v-for="(question, index) in questions" :key="question.id" class="flex items-start gap-4 px-5 py-4">
              <span class="w-6 shrink-0 text-title-sm text-neutral-500">{{ index + 1 }}</span>
              <span class="min-w-0 flex-1">
                <span class="block text-body-lg text-neutral-950">{{ question.prompt }}</span>
                <span class="mt-1 block text-label-md" :class="answers[question.id] === undefined ? 'text-danger' : 'text-primary-800'">{{ optionLabel(answers[question.id]) }}</span>
              </span>
              <button class="icon-btn shrink-0" type="button" :aria-label="`Ubah jawaban pertanyaan ${index + 1}`" @click="goTo(index)"><RiEdit2Line aria-hidden="true" /></button>
            </li>
          </ol>
          <div class="mt-6 flex flex-wrap items-center justify-between gap-3">
            <button class="btn-ghost" type="button" @click="goTo(total - 1)"><RiArrowLeftLine aria-hidden="true" />Kembali</button>
            <button class="btn-primary" type="button" :disabled="!complete || submitting" @click="askToSubmit">
              <RiCheckLine aria-hidden="true" />{{ submitting ? "Menyimpan…" : "Simpan jawaban" }}
            </button>
          </div>
        </div>
      </template>
    </template>

    <dialog ref="confirmDialog" class="w-[min(28rem,calc(100vw-2rem))] rounded-surface p-0 backdrop:bg-neutral-950/40" aria-labelledby="confirm-title">
      <div class="p-6">
        <h2 id="confirm-title" class="text-title-lg text-neutral-950">Simpan jawaban?</h2>
        <p class="mt-2 text-body-lg text-neutral-600">Jawaban yang sudah disimpan tidak bisa diubah lagi.</p>
        <div class="mt-6 flex justify-end gap-3">
          <button class="btn-outline" type="button" @click="confirmDialog?.close()">Periksa lagi</button>
          <button class="btn-primary" type="button" @click="submit">Simpan jawaban</button>
        </div>
      </div>
    </dialog>
  </section>
</template>
