import { HttpError } from "../errors/httpError.js";
import type { Phq9Result } from "../models/videoSession.js";
import type { DepressionStatus } from "../models/consultationFlow.js";

// Aturan simulasi pengguna, belum tervalidasi untuk penilaian klinis.
export function simulateScreening(report: object, phq9: Phq9Result | null | undefined, modelPrediction: DepressionStatus) {
  if (!phq9 || phq9.answers.length !== 9 || !phq9.answers.every((answer) => Number.isInteger(answer) && answer >= 0 && answer <= 3)) {
    throw new HttpError(409, "PHQ9_REQUIRED", "Simulasi memerlukan sembilan jawaban PHQ-9 yang valid.");
  }
  const score = phq9.answers.reduce((sum, answer) => sum + answer, 0);
  if (score !== phq9.totalScore) throw new HttpError(409, "PHQ9_SCORE_MISMATCH", "Skor kuesioner tidak sesuai dengan jawaban.");
  const prediction: DepressionStatus = score > 20 && modelPrediction === "percobaan_bunuh_diri"
    ? "percobaan_bunuh_diri" : score >= 15 ? "krisis" : "tidak_krisis";
  const preserved = { ...report } as Record<string, unknown>;
  for (const key of ["results", "decision", "confidence", "threshold"]) delete preserved[key];
  return {
    ...preserved,
    originalModelReport: report,
    results: [{ model: "Simulasi", prediction, model_test_scores: null }],
    disclaimer: "SIMULASI — bukan hasil klinis. Kategori percobaan tidak membuktikan kejadian percobaan bunuh diri.",
    simulation: { ruleVersion: "phq9-model-simulation-v1", phq9Score: score, modelPrediction, prediction }
  };
}

export function isSimulatedScreening(report: object) {
  return (report as { simulation?: { ruleVersion?: string } }).simulation?.ruleVersion === "phq9-model-simulation-v1";
}
