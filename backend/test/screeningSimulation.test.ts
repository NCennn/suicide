import { describe, expect, it } from "vitest";
import { isSimulatedScreening, simulateScreening } from "../src/services/screeningSimulation.js";
import type { DepressionStatus } from "../src/models/consultationFlow.js";

function questionnaire(score: number) {
  let remaining = score;
  const answers = Array.from({ length: 9 }, () => { const value = Math.min(3, remaining); remaining -= value; return value; });
  return { version: "phq9-id-v1", answers, totalScore: score, submittedAt: "2026-12-04T00:00:00Z" };
}
const raw = { results: [{ model: "original", prediction: "krisis", probabilities: { krisis: 0.8 } }] };
describe("explicit nonclinical screening simulation", () => {
  it.each([0, 14, 15, 20, 21, 27])("applies the exact boundaries at score %s for every model class", (score) => {
    for (const model of ["tidak_krisis", "krisis", "percobaan_bunuh_diri"] as DepressionStatus[]) {
      const result = simulateScreening(raw, questionnaire(score), model);
      const prediction = score > 20 && model === "percobaan_bunuh_diri" ? "percobaan_bunuh_diri" : score >= 15 ? "krisis" : "tidak_krisis";
      expect(result.results[0].prediction).toBe(prediction);
      expect(result.results[0]).not.toHaveProperty("probabilities");
      expect(result).not.toHaveProperty("confidence");
      expect(result.originalModelReport).toBe(raw);
      expect(result.simulation).toMatchObject({ phq9Score: score, modelPrediction: model, prediction });
      expect(isSimulatedScreening(result)).toBe(true);
      expect(result.disclaimer).toContain("SIMULASI");
    }
    expect(raw.results[0].prediction).toBe("krisis");
  });
  it("refuses missing, malformed, or inconsistent questionnaire data", () => {
    expect(() => simulateScreening(raw, null, "krisis")).toThrow();
    expect(() => simulateScreening(raw, { ...questionnaire(3), answers: [3] }, "krisis")).toThrow();
    expect(() => simulateScreening(raw, { ...questionnaire(3), totalScore: 25 }, "krisis")).toThrow();
    expect(() => simulateScreening(raw, { ...questionnaire(3), answers: Array(9).fill(-1) }, "krisis")).toThrow();
    expect(isSimulatedScreening(raw)).toBe(false);
  });
});
