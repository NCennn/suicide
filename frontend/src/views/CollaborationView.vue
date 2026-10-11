<script setup lang="ts">
import { onMounted, ref } from "vue";
import { api } from "../api";
import { useAuthStore } from "../stores/auth";

const auth = useAuthStore();
const assignments = ref<Array<{ id: string; patientId: string; professionalId: string; conversationId: string; status: string; notes: string | null }>>([]);
const conversations = ref<Array<{ id: string; subject: string | null }>>([]);
const messages = ref<Array<{ id: string; senderId: string; body: string; createdAt: string }>>([]);
const selectedConversation = ref<string | null>(null);
const message = ref("");
const patientId = ref("");
const professionalId = ref("");
const error = ref<string | null>(null);

async function load() {
  if (!auth.token) return;
  error.value = null;
  try {
    const [assignmentResult, conversationResult] = await Promise.all([api.assignments(auth.token), api.conversations(auth.token)]);
    assignments.value = assignmentResult.assignments;
    conversations.value = conversationResult.conversations;
    if (!selectedConversation.value && conversations.value[0]) selectedConversation.value = conversations.value[0].id;
    await loadMessages();
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Gagal memuat komunikasi";
  }
}

async function loadMessages() {
  if (!auth.token || !selectedConversation.value) return;
  const result = await api.messages(auth.token, selectedConversation.value);
  messages.value = result.messages;
}

async function send() {
  if (!auth.token || !selectedConversation.value || !message.value.trim()) return;
  await api.sendMessage(auth.token, selectedConversation.value, message.value);
  message.value = "";
  await loadMessages();
}

async function assign() {
  if (!auth.token || !patientId.value || !professionalId.value) return;
  await api.createAssignment(auth.token, { patientId: patientId.value, professionalId: professionalId.value });
  patientId.value = "";
  professionalId.value = "";
  await load();
}

onMounted(load);
</script>

<template>
  <section class="collaboration" aria-labelledby="collaboration-title">
    <p class="eyebrow">Tahap 4</p>
    <h1 id="collaboration-title">Komunikasi dan penugasan</h1>
    <p v-if="error" class="error" role="alert">{{ error }}</p>

    <form v-if="auth.user?.role === 'admin'" class="assignment-form" @submit.prevent="assign">
      <h2>Buat assignment</h2>
      <label>ID pasien <input v-model="patientId" required /></label>
      <label>ID profesional <input v-model="professionalId" required /></label>
      <button type="submit">Buat assignment</button>
    </form>

    <section aria-labelledby="assignment-title">
      <h2 id="assignment-title">Assignment saya</h2>
      <p v-if="assignments.length === 0" class="muted">Belum ada assignment.</p>
      <ul v-else>
        <li v-for="assignment in assignments" :key="assignment.id">{{ assignment.status }} · {{ assignment.conversationId }}</li>
      </ul>
    </section>

    <section aria-labelledby="conversation-title">
      <h2 id="conversation-title">Percakapan</h2>
      <button v-for="conversation in conversations" :key="conversation.id" type="button" @click="selectedConversation = conversation.id; loadMessages()">
        {{ conversation.subject || conversation.id }}
      </button>
      <p v-if="!selectedConversation" class="muted">Belum ada percakapan.</p>
      <div v-else class="message-panel">
        <button type="button" @click="loadMessages">Refresh pesan</button>
        <article v-for="item in messages" :key="item.id" class="message-row">
          <small>{{ new Date(item.createdAt).toLocaleString("id-ID") }}</small>
          <p>{{ item.body }}</p>
        </article>
        <form @submit.prevent="send">
          <label>Pesan <textarea v-model="message" maxlength="5000" required /></label>
          <button type="submit">Kirim</button>
        </form>
      </div>
    </section>
  </section>
</template>
