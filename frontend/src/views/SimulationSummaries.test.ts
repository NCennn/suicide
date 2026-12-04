// @vitest-environment jsdom
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { api } from "../api";
import type { DepressionStatusChange, VideoReportSummary } from "../types";
import PatientDetailView from "./PatientDetailView.vue";
import PatientHistoryView from "./PatientHistoryView.vue";
import ResultsView from "./ResultsView.vue";

vi.mock("../api", () => ({
  api: { myVideoReports: vi.fn(), patientRecord: vi.fn() },
  readStoredToken: () => "token",
  storeToken: vi.fn()
}));

const marker = "Simulasi — bukan hasil klinis";
const staleChange: DepressionStatusChange = {
  id: "1", videoSessionId: "7", from: "krisis", to: "tidak_krisis",
  note: null, changedAt: "2026-12-04T04:00:00.000Z", changedBy: null
};
const simulation: NonNullable<VideoReportSummary["simulation"]> = {
  ruleVersion: "phq9-model-simulation-v1", phq9Score: 1, modelPrediction: "tidak_krisis", prediction: "krisis"
};

describe.each([
  ["hasil pasien", ResultsView, "/hasil"],
  ["riwayat pasien", PatientHistoryView, "/pasien/5/riwayat"],
  ["detail pasien", PatientDetailView, "/pasien/5"]
] as const)("penanda ringkasan simulasi: %s", (_name, component, path) => {
  it.each([true, false])("menandai hanya laporan simulasi (simulation=%s)", async (isSimulation) => {
    const video: VideoReportSummary = {
      id: "7", recordedAt: "2026-12-04T03:00:00.000Z",
      results: [{ model: isSimulation ? "Simulasi" : "multimodal-svm", prediction: "krisis" }],
      consultation: null, disclaimer: null,
      ...(isSimulation ? { simulation } : {})
    };
    vi.mocked(api.myVideoReports).mockResolvedValue({ videos: [video], statusChanges: isSimulation ? [staleChange] : [] });
    vi.mocked(api.patientRecord).mockResolvedValue({
      patient: { id: "5", fullName: "Pasien uji" }, videos: [video], followUps: [], statusChanges: isSimulation ? [staleChange] : []
    } as never);
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/pasien/:id/:path(.*)*", component: { render: () => null } },
      { path: "/:path(.*)*", component: { render: () => null } }] });
    await router.push(path);
    const wrapper = mount(component, { global: { plugins: [router, createPinia()], stubs: { VideoResultView: true } } });
    await flushPromises();
    expect(wrapper.text().includes(marker)).toBe(isSimulation);
    if (component !== PatientDetailView) {
      const summary = wrapper.get(component === ResultsView ? "li > a" : "summary").text();
      expect(summary).toContain("Krisis");
      expect(summary).not.toContain("Tidak krisis");
    }
    expect(wrapper.text()).not.toContain("Rujuk ke");
    expect(wrapper.text()).not.toContain("Selesai tanpa rujukan");
    wrapper.unmount();
  });
});
