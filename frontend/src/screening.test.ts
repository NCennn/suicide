import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "./api";
import metadata from "./models/multimodal.json";
import { runBrowserScreening, screenVideoWithOnnx } from "./screening";
import type { ScreeningFeatures } from "./types";

vi.mock("./api", () => ({ api: { prepareVideoScreening: vi.fn(), screenVideo: vi.fn() } }));

class FakeWorker {
  static last: FakeWorker;
  onmessage?: (event: { data: unknown }) => void;
  onerror?: () => void;
  terminate = vi.fn();
  postMessage = vi.fn();
  constructor() { FakeWorker.last = this; }
}
const features = (): ScreeningFeatures => ({
  modelId: metadata.modelId,
  inputs: { teks: new Array(metadata.widths.teks).fill(0), visual_mean: new Array(metadata.widths.visual_mean).fill(0),
    teks_available: false, visual_mean_available: true }
});
const report = { results: [], disclaimer: "Bukan diagnosis" };

beforeEach(() => {
  vi.stubGlobal("Worker", FakeWorker);
  vi.clearAllMocks();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("ONNX browser screening", () => {
  it("sends features to a worker and releases it after inference", async () => {
    const input = features();
    const result = runBrowserScreening(input);
    expect(FakeWorker.last.postMessage).toHaveBeenCalledWith(input);
    FakeWorker.last.onmessage?.({ data: { probabilities: [0.2, 0.7, 0.1] } });
    await expect(result).resolves.toEqual({ modelId: metadata.modelId, probabilities: [0.2, 0.7, 0.1] });
    expect(FakeWorker.last.terminate).toHaveBeenCalledOnce();
  });

  it("rejects stale models, wrong dimensions and non-finite features", async () => {
    await expect(runBrowserScreening({ ...features(), modelId: "stale" })).rejects.toThrow();
    const input = features();
    input.inputs.teks = [];
    await expect(runBrowserScreening(input)).rejects.toThrow();
    input.inputs.teks = new Array(metadata.widths.teks).fill(NaN);
    await expect(runBrowserScreening(input)).rejects.toThrow();
  });

  it("rejects corrupt outputs and releases a timed-out worker", async () => {
    let result = runBrowserScreening(features());
    FakeWorker.last.onmessage?.({ data: { probabilities: [NaN, 0.9, 0.1] } });
    await expect(result).rejects.toThrow();
    expect(FakeWorker.last.terminate).toHaveBeenCalledOnce();
    vi.useFakeTimers();
    result = runBrowserScreening(features());
    const assertion = expect(result).rejects.toThrow("batas waktu");
    await vi.advanceTimersByTimeAsync(120_000);
    await assertion;
    expect(FakeWorker.last.terminate).toHaveBeenCalledOnce();
  });

  it("submits ONNX probabilities to server verification", async () => {
    vi.mocked(api.prepareVideoScreening).mockResolvedValue({ features: features() });
    vi.mocked(api.screenVideo).mockResolvedValue({ screening: report });
    const result = screenVideoWithOnnx("token", "3");
    await vi.waitFor(() => expect(FakeWorker.last.postMessage).toHaveBeenCalled());
    FakeWorker.last.onmessage?.({ data: { probabilities: [0.2, 0.7, 0.1] } });
    await expect(result).resolves.toEqual({ screening: report });
    expect(api.screenVideo).toHaveBeenCalledWith("token", "3", { modelId: metadata.modelId, probabilities: [0.2, 0.7, 0.1] });
  });

  it("falls back to the original server model when Worker is unavailable", async () => {
    vi.stubGlobal("Worker", undefined);
    vi.mocked(api.prepareVideoScreening).mockResolvedValue({ features: features() });
    vi.mocked(api.screenVideo).mockResolvedValue({ screening: report });
    await expect(screenVideoWithOnnx("token", "4")).resolves.toEqual({ screening: report });
    expect(api.screenVideo).toHaveBeenCalledWith("token", "4", undefined);
  });

  it("returns saved reports directly and propagates feature authorization errors", async () => {
    vi.mocked(api.prepareVideoScreening).mockResolvedValueOnce({ screening: report });
    await expect(screenVideoWithOnnx("token", "5")).resolves.toEqual({ screening: report });
    expect(api.screenVideo).not.toHaveBeenCalled();
    vi.mocked(api.prepareVideoScreening).mockRejectedValueOnce(new Error("Forbidden"));
    await expect(screenVideoWithOnnx("token", "6")).rejects.toThrow("Forbidden");
    expect(api.screenVideo).not.toHaveBeenCalled();
  });
});
