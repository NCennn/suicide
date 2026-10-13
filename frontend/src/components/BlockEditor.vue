<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import { RiAddLine, RiArrowDownLine, RiArrowUpLine, RiDeleteBinLine } from "@remixicon/vue";
import ArticleBody from "./ArticleBody.vue";
import { ARTICLE_BLOCKS, blockSource, filterBlocks, newBlock, toBody, toEditBlocks, youtubeId, type EditBlock } from "../articleBlocks";
import { articleIcon, articleIcons } from "../articleIcons";

const body = defineModel<string>({ required: true });

// Blok aktif tampil sebagai form bergaya artikel; blok lain dirender persis seperti halaman publik.
const blocks = ref<EditBlock[]>(toEditBlocks(body.value));
if (!blocks.value.length) blocks.value.push(newBlock());
const activeId = ref<number | null>(null);
const menuIndex = ref(0);
watch(blocks, (value) => (body.value = toBody(value)), { deep: true });

const iconNames = Object.keys(articleIcons);
const typeLabels = Object.fromEntries(ARTICLE_BLOCKS.map((option) => [option.block.type, option.label]));

// Menu "/" muncul saat blok paragraf aktif hanya berisi "/kata".
const slash = computed(() => {
  const block = blocks.value.find((item) => item.id === activeId.value);
  const match = block?.type === "text" ? /^\/([\w-]*)$/.exec(block.text) : null;
  return match ? filterBlocks(match[1]) : [];
});
watch(slash, () => (menuIndex.value = 0));

async function focus(id: number) {
  activeId.value = id;
  await nextTick();
  const el = document.getElementById(`block-${id}`);
  el?.focus();
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) el.setSelectionRange(el.value.length, el.value.length);
}

// Enter di input judul tidak boleh mengirim form editor (tersimpan tanpa sengaja).
function preventSubmit(event: KeyboardEvent) {
  if (event.target instanceof HTMLInputElement) event.preventDefault();
}

function insertAfter(block: EditBlock | null, fields: Partial<EditBlock> = {}) {
  const created = newBlock(fields);
  const index = block ? blocks.value.indexOf(block) + 1 : blocks.value.length;
  blocks.value.splice(index, 0, created);
  void focus(created.id);
}

function remove(block: EditBlock) {
  const index = blocks.value.indexOf(block);
  blocks.value.splice(index, 1);
  if (!blocks.value.length) blocks.value.push(newBlock());
  void focus(blocks.value[Math.max(0, index - 1)].id);
}

function move(block: EditBlock, step: number) {
  const index = blocks.value.indexOf(block);
  const target = index + step;
  if (target < 0 || target >= blocks.value.length) return;
  blocks.value.splice(index, 1);
  blocks.value.splice(target, 0, block);
  void focus(block.id);
}

function convert(block: EditBlock, option: (typeof ARTICLE_BLOCKS)[number]) {
  Object.assign(block, { text: "" }, option.block);
  void focus(block.id);
}

function onTextKeydown(event: KeyboardEvent, block: EditBlock) {
  const el = event.target as HTMLTextAreaElement;
  if (slash.value.length && block.id === activeId.value) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      menuIndex.value = (menuIndex.value + (event.key === "ArrowDown" ? 1 : -1) + slash.value.length) % slash.value.length;
      return;
    }
    if (event.key === "Enter" || event.key === "Tab") {
      event.preventDefault();
      convert(block, slash.value[menuIndex.value]);
      return;
    }
    if (event.key === "Escape") {
      block.text = "";
      return;
    }
  }
  // Enter di baris kosong terakhir = blok baru; Backspace di blok kosong = hapus blok.
  if (event.key === "Enter" && !event.shiftKey && el.selectionStart === block.text.length && (block.text === "" || block.text.endsWith("\n"))) {
    event.preventDefault();
    block.text = block.text.replace(/\n$/, "");
    insertAfter(block);
  } else if (event.key === "Backspace" && block.text === "" && blocks.value.length > 1) {
    event.preventDefault();
    remove(block);
  }
}

const field = "w-full resize-none border-0 bg-transparent p-0 focus:outline-none focus:ring-0 [field-sizing:content]";
</script>

