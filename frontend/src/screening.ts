import { api } from "./api";
import metadata from "./models/multimodal.json";
import type { BrowserScreeningResult, ScreeningFeatures } from "./types";

export function runBrowserScreening(features: ScreeningFeatures): Promise<BrowserScreeningResult> {
  if (features.modelId !== metadata.modelId) return Promise.reject(new Error("Versi model browser berbeda."));
  for (const name of ["teks", "visual_mean"] as const) {
    if (
      !Array.isArray(features.inputs[name]) || features.inputs[name].length !== metadata.widths[name] ||
      !features.inputs[name].every((value) => Number.isFinite(value)) ||
      typeof features.inputs[(name + "_available") as "teks_available" | "visual_mean_available"] !== "boolean"
    ) return Promise.reject(new Error("Fitur model tidak sah."));
  }
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./screening.worker.ts", import.meta.url), { type: "module" });
    const finish = (error?: Error, probabilities?: number[]) => {
      clearTimeout(timer);
      worker.terminate();
      if (error) reject(error);
      else resolve({ modelId: features.modelId, probabilities: probabilities! });
    };
    const timer = setTimeout(() => finish(new Error("Klasifikasi browser melewati batas waktu.")), 120_000);
    worker.onerror = () => finish(new Error("Klasifikasi browser tidak tersedia."));
    worker.onmessage = (event: MessageEvent<{ probabilities?: number[]; error?: string }>) => {
      const probabilities = event.data.probabilities;
      if (
        event.data.error || !Array.isArray(probabilities) || probabilities.length !== 3 ||
        !probabilities.every((value) => Number.isFinite(value) && value >= 0 && value <= 1) ||
        Math.abs(probabilities.reduce((sum, value) => sum + value, 0) - 1) > 0.0001
      ) finish(new Error("Hasil model browser tidak sah."));
      else finish(undefined, probabilities);
    };
    worker.postMessage(features);
  });
}

export async function screenVideoWithOnnx(token: string, sessionId: string) {
  const prepared = await api.prepareVideoScreening(token, sessionId);
  if (prepared.screening) return { screening: prepared.screening };
  let result: BrowserScreeningResult | undefined;
  try {
    result = await runBrowserScreening(prepared.features);
  } catch {
    // Perangkat tanpa WASM/Worker tetap memakai model asli dan verifikasi di server.
  }
  return api.screenVideo(token, sessionId, result);
}
