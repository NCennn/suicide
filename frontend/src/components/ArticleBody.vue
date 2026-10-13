<script setup lang="ts">
import { computed, h, type FunctionalComponent } from "vue";
import { articleIcon } from "../articleIcons";
import { parseArticle, type Content, type Inline } from "../articleBlocks";

const props = defineProps<{ body: string }>();
const blocks = computed(() => parseArticle(props.body));

const InlineText: FunctionalComponent<{ parts: Inline }> = ({ parts }) =>
  parts.map((part) => (part.bold ? h("strong", { class: "font-semibold" }, part.text) : part.text));

const RichContent: FunctionalComponent<{ content: Content[] }> = ({ content }) =>
  content.map((item) =>
    item.kind === "p"
      ? h("p", { class: "mt-3 first:mt-0" }, h(InlineText, { parts: item.parts }))
      : h("ul", { class: "mt-3 list-disc space-y-1.5 pl-5 first:mt-0" }, item.items.map((parts) => h("li", h(InlineText, { parts }))))
  );
</script>

<template>
  <div class="text-body-lg leading-7 text-neutral-800">
    <template v-for="(block, index) in blocks" :key="index">
      <h2 v-if="block.type === 'heading'" class="mb-4 mt-10 text-headline-md text-primary first:mt-0">{{ block.title }}</h2>

      <hr v-else-if="block.type === 'divider'" class="my-10 border-neutral-100" />

      <RichContent v-else-if="block.type === 'text'" class="mb-4" :content="block.content" />

      <div v-else-if="block.type === 'lead'" class="mb-6 text-title-lg font-normal leading-8 text-neutral-700">
        <RichContent :content="block.content" />
      </div>

      <div v-else-if="block.type === 'video'" class="my-6 aspect-video overflow-hidden rounded-surface bg-neutral-950">
        <iframe
          class="h-full w-full"
          :src="`https://www.youtube-nocookie.com/embed/${block.videoId}`"
          :title="block.title"
          loading="lazy"
          allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
          referrerpolicy="strict-origin-when-cross-origin"
          allowfullscreen
        />
      </div>

      <div v-else-if="block.type === 'box'" class="mb-4 rounded-surface bg-neutral-light p-5">
        <h3 class="flex items-start gap-2 text-headline-sm text-neutral-950">
          <component :is="articleIcon(block.icon)" class="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          {{ block.title }}
        </h3>
        <RichContent class="mt-2" :content="block.content" />
      </div>

      <div v-else-if="block.type === 'step'" class="mb-5 flex items-start gap-4">
        <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-secondary text-white">
          <component :is="articleIcon(block.icon)" class="h-5 w-5" aria-hidden="true" />
        </span>
        <div class="min-w-0">
          <h3 class="text-title-md text-neutral-950">{{ block.title }}</h3>
          <RichContent class="mt-1" :content="block.content" />
        </div>
      </div>

      <div
        v-else-if="block.type === 'card'"
        class="mb-6 overflow-hidden rounded-surface border"
        :class="block.tone === 'info' ? 'border-info' : 'border-primary'"
      >
        <h3 class="px-5 py-3 text-title-md text-white" :class="block.tone === 'info' ? 'bg-info' : 'bg-primary'">{{ block.title }}</h3>
        <div class="p-5"><RichContent :content="block.content" /></div>
      </div>

      <div v-else-if="block.type === 'note'" class="my-8 rounded-surface bg-gradient-to-r from-blue-700 to-info p-5 text-white">
        <RichContent :content="block.content" />
      </div>

      <div v-else-if="block.type === 'closing'" class="mt-10 rounded-surface bg-neutral-light p-6 text-center">
        <h3 class="text-headline-sm text-neutral-950">{{ block.title }}</h3>
        <div class="mt-3 text-title-lg font-normal text-neutral-700"><RichContent :content="block.content" /></div>
      </div>
    </template>
  </div>
</template>
