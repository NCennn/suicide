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
    // Nilai khas saat bicara biasa (di bawah ambang dari dataset).
    expect(classifyExpression(shapes({ mouthSmileLeft: 0.1, browDownLeft: 0.03, browDownRight: 0.02, mouthFrownLeft: 0.02, mouthPressLeft: 0.4, mouthShrugLower: 0.15 }))).toBe("Netral");
    expect(classifyExpression([])).toBe("Netral");
  });

  it("detects furrowed brows relative to the person's resting brows", () => {
    const furrowed = shapes({ browDownLeft: 0.12, browDownRight: 0.1 });
    expect(classifyExpression(furrowed)).toBe("Marah");
    // Alis orang ini memang rendah saat santai.
    expect(classifyExpression(furrowed, 0, 0.1)).toBe("Netral");
  });

  it("detects a sad pout as Sedih even when mouthFrown stays near zero", () => {
    expect(classifyExpression(shapes({ mouthShrugLower: 0.6, mouthFrownLeft: 0.01, mouthFrownRight: 0.01 }))).toBe("Sedih");
  });

  it("detects sad brows relative to the person's resting brows, not surprise", () => {
    const sadBrows = shapes({ browInnerUp: 0.7, browOuterUpLeft: 0.3, browOuterUpRight: 0.3 });
    expect(classifyExpression(sadBrows, 0)).toBe("Sedih");
    // Alis orang ini memang selalu begitu saat santai.
    expect(classifyExpression(sadBrows, 0.35)).toBe("Netral");
    expect(classifyExpression(shapes({ browInnerUp: 0.8, browOuterUpLeft: 0.8, browOuterUpRight: 0.8 }), 0)).toBe("Netral");
  });
});
