// @vitest-environment jsdom
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";
import { api } from "../api";
import { useAuthStore } from "../stores/auth";
import PatientHistoryView from "./PatientHistoryView.vue";

vi.mock("../api", () => ({
  api: { patientRecord: vi.fn() },
  readStoredToken: () => "token",
  storeToken: vi.fn()
}));

const video = (id: string, recordedAt: string) => ({ id, recordedAt, results: [{ model: "multimodal-svm", prediction: "krisis", probabilities: {} }], disclaimer: null, consultation: null });

describe("tab riwayat status dan catatan pendampingan di Riwayat tes", () => {
  it("tab awal riwayat status bila status tes pernah diubah, selain itu catatan; klik tab menukar panel", async () => {
    vi.mocked(api.patientRecord).mockResolvedValue({
      patient: { id: "5", fullName: "Rina", email: "rina@kampus.ac.id" },
      videos: [video("12", "2026-10-24T03:00:00.000Z"), video("11", "2026-10-20T03:00:00.000Z")],
      followUps: [
        { id: "1", videoSessionId: "11", status: "no_action", note: "Sudah membaik.", createdAt: "2026-10-21T03:00:00.000Z", updatedAt: "2026-10-21T03:00:00.000Z", author: null }
      ],
      statusChanges: [{ id: "9", videoSessionId: "12", from: "krisis", to: "percobaan_bunuh_diri", note: null, changedAt: "2026-10-24T05:00:00.000Z", changedBy: null }]
    } as never);
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/:path(.*)*", component: { render: () => null } }] });
    await router.push("/pasien/5/riwayat");
    const pinia = createPinia();
    setActivePinia(pinia);
    const wrapper = mount(PatientHistoryView, { global: { plugins: [router, pinia] } });
    await flushPromises();

    const selected = (id: string) => wrapper.find(`#tab-${id}`).attributes("aria-selected");
    // Panel tab lain hanya disembunyikan di bawah lg; desktop tetap menampilkan keduanya.
    const hidden = (id: string) => wrapper.find(`#panel-${id}`).classes().includes("max-lg:hidden");

    expect([wrapper.find("#tab-status-12").text(), wrapper.find("#tab-catatan-12").text()]).toEqual(["Riwayat status (1)", "Catatan (0)"]);
    expect([selected("status-12"), selected("catatan-12"), hidden("status-12"), hidden("catatan-12")]).toEqual(["true", "false", false, true]);
    // Tes tanpa perubahan status langsung membuka catatan.
    expect([selected("status-11"), selected("catatan-11")]).toEqual(["false", "true"]);

    await wrapper.find("#tab-catatan-12").trigger("click");
    expect([selected("status-12"), selected("catatan-12"), hidden("status-12"), hidden("catatan-12")]).toEqual(["false", "true", true, false]);
  });

  // Keputusan 2026-10-28: admin membaca semua data pasien tanpa aksi.
  it("admin hanya membaca: tanpa tombol tambah catatan pendampingan", async () => {
    vi.mocked(api.patientRecord).mockResolvedValue({
      patient: { id: "5", fullName: "Rina", email: "rina@kampus.ac.id" },
      videos: [video("12", "2026-10-24T03:00:00.000Z")],
      followUps: [],
      statusChanges: []
    } as never);
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/:path(.*)*", component: { render: () => null } }] });
    await router.push("/pasien/5/riwayat");
    const pinia = createPinia();
    setActivePinia(pinia);
    const auth = useAuthStore();
    auth.user = { id: "30", fullName: "Sari", email: "sari@kampus.ac.id", role: "psychologist", status: "active" } as never;
    const wrapper = mount(PatientHistoryView, { global: { plugins: [router, pinia] } });
    await flushPromises();
    // Pembanding: profesional dapat menambah catatan.
    expect(wrapper.text()).toContain("Tambah catatan pendampingan");

    auth.user = { id: "1", fullName: "Admin", email: "admin@kampus.ac.id", role: "admin", status: "active" } as never;
    await nextTick();
    expect(wrapper.text()).not.toContain("Tambah catatan pendampingan");
  });
});
