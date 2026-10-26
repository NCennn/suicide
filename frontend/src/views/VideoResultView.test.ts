// @vitest-environment jsdom
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { api } from "../api";
import VideoResultView from "./VideoResultView.vue";

vi.mock("../api", () => ({
  api: { myVideoSession: vi.fn(), myQuestionnaireReport: vi.fn(), activeQuestionnaire: vi.fn(), profile: vi.fn() },
  readStoredToken: () => "token",
  storeToken: vi.fn()
}));

const statusChange = {
  id: "9",
  reportId: "12",
  from: "sedang_berat",
  to: "ringan",
  note: "Afek stabil dan cerita runtut di rekaman.",
  changedAt: "2026-10-24T05:00:00.000Z",
  changedBy: { fullName: "Sari, M.Psi.", role: "psychologist" }
};
const professional = "Dokumen ini disusun berdasarkan analisis yang dilakukan oleh Sari, M.Psi. (Psikolog Internal).";

async function render(path: string, props: Record<string, unknown> = {}) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/hasil/video/:id", component: { render: () => null } },
      { path: "/:path(.*)*", component: { render: () => null } }
    ]
  });
  await router.push(path);
  const wrapper = mount(VideoResultView, { props, global: { plugins: [router, createPinia()] } });
  await flushPromises();
  return wrapper;
}

describe("laporan peninjauan untuk orang tua dan pimpinan kampus (WhatsApp)", () => {
  // Data yang disisipkan worker; note null = perubahan lama sebelum catatan diwajibkan.
  function renderShared(note: string | null) {
    const report = {
      session: { id: "7", recordedAt: "2026-10-24T03:00:00.000Z", consultation: null, reportId: "12" },
      report: null,
      questionnaire: null,
      patient: { fullName: "Budi", email: "budi@kampus.ac.id" },
      statusChange: { ...statusChange, note }
    };
    (window as Window & { __KALBU_REPORT__?: object }).__KALBU_REPORT__ = report;
    return render("/laporan/whatsapp", { shared: true, embedded: true });
  }

  it("memuat status baru, alasan, dan nama profesional yang menganalisis, tanpa DASS-21", async () => {
    const wrapper = await renderShared(statusChange.note);
    const text = wrapper.text();
    expect(text).toContain("Laporan peninjauan profesional");
    expect(text).toContain("Depresi ringan");
    expect(text).toContain("Diperbarui dari Depresi sedang–berat oleh Sari, M.Psi. (Psikolog Internal)");
    expect(text).not.toContain("DASS-21");
    // Catatan profesional berjudul nama pengubah status; catatan profesional dan catatan penutup masing-masing satu paragraf.
    expect(wrapper.find("#reason-title").text()).toBe("Catatan dari Sari, M.Psi.");
    expect(wrapper.findAll("[aria-labelledby='reason-title'] p").map((p) => p.text())).toEqual([statusChange.note]);
    expect(wrapper.findAll("[aria-labelledby='note-title'] p").map((p) => p.text())).toEqual([
      `${professional} Bukan diagnosis. Untuk penanganan lebih lanjut, konsultasikan dengan psikolog atau psikiater profesional.`
    ]);
  });

  it("tanpa bagian catatan profesional untuk perubahan lama yang tidak punya catatan", async () => {
    const wrapper = await renderShared(null);
    expect(wrapper.find("#reason-title").exists()).toBe(false);
    expect(wrapper.text()).toContain(professional);
  });
});

