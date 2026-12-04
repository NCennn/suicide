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
import { contactGroups, outsideContacts } from "../contactGroups";
import { formatDateTime } from "../format";
import { roleNames } from "../roleLabels";
import { useAuthStore } from "../stores/auth";
import type { CarePatientSummary, ChatMessage, Contact, ConversationSummary } from "../types";
import { reportTemplates, type ReportTemplate } from "../videoReportTemplates";

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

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
    ? "Silakan konsultasi dengan pendampingmu, bisa dengan chat dan rekaman video"
    : "Kontak dikelompokkan per pasien. Buka grup untuk melihat pasien itu dan rekan yang mendampinginya selama konsultasinya belum selesai."
);

const isProfessional = computed(() => ["lecturer", "psychologist", "external_psychologist", "psychiatrist", "psychiatric_nurse"].includes(auth.user?.role ?? ""));
// Profesional: kontak per pasien, disaring di sini; pasien: satu daftar tanpa grup, disaring server. Lawan bicara di luar kontak
// ikut ditampilkan (bagi profesional di grup "Percakapan lain") karena tidak ada lagi menu riwayat chat.
const groups = computed(() => {
  const others = outsideContacts(contacts.value, conversations.value, search.value);
  if (!isProfessional.value) return [{ id: "all", fullName: null, contacts: [...contacts.value, ...others] }];
  const byPatient = contactGroups(contacts.value, search.value);
  return others.length ? [...byPatient, { id: "others", fullName: "Percakapan lain", contacts: others }] : byPatient;
});
// Pesan baru per lawan bicara (chat selalu dua orang); percakapan yang sedang dibuka dianggap sudah dibaca.
const unreadFrom = computed(
  () => new Set(conversations.value.filter((item) => item.unread && String(item.id) !== selectedId.value).map((item) => String(item.participants[0]?.id)))
);
const hasNew = (contact: Contact) => unreadFrom.value.has(String(contact.id));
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
// Kode warna: status depresi mengikuti warna laporan hasil tes (reportTemplates); progres sage = indikator aktif, hijau = selesai (Docs/DESIGN.md §3).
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

async function loadList() {
  if (!auth.token) return;
  listLoading.value = true;
  error.value = null;
  try {
    const term = search.value.trim();
    const [history, people] = await Promise.all([
      // Semua percakapan (tanpa pencarian): untuk titik pesan baru, lawan bicara di luar kontak, dan judul percakapan terbuka.
      api.conversations(auth.token),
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
  const id = selectedId.value;
  if (!auth.token || !id) return;
  if (!quiet) messagesLoading.value = true;
  try {
    const before = messages.value.length;
    messages.value = (await api.messages(auth.token, id)).messages;
    // Server menandai dibaca saat pesan terbaru diambil; samakan titiknya tanpa menunggu daftar dimuat ulang.
    const opened = conversations.value.find((item) => String(item.id) === id);
    if (opened) opened.unread = false;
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
  // Belum ada koneksi real-time: pesan percakapan terbuka dan titik pesan baru diambil berkala selama tab terlihat.
  pollTimer = window.setInterval(async () => {
    if (document.hidden || !auth.token) return;
    // Pesan dulu (menandai percakapan terbuka dibaca), lalu daftar percakapan untuk titik pesan baru.
    if (selectedId.value) await loadMessages(true);
    conversations.value = (await api.conversations(auth.token).catch(() => null))?.conversations ?? conversations.value;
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
      <div class="border-b border-neutral-100 p-3">
        <label for="chat-search" class="sr-only">Cari nama</label>
        <div class="relative">
          <RiSearchLine class="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
          <input id="chat-search" v-model="search" class="input !py-2.5 pl-10" type="search" placeholder="Cari nama" autocomplete="off" />
        </div>
      </div>

      <AppLoading v-if="listLoading" class="p-5 text-body-md">Memuat…</AppLoading>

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
                <span class="flex items-center gap-2">
                  <span class="truncate text-title-sm text-neutral-950">{{ group.fullName }}</span>
                  <span v-if="group.contacts.some(hasNew)" class="h-2.5 w-2.5 shrink-0 rounded-full bg-primary-dark" role="img" aria-label="Ada pesan baru" />
                </span>
                <!-- Status risiko dan progres pasien grup ini; bagi profesional tidak lagi di baris kontak. -->
                <span class="flex flex-wrap items-center gap-1.5 text-body-sm text-neutral-500">
                  {{ group.contacts.length }} kontak
                  <StatusBadge v-for="badge in badges(group.id)" :key="badge.label" :tone="badge.tone">{{ badge.label }}</StatusBadge>
                </span>
              </span>
              <RiArrowDownSLine class="h-5 w-5 shrink-0 text-neutral-500 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <ul class="divide-y divide-neutral-100" :class="{ 'border-t border-neutral-100 bg-neutral-light/50': group.fullName }">
              <!-- `!` karena warna divide-y pada ul menimpa warna border li setelah baris pertama. -->
              <li
                v-for="contact in group.contacts"
                :key="contact.id"
                class="flex items-center gap-3 border-l-4 px-4 py-3"
                :class="inConsultation.has(String(contact.id)) ? '!border-l-primary-dark' : '!border-l-transparent'"
              >
                <span class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-neutral-light text-title-sm text-neutral-700" aria-hidden="true">{{ contact.fullName.charAt(0) }}</span>
                <span class="min-w-0 flex-1">
                  <span class="flex items-center gap-2">
                    <span class="truncate text-title-sm text-neutral-950">{{ contact.fullName }}</span>
                    <span v-if="hasNew(contact)" class="h-2.5 w-2.5 shrink-0 rounded-full bg-primary-dark" role="img" aria-label="Ada pesan baru" />
                  </span>
                  <span class="flex flex-wrap items-center gap-1.5 text-body-sm text-neutral-500">
                    {{ roleNames[contact.role] }}
                    <template v-if="!isProfessional">
                      <StatusBadge v-for="badge in badges(contact.id)" :key="badge.label" :tone="badge.tone">{{ badge.label }}</StatusBadge>
                    </template>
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
    <section class="relative isolate flex min-w-0 flex-1 flex-col" :class="{ 'max-lg:hidden': !selectedId }" aria-label="Pesan">
      <picture class="pointer-events-none absolute inset-0 -z-20" aria-hidden="true">
        <source media="(min-width: 1024px)" srcset="/wallpaper-chat-3.webp" />
        <source media="(min-width: 768px)" srcset="/wallpaper-chat-1.webp" />
        <img src="/wallpaper-chat-2.webp" alt="" class="h-full w-full object-cover object-center" />
      </picture>
      <div v-if="!selectedId" class="flex flex-1 flex-col items-center justify-center gap-2 bg-neutral-light/50 p-8 text-center">
        <RiChat3Line class="h-8 w-8 text-neutral-400" aria-hidden="true" />
        <p class="text-body-lg text-neutral-600">Pilih percakapan untuk membaca pesan.</p>
        <p class="max-w-reading text-body-sm text-neutral-500">Kirim pesan ke pendamping atau psikolog. Pesan hanya bisa dibaca oleh kamu dan lawan bicaramu.</p>
      </div>
      <template v-else>
        <header class="flex h-16 shrink-0 items-center gap-3 bg-white/95 border-b border-neutral-100 px-3 sm:px-5">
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
            :class="isMine(item) ? 'ml-auto bg-primary-dark text-white' : 'border border-neutral-100 bg-white text-neutral-950'"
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
        <form class="flex items-end gap-2 bg-white/95 border-t border-neutral-100 px-3 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-4" @submit.prevent="send">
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
