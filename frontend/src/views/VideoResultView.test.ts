// @vitest-environment jsdom
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { api } from "../api";
import VideoResultView from "./VideoResultView.vue";
import type { VideoScreening } from "../types";
import { reportTemplates } from "../videoReportTemplates";

vi.mock("../api", () => ({
  api: { myVideoSession: vi.fn(), profile: vi.fn() },
  readStoredToken: () => "token",
  storeToken: vi.fn()
}));

const statusChange = {
  id: "9",
  videoSessionId: "7",
  from: "krisis",
  to: "tidak_krisis",
  note: "Afek stabil dan cerita runtut di rekaman.",
  changedAt: "2026-10-24T05:00:00.000Z",
  changedBy: { fullName: "Sari, M.Psi.", role: "psychologist" }
};
const professional = "Dokumen ini disusun berdasarkan analisis yang dilakukan oleh Sari, M.Psi. (Psikolog Internal).";
// Judul alert kontak darurat; nomor 112/119 juga ada di daftar "Perlu diperhatikan" setiap template.
const emergency = "Butuh bantuan sekarang?";
const screened = (prediction: string) => ({
  results: [{ model: "multimodal-svm", prediction, probabilities: { [prediction]: 0.81 }, model_test_scores: null }],
  disclaimer: "Bukan diagnosis. Sinyal skrining untuk ditinjau tenaga profesional.",
  transcript: "Aku capek."
});
const session = (overrides: Record<string, unknown> = {}) => ({
  id: "7",
  mimeType: "video/webm",
  durationMs: 60000,
  transcript: "Aku sedih dan capek.",
  transcriptEngine: "on-device",
  questionSetVersion: null,
  questionTimeline: null,
  expressionSummary: { Sedih: 3, Netral: 2 },
  screeningReport: screened("krisis"),
  recordedAt: "2026-10-24T03:00:00.000Z",
  hasMedia: false,
  consultation: null,
  statusChanges: [statusChange],
  ...overrides
});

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

describe("laporan untuk orang tua dan pimpinan kampus (WhatsApp)", () => {
  // Data yang disisipkan worker: hanya kelas hasil, tanpa probabilitas dan transkrip; note null = perubahan lama tanpa catatan.
  function renderShared(statusChangeData: typeof statusChange | null) {
    const report = {
      session: { id: "7", recordedAt: "2026-10-24T03:00:00.000Z", consultation: null,
        phq9: { version: "phq9-id-v1", answers: Array(9).fill(3), totalScore: 27, submittedAt: "2026-11-16T12:00:00.000Z" },
        screeningReport: { results: [{ model: "multimodal-svm", prediction: "krisis" }] } },
      patient: { fullName: "Budi", email: "budi@kampus.ac.id" },
      statusChange: statusChangeData
    };
    (window as Window & { __KALBU_REPORT__?: object }).__KALBU_REPORT__ = report;
    return render("/laporan/whatsapp", { shared: true, embedded: true });
  }

  it("laporan peninjauan memuat status baru, alasan, dan nama profesional yang menganalisis", async () => {
    const wrapper = await renderShared(statusChange);
    const text = wrapper.text();
    expect(text).toContain("Laporan peninjauan profesional");
    expect(text).toContain("Tidak krisis");
    expect(text).toContain("Diperbarui dari Krisis oleh Sari, M.Psi. (Psikolog Internal)");
    expect(wrapper.find("#reason-title").text()).toBe("Catatan dari Sari, M.Psi.");
    expect(wrapper.findAll("[aria-labelledby='reason-title'] p").map((p) => p.text())).toEqual([statusChange.note]);
    expect(wrapper.findAll("[aria-labelledby='note-title'] p").map((p) => p.text())).toEqual([
      `${professional} Bukan diagnosis. Untuk penanganan lebih lanjut, konsultasikan dengan psikolog atau psikiater profesional.`
    ]);
    // Hasil awal model berisiko: kontak darurat tetap tampil meski status sudah diturunkan.
    expect(text).toContain(emergency);
  });

  it("tanpa bagian catatan profesional untuk perubahan lama yang tidak punya catatan", async () => {
    const wrapper = await renderShared({ ...statusChange, note: null as never });
    expect(wrapper.find("#reason-title").exists()).toBe(false);
    expect(wrapper.text()).toContain(professional);
  });

  it("laporan hasil tes memuat kelas hasil model, tanpa indikator video, rekaman, dan transkrip", async () => {
    const text = (await renderShared(null)).text();
    expect(text).toContain("Laporan hasil tes");
    expect(text).toContain("Krisis");
    expect(text).toContain(emergency);
    expect(text).not.toContain("Indikator dari rekaman video");
    expect(text).not.toContain("Rekaman dan transkrip");
    expect(text).not.toContain("DASS-21");
    expect(text).not.toContain("Hasil PHQ-9");
    expect(text).not.toContain("Skor 27 dari 27");
  });
});

