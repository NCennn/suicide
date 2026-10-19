import { FaceLandmarker, type Category } from "@mediapipe/tasks-vision";
import wasmLoaderPath from "@mediapipe/tasks-vision/vision_wasm_internal.js?url";
import wasmBinaryPath from "@mediapipe/tasks-vision/vision_wasm_internal.wasm?url";

export type Expression = "Senang" | "Sedih" | "Marah" | "Netral";

// shortcut: ambang & kombinasi blendshape dipilih manual (belum dikalibrasi ke label), cukup untuk overlay eksperimen.
const NEUTRAL_BELOW = 0.3;
const SMOOTHING = 0.3;
const INTERVAL_MS = 200;

export function classifyExpression(blendshapes: Category[]): Expression {
  const s = Object.fromEntries(blendshapes.map((c) => [c.categoryName, c.score]));
  const mean = (...names: string[]) => names.reduce((sum, n) => sum + (s[n] ?? 0), 0) / names.length;
  const scores: [Expression, number][] = [
    ["Senang", mean("mouthSmileLeft", "mouthSmileRight")],
    ["Sedih", mean("mouthFrownLeft", "mouthFrownRight", "browInnerUp")],
    // Alis turun + hidung mengernyit (marah) atau bibir ditekan (kesal); key tetap "Marah" agar data lama valid.
    ["Marah", Math.max(mean("browDownLeft", "browDownRight", "noseSneerLeft", "noseSneerRight"), mean("browDownLeft", "browDownRight", "mouthPressLeft", "mouthPressRight"))]
  ];
  const [label, score] = scores.reduce((best, x) => (x[1] > best[1] ? x : best));
  return score < NEUTRAL_BELOW ? "Netral" : label;
}

/** Deteksi di perangkat (frame tidak dikirim ke mana pun). Mengembalikan fungsi untuk berhenti. */
export async function startExpressionDetector(video: HTMLVideoElement, onExpression: (e: Expression | null) => void) {
  const landmarker = await FaceLandmarker.createFromOptions(
    { wasmLoaderPath, wasmBinaryPath },
    { baseOptions: { modelAssetPath: "/models/face_landmarker.task" }, runningMode: "VIDEO", numFaces: 1, outputFaceBlendshapes: true }
  );
  // Rata-rata bergerak per blendshape agar label tidak berkedip tiap frame.
  let smoothed: Category[] = [];
  const timer = setInterval(() => {
    if (video.readyState < 2) return;
    const face = landmarker.detectForVideo(video, performance.now()).faceBlendshapes[0]?.categories;
    if (!face) return onExpression(null);
    smoothed = face.map((c, i) => ({ ...c, score: smoothed[i] ? smoothed[i].score + SMOOTHING * (c.score - smoothed[i].score) : c.score }));
    onExpression(classifyExpression(smoothed));
  }, INTERVAL_MS);
  return () => {
    clearInterval(timer);
    landmarker.close();
  };
}
