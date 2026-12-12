<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { RiUserAddLine } from "@remixicon/vue";
import AppLoading from "../components/AppLoading.vue";
import AppAlert from "../components/AppAlert.vue";
import PageBackground from "../components/PageBackground.vue";
import { api } from "../api";
import { alertDialog, confirmDialog } from "../dialog";
import { formatDate } from "../format";
import { roleNames } from "../roleLabels";
import { useAuthStore } from "../stores/auth";
import { isPatientRole, isProfessionalRole, type AdminUser, type Assignment } from "../types";

const auth = useAuthStore();
const users = ref<AdminUser[]>([]);
const assignments = ref<Assignment[]>([]);
const loading = ref(true);
const saving = ref(false);
const error = ref<string | null>(null);
const form = reactive({ patientId: "", professionalId: "", notes: "" });

const patients = computed(() => users.value.filter((user) => isPatientRole(user.role) && user.status === "active"));
const professionals = computed(() => users.value.filter((user) => isProfessionalRole(user.role) && user.status === "active"));

async function load() {
  if (!auth.token) return;
  error.value = null;
  try {
    const [userResult, assignmentResult] = await Promise.all([api.adminUsers(auth.token), api.assignments(auth.token)]);
    users.value = userResult.users;
    assignments.value = assignmentResult.assignments;
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Data penugasan tidak dapat dimuat.";
  } finally {
    loading.value = false;
  }
}

async function assign() {
  if (!auth.token) return;
  saving.value = true;
  try {
    await api.createAssignment(auth.token, { patientId: form.patientId, professionalId: form.professionalId, notes: form.notes.trim() || undefined });
    Object.assign(form, { patientId: "", professionalId: "", notes: "" });
    alertDialog("success", "Penugasan dibuat. Profesional sekarang dapat melihat hasil pasien ini.");
    await load();
  } catch (caught) {
    alertDialog("error", caught instanceof Error ? caught.message : "Penugasan gagal dibuat.");
  } finally {
    saving.value = false;
  }
}

async function close(assignment: Assignment) {
  if (!auth.token) return;
  const name = assignment.patient?.fullName ?? "pasien ini";
  if (!(await confirmDialog(`Akhiri penugasan untuk ${name}?`, "Profesional tidak lagi dapat melihat hasilnya. Riwayat chat tetap tersimpan.", "Akhiri"))) return;
  try {
    await api.closeAssignment(auth.token, assignment.id);
    alertDialog("success", "Penugasan diakhiri.");
    await load();
  } catch (caught) {
    alertDialog("error", caught instanceof Error ? caught.message : "Penugasan gagal diakhiri.");
  }
}

onMounted(load);
</script>

<template>
  <div class="relative isolate min-h-[calc(100dvh-4rem)] overflow-x-clip">
    <PageBackground variant="dashboard" overlay="hero-scrim" />
    <section class="page [&>h1+*]:mt-0" aria-labelledby="assignments-title">
    <h1 id="assignments-title" class="sr-only">Penugasan</h1>

    <AppAlert v-if="error" class="mt-6" tone="danger">{{ error }}</AppAlert>
    <AppLoading v-if="loading" class="hero-text mt-8 text-body-lg">Memuat…</AppLoading>

    <template v-else>
      <form class="card mt-8 space-y-5 p-6" aria-labelledby="assign-title" @submit.prevent="assign">
        <h2 id="assign-title" class="section-title">Buat penugasan</h2>
        <div class="grid gap-5 sm:grid-cols-2">
          <div class="field">
            <label for="assign-patient" class="field-label">Pasien</label>
            <select id="assign-patient" v-model="form.patientId" class="input" required>
              <option value="" disabled>Pilih pasien</option>
              <option v-for="user in patients" :key="user.id" :value="String(user.id)">{{ user.fullName }} — {{ roleNames[user.role] }} ({{ user.email }})</option>
            </select>
          </div>
          <div class="field">
            <label for="assign-professional" class="field-label">Profesional</label>
            <select id="assign-professional" v-model="form.professionalId" class="input" required>
              <option value="" disabled>Pilih dosen atau psikolog</option>
              <option v-for="user in professionals" :key="user.id" :value="String(user.id)">{{ user.fullName }}, {{ roleNames[user.role] }}</option>
            </select>
          </div>
        </div>
        <div class="field">
          <label for="assign-notes" class="field-label">Catatan untuk profesional <span class="text-neutral-500">(opsional)</span></label>
          <textarea id="assign-notes" v-model="form.notes" class="input !min-h-20" maxlength="2000" />
        </div>
        <button class="btn-primary" type="submit" :disabled="saving"><RiUserAddLine aria-hidden="true" />{{ saving ? "Menyimpan…" : "Buat penugasan" }}</button>
      </form>

      <section class="mt-10" aria-labelledby="assignment-list-title">
        <h2 id="assignment-list-title" class="hero-heading text-headline-sm">Daftar penugasan</h2>
        <p v-if="assignments.length === 0" class="card mt-3 p-6 text-body-lg text-neutral-800">Belum ada penugasan.</p>
        <ul v-else class="card mt-4 divide-y divide-neutral-100">
          <li v-for="assignment in assignments" :key="assignment.id" class="flex flex-wrap items-center gap-4 p-5">
            <span class="min-w-0 flex-1">
              <span class="block text-title-md text-neutral-950">{{ assignment.patient?.fullName ?? "Pasien" }}</span>
              <span class="block text-body-md text-neutral-600">
                Didampingi {{ assignment.professional?.fullName ?? "profesional" }}<template v-if="assignment.professional"> ({{ roleNames[assignment.professional.role] }})</template>
                sejak {{ formatDate(assignment.createdAt) }}
              </span>
              <span v-if="assignment.notes" class="block text-body-sm text-neutral-500">{{ assignment.notes }}</span>
            </span>
            <span class="badge" :class="assignment.status === 'active' ? 'bg-successLight text-neutral-800' : 'bg-neutral-light text-neutral-600'">
              {{ assignment.status === "active" ? "Aktif" : "Berakhir" }}
            </span>
            <button v-if="assignment.status === 'active'" class="btn-ghost btn-sm" type="button" @click="close(assignment)">Akhiri</button>
          </li>
        </ul>
      </section>
    </template>
    </section>
  </div>
</template>
