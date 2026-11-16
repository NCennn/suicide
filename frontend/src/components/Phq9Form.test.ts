// @vitest-environment jsdom
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../api";
import { phq9Version } from "../phq9";
import Phq9Form from "./Phq9Form.vue";

vi.mock("../api", () => ({
  api: { submitVideoPhq9: vi.fn() }, readStoredToken: () => "token", storeToken: vi.fn()
}));
const saved = { version: phq9Version, answers: Array(9).fill(0), totalScore: 0, submittedAt: "2026-11-16T12:00:00.000Z" };
const render = () => mount(Phq9Form, { props: { sessionId: "7" }, global: { plugins: [createPinia()] } });
async function fill(wrapper: ReturnType<typeof render>, value = 0) {
  for (let index = 0; index < 9; index++) await wrapper.get('input[name="phq9-' + index + '"][value="' + value + '"]').setValue();
}

describe("PHQ-9 form", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.submitVideoPhq9).mockResolvedValue({ phq9: saved });
  });

  it("shows nine accessible groups with four choices, no defaults, and requires all answers", async () => {
    const wrapper = render();
    expect(wrapper.findAll("fieldset")).toHaveLength(9);
    expect(wrapper.findAll("legend")).toHaveLength(9);
    expect(wrapper.findAll("input[type='radio']")).toHaveLength(36);
    expect(wrapper.findAll("input:checked")).toHaveLength(0);
    expect(wrapper.get("button[type='submit']").attributes("disabled")).toBeDefined();
    expect(wrapper.text()).toContain("2 minggu terakhir");
    await wrapper.get("form").trigger("submit");
    expect(api.submitVideoPhq9).not.toHaveBeenCalled();
  });

  it("accepts all-zero answers and emits completion only after persistence", async () => {
    let complete!: (value: { phq9: typeof saved }) => void;
    vi.mocked(api.submitVideoPhq9).mockReturnValue(new Promise((resolve) => { complete = resolve; }));
    const wrapper = render();
    await fill(wrapper);
    expect(wrapper.text()).toContain("9 dari 9 pertanyaan terjawab");
    await wrapper.get("form").trigger("submit");
    expect(api.submitVideoPhq9).toHaveBeenCalledWith("token", "7", { version: phq9Version, answers: Array(9).fill(0) });
    expect(wrapper.emitted("submitted")).toBeUndefined();
    expect(wrapper.findAll("fieldset").every((field) => field.attributes("disabled") !== undefined)).toBe(true);
    complete({ phq9: saved });
    await flushPromises();
    expect(wrapper.emitted("submitted")).toHaveLength(1);
  });

  it("keeps responses and offers retry when saving fails", async () => {
    vi.mocked(api.submitVideoPhq9).mockRejectedValueOnce(new Error("Koneksi terputus"));
    const wrapper = render();
    await fill(wrapper, 1);
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(wrapper.text()).toContain("Koneksi terputus");
    expect(wrapper.findAll("input:checked")).toHaveLength(9);
    expect(wrapper.emitted("submitted")).toBeUndefined();
    expect(wrapper.get("button[type='submit']").attributes("disabled")).toBeUndefined();
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(wrapper.emitted("submitted")).toHaveLength(1);
  });

  it("shows support for a positive item 9 independently of the other answers", async () => {
    const wrapper = render();
    expect(wrapper.text()).not.toContain("Kamu berhak mendapat dukungan");
    await wrapper.get('input[name="phq9-8"][value="1"]').setValue();
    expect(wrapper.text()).toContain("Kamu berhak mendapat dukungan");
    expect(wrapper.text()).toContain("berapa pun skor totalnya");
    expect(wrapper.text()).toContain("Kamu tidak harus menunggu tes selesai");
    await wrapper.get('input[name="phq9-8"][value="0"]').setValue();
    expect(wrapper.text()).not.toContain("Kamu berhak mendapat dukungan");
  });
});