describe("laporan tes di aplikasi setelah status diubah", () => {
  beforeEach(() => {
    vi.mocked(api.myVideoSession).mockResolvedValue({
      session: {
        id: "7",
        mimeType: "video/webm",
        durationMs: 60000,
        transcript: "Aku sedih dan capek.",
        transcriptEngine: "on-device",
        questionSetVersion: null,
        questionTimeline: null,
        expressionSummary: { Sedih: 3, Netral: 2 },
        screeningReport: null,
        recordedAt: "2026-10-24T03:00:00.000Z",
        hasMedia: false,
        consultation: null,
        reportId: "12",
        statusChanges: [statusChange]
      }
    } as never);
    vi.mocked(api.myQuestionnaireReport).mockResolvedValue({
      report: { id: "12", prediction: { status: "sedang_berat", label: "Depresi sedang–berat" }, results: [], scoringVersion: "v1", disclaimer: "DASS-21 adalah skrining." }
    } as never);
    vi.mocked(api.activeQuestionnaire).mockResolvedValue(null as never);
  });

  it("membuka laporan peninjauan terbaru tanpa indikator video, rekaman dan transkrip, maupun tautan DASS-21", async () => {
    const text = (await render("/hasil/video/7")).text();
    expect(text).toContain("Laporan peninjauan profesional");
    expect(text).toContain(statusChange.note);
    expect(text).not.toContain("Indikator dari rekaman video");
    expect(text).not.toContain("Rekaman dan transkrip");
    expect(text).not.toContain("DASS-21");
  });

  it("laporan hasil tes memuat acuan kategori, tanpa tautan ke laporan DASS-21 terpisah; laporan peninjauan tidak", async () => {
    vi.mocked(api.myQuestionnaireReport).mockResolvedValue({
      report: {
        id: "12",
        prediction: { status: "ringan", label: "Depresi ringan" },
        results: [{ key: "depression", label: "Depresi", score: 10, maxScore: 42, category: "Ringan" }],
        scoringVersion: "v1",
        disclaimer: "DASS-21 adalah skrining."
      }
    } as never);
    // Konfigurasi uji (bukan ambang klinis); versi skoring sama dengan laporan, jadi acuan berlaku.
    vi.mocked(api.activeQuestionnaire).mockResolvedValue({
      questionnaire: {
        scoringVersion: "v1",
        scoringConfig: { categories: { depression: [{ label: "Normal", min: 0, max: 9 }, { label: "Ringan", min: 10, max: 13 }, { label: "Sedang", min: 14, max: null }] } }
      },
      openQuestions: []
    } as never);

    const initial = await render("/hasil/video/7?perubahan=awal");
    expect(initial.get("#bands-title").text()).toBe("Acuan kategori");
    expect(initial.findAll("[aria-labelledby='bands-title'] tbody tr").map((row) => row.findAll("th, td").map((cell) => cell.text()))).toEqual([
      ["Normal", "0–9"],
      ["Ringan", "10–13"],
      ["Sedang", "≥ 14"]
    ]);
    expect(initial.text()).not.toContain("Lihat rincian DASS-21");

    expect((await render("/hasil/video/7")).find("#bands-title").exists()).toBe(false);
  });

  it("urutan bagian laporan hasil tes mengikuti urutan yang ditetapkan", async () => {
    vi.mocked(api.myVideoSession).mockResolvedValue({
      session: {
        id: "7",
        mimeType: "video/webm",
        durationMs: 60000,
        transcript: "",
        transcriptEngine: "on-device",
        questionSetVersion: null,
        questionTimeline: null,
        expressionSummary: null,
        screeningReport: null,
        recordedAt: "2026-10-24T03:00:00.000Z",
        hasMedia: false,
        reportId: "12",
        statusChanges: [],
        consultation: { id: "50", track: "lecturer_only", status: "with_lecturer", depressionStatus: "ringan", steps: [{ label: "Konsultasi dosen", state: "current" }], professional: null }
      }
    } as never);
    vi.mocked(api.myQuestionnaireReport).mockResolvedValue({
      report: { id: "12", prediction: { status: "ringan", label: "Depresi ringan" }, results: [{ key: "depression", label: "Depresi", score: 10, maxScore: 42, category: "Ringan" }], scoringVersion: "v1", disclaimer: "DASS-21 adalah skrining." }
    } as never);
    vi.mocked(api.activeQuestionnaire).mockResolvedValue({
      questionnaire: { scoringVersion: "v1", scoringConfig: { categories: { depression: [{ label: "Normal", min: 0, max: 9 }, { label: "Ringan", min: 10, max: null }] } } },
      openQuestions: []
    } as never);
    // Identitas pasien (PatientBio) baru tampil setelah biodatanya dimuat.
    vi.mocked(api.profile).mockResolvedValue({ user: { fullName: "Budi", email: "budi@kampus.ac.id" }, profile: null } as never);

    const headings = (await render("/hasil/video/7")).findAll(".report-heading").map((heading) => heading.text());
    expect(headings).toEqual([
      "Identitas pasien",
      "Alur konsultasi",
      "Hasil skrining",
      "Indikator dari rekaman video",
      "Rekaman dan transkrip",
      "Skor DASS-21",
      "Acuan kategori",
      "Perlu diperhatikan",
      "Rekomendasi",
      "Tips kesehatan mental",
      "Catatan"
    ]);
  });

  it("menampilkan laporan hasil tes awal lewat ?perubahan=awal (tombol Laporan sebelumnya)", async () => {
    const text = (await render("/hasil/video/7?perubahan=awal")).text();
    expect(text).toContain("Laporan hasil tes");
    expect(text).toContain("Skor DASS-21");
    expect(text).toContain("Indikator dari rekaman video");
    expect(text).toContain("Rekaman dan transkrip");
    expect(text).not.toContain("Catatan dari");
  });

  it("rekaman lama tanpa laporan DASS-21 memuat disclaimer bawaan di catatan, bukan 'undefined'", async () => {
    const { session } = await api.myVideoSession("token", "7");
    vi.mocked(api.myVideoSession).mockResolvedValue({ session: { ...session, reportId: null, statusChanges: [] } });
    const wrapper = await render("/hasil/video/7");
    expect(wrapper.find("[aria-labelledby='note-title'] p").text()).toBe(
      "Bukan diagnosis. Untuk penanganan lebih lanjut, konsultasikan dengan psikolog atau psikiater profesional."
    );
  });
});
