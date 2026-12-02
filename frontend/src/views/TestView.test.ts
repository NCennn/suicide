// @vitest-environment jsdom
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { defineComponent, h } from "vue";
import { createMemoryHistory, createRouter, RouterView } from "vue-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../api";
import { phq9Version } from "../phq9";
import { screenVideoWithOnnx } from "../screening";
import Phq9Form from "../components/Phq9Form.vue";
import TestView from "./TestView.vue";

const authState = vi.hoisted(() => ({ sessionExpired: false }));
vi.mock("../api", () => ({
  api: { profile: vi.fn(), myVideoReports: vi.fn(), submitVideoPhq9: vi.fn() },
  get sessionExpired() { return authState.sessionExpired; },
  readStoredToken: () => "token", storeToken: vi.fn()
}));
vi.mock("../screening", () => ({ screenVideoWithOnnx: vi.fn() }));
vi.mock("../dialog", () => ({ alertDialog: vi.fn(), confirmDialog: vi.fn().mockResolvedValue(true) }));
const saved = { version: phq9Version, answers: Array(9).fill(0), totalScore: 0, submittedAt: "2026-11-16T12:00:00.000Z" };
const wrappers: Array<ReturnType<typeof mount>> = [];

async function render() {
  const router = createRouter({ history: createMemoryHistory(), routes: [
    { path: "/tes", component: TestView }, { path: "/pilih-pendamping", component: { render: () => null } },
    { path: "/dashboard", component: { render: () => null } }
  ] });
  await router.push("/tes");
  const wrapper = mount(RouterView, { global: { plugins: [router, createPinia()], stubs: {
    VideoView: defineComponent({
      emits: ["recorded"],
      setup(_, { emit }) { return () => h("button", { id: "record-fixture", onClick: () => emit("recorded", "7") }, "Video uji tersimpan"); }
    }),
    ProfileCompletionDialog: true
  } } });
  wrappers.push(wrapper);
  await flushPromises();
  await wrapper.findAll("button").find((button) => button.text() === "Setujui dan mulai")!.trigger("click");
  expect(wrapper.findComponent(Phq9Form).exists()).toBe(false);
  await wrapper.get("#record-fixture").trigger("click");
  await flushPromises();
  return { wrapper, router };
}
async function fill(wrapper: ReturnType<typeof mount>) {
  for (let index = 0; index < 9; index++) await wrapper.get('input[name="phq9-' + index + '"][value="0"]').setValue();
}

describe("test stages: video, PHQ-9, analysis", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authState.sessionExpired = false;
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    vi.mocked(api.profile).mockResolvedValue({ user: {}, profile: { age: 20, activity: "Mahasiswa", parentWhatsapp: "6281200000000", faculty: "Teknik", studyProgram: "Informatika" } } as never);
    vi.mocked(api.myVideoReports).mockResolvedValue({ videos: [], statusChanges: [] });
    vi.mocked(api.submitVideoPhq9).mockResolvedValue({ phq9: saved });
    vi.mocked(screenVideoWithOnnx).mockResolvedValue({ screening: { results: [], disclaimer: "Bukan diagnosis." } });
  });

  it("allows redirect to login after the session expires during a test", async () => {
    await render();
    const pendingExit = new Event("beforeunload", { cancelable: true });
    expect(window.dispatchEvent(pendingExit)).toBe(false);
    authState.sessionExpired = true;
    const loginRedirect = new Event("beforeunload", { cancelable: true });
    expect(window.dispatchEvent(loginRedirect)).toBe(true);
  });
  afterEach(() => {
    wrappers.splice(0).forEach((wrapper) => wrapper.unmount());
    vi.restoreAllMocks();
  });

  it("opens PHQ-9 after the recording and waits for saved answers before analysis", async () => {
    let complete!: (value: { phq9: typeof saved }) => void;
    let completeAnalysis!: (value: Awaited<ReturnType<typeof screenVideoWithOnnx>>) => void;
    vi.mocked(api.submitVideoPhq9).mockReturnValue(new Promise((resolve) => { complete = resolve; }));
    vi.mocked(screenVideoWithOnnx).mockReturnValue(new Promise((resolve) => { completeAnalysis = resolve; }));
    const { wrapper, router } = await render();
    expect(wrapper.findComponent(Phq9Form).exists()).toBe(true);
    const steps = wrapper.get("ol[aria-label='Tahapan tes']").findAll("li");
    expect(steps.map((step) => step.findAll(":scope > span").at(-2)!.text())).toEqual(["Rekaman video", "PHQ-9", "Analisis hasil"]);
    expect(steps[1].findAll(":scope > span")[1].text()).toBe("2");
    expect(steps[2].findAll(":scope > span")[1].text()).toBe("3");
    expect(steps[1].attributes("aria-current")).toBe("step");
    expect(steps[2].attributes("aria-current")).toBeUndefined();
    expect(screenVideoWithOnnx).not.toHaveBeenCalled();
    await wrapper.get("form").trigger("submit");
    expect(api.submitVideoPhq9).not.toHaveBeenCalled();
    await fill(wrapper);
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(screenVideoWithOnnx).not.toHaveBeenCalled();
    complete({ phq9: saved });
    await flushPromises();
    expect(screenVideoWithOnnx).toHaveBeenCalledWith("token", "7");
    expect(steps[1].attributes("aria-current")).toBeUndefined();
    expect(steps[2].attributes("aria-current")).toBe("step");
    expect(steps[2].text()).toContain("Analisis hasil");
    completeAnalysis({ screening: { results: [], disclaimer: "Bukan diagnosis." } });
    await flushPromises();
    expect(router.currentRoute.value.fullPath).toBe("/pilih-pendamping?hasil=7");
  });

  it("keeps the questionnaire and does not analyze if saving fails", async () => {
    vi.mocked(api.submitVideoPhq9).mockRejectedValueOnce(new Error("Gagal menyimpan PHQ-9"));
    const { wrapper } = await render();
    await fill(wrapper);
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(wrapper.findComponent(Phq9Form).exists()).toBe(true);
    expect(wrapper.text()).toContain("Gagal menyimpan PHQ-9");
    expect(wrapper.findAll("input:checked")).toHaveLength(9);
    expect(screenVideoWithOnnx).not.toHaveBeenCalled();
  });

  it("retries failed analysis without asking for PHQ-9 or recording again", async () => {
    vi.mocked(screenVideoWithOnnx).mockRejectedValueOnce(new Error("Model sedang tidak tersedia"));
    const { wrapper, router } = await render();
    await fill(wrapper);
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(wrapper.text()).toContain("Model sedang tidak tersedia");
    expect(wrapper.findComponent(Phq9Form).exists()).toBe(false);
    await wrapper.findAll("button").find((button) => button.text() === "Coba analisis lagi")!.trigger("click");
    await flushPromises();
    expect(api.submitVideoPhq9).toHaveBeenCalledOnce();
    expect(screenVideoWithOnnx).toHaveBeenCalledTimes(2);
    expect(router.currentRoute.value.fullPath).toBe("/pilih-pendamping?hasil=7");
  });
});
