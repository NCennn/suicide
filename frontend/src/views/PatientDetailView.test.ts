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

vi.mock("../dialog", () => ({ alertDialog: vi.fn(), choiceNoteDialog: vi.fn(), noteDialog: vi.fn() }));

// Laporan tersemat memuat datanya sendiri; di sini cukup merender slot halaman pasien (status dan catatan profesional).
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
const lecturer = { id: "20", fullName: "Pak Budi", role: "lecturer" };
const me = { id: "30", fullName: "Sari, M.Psi.", role: "psychologist" };

async function render(status: string, user = me, newerSimulation = false) {
  const record = {
    patient: { id: "5", fullName: "Rina", email: "rina@kampus.ac.id" },
    videos: [
      {
        id: "12",
        recordedAt: "2026-10-24T03:00:00.000Z",
        results: [{ model: "multimodal-svm", prediction: "krisis", probabilities: {} }],
        disclaimer: null,
        consultation: { id: "50", track: "lecturer_then_psychologist", status, depressionStatus: "krisis", steps: [] }
      }
    ],
    followUps: [
      note("1", "12", "Dirujuk: sulit tidur dua minggu.", lecturer),
      note("2", "12", "Catatan saya sendiri.", me),
      note("3", "11", "Catatan tes sebelumnya.", lecturer)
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
  useAuthStore().user = { ...user, email: "sari@kampus.ac.id", status: "active" } as never;
  const wrapper = mount(PatientDetailView, { global: { plugins: [router, pinia] } });
  await flushPromises();
  return { wrapper, router };
}

const chatButtons = (wrapper: Awaited<ReturnType<typeof render>>["wrapper"]) => wrapper.findAll("button").filter((button) => button.text() === "Chat");

describe("catatan profesional lain di halaman pasien", () => {
  beforeEach(() => vi.clearAllMocks());

  it("hanya catatan profesional lain untuk tes yang ditampilkan, dengan tombol chat ke penulisnya", async () => {
    const { wrapper, router } = await render("with_psychologist");
    const section = wrapper.get("section[aria-labelledby='professional-notes-title']");
    expect(section.text()).toContain("Dirujuk: sulit tidur dua minggu.");
    expect(section.text()).toContain("Pak Budi (Pendamping)");
    // Tag tanpa "Pendampingan"; tombol cukup berlabel "Chat", nama penulis untuk pembaca layar.
    expect(section.text()).toContain("Psikolog internal");
    expect(section.text()).not.toContain("Pendampingan");
    expect(section.get("button").attributes("aria-label")).toBe("Chat Pak Budi");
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
    const { wrapper } = await render("with_psychologist");
    const sheet = wrapper.get("dialog");
    expect(sheet.attributes("open")).toBeUndefined();
    await wrapper.get("button[aria-label='Catatan profesional']").trigger("click");
    expect(sheet.attributes("open")).toBe("");
    expect(sheet.text()).toContain("Dirujuk: sulit tidur dua minggu.");
    expect(sheet.text()).not.toContain("Catatan saya sendiri.");
  });

  it("tanpa tombol chat setelah alur ditutup karena server tidak lagi membuka chat antarprofesional", async () => {
    const { wrapper } = await render("completed");
    expect(wrapper.get("section[aria-labelledby='professional-notes-title']").text()).toContain("Dirujuk: sulit tidur dua minggu.");
    expect(chatButtons(wrapper)).toHaveLength(0);
  });
});

// Keputusan 2026-10-28: admin membaca semua data pasien tanpa aksi.
describe("admin di halaman pasien", () => {
  beforeEach(() => vi.clearAllMocks());

  it("hanya membaca: semua catatan tes tampil, tanpa chat dan tanpa bilah aksi tahap", async () => {
    // Pembanding: psikolog di tahap aktif mendapat bilah aksi.
    expect((await render("with_psychologist")).wrapper.text()).toContain("Selesai tanpa rujukan");

    const { wrapper } = await render("with_psychologist", { id: "1", fullName: "Admin", role: "admin" });
    expect(wrapper.get("section[aria-labelledby='professional-notes-title']").text()).toContain("Catatan saya sendiri.");
    expect(wrapper.find("button[aria-label='Chat pasien']").exists()).toBe(false);
    expect(chatButtons(wrapper)).toHaveLength(0);
    expect(wrapper.text()).not.toContain("Selesai tanpa rujukan");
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
