<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { api } from "../api";
import { useAuthStore } from "../stores/auth";
import type { QuestionnaireReport, QuestionnaireVersion } from "../types";

const auth = useAuthStore();
const loading = ref(false);
const submitting = ref(false);
const error = ref<string | null>(null);
const message = ref<string | null>(null);
const questionnaire = ref<QuestionnaireVersion | null>(null);
const openQuestions = ref<string[]>([]);
const reports = ref<QuestionnaireReport[]>([]);
const sessionId = ref<string | null>(null);
const answers = reactive<Record<string, number>>({});

const complete = computed(() => questionnaire.value?.questions.every((question) => answers[question.id] !== undefined) ?? false);

async function load() {
  if (!auth.token) return;
  loading.value = true;
  error.value = null;
  try {
    const [active, history] = await Promise.all([api.activeQuestionnaire(auth.token), api.myQuestionnaireReports(auth.token)]);
    questionnaire.value = active.questionnaire;
    openQuestions.value = active.openQuestions;
    reports.value = history.reports;
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Gagal memuat kuesioner";
  } finally {
    loading.value = false;
  }
}

async function grantConsent() {
  if (!auth.token) return;
  await api.grantQuestionnaireConsent(auth.token);
  message.value = "Persetujuan kuesioner tercatat.";
}

async function start() {
  if (!auth.token) return;
  error.value = null;
  try {
    await grantConsent();
    const result = await api.startQuestionnaireSession(auth.token);
    sessionId.value = result.session.id;
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Gagal memulai sesi";
  }
}

async function submit() {
  if (!auth.token || !sessionId.value || !questionnaire.value || !complete.value) return;
  submitting.value = true;
  error.value = null;
  try {
    const payload = questionnaire.value.questions.map((question) => ({ questionId: question.id, value: answers[question.id] }));
    await api.submitQuestionnaire(auth.token, sessionId.value, payload);
    message.value = "Kuesioner terkirim dan laporan tersimpan.";
    sessionId.value = null;
    await load();
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Gagal mengirim kuesioner";
  } finally {
    submitting.value = false;
  }
}

onMounted(load);
</script>

<template>
  <section class="questionnaire" aria-labelledby="questionnaire-title">
    <p class="eyebrow">Skrining</p>
    <h1 id="questionnaire-title">Kuesioner DASS-21</h1>
    <p class="muted">DASS-21 adalah instrumen skrining awal, bukan diagnosis klinis.</p>

    <p v-if="loading">Memuat...</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-if="message" class="success" role="status">{{ message }}</p>

    <div v-if="!loading && !questionnaire" class="notice">
      <strong>Belum tersedia untuk pengisian.</strong>
      <p v-for="item in openQuestions" :key="item">{{ item }}</p>
    </div>

    <template v-if="questionnaire">
      <div class="notice">{{ questionnaire.disclaimer }}</div>
      <button v-if="!sessionId" type="button" @click="start">Setujui dan mulai</button>

      <form v-if="sessionId" @submit.prevent="submit">
        <fieldset v-for="question in questionnaire.questions" :key="question.id">
          <legend>{{ question.itemNumber }}. {{ question.prompt }}</legend>
          <label v-for="value in [0, 1, 2, 3]" :key="value" class="radio-row">
            <input v-model.number="answers[question.id]" type="radio" :name="question.id" :value="value" required />
            {{ value }}
          </label>
        </fieldset>
        <button type="submit" :disabled="submitting || !complete">{{ submitting ? "Mengirim..." : "Kirim jawaban" }}</button>
      </form>
    </template>

    <section aria-labelledby="reports-title">
      <h2 id="reports-title">Riwayat laporan</h2>
      <p v-if="reports.length === 0" class="muted">Belum ada laporan kuesioner.</p>
      <article v-for="report in reports" :key="report.id" class="report-row">
        <strong>{{ new Date(report.createdAt).toLocaleString("id-ID") }}</strong>
        <pre>{{ report.scores }}</pre>
      </article>
    </section>
  </section>
</template>
