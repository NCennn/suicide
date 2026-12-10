// @vitest-environment jsdom
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { api } from "../api";
import { noteDialog } from "../dialog";
import { useAuthStore } from "../stores/auth";
import type { PatientRecord } from "../types";
import PatientDetailView from "./PatientDetailView.vue";

vi.mock("../api", () => ({
  api: { patientRecord: vi.fn(), startConversation: vi.fn(), completeConsultation: vi.fn() },
  readStoredToken: () => "token",
  storeToken: vi.fn()
}));

// Laporan tersemat memuat datanya sendiri; di sini cukup merender slot halaman pasien (catatan profesional).
vi.mock("./VideoResultView.vue", async () => {
  const { defineComponent, h } = await import("vue");
  return { default: defineComponent((_props, { slots }) => () => h("div", slots.default?.())) };
});

// jsdom belum punya showModal/close untuk <dialog>.
HTMLDialogElement.prototype.showModal = function () {
  this.setAttribute("open", "");
};
HTMLDialogElement.prototype.close = function () {
  this.removeAttribute("open");
};

const note = (id: string, videoSessionId: string, text: string, author: { id: string; fullName: string; role: string }) => ({
  id,
  videoSessionId,
  status: "psychologist_referral",
  note: text,
  createdAt: "2026-10-24T04:00:00.000Z",
  updatedAt: "2026-10-24T04:00:00.000Z",
  author
});
const nurse = { id: "20", fullName: "Ns. Budi", role: "psychiatric_nurse" };
const me = { id: "30", fullName: "Sari, M.Psi.", role: "psychologist" };

async function render(user = me) {
  vi.mocked(api.patientRecord).mockResolvedValue({
    patient: { id: "5", fullName: "Rina", email: "rina@example.test" },
    videos: [
      {
        id: "12",
        recordedAt: "2026-10-24T03:00:00.000Z",
        results: [{ model: "multimodal-svm", prediction: "krisis", probabilities: {} }],
        disclaimer: null,
        depressionStatus: "krisis"
      }
    ],
    followUps: [
      note("1", "12", "Perlu pemantauan intensif.", nurse),
      note("2", "12", "Catatan saya sendiri.", me),
      note("3", "11", "Catatan tes sebelumnya.", nurse)
    ],
    statusChanges: []
  } as unknown as PatientRecord;
  if (newerSimulation) {
    record.videos.unshift({
      id: "13", recordedAt: "2026-12-04T03:00:00.000Z",
      results: [{ model: "Simulasi", prediction: "krisis" }], consultation: null, disclaimer: null,
      simulation: { ruleVersion: "phq9-model-simulation-v1", phq9Score: 1, modelPrediction: "tidak_krisis", prediction: "krisis" }
    });
  }
  vi.mocked(api.patientRecord).mockResolvedValue(record);
  vi.mocked(api.startConversation).mockResolvedValue({ conversationId: "77", created: false });

  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/:path(.*)*", component: { render: () => null } }] });
  await router.push("/pasien/5");
  const pinia = createPinia();
  setActivePinia(pinia);
  useAuthStore().user = { ...user, email: "sari@example.test", status: "active" } as never;
  const wrapper = mount(PatientDetailView, { global: { plugins: [router, pinia] } });
  await flushPromises();
  return { wrapper, router };
}

const chatButtons = (wrapper: Awaited<ReturnType<typeof render>>["wrapper"]) => wrapper.findAll("button").filter((button) => button.text() === "Chat");

describe("catatan profesional lain di halaman pasien", () => {
  beforeEach(() => vi.clearAllMocks());

  it("hanya catatan profesional lain untuk tes yang ditampilkan, dengan tombol chat ke penulisnya", async () => {
    const { wrapper, router } = await render();
    const section = wrapper.get("section[aria-labelledby='professional-notes-title']");
    expect(section.text()).toContain("Perlu pemantauan intensif.");
    expect(section.text()).toContain("Ns. Budi (Perawat Spesialis Jiwa)");
    expect(section.text()).toContain("Psikolog");
    expect(section.text()).not.toContain("Pendampingan");
    expect(section.get("button").attributes("aria-label")).toBe("Chat Ns. Budi");
    expect(section.text()).not.toContain("Catatan saya sendiri.");
    expect(section.text()).not.toContain("Catatan tes sebelumnya.");
    // Satu di bagian desktop, satu di sheet bawah.
    expect(chatButtons(wrapper)).toHaveLength(2);

    await section.get("button").trigger("click");
    await flushPromises();
    expect(api.startConversation).toHaveBeenCalledWith("token", "20");
    expect(router.currentRoute.value.fullPath).toBe("/chat?c=77");
  });

  it("tombol catatan di header membuka sheet bawah berisi catatan yang sama", async () => {
    const { wrapper } = await render();
    const sheet = wrapper.get("dialog");
    expect(sheet.attributes("open")).toBeUndefined();
    await wrapper.get("button[aria-label='Catatan profesional']").trigger("click");
    expect(sheet.attributes("open")).toBe("");
    expect(sheet.text()).toContain("Perlu pemantauan intensif.");
    expect(sheet.text()).not.toContain("Catatan saya sendiri.");
  });
});

describe("admin di halaman pasien", () => {
  beforeEach(() => vi.clearAllMocks());

  it("hanya membaca: semua catatan tes tampil, tanpa chat dan tanpa bilah aksi", async () => {
    expect((await render()).wrapper.text()).toContain("Ubah status risiko");

    const { wrapper } = await render({ id: "1", fullName: "Admin", role: "admin" });
    expect(wrapper.get("section[aria-labelledby='professional-notes-title']").text()).toContain("Catatan saya sendiri.");
    expect(wrapper.find("button[aria-label='Chat pasien']").exists()).toBe(false);
    expect(chatButtons(wrapper)).toHaveLength(0);
    expect(wrapper.text()).not.toContain("Ubah status risiko");
  });
});


it("keeps the latest simulation visible while completing the latest real consultation", async () => {
  vi.clearAllMocks();
  vi.mocked(noteDialog).mockResolvedValue("Catatan uji");
  const { wrapper } = await render("with_psychologist", me, true);
  expect(wrapper.text()).toContain("Simulasi — bukan hasil klinis");
  expect(wrapper.find('[id="13"]').exists()).toBe(true);
  expect(wrapper.text()).toContain("Rujuk ke psikolog");
  expect(wrapper.text()).toContain("Ubah status risiko");
  await wrapper.findAll("button").find((button) => button.text().includes("Selesai tanpa rujukan"))!.trigger("click");
  await flushPromises();
  expect(api.completeConsultation).toHaveBeenCalledWith("token", "50", "Catatan uji");
  wrapper.unmount();
});