<template>
  <div class="space-y-1" @keydown.enter="preventSubmit">
    <div
      v-for="(block, index) in blocks"
      :key="block.id"
      class="group relative -mx-3 rounded-control px-3 py-1 transition-colors"
      :class="activeId === block.id ? 'bg-primary-light/40 ring-1 ring-primary-200' : 'hover:bg-neutral-light/70'"
    >
      <!-- Pratinjau blok tidak aktif: klik atau Tab untuk mengedit -->
      <div
        v-if="activeId !== block.id"
        tabindex="0"
        class="cursor-text py-1"
        :aria-label="`Edit blok ${typeLabels[block.type] ?? 'Paragraf'} ${index + 1}`"
        @click="focus(block.id)"
        @focus="focus(block.id)"
      >
        <ArticleBody v-if="blockSource(block)" :body="blockSource(block)" class="pointer-events-none [&>*]:!mb-0 [&>*]:!mt-0" />
        <p v-else class="text-body-lg text-neutral-400">{{ index === 0 && blocks.length === 1 ? "Mulai menulis, atau ketik / untuk memilih blok" : "Blok kosong" }}</p>
      </div>

      <div v-else class="py-1">
        <div class="mb-2 flex items-center gap-1 text-label-sm text-neutral-500">
          <span class="mr-auto uppercase tracking-wide">{{ typeLabels[block.type] ?? "Paragraf" }}</span>
          <button type="button" class="icon-btn !h-8 !w-8" aria-label="Pindah ke atas" title="Pindah ke atas" :disabled="index === 0" @click="move(block, -1)">
            <RiArrowUpLine class="!h-4 !w-4" aria-hidden="true" />
          </button>
          <button type="button" class="icon-btn !h-8 !w-8" aria-label="Pindah ke bawah" title="Pindah ke bawah" :disabled="index === blocks.length - 1" @click="move(block, 1)">
            <RiArrowDownLine class="!h-4 !w-4" aria-hidden="true" />
          </button>
          <button type="button" class="icon-btn !h-8 !w-8 hover:!text-danger" aria-label="Hapus blok" title="Hapus blok" @click="remove(block)">
            <RiDeleteBinLine class="!h-4 !w-4" aria-hidden="true" />
          </button>
        </div>

        <!-- Paragraf / daftar -->
        <div v-if="block.type === 'text'" class="relative">
          <textarea
            :id="`block-${block.id}`"
            v-model="block.text"
            :class="field"
            class="text-body-lg leading-7 text-neutral-800 placeholder:text-neutral-400"
            placeholder="Ketik teks, atau / untuk memilih blok. Awali baris dengan - untuk poin, **tebal** untuk tebal."
            aria-label="Paragraf"
            @keydown="onTextKeydown($event, block)"
          />
          <ul v-if="slash.length" role="listbox" aria-label="Pilih jenis blok" class="absolute left-0 top-full z-20 mt-1 max-h-72 w-72 overflow-y-auto rounded-control border border-neutral-100 bg-white p-1 shadow-lg">
            <li
              v-for="(option, optionIndex) in slash"
              :key="option.key"
              role="option"
              :aria-selected="optionIndex === menuIndex"
              class="cursor-pointer rounded-control px-3 py-2"
              :class="optionIndex === menuIndex ? 'bg-primary-light' : 'hover:bg-neutral-light'"
              @mousedown.prevent="convert(block, option)"
              @mousemove="menuIndex = optionIndex"
            >
              <span class="block text-label-md text-neutral-950">{{ option.label }}</span>
              <span class="block text-body-sm text-neutral-500">{{ option.description }}</span>
            </li>
          </ul>
        </div>

        <input
          v-else-if="block.type === 'heading'"
          :id="`block-${block.id}`"
          v-model="block.title"
          :class="field"
          class="text-headline-md text-primary placeholder:text-primary-300"
          placeholder="Judul bagian"
          aria-label="Heading"
          @keydown.enter.prevent="insertAfter(block)"
        />

        <textarea
          v-else-if="block.type === 'lead'"
          :id="`block-${block.id}`"
          v-model="block.text"
          :class="field"
          class="text-title-lg font-normal leading-8 text-neutral-700 placeholder:text-neutral-400"
          placeholder="Paragraf pembuka"
          aria-label="Paragraf pembuka"
        />

        <div v-else-if="block.type === 'note'" class="rounded-surface bg-gradient-to-r from-blue-700 to-info p-5">
          <textarea
            :id="`block-${block.id}`"
            v-model="block.text"
            :class="field"
            class="text-body-lg leading-7 text-white placeholder:text-white/70"
            placeholder="**Poin penting** penjelasan singkat"
            aria-label="Isi callout"
          />
        </div>

        <div v-else-if="block.type === 'divider'" class="py-4">
          <hr :id="`block-${block.id}`" tabindex="-1" class="border-neutral-200 focus:outline-none" />
        </div>

        <div v-else-if="block.type === 'video'" class="space-y-2">
          <input :id="`block-${block.id}`" v-model="block.url" class="input" placeholder="URL atau ID video YouTube" aria-label="URL video YouTube" />
          <input v-model="block.title" class="input" placeholder="Judul video" aria-label="Judul video" />
          <p v-if="block.url && !youtubeId(block.url.trim())" class="field-hint !text-danger">URL YouTube tidak dikenali.</p>
          <ArticleBody v-else-if="block.url" :body="blockSource(block)" />
        </div>

        <div v-else-if="block.type === 'box'" class="rounded-surface bg-neutral-light p-5">
          <div class="flex items-center gap-2">
            <component :is="articleIcon(block.icon)" class="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <select v-model="block.icon" class="rounded-control border border-neutral-200 bg-white px-2 py-1 text-body-sm" aria-label="Ikon">
              <option v-for="name in iconNames" :key="name" :value="name">{{ name }}</option>
            </select>
            <input :id="`block-${block.id}`" v-model="block.title" :class="field" class="text-headline-sm text-neutral-950" placeholder="Judul kotak" aria-label="Judul kotak" />
          </div>
          <textarea v-model="block.text" :class="field" class="mt-2 text-body-lg leading-7 text-neutral-800" placeholder="Isi kotak" aria-label="Isi kotak" />
        </div>

        <div v-else-if="block.type === 'step'" class="flex items-start gap-4">
          <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-secondary text-white">
            <component :is="articleIcon(block.icon)" class="h-5 w-5" aria-hidden="true" />
          </span>
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2">
              <input :id="`block-${block.id}`" v-model="block.title" :class="field" class="text-title-md text-neutral-950" placeholder="Judul langkah" aria-label="Judul langkah" />
              <select v-model="block.icon" class="rounded-control border border-neutral-200 bg-white px-2 py-1 text-body-sm" aria-label="Ikon">
                <option v-for="name in iconNames" :key="name" :value="name">{{ name }}</option>
              </select>
            </div>
            <textarea v-model="block.text" :class="field" class="mt-1 text-body-lg leading-7 text-neutral-800" placeholder="Penjelasan langkah" aria-label="Penjelasan langkah" />
          </div>
        </div>

        <div v-else-if="block.type === 'card'" class="overflow-hidden rounded-surface border" :class="block.tone === 'info' ? 'border-info' : 'border-primary'">
          <div class="flex items-center gap-2 px-5 py-3" :class="block.tone === 'info' ? 'bg-info' : 'bg-primary'">
            <input :id="`block-${block.id}`" v-model="block.title" :class="field" class="text-title-md text-white placeholder:text-white/70" placeholder="Judul kartu" aria-label="Judul kartu" />
            <select v-model="block.tone" class="rounded-control border-0 bg-white/90 px-2 py-1 text-body-sm" aria-label="Warna kartu">
              <option value="primary">Ungu</option>
              <option value="info">Biru</option>
            </select>
          </div>
          <textarea v-model="block.text" :class="field" class="p-5 text-body-lg leading-7 text-neutral-800" placeholder="Isi kartu" aria-label="Isi kartu" />
        </div>

        <div v-else-if="block.type === 'closing'" class="rounded-surface bg-neutral-light p-6 text-center">
          <input :id="`block-${block.id}`" v-model="block.title" :class="field" class="text-center text-headline-sm text-neutral-950" placeholder="Kalimat penutup" aria-label="Judul penutup" />
          <textarea v-model="block.text" :class="field" class="mt-3 text-center text-title-lg font-normal text-neutral-700" placeholder="Teks pendukung" aria-label="Teks penutup" />
        </div>
      </div>
    </div>

    <button type="button" class="btn-ghost btn-sm mt-2" @click="insertAfter(null, { text: '/' })">
      <RiAddLine aria-hidden="true" />Tambah blok
    </button>
  </div>
</template>
