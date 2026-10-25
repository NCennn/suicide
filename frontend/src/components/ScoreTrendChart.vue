<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";

export type TrendPoint = { date: string; score: number; category: string | null };

const props = defineProps<{ label: string; maxScore: number | null; points: TrendPoint[] }>();

// Satu seri per panel (small multiples); garis 2px, titik r4 + cincin permukaan 2px.
const width = 280;
const height = 160;
const pad = { top: 12, right: 16, bottom: 28, left: 32 };
const plotW = width - pad.left - pad.right;
const plotH = height - pad.top - pad.bottom;

const yMax = computed(() => {
  const highest = Math.max(0, ...props.points.map((point) => point.score));
  return props.maxScore && props.maxScore >= highest ? props.maxScore : Math.max(3, Math.ceil(highest / 3) * 3);
});
const ticks = computed(() => [0, Math.round(yMax.value / 2), yMax.value]);

function x(index: number) {
  return props.points.length === 1 ? pad.left + plotW / 2 : pad.left + (index / (props.points.length - 1)) * plotW;
}
function y(score: number) {
  return pad.top + plotH - (score / yMax.value) * plotH;
}

const linePath = computed(() => props.points.map((point, index) => `${index ? "L" : "M"}${x(index)},${y(point.score)}`).join(" "));
const areaPath = computed(() =>
  props.points.length > 1 ? `${linePath.value} L${x(props.points.length - 1)},${y(0)} L${x(0)},${y(0)} Z` : ""
);

// Jika semua titik di hari yang sama, label sumbu memakai jam agar tetap terbedakan.
const sameDay = computed(() => props.points.length > 1 && new Date(props.points[0].date).toDateString() === new Date(props.points[props.points.length - 1].date).toDateString());
const shortDate = (value: string) =>
  sameDay.value
    ? new Date(value).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })
    : new Date(value).toLocaleDateString("id-ID", { day: "numeric", month: "short" });
const longDate = (value: string) => new Date(value).toLocaleString("id-ID", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

const active = ref<number | null>(null);
const figure = ref<HTMLElement | null>(null);
const tooltip = ref<HTMLElement | null>(null);
// Tooltip yang melewati tepi kartu digeser kembali ke dalam; di baris geser ponsel/tablet bagian yang keluar
// memperlebar area gulir sehingga seluruh baris ikut bergeser.
const nudge = ref(0);
watch(active, async () => {
  nudge.value = 0;
  await nextTick();
  const card = figure.value?.getBoundingClientRect();
  const tip = tooltip.value?.getBoundingClientRect();
  if (card && tip) nudge.value = Math.max(card.left - tip.left, Math.min(0, card.right - tip.right));
});
const tooltipStyle = computed(() => {
  if (active.value === null) return {};
  const left = (x(active.value) / width) * 100;
  const top = (y(props.points[active.value].score) / height) * 100;
  return {
    left: `${left}%`,
    top: `${top}%`,
    marginLeft: `${nudge.value}px`,
    transform: `translate(${left > 60 ? "-100%" : left < 40 ? "0" : "-50%"}, calc(-100% - 12px))`
  };
});

function describe(point: TrendPoint) {
  return `${longDate(point.date)}: skor ${point.score}${point.category ? `, ${point.category}` : ""}`;
}
</script>

<template>
  <figure ref="figure" class="card p-4">
    <figcaption class="flex items-baseline justify-between gap-2">
      <span class="text-title-md text-neutral-950">{{ label }}</span>
      <span v-if="points.length" class="text-body-md text-neutral-600">Terakhir {{ points[points.length - 1].score }}</span>
    </figcaption>
    <div class="relative mt-3" @mouseleave="active = null">
      <svg :viewBox="`0 0 ${width} ${height}`" class="block h-auto w-full overflow-visible" role="img" :aria-label="`Grafik skor ${label}`">
        <g>
          <line
            v-for="tick in ticks"
            :key="tick"
            :x1="pad.left"
            :x2="width - pad.right"
            :y1="y(tick)"
            :y2="y(tick)"
            stroke="#E7E7E7"
            stroke-width="1"
          />
          <text v-for="tick in ticks" :key="`t${tick}`" :x="pad.left - 8" :y="y(tick) + 4" text-anchor="end" class="fill-neutral-500 text-[12px] tabular-nums">{{ tick }}</text>
        </g>
        <path v-if="areaPath" :d="areaPath" fill="#9916EF" fill-opacity="0.1" />
        <path :d="linePath" fill="none" stroke="#9916EF" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
        <g v-for="(point, index) in points" :key="point.date + index">
          <circle :cx="x(index)" :cy="y(point.score)" r="4" fill="#9916EF" stroke="#FFFFFF" stroke-width="2" />
          <circle
            :cx="x(index)"
            :cy="y(point.score)"
            r="14"
            fill="transparent"
            tabindex="0"
            class="cursor-pointer focus:outline-none focus-visible:stroke-primary focus-visible:stroke-2"
            :aria-label="describe(point)"
            @mouseenter="active = index"
            @focus="active = index"
            @blur="active = null"
          />
        </g>
        <text :x="x(0)" :y="height - 8" :text-anchor="points.length === 1 ? 'middle' : 'start'" class="fill-neutral-500 text-[12px]">{{ shortDate(points[0].date) }}</text>
        <text v-if="points.length > 1" :x="x(points.length - 1)" :y="height - 8" text-anchor="end" class="fill-neutral-500 text-[12px]">
          {{ shortDate(points[points.length - 1].date) }}
        </text>
      </svg>
      <div
        v-if="active !== null"
        ref="tooltip"
        class="pointer-events-none absolute z-10 whitespace-nowrap rounded-control border border-neutral-100 bg-white px-3 py-2 shadow-sm"
        :style="tooltipStyle"
        role="presentation"
      >
        <p class="text-body-sm text-neutral-500">{{ longDate(points[active].date) }}</p>
        <p class="text-title-sm text-neutral-950">Skor {{ points[active].score }}<span v-if="points[active].category" class="text-body-md text-neutral-600"> · {{ points[active].category }}</span></p>
      </div>
    </div>
  </figure>
</template>
