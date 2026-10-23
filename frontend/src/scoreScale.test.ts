import { describe, expect, it } from "vitest";
import { reportBands, scoreScale } from "./scoreScale";
import type { CategoryBand, QuestionnaireVersion } from "./types";

// Pita subskala depresi DASS-21 (skor × 2, maks 42).
const depression: CategoryBand[] = [
  { label: "Normal", min: 0, max: 9 },
  { label: "Ringan", min: 10, max: 13 },
  { label: "Sedang", min: 14, max: 20 },
  { label: "Berat", min: 21, max: 27 },
  { label: "Sangat berat", min: 28, max: null }
];
const result = (score: number) => ({ key: "depression", label: "Depresi", score, maxScore: 42, category: null });

// Pita tempat penanda skor jatuh.
function bandAt(score: number) {
  const { position, segments } = scoreScale(result(score), depression);
  return segments.find((segment) => position > segment.left && position < segment.left + segment.width)?.band.label;
}

describe("scoreScale", () => {
  it("places the marker inside the band of the score, including band edges", () => {
    expect(bandAt(0)).toBe("Normal");
    expect(bandAt(9)).toBe("Normal");
    expect(bandAt(10)).toBe("Ringan");
    expect(bandAt(21)).toBe("Berat");
    expect(bandAt(27)).toBe("Berat");
    expect(bandAt(28)).toBe("Sangat berat");
    expect(bandAt(42)).toBe("Sangat berat");
  });

  it("covers the whole scale without gaps", () => {
    const { segments } = scoreScale(result(0), depression);
    expect(segments[0].left).toBe(0);
    expect(segments.reduce((sum, segment) => sum + segment.width, 0)).toBeCloseTo(100);
  });

  it("keeps out-of-range scores on the scale", () => {
    expect(scoreScale(result(50), depression).position).toBeLessThan(100);
  });
});

describe("reportBands", () => {
  const active = { scoringVersion: "v2", scoringConfig: { categories: { depression } } } as unknown as QuestionnaireVersion;

  it("uses the active categories only for reports scored with the same version", () => {
    expect(reportBands(active, "v2")).toEqual({ depression });
    expect(reportBands(active, "v1")).toBeNull();
    expect(reportBands(null, "v2")).toBeNull();
  });
});
