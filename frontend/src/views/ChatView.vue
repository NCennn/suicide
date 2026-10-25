<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { RiArrowDownSLine, RiArrowLeftLine, RiChat3Line, RiRefreshLine, RiSearchLine, RiSendPlane2Line } from "@remixicon/vue";
import AppLoading from "../components/AppLoading.vue";
import AppAlert from "../components/AppAlert.vue";
import AppBottomNav from "../components/AppBottomNav.vue";
import MediaNotePlayer from "../components/MediaNotePlayer.vue";
import MediaNoteRecorder from "../components/MediaNoteRecorder.vue";
import StatusBadge from "../components/StatusBadge.vue";
import { api } from "../api";
import { contactGroups } from "../contactGroups";
import { formatDateTime } from "../format";
import { roleNames } from "../roleLabels";
import { useAuthStore } from "../stores/auth";
import type { CarePatientSummary, ChatMessage, Contact, ConversationSummary, MediaNoteKind } from "../types";
import { reportTemplates, type ReportTemplate } from "../videoReportTemplates";

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

const tab = ref<"history" | "contacts">("history");
const search = ref("");
const conversations = ref<ConversationSummary[]>([]);
const contacts = ref<Contact[]>([]);
const messages = ref<ChatMessage[]>([]);
const listLoading = ref(true);
const messagesLoading = ref(false);
const sending = ref(false);
const draft = ref("");
const error = ref<string | null>(null);
const messageList = ref<HTMLElement | null>(null);
let pollTimer: number | undefined;

const canStartChats = computed(() => auth.user?.role !== "admin");
const selectedId = computed(() => (typeof route.query.c === "string" ? route.query.c : null));
const selected = computed(() => conversations.value.find((conversation) => String(conversation.id) === selectedId.value) ?? null);
const counterpart = computed(() => selected.value?.participants[0] ?? null);
const contactHint = computed(() =>
  auth.user?.role === "patient"
    ? "Semua dosen yang tersedia. Psikolog internal, psikolog, dan psikiater muncul setelah kamu dirujuk."
    : "Kontak dikelompokkan per pasien. Buka grup untuk melihat pasien itu dan rekan yang mendampinginya selama konsultasinya belum selesai."
);
const noteLabels: Record<MediaNoteKind, string> = { voice: "Voice note", video: "Video note" };

const isProfessional = computed(() => ["lecturer", "psychologist", "external_psychologist", "psychiatrist"].includes(auth.user?.role ?? ""));
// Profesional: kontak per pasien, disaring di sini; pasien: satu daftar tanpa grup, disaring server.
const groups = computed(() =>
  isProfessional.value ? contactGroups(contacts.value, search.value) : [{ id: "all", fullName: null, contacts: contacts.value }]
);
// Profesional: status pasien dari daftar "Pasien saya" (/care/patients), yang mengikuti penugasan dan aturan rujukan.
const patients = ref(new Map<string, CarePatientSummary>());
// Id lawan bicara yang sedang dalam proses konsultasi: bagi profesional, pasien yang belum selesai (sama dengan tab "Dalam proses");
// bagi pasien, profesional yang sedang mendampinginya.
const inConsultation = computed(
  () =>
    new Set(
      isProfessional.value
        ? [...patients.value.values()].filter((item) => item.consultationStatus !== "completed").map((item) => String(item.patient.id))
        : contacts.value.filter((contact) => contact.inConsultation).map((contact) => String(contact.id))
    )
);
// Kode warna: status depresi mengikuti warna laporan hasil tes (reportTemplates); progres ungu = indikator aktif, hijau = selesai (Docs/DESIGN.md §3).
// Status depresi dan progres hanya untuk profesional.
function badges(personId?: string): Array<{ label: string; tone: ReportTemplate["tone"] | "primary" }> {
  const id = String(personId);
  if (!isProfessional.value) return inConsultation.value.has(id) ? [{ label: "Konsultasi aktif", tone: "primary" }] : [];
  const patient = patients.value.get(id);
  if (!patient) return [];
  const depression = patient.depressionStatus ? reportTemplates[patient.depressionStatus] : null;
  return [
    ...(depression ? [{ label: depression.label, tone: depression.tone }] : []),
    patient.consultationStatus === "completed" ? { label: "Selesai", tone: "success" } : { label: "Dalam proses", tone: "primary" }
  ];
}

