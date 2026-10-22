import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { describe, expect, it, vi } from "vitest";
import { HttpError } from "../src/errors/httpError.js";

const findOne = vi.fn();
const sent: Record<string, unknown>[] = [];
let workerMode: "ok" | "garbage" | "crash" = "ok";
let workerReport: object = { results: [] };
// Worker palsu: membalas tiap pesan baris-JSON seperti scripts/screening_worker.py.
const spawn = vi.fn((..._args: unknown[]) => {
  const child = Object.assign(new EventEmitter(), {
    stdout: new PassThrough(),
    stderr: new PassThrough(),
    stdin: Object.assign(new EventEmitter(), { write: vi.fn() }),
    kill: vi.fn()
  });
  child.stdin.write.mockImplementation((line: string) => {
    const message = JSON.parse(line) as Record<string, unknown>;
    sent.push(message);
    if (workerMode === "crash") {
      child.stdin.emit("error", new Error("write EPIPE"));
      child.emit("exit", 1);
      return;
    }
    if (workerMode === "garbage") child.stdout.write("bukan json\n");
    child.stdout.write(`${JSON.stringify({ id: message.id, ...(message.final ? { report: workerReport } : { ok: true }) })}\n`);
  });
  return child;
});
const env = vi.hoisted(() => ({ screeningDatasetDir: null as string | null, mediaStoragePath: "/media" }));

vi.mock("../src/config/env.js", () => ({ env }));
vi.mock("node:child_process", () => ({ spawn }));
const flowCount = vi.fn(async () => 0);
const createFlow = vi.fn(async () => ({ id: 9 }));
const assignLecturerForFlow = vi.fn();
const transaction = {};
vi.mock("../src/models/index.js", () => ({
  Consent: {},
  ConsultationFlow: { count: flowCount, findOne: vi.fn() },
  VideoSession: { findOne },
  sequelize: { transaction: (callback: (t: object) => unknown) => callback(transaction) }
}));
vi.mock("../src/services/auditService.js", () => ({ writeAudit: vi.fn() }));
vi.mock("../src/services/consultationFlowService.js", () => ({ assignLecturerForFlow, createFlow, listFlowsBySource: vi.fn(), presentConsultation: vi.fn() }));

const { getMyVideoMediaPath, getMyVideoSession, predictVideoClass, runScreening, storeVideoChunk } = await import("../src/services/videoService.js");

describe("video screening trial", () => {
  it("is disabled unless SCREENING_DATASET_DIR is set", async () => {
    env.screeningDatasetDir = null;
    await expect(runScreening("patient-a", "1")).rejects.toMatchObject(new HttpError(404, "SCREENING_DISABLED", "Screening is disabled"));
    expect(findOne).not.toHaveBeenCalled();
  });

  it("only screens the patient's own stored video", async () => {
    env.screeningDatasetDir = "/dataset";
    findOne.mockResolvedValue(null);
    await expect(runScreening("patient-a", "2")).rejects.toMatchObject({ status: 404 });
    expect(findOne).toHaveBeenCalledWith({ where: { id: "2", userId: "patient-a" } });
    expect(spawn).not.toHaveBeenCalled();
  });

  it("returns the model output for a stored video", async () => {
    env.screeningDatasetDir = "/dataset";
    const update = vi.fn();
    findOne.mockResolvedValue({ id: 3, storageKey: "u/3.video", update });
    await expect(runScreening("patient-a", "3")).resolves.toEqual({ results: [] });
    expect(spawn.mock.calls[0][1]).toEqual(expect.arrayContaining(["scripts/screening_worker.py", "large-v3-turbo"]));
    expect(sent.at(-1)).toMatchObject({ session: 3, path: "/media/u/3.video", final: true });
    expect(update).toHaveBeenCalledWith({ screeningReport: { results: [] } }, { transaction });
  });

  it("accepts numeric ids from MySQL bigint columns", async () => {
    env.screeningDatasetDir = "/dataset";
    const update = vi.fn();
    findOne.mockResolvedValue({ id: 20, storageKey: "42/20.video", update });
    await expect(runScreening(42 as unknown as string, "20")).resolves.toEqual({ results: [] });
    expect(update).toHaveBeenCalledWith({ screeningReport: { results: [] } }, { transaction });
  });

  it("survives a non-JSON line from the worker", async () => {
    env.screeningDatasetDir = "/dataset";
    workerMode = "garbage";
    findOne.mockResolvedValue({ id: 6, storageKey: "u/6.video", update: vi.fn() });
    await expect(runScreening("patient-a", "6")).resolves.toEqual({ results: [] });
    workerMode = "ok";
  });

  it("fails the request instead of crashing when the worker dies", async () => {
    env.screeningDatasetDir = "/dataset";
    workerMode = "crash";
    const update = vi.fn();
    findOne.mockResolvedValue({ id: 7, storageKey: "u/7.video", update });
    await expect(runScreening("patient-a", "7")).rejects.toMatchObject({ status: 502 });
    expect(update).not.toHaveBeenCalled();
    workerMode = "ok";
    findOne.mockResolvedValue({ id: 8, storageKey: "u/8.video", update });
    await expect(runScreening("patient-a", "8")).resolves.toEqual({ results: [] });
  });
});

