import { FaceLandmarker, type Category } from "@mediapipe/tasks-vision";
import wasmLoaderPath from "@mediapipe/tasks-vision/vision_wasm_internal.js?url";
import wasmBinaryPath from "@mediapipe/tasks-vision/vision_wasm_internal.wasm?url";

export type Expression = "Senang" | "Sedih" | "Marah" | "Netral";

// Tiap isyarat dibagi ambangnya sendiri (≈ persentil 99 isyarat itu saat bicara biasa: 480 rb frame dari 361 video dataset,
// smoothing sama dengan di bawah). Skala blendshape berbeda jauh: alis turun jarang > 0,09, sedangkan alis dalam naik
// rata-rata 0,3; ambang tunggal 0,3 dulu membuat Marah tidak pernah muncul.
// shortcut: ambang dari sebaran bicara biasa, bukan dari label ekspresi; kalibrasi ulang bila ada rekaman berlabel ekspresi.
const THRESHOLD = { smile: 0.3, browDown: 0.08, frown: 0.06, innerBrowRise: 0.3 };
const SMOOTHING = 0.3;
const INTERVAL_MS = 200;

const lookup = (blendshapes: Category[]) => {
  const s = Object.fromEntries(blendshapes.map((c) => [c.categoryName, c.score]));
  return (...names: string[]) => names.reduce((sum, n) => sum + (s[n] ?? 0), 0) / names.length;
};

// Alis bagian dalam naik tanpa alis luar: ciri sedih (terkejut menaikkan keduanya).
export function innerBrow(blendshapes: Category[]) {
  const mean = lookup(blendshapes);
  return mean("browInnerUp") - mean("browOuterUpLeft", "browOuterUpRight");
}

/** restingInnerBrow: innerBrow saat wajah orang ini santai; posisi alis istirahat sangat berbeda antarorang. */
export function classifyExpression(blendshapes: Category[], restingInnerBrow = 0): Expression {
  const mean = lookup(blendshapes);
  const scores: [Expression, number][] = [
    ["Senang", mean("mouthSmileLeft", "mouthSmileRight") / THRESHOLD.smile],
    ["Sedih", Math.max(mean("mouthFrownLeft", "mouthFrownRight") / THRESHOLD.frown, (innerBrow(blendshapes) - restingInnerBrow) / THRESHOLD.innerBrowRise)],
    // Alis turun/mengernyit saja: hidung mengernyit tidak pernah aktif di data nyata, bibir ditekan sering muncul saat bicara.
    // Key tetap "Marah" (tampil "Marah/Kesal") agar data lama valid.
    ["Marah", mean("browDownLeft", "browDownRight") / THRESHOLD.browDown]
  ];
  const [label, score] = scores.reduce((best, x) => (x[1] > best[1] ? x : best));
  return score < 1 ? "Netral" : label;
}

/** Deteksi di perangkat (frame tidak dikirim ke mana pun). Mengembalikan fungsi untuk berhenti. */
export async function startExpressionDetector(video: HTMLVideoElement, onExpression: (e: Expression | null) => void) {
  const landmarker = await FaceLandmarker.createFromOptions(
    { wasmLoaderPath, wasmBinaryPath },
    { baseOptions: { modelAssetPath: "/models/face_landmarker.task" }, runningMode: "VIDEO", numFaces: 1, outputFaceBlendshapes: true }
  );
  // Rata-rata bergerak per blendshape agar label tidak berkedip tiap frame.
  let smoothed: Category[] = [];
  // Posisi alis istirahat: cepat turun mengikuti wajah, naik sangat lambat (~100 detik) agar ekspresi yang ditahan tidak dianggap santai.
  let restingInnerBrow: number | null = null;
  const timer = setInterval(() => {
    if (video.readyState < 2) return;
    const face = landmarker.detectForVideo(video, performance.now()).faceBlendshapes[0]?.categories;
    if (!face) return onExpression(null);
    smoothed = face.map((c, i) => ({ ...c, score: smoothed[i] ? smoothed[i].score + SMOOTHING * (c.score - smoothed[i].score) : c.score }));
    const inner = innerBrow(smoothed);
    restingInnerBrow = restingInnerBrow === null ? inner : restingInnerBrow + (inner < restingInnerBrow ? 0.3 : 0.002) * (inner - restingInnerBrow);
    onExpression(classifyExpression(smoothed, restingInnerBrow));
  }, INTERVAL_MS);
  return () => {
    clearInterval(timer);
    landmarker.close();
  };
}
