import { describe, expect, it } from "vitest";
import { detectKeywords, reportTemplate, reportTemplates } from "./videoReportTemplates";

describe("video report templates", () => {
  it("covers exactly the screening report classes", () => {
    // Harus sama dengan LABELS di screening/multimodal_runtime.py dan depressionStatuses di backend.
    expect(Object.keys(reportTemplates)).toEqual(["tidak_krisis", "krisis", "percobaan_bunuh_diri"]);
  });

  it("returns null for unknown predictions", () => {
    expect(reportTemplate("sedang_berat")).toBeNull();
    expect(reportTemplate(undefined)).toBeNull();
  });

  it("shows crisis contacts in both risk templates", () => {
    for (const key of ["krisis", "percobaan_bunuh_diri"]) {
      expect(reportTemplates[key].urgent).toBe(true);
      expect(reportTemplates[key].attention.join(" ")).toMatch(/112.*119 ekstensi 8/);
    }
    expect(reportTemplates.tidak_krisis.urgent).toBe(false);
  });
});

describe("detectKeywords", () => {
  it("counts whole words and phrases, case-insensitive", () => {
    expect(detectKeywords("Saya merasa TERTEKAN dan tertekan, putus  asa. Bebannya berat sekali.")).toEqual([
      { keyword: "tertekan", count: 2, crisis: false },
      { keyword: "putus asa", count: 1, crisis: false },
      { keyword: "berat", count: 1, crisis: false },
      { keyword: "beban", count: 1, crisis: false }
    ]);
  });

  it("counts common suffixes but not prefixes, and puts crisis phrases first", () => {
    expect(detectKeywords("pemberat sedihnya")).toEqual([{ keyword: "sedih", count: 1, crisis: false }]);
    expect(detectKeywords("capek, kadang ingin mati")[0]).toEqual({ keyword: "ingin mati", count: 1, crisis: true });
  });
});
