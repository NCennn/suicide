import { env, InferenceSession, Tensor } from "onnxruntime-web/wasm";
import wasmModule from "onnxruntime-web/ort-wasm-simd-threaded.mjs?url";
import wasmBinary from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
import modelUrl from "./models/multimodal.onnx?url";
import type { ScreeningFeatures } from "./types";

env.wasm.numThreads = 1;
env.wasm.proxy = false;
env.wasm.wasmPaths = {
  mjs: new URL(wasmModule, self.location.href).href,
  wasm: new URL(wasmBinary, self.location.href).href
};

self.onmessage = async (event: MessageEvent<ScreeningFeatures>) => {
  let session: InferenceSession | undefined;
  try {
    session = await InferenceSession.create(modelUrl, { executionProviders: ["wasm"] });
    const values = event.data.inputs;
    const feeds: Record<string, Tensor> = {};
    for (const name of ["teks", "visual_mean"] as const) {
      feeds[name] = new Tensor("float32", Float32Array.from(values[name]), [1, values[name].length]);
      feeds[name + "_available"] = new Tensor("bool", Uint8Array.of(Number(values[(name + "_available") as "teks_available" | "visual_mean_available"])), [1, 1]);
    }
    const output = await session.run(feeds);
    self.postMessage({ probabilities: Array.from(output.probabilities.data as Float32Array) });
  } catch {
    self.postMessage({ error: "Klasifikasi browser tidak tersedia." });
  } finally {
    await session?.release();
  }
};