function isMine(message: ChatMessage) {
  return String(message.senderId) === String(auth.user?.id);
}

function relativeTime(value: string) {
  const date = new Date(value);
  const today = new Date();
  return date.toDateString() === today.toDateString()
    ? date.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })
    : date.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

async function loadList() {
  if (!auth.token) return;
  listLoading.value = true;
  error.value = null;
  try {
    const term = search.value.trim();
    const [history, people] = await Promise.all([
      api.conversations(auth.token, term),
      // Kontak profesional diambil utuh agar pencarian nama pasien menampilkan seluruh grupnya (contactGroups).
      canStartChats.value ? api.contacts(auth.token, isProfessional.value ? "" : term) : Promise.resolve({ contacts: [] })
    ]);
    conversations.value = history.conversations;
    contacts.value = people.contacts;
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Daftar percakapan tidak dapat dimuat.";
  } finally {
    listLoading.value = false;
  }
}

async function scrollToEnd() {
  await nextTick();
  messageList.value?.scrollTo({ top: messageList.value.scrollHeight });
}

async function loadMessages(quiet = false) {
  if (!auth.token || !selectedId.value) return;
  if (!quiet) messagesLoading.value = true;
  try {
    const before = messages.value.length;
    messages.value = (await api.messages(auth.token, selectedId.value)).messages;
    if (!quiet || messages.value.length !== before) await scrollToEnd();
  } catch (caught) {
    if (!quiet) error.value = caught instanceof Error ? caught.message : "Pesan tidak dapat dimuat.";
  } finally {
    messagesLoading.value = false;
  }
}

function open(conversationId: string) {
  void router.replace({ query: { c: String(conversationId) } });
}

async function startWith(contact: Contact) {
  if (!auth.token) return;
  error.value = null;
  try {
    const { conversationId } = contact.conversationId ? { conversationId: contact.conversationId } : await api.startConversation(auth.token, contact.id);
    if (!conversations.value.some((conversation) => String(conversation.id) === String(conversationId))) await loadList();
    tab.value = "history";
    open(conversationId);
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Percakapan tidak dapat dibuka.";
  }
}

async function send() {
  const body = draft.value.trim();
  if (!auth.token || !selectedId.value || !body) return;
  sending.value = true;
  error.value = null;
  try {
    await api.sendMessage(auth.token, selectedId.value, body);
    draft.value = "";
    await Promise.all([loadMessages(true), loadList()]);
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Pesan gagal dikirim. Coba kirim lagi.";
  } finally {
    sending.value = false;
  }
}

async function sendMedia(media: Blob) {
  if (!auth.token || !selectedId.value) return;
  sending.value = true;
  error.value = null;
  try {
    await api.sendMediaMessage(auth.token, selectedId.value, media);
    await Promise.all([loadMessages(true), loadList()]);
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : "Rekaman gagal dikirim. Coba rekam lagi.";
  } finally {
    sending.value = false;
  }
}

function onComposerKeydown(event: KeyboardEvent) {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    void send();
  }
}

let searchTimer: number | undefined;
watch(search, () => {
  window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(loadList, 300);
});
watch(selectedId, () => {
  messages.value = [];
  void loadMessages();
});

onMounted(async () => {
  if (isProfessional.value && auth.token) {
    // Pelengkap: chat tetap berjalan walau status pasien gagal dimuat.
    api
      .carePatients(auth.token)
      .then(({ patients: list }) => {
        patients.value = new Map(list.map((item) => [String(item.patient.id), item]));
      })
      .catch(() => undefined);
  }
  await loadList();
  if (selectedId.value) await loadMessages();
  // Belum ada koneksi real-time; pesan baru diambil berkala selama tab terlihat.
  pollTimer = window.setInterval(() => {
    if (!document.hidden && selectedId.value) void loadMessages(true);
  }, 10000);
});
onBeforeUnmount(() => {
  window.clearInterval(pollTimer);
  window.clearTimeout(searchTimer);
});
</script>

