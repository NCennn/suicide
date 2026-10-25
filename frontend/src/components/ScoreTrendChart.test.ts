// @vitest-environment jsdom
import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import ScoreTrendChart from "./ScoreTrendChart.vue";

const points = [
  { date: "2026-10-20T03:00:00.000Z", score: 10, category: "Normal" },
  { date: "2026-10-22T03:00:00.000Z", score: 30, category: "Berat" },
  { date: "2026-10-24T03:00:00.000Z", score: 20, category: "Sedang" }
];
const rect = (left: number, right: number) => ({ left, right, top: 0, bottom: 0, width: right - left, height: 0, x: left, y: 0, toJSON: () => ({}) }) as DOMRect;

describe("ScoreTrendChart", () => {
  afterEach(() => vi.restoreAllMocks());

  // jsdom tidak punya tata letak: kartu (figure) selebar 0–300, posisi tooltip disimulasikan.
  it.each([
    ["melewati tepi kanan", rect(250, 450), "-150px"],
    ["melewati tepi kiri", rect(-40, 160), "40px"],
    ["sudah di dalam kartu", rect(50, 250), "0px"]
  ])("tooltip yang %s digeser kembali ke dalam kartu", async (_case, tooltipRect, margin) => {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      return this.tagName === "FIGURE" ? rect(0, 300) : tooltipRect;
    });
    const wrapper = mount(ScoreTrendChart, { props: { label: "Stres", maxScore: 42, points } });
    await wrapper.findAll("circle[tabindex='0']")[1].trigger("focus");
    await flushPromises();
    expect((wrapper.find("[role=presentation]").element as HTMLElement).style.marginLeft).toBe(margin);
  });
});
