// @vitest-environment jsdom
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { api } from "../api";
import { useAuthStore } from "../stores/auth";
import type { AdminTestResultItem } from "../types";
import AdminTestResultsView from "./AdminTestResultsView.vue";

vi.mock("../api", () => ({
  api: { adminTestResults: vi.fn() },
  readStoredToken: () => "token",
  storeToken: vi.fn()
}));

const sampleResults: AdminTestResultItem[] = [
  {
    id: "101",
    recordedAt: "2026-12-10T08:00:00.000Z",
    patient: { id: "5", fullName: "Alya Putri", email: "alya@kalbu.test" },
    depressionStatus: "krisis",
    initialPrediction: "tidak_krisis",
    phq9TotalScore: 16,
    phq9Question9Positive: true,
    reviewed: true
  },
  {
    id: "102",
    recordedAt: "2026-12-09T08:00:00.000Z",
    patient: { id: "6", fullName: "Budi Santoso", email: "budi@kalbu.test" },
    depressionStatus: null,
    initialPrediction: "tidak_krisis",
    phq9TotalScore: 12,
    phq9Question9Positive: false,
    reviewed: false,
    simulation: {
      ruleVersion: "phq9-model-simulation-v1",
      phq9Score: 22,
      modelPrediction: "percobaan_bunuh_diri",
      prediction: "percobaan_bunuh_diri"
    }
  }
];

async function renderView(results: AdminTestResultItem[] = sampleResults) {
  vi.mocked(api.adminTestResults).mockResolvedValue({ results });
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/:path(.*)*", component: { render: () => null } }] });
  await router.push("/hasil-tes");
  const pinia = createPinia();
  setActivePinia(pinia);
  useAuthStore().user = { id: "1", email: "admin@kalbu.test", fullName: "Admin", role: "admin", status: "active" };
  const wrapper = mount(AdminTestResultsView, { global: { plugins: [router, pinia] } });
  await flushPromises();
  return wrapper;
}

describe("AdminTestResultsView", () => {
  beforeEach(() => vi.clearAllMocks());

  it("renders summary counts, badges, and report links for all users", async () => {
    const wrapper = await renderView();
    expect(wrapper.text()).toContain("Total hasil tes");
    expect(wrapper.text()).toContain("Alya Putri");
    expect(wrapper.text()).toContain("Budi Santoso");
    expect(wrapper.text()).toContain("Ditinjau profesional");
    expect(wrapper.text()).toContain("PHQ-9: 16/27");
    expect(wrapper.text()).toContain("Q9 perlu ditinjau");
    expect(wrapper.text()).toContain("Simulasi — bukan hasil klinis");

    const links = wrapper.findAll("a").map((link) => link.attributes("href"));
    expect(links).toContain("/pasien/5/hasil/video/101?dari=hasil-tes");
    expect(links).toContain("/pasien/6/hasil/video/102?dari=hasil-tes");
  });

  it("filters results by search query and status", async () => {
    const wrapper = await renderView();
    await wrapper.get("#admin-results-search").setValue("alya");
    expect(wrapper.text()).toContain("Alya Putri");
    expect(wrapper.text()).not.toContain("Budi Santoso");

    await wrapper.get("#admin-results-search").setValue("");
    await wrapper.get("#admin-results-status").setValue("percobaan_bunuh_diri");
    expect(wrapper.text()).not.toContain("Alya Putri");
    expect(wrapper.text()).toContain("Budi Santoso");
  });

  it("shows empty state when no test results exist", async () => {
    const wrapper = await renderView([]);
    expect(wrapper.text()).toContain("Belum ada hasil tes yang tersimpan.");
  });
});
