import { describe, expect, it } from "vitest";
import { categorize, interpretScores, predictDepressionClass, readScoringConfig } from "../src/services/questionnaireInterpretation.js";

// Konfigurasi uji berlabel TEST; bukan ambang klinis.
const config = readScoringConfig({
  multiplier: 2,
  options: [
    { value: 0, label: "A" },
    { value: 3, label: "D" }
  ],
  subscales: [
    { key: "depression", label: "Depresi" },
    { key: "stress", label: "Stres" }
  ],
  categories: {
    depression: [
      { label: "TEST-rendah", min: 0, max: 9 },
      { label: "TEST-tinggi", min: 10, max: null }
    ]
  }
});

describe("questionnaire interpretation", () => {
  it("matches inclusive bands and open-ended upper bands", () => {
    const bands = config.categories.depression;
    expect(categorize(0, bands)).toBe("TEST-rendah");
    expect(categorize(9, bands)).toBe("TEST-rendah");
    expect(categorize(10, bands)).toBe("TEST-tinggi");
    expect(categorize(42, bands)).toBe("TEST-tinggi");
  });

  it("returns null category when no band is configured", () => {
    expect(categorize(5, undefined)).toBeNull();
  });

  it("labels subscales in configured order and computes the max score from item counts", () => {
    expect(interpretScores({ stress: 4, depression: 12 }, config, { depression: 7, stress: 7 })).toEqual([
      { key: "depression", label: "Depresi", score: 12, maxScore: 42, category: "TEST-tinggi" },
      { key: "stress", label: "Stres", score: 4, maxScore: 42, category: null }
    ]);
  });

  it("falls back to raw keys for legacy configs", () => {
    const legacy = readScoringConfig({ multiplier: 2, note: "OPEN QUESTION" });
    expect(interpretScores({ anxiety: 6 }, legacy)).toEqual([{ key: "anxiety", label: "anxiety", score: 6, maxScore: null, category: null }]);
  });
});

describe("predictDepressionClass", () => {
  const withCategory = (category: string | null) => [{ key: "depression", label: "Depresi", score: 0, maxScore: 42, category }];

  it("maps depression categories to the three classes and target roles", () => {
    expect(predictDepressionClass(withCategory("Normal"))).toEqual({ status: "tidak_depresi", label: "Tidak depresi", track: "lecturer_only" });
    expect(predictDepressionClass(withCategory("Ringan"))).toEqual({ status: "ringan", label: "Depresi ringan", track: "lecturer_only" });
    for (const category of ["Sedang", "Berat", "Sangat berat"]) {
      expect(predictDepressionClass(withCategory(category))).toEqual({ status: "sedang_berat", label: "Depresi sedang - berat", track: "lecturer_then_psychologist" });
    }
    expect(predictDepressionClass(withCategory("Tidak dikenal"))).toBeNull();
  });

  it("returns null without a depression category", () => {
    expect(predictDepressionClass(withCategory(null))).toBeNull();
    expect(predictDepressionClass([])).toBeNull();
    expect(predictDepressionClass(withCategory("TEST-rendah"))).toBeNull();
  });
});