describe("laporan tes di aplikasi", () => {
  beforeEach(() => {
    vi.mocked(api.myVideoSession).mockResolvedValue({ session: session() } as never);
  });

  it.each([
    ["tidak_krisis", "Tidak krisis"],
    ["krisis", "Krisis"],
    ["percobaan_bunuh_diri", "Percobaan bunuh diri"]
  ] as const)("menandai %s dalam lembar cetak tanpa kesimpulan klinis, tetap memperingatkan item 9", async (prediction, label) => {
    const report: VideoScreening = {
      results: [{ model: "Simulasi", prediction }],
      simulation: { ruleVersion: "phq9-model-simulation-v1", phq9Score: 1, modelPrediction: "krisis", prediction },
      originalModelReport: screened("krisis"),
      disclaimer: reportTemplates.krisis.overview,
      transcript: "Kadang aku ingin mati."
    };
    Object.assign(report, { confidence: 0.9876, threshold: 0.5432 });
    vi.mocked(api.myVideoSession).mockResolvedValue({ session: session({
      screeningReport: report, statusChanges: [],
      phq9: { version: "phq9-id-v1", answers: [0, 0, 0, 0, 0, 0, 0, 0, 1], totalScore: 1, submittedAt: "2026-11-16T12:00:00.000Z" }
    }) } as never);
    const wrapper = await render("/hasil/video/7");
    const sheet = wrapper.get("article[aria-labelledby='video-result-title']");
    const marker = sheet.findAll("p").find((p) => p.text() === "Simulasi — bukan hasil klinis")!;
    expect(marker).toBeDefined();
    expect(marker.element.closest(".print\\:hidden")).toBeNull();
    expect(sheet.get("[aria-labelledby='test-result-title'] .text-headline-sm").text()).toBe(label);
    expect(sheet.text()).toContain("Hasil ini berasal dari aturan PHQ-9 dan prediksi model untuk pengujian aplikasi.");
    expect(sheet.text()).toContain("Pertanyaan 9 perlu ditinjau");
    expect(sheet.text()).toContain("Skor 1 dari 27");
    expect(sheet.text()).not.toContain(emergency);
    expect(sheet.text()).not.toContain("0.81");
    expect(sheet.text()).not.toMatch(/0\.9876|98[.,]76|0\.5432|54[.,]32|confidence|threshold/i);
    expect(sheet.find("#attention-title, #recommendation-title, #tips-title").exists()).toBe(false);
    for (const template of Object.values(reportTemplates)) expect(sheet.text()).not.toContain(template.overview);
    expect(report.originalModelReport).toEqual(screened("krisis"));
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    await wrapper.findAll("button").find((button) => button.text().includes("Unduh PDF"))!.trigger("click");
    expect(print).toHaveBeenCalledOnce();
    window.dispatchEvent(new Event("afterprint"));
    print.mockRestore();
    wrapper.unmount();
  });

  it("membuka laporan peninjauan terbaru tanpa indikator video, rekaman dan transkrip", async () => {
    const text = (await render("/hasil/video/7")).text();
    expect(text).toContain("Laporan peninjauan profesional");
    expect(text).toContain(statusChange.note);
    expect(text).not.toContain("Indikator dari rekaman video");
    expect(text).not.toContain("Rekaman dan transkrip");
  });

  it("menampilkan PHQ-9 terpisah dari hasil video dan menandai item 9 meski skor total rendah", async () => {
    vi.mocked(api.myVideoSession).mockResolvedValue({
      session: session({ statusChanges: [], screeningReport: screened("tidak_krisis"),
        phq9: { version: "phq9-id-v1", answers: [0, 0, 0, 0, 0, 0, 0, 0, 1], totalScore: 1, submittedAt: "2026-11-16T12:00:00.000Z" } })
    } as never);
    const wrapper = await render("/hasil/video/7");
    expect(wrapper.text()).toContain("Tidak krisis");
    const phq9 = wrapper.get("[aria-labelledby='phq9-result-title']");
    expect(phq9.text()).toContain("Skor 1 dari 27");
    expect(phq9.text()).toContain("Pertanyaan 9 perlu ditinjau");
    expect(phq9.findAll("li")).toHaveLength(9);
  });

  it("menampilkan hasil awal model lewat ?perubahan=awal (tombol Laporan sebelumnya), tanpa probabilitas", async () => {
    const text = (await render("/hasil/video/7?perubahan=awal")).text();
    expect(text).toContain("Laporan hasil tes");
    expect(text).toContain("Krisis");
    expect(text).toContain("Indikator dari rekaman video");
    expect(text).toContain("Rekaman dan transkrip");
    expect(text).not.toContain("Catatan dari");
    expect(text).not.toContain("0.81");
    expect(text).not.toMatch(/81\s?%/);
  });

  it("urutan bagian laporan hasil tes mengikuti urutan yang ditetapkan", async () => {
    vi.mocked(api.myVideoSession).mockResolvedValue({
      session: session({
        statusChanges: [],
        consultation: { id: "50", track: "lecturer_then_psychologist", status: "with_lecturer", depressionStatus: "krisis", steps: [{ label: "Konsultasi dosen", state: "current" }], professional: null }
      })
    } as never);
    // Identitas pasien (PatientBio) baru tampil setelah biodatanya dimuat.
    vi.mocked(api.profile).mockResolvedValue({ user: { fullName: "Budi", email: "budi@kampus.ac.id" }, profile: null } as never);

    const headings = (await render("/hasil/video/7")).findAll(".report-heading").map((heading) => heading.text());
    expect(headings).toEqual([
      "Identitas pasien",
      "Hasil skrining",
      "Indikator dari rekaman video",
      "Rekaman dan transkrip",
      "Perlu diperhatikan",
      "Rekomendasi",
      "Tips kesehatan mental",
      "Catatan"
    ]);
  });

  it("kontak darurat muncul bila transkrip memuat kata krisis walau hasil model tidak krisis", async () => {
    vi.mocked(api.myVideoSession).mockResolvedValue({ session: session({ statusChanges: [], screeningReport: screened("tidak_krisis") }) } as never);
    expect((await render("/hasil/video/7")).text()).not.toContain(emergency);

    vi.mocked(api.myVideoSession).mockResolvedValue({
      session: session({ statusChanges: [], screeningReport: { ...screened("tidak_krisis"), transcript: "Kadang aku ingin mati." } })
    } as never);
    expect((await render("/hasil/video/7")).text()).toContain(emergency);
  });

  it("rekaman yang belum dianalisis: hasil belum tersedia dan disclaimer bawaan, bukan 'undefined'", async () => {
    vi.mocked(api.myVideoSession).mockResolvedValue({ session: session({ statusChanges: [], screeningReport: null }) } as never);
    const wrapper = await render("/hasil/video/7");
    expect(wrapper.text()).toContain("Hasil belum tersedia");
    expect(wrapper.find("[aria-labelledby='note-title'] p").text()).toBe(
      "Bukan diagnosis. Untuk penanganan lebih lanjut, konsultasikan dengan psikolog atau psikiater profesional."
    );
  });
});