const result = (model: string, prediction: string) => ({ model, prediction, probabilities: {} });

describe("video consultation flow", () => {
  it("maps the main result like the patient report and skips wajib_penanganan", () => {
    const report = (prediction: string) => ({ results: [result("binary/lr", "perlu_perhatian"), result("demo/hierarki lr", prediction)] });
    expect(predictVideoClass(report("ringan"))).toEqual({ label: "Depresi ringan", track: "lecturer_only" });
    expect(predictVideoClass(report("sedang_berat"))?.track).toBe("lecturer_then_psychologist");
    expect(predictVideoClass(report("wajib_penanganan"))).toBeNull();
    expect(predictVideoClass({ results: [result("binary/lr", "x"), result("multiclass/lr", "tidak_depresi")] })?.track).toBe("lecturer_only");
    expect(predictVideoClass({ results: [] })).toBeNull();
  });

  it("creates one flow per recording and assigns a lecturer after the report is saved", async () => {
    env.screeningDatasetDir = "/dataset";
    workerReport = { results: [result("demo/hierarki lr", "sedang_berat")] };
    createFlow.mockClear();
    assignLecturerForFlow.mockClear();
    findOne.mockResolvedValue({ id: 11, storageKey: "u/11.video", update: vi.fn() });
    await runScreening("1", "11");
    expect(createFlow).toHaveBeenCalledWith({ videoSessionId: 11 }, 1, "lecturer_then_psychologist", transaction);
    expect(assignLecturerForFlow).toHaveBeenCalledWith({ id: 9 }, "Depresi sedang - berat");

    // Coba ulang: alur sudah ada.
    flowCount.mockResolvedValueOnce(1);
    await runScreening("1", "11");
    expect(createFlow).toHaveBeenCalledTimes(1);
    expect(assignLecturerForFlow).toHaveBeenCalledTimes(1);
  });

  it("keeps the report when auto-assignment fails and makes no flow for wajib_penanganan", async () => {
    env.screeningDatasetDir = "/dataset";
    workerReport = { results: [result("demo/hierarki lr", "ringan")] };
    assignLecturerForFlow.mockRejectedValueOnce(new Error("no lecturer"));
    findOne.mockResolvedValue({ id: 12, storageKey: "u/12.video", update: vi.fn() });
    await expect(runScreening("1", "12")).resolves.toEqual(workerReport);

    createFlow.mockClear();
    assignLecturerForFlow.mockClear();
    workerReport = { results: [result("demo/hierarki lr", "wajib_penanganan")] };
    await expect(runScreening("1", "12")).resolves.toEqual(workerReport);
    expect(createFlow).not.toHaveBeenCalled();
    expect(assignLecturerForFlow).not.toHaveBeenCalled();
    workerReport = { results: [] };
  });
});

describe("live chunk upload", () => {
  it("is disabled without screening and only accepts the patient's own recording session", async () => {
    env.screeningDatasetDir = null;
    await expect(storeVideoChunk("patient-a", "5", "video/webm", new PassThrough(), 10)).rejects.toMatchObject({ status: 404 });
    env.screeningDatasetDir = "/dataset";
    findOne.mockResolvedValue(null);
    await expect(storeVideoChunk("patient-b", "5", "video/webm", new PassThrough(), 10)).rejects.toMatchObject({ status: 404 });
    expect(findOne).toHaveBeenLastCalledWith({ where: { id: "5", userId: "patient-b", status: "recording" } });
  });
});

describe("video report access", () => {
  it("hides the storage key and reads only the patient's own recorded session", async () => {
    findOne.mockResolvedValue({ id: 4, userId: "patient-a", consentPolicyVersion: "v", storageKey: "u/4.video", transcript: "t" });
    const session = await getMyVideoSession("patient-a", "4");
    expect(session).toMatchObject({ id: 4, transcript: "t", hasMedia: true });
    expect(session).not.toHaveProperty("storageKey");
    expect(session).not.toHaveProperty("userId");
    expect(findOne).toHaveBeenLastCalledWith({ where: { id: "4", userId: "patient-a", status: "recorded" } });
  });

  it("returns 404 for media of another patient's session", async () => {
    findOne.mockResolvedValue(null);
    await expect(getMyVideoMediaPath("patient-b", "4")).rejects.toMatchObject({ status: 404 });
  });
});
