import { describe, expect, it } from "vitest";
import { detectKeywords, reportTemplate, reportTemplates } from "./videoReportTemplates";

describe("video report templates", () => {
  it("covers exactly the multiclass model labels", () => {
    // Harus sama dengan bundle["labels"] di kalbu-dataset/models/kalbu_multiclass.joblib.
    expect(Object.keys(reportTemplates)).toEqual(["tidak_depresi", "ringan", "sedang_berat", "wajib_penanganan"]);
  });

  it("returns null for unknown predictions", () => {
    expect(reportTemplate("perlu_perhatian")).toBeNull();
    expect(reportTemplate(undefined)).toBeNull();
  });

  it("shows crisis contacts only in the urgent template", () => {
    expect(reportTemplates.wajib_penanganan.urgent).toBe(true);
    expect(reportTemplates.wajib_penanganan.attention.join(" ")).toContain("119");
    expect(Object.values(reportTemplates).filter((t) => t.urgent)).toHaveLength(1);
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