<template>
  <!-- Layar penuh ala WhatsApp: daftar & pesan setinggi layar; di < lg tampil satu panel bergantian. -->
  <main class="flex h-dvh bg-white" aria-labelledby="chat-title">
    <!-- Daftar -->
    <aside
      class="flex w-full flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] lg:w-[22rem] lg:shrink-0 lg:border-r lg:border-neutral-100 lg:pb-[env(safe-area-inset-bottom)]"
      :class="{ 'max-lg:hidden': selectedId }"
      aria-label="Daftar percakapan"
    >
      <header class="flex h-16 shrink-0 items-center gap-2 border-b border-neutral-100 px-3">
        <RouterLink to="/dashboard" class="icon-btn" aria-label="Kembali ke beranda" title="Kembali">
          <RiArrowLeftLine aria-hidden="true" />
        </RouterLink>
        <h1 id="chat-title" class="text-title-lg text-neutral-950">Chat</h1>
      </header>
      <AppAlert v-if="error && !selectedId" class="m-3" tone="danger">{{ error }}</AppAlert>
      <div v-if="canStartChats" class="grid grid-cols-2 gap-1 border-b border-neutral-100 p-2" role="tablist" aria-label="Tampilan daftar">
        <button
          v-for="item in [{ key: 'history', label: 'Riwayat chat' }, { key: 'contacts', label: 'Kontak' }] as const"
          :key="item.key"
          type="button"
          role="tab"
          :aria-selected="tab === item.key"
          class="min-h-10 rounded-control text-label-md transition-colors"
          :class="tab === item.key ? 'bg-primary-light text-primary-800' : 'text-neutral-600 hover:bg-neutral-light'"
          @click="tab = item.key"
        >
          {{ item.label }}
        </button>
      </div>
      <div class="border-b border-neutral-100 p-3">
        <label for="chat-search" class="sr-only">Cari nama</label>
        <div class="relative">
          <RiSearchLine class="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
          <input id="chat-search" v-model="search" class="input !py-2.5 pl-10" type="search" placeholder="Cari nama" autocomplete="off" />
        </div>
      </div>

      <AppLoading v-if="listLoading" class="p-5 text-body-md">Memuat…</AppLoading>

      <ul v-else-if="tab === 'history'" class="flex-1 divide-y divide-neutral-100 overflow-y-auto">
        <li v-for="conversation in conversations" :key="conversation.id">
          <button
            type="button"
            class="flex w-full items-start gap-3 border-l-4 px-4 py-3 text-left transition-colors focus-visible:-outline-offset-2"
            :class="[
              String(conversation.id) === selectedId ? 'bg-primary-light' : 'hover:bg-neutral-light',
              inConsultation.has(String(conversation.participants[0]?.id)) ? 'border-primary' : 'border-transparent'
            ]"
            :aria-current="String(conversation.id) === selectedId ? 'true' : undefined"
            @click="open(conversation.id)"
          >
            <span class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary-100 text-title-sm text-primary-800" aria-hidden="true">
              {{ conversation.participants[0]?.fullName.charAt(0) ?? "?" }}
            </span>
            <span class="min-w-0 flex-1">
              <span class="flex items-baseline justify-between gap-2">
                <span class="truncate text-title-sm text-neutral-950">{{ conversation.participants.map((person) => person.fullName).join(", ") || "Percakapan" }}</span>
                <span class="shrink-0 text-body-sm text-neutral-500">{{ relativeTime(conversation.lastActivityAt) }}</span>
              </span>
              <span class="flex flex-wrap items-center gap-1.5 text-body-sm text-neutral-500">
                {{ conversation.participants[0] ? roleNames[conversation.participants[0].role] : "" }}
                <StatusBadge v-for="badge in badges(conversation.participants[0]?.id)" :key="badge.label" :tone="badge.tone">{{ badge.label }}</StatusBadge>
              </span>
              <span class="mt-1 block truncate text-body-md text-neutral-600">{{
                conversation.lastMessage?.mediaKind ? noteLabels[conversation.lastMessage.mediaKind] : conversation.lastMessage?.body ?? "Belum ada pesan"
              }}</span>
            </span>
          </button>
        </li>
        <li v-if="conversations.length === 0" class="p-6 text-center text-body-md text-neutral-600">
          {{ search ? "Tidak ada percakapan dengan nama itu." : canStartChats ? "Belum ada percakapan. Pilih seseorang di tab Kontak." : "Belum ada percakapan." }}
        </li>
      </ul>

      <div v-else class="flex-1 overflow-y-auto">
        <p class="px-4 pt-3 text-body-sm text-neutral-500">{{ contactHint }}</p>
        <!-- Profesional: satu grup per pasien (dibuka untuk melihat pasien dan rekan yang mendampinginya); pasien: satu daftar tanpa grup. -->
        <div class="mt-2 divide-y divide-neutral-100">
          <component :is="group.fullName ? 'details' : 'div'" v-for="group in groups" :key="group.id" class="group">
            <summary
              v-if="group.fullName"
              class="flex cursor-pointer list-none items-center gap-3 px-4 py-3 transition-colors hover:bg-neutral-light focus-visible:-outline-offset-2 [&::-webkit-details-marker]:hidden"
            >
              <span class="min-w-0 flex-1">
                <span class="block truncate text-title-sm text-neutral-950">{{ group.fullName }}</span>
                <span class="text-body-sm text-neutral-500">{{ group.contacts.length }} kontak</span>
              </span>
              <RiArrowDownSLine class="h-5 w-5 shrink-0 text-neutral-500 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <ul class="divide-y divide-neutral-100" :class="{ 'border-t border-neutral-100 bg-neutral-light/50': group.fullName }">
              <!-- `!` karena warna divide-y pada ul menimpa warna border li setelah baris pertama. -->
              <li
                v-for="contact in group.contacts"
                :key="contact.id"
                class="flex items-center gap-3 border-l-4 px-4 py-3"
                :class="inConsultation.has(String(contact.id)) ? '!border-l-primary' : '!border-l-transparent'"
              >
                <span class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-neutral-light text-title-sm text-neutral-700" aria-hidden="true">{{ contact.fullName.charAt(0) }}</span>
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-title-sm text-neutral-950">{{ contact.fullName }}</span>
                  <span class="flex flex-wrap items-center gap-1.5 text-body-sm text-neutral-500">
                    {{ roleNames[contact.role] }}
                    <StatusBadge v-for="badge in badges(contact.id)" :key="badge.label" :tone="badge.tone">{{ badge.label }}</StatusBadge>
                  </span>
                </span>
                <button type="button" class="btn-outline btn-sm" :aria-label="`Chat dengan ${contact.fullName}`" @click="startWith(contact)">
                  <RiChat3Line aria-hidden="true" />Chat
                </button>
              </li>
            </ul>
          </component>
        </div>
        <p v-if="groups.every((group) => group.contacts.length === 0)" class="p-6 text-center text-body-md text-neutral-600">
          {{ search ? "Tidak ada kontak dengan nama itu." : "Belum ada kontak yang tersedia." }}
        </p>
      </div>
    </aside>

    <!-- Pesan; relative = batas overlay rekaman video note di desktop. -->
    <section class="relative flex min-w-0 flex-1 flex-col" :class="{ 'max-lg:hidden': !selectedId }" aria-label="Pesan">
      <div v-if="!selectedId" class="flex flex-1 flex-col items-center justify-center gap-2 bg-neutral-light/50 p-8 text-center">
        <RiChat3Line class="h-8 w-8 text-neutral-400" aria-hidden="true" />
        <p class="text-body-lg text-neutral-600">Pilih percakapan untuk membaca pesan.</p>
        <p class="max-w-reading text-body-sm text-neutral-500">Kirim pesan ke dosen atau psikolog. Pesan hanya bisa dibaca oleh kamu dan lawan bicaramu.</p>
      </div>
      <template v-else>
        <header class="flex h-16 shrink-0 items-center gap-3 border-b border-neutral-100 px-3 sm:px-5">
          <button class="icon-btn lg:hidden" type="button" aria-label="Kembali ke daftar" @click="router.replace({ query: {} })">
            <RiArrowLeftLine aria-hidden="true" />
          </button>
          <div class="min-w-0 flex-1">
            <h2 class="truncate text-title-md text-neutral-950">{{ counterpart?.fullName ?? "Percakapan" }}</h2>
            <p v-if="counterpart" class="text-body-sm text-neutral-500">{{ roleNames[counterpart.role] }}</p>
          </div>
          <button class="btn-ghost btn-sm max-sm:!px-2.5" type="button" aria-label="Muat ulang pesan" @click="loadMessages()">
            <RiRefreshLine aria-hidden="true" /><span class="max-sm:sr-only">Muat ulang</span>
          </button>
        </header>

        <div ref="messageList" class="flex-1 space-y-3 overflow-y-auto bg-neutral-light/50 p-4 sm:p-5" aria-live="polite">
          <AppLoading v-if="messagesLoading" class="text-body-md">Memuat pesan…</AppLoading>
          <p v-else-if="messages.length === 0" class="py-8 text-center text-body-md text-neutral-500">Belum ada pesan. Tulis pesan pertama di bawah.</p>
          <article
            v-for="item in messages"
            :key="item.id"
            class="max-w-[85%] rounded-surface px-4 py-2.5 sm:max-w-[70%]"
            :class="isMine(item) ? 'ml-auto bg-primary text-white' : 'border border-neutral-100 bg-white text-neutral-950'"
          >
            <p class="sr-only">{{ isMine(item) ? "Kamu" : counterpart?.fullName }}:</p>
            <MediaNotePlayer v-if="item.mediaKind" :conversation-id="selectedId" :message="item" />
            <p v-else class="whitespace-pre-line break-words text-body-lg">{{ item.body }}</p>
            <p class="mt-1 text-body-sm" :class="isMine(item) ? 'text-primary-100' : 'text-neutral-500'">
              <time :datetime="item.createdAt">{{ formatDateTime(item.createdAt) }}</time>
            </p>
          </article>
        </div>

        <AppAlert v-if="error" class="mx-3 mt-3" tone="danger">{{ error }}</AppAlert>
        <form class="flex items-end gap-2 border-t border-neutral-100 px-3 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-4" @submit.prevent="send">
          <!-- key: pindah percakapan (daftar tetap bisa diklik di desktop) membatalkan rekaman agar tidak terkirim ke lawan bicara lain. -->
          <MediaNoteRecorder :key="selectedId" :disabled="sending" @recorded="sendMedia" @failed="(message) => (error = message)" />
          <label for="message-body" class="sr-only">Tulis pesan</label>
          <textarea
            id="message-body"
            v-model="draft"
            class="input !min-h-12 max-h-40 flex-1 !resize-none !py-3"
            rows="1"
            maxlength="5000"
            placeholder="Tulis pesan"
            aria-describedby="message-hint"
            @keydown="onComposerKeydown"
          />
          <button class="btn-primary !px-4" type="submit" :disabled="sending || !draft.trim()" aria-label="Kirim pesan">
            <RiSendPlane2Line aria-hidden="true" />
          </button>
        </form>
        <p id="message-hint" class="sr-only">Tekan Enter untuk mengirim, Shift+Enter untuk baris baru.</p>
      </template>
    </section>
  </main>
  <!-- Seperti WhatsApp: tab bawah hanya di daftar, disembunyikan saat percakapan dibuka. -->
  <AppBottomNav v-if="!selectedId" />
</template>
