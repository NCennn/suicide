import { describe, expect, it, vi } from "vitest";

vi.mock("@mediapipe/tasks-vision", () => ({ FaceLandmarker: {} }));

const { classifyExpression } = await import("./expression");
const shapes = (scores: Record<string, number>) =>
  Object.entries(scores).map(([categoryName, score], index) => ({ categoryName, score, index, displayName: "" }));

describe("classifyExpression", () => {
  it("picks the strongest expression", () => {
    expect(classifyExpression(shapes({ mouthSmileLeft: 0.8, mouthSmileRight: 0.7 }))).toBe("Senang");
    expect(classifyExpression(shapes({ mouthFrownLeft: 0.5, mouthFrownRight: 0.5, browInnerUp: 0.6 }))).toBe("Sedih");
    expect(classifyExpression(shapes({ browDownLeft: 0.7, browDownRight: 0.7, noseSneerLeft: 0.3, noseSneerRight: 0.3 }))).toBe("Marah");
    expect(classifyExpression(shapes({ browDownLeft: 0.6, browDownRight: 0.6, mouthPressLeft: 0.5, mouthPressRight: 0.5 }))).toBe("Marah");
  });

  it("falls back to neutral for weak signals", () => {
    expect(classifyExpression(shapes({ mouthSmileLeft: 0.1, browDownLeft: 0.2 }))).toBe("Netral");
    expect(classifyExpression([])).toBe("Netral");
  });
});
