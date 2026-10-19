import { describe, expect, it, vi } from "vitest";
import { HttpError } from "../src/errors/httpError.js";

const findOne = vi.fn();
const execFile = vi.fn();
const env = vi.hoisted(() => ({ screeningDatasetDir: null as string | null, mediaStoragePath: "/media" }));

vi.mock("../src/config/env.js", () => ({ env }));
vi.mock("node:child_process", () => ({ execFile }));
vi.mock("../src/models/index.js", () => ({ Consent: {}, VideoSession: { findOne } }));
vi.mock("../src/services/auditService.js", () => ({ writeAudit: vi.fn() }));

const { getMyVideoMediaPath, getMyVideoSession, runScreening } = await import("../src/services/videoService.js");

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
    expect(execFile).not.toHaveBeenCalled();
  });

  it("returns the model output for a stored video", async () => {
    env.screeningDatasetDir = "/dataset";
    const update = vi.fn();
    findOne.mockResolvedValue({ id: 3, storageKey: "u/3.video", update });
    execFile.mockImplementation((_file, _args, _options, callback) => callback(null, { stdout: '{"results":[]}', stderr: "" }));
    await expect(runScreening("patient-a", "3")).resolves.toEqual({ results: [] });
    expect(execFile.mock.calls[0][1]).toEqual(expect.arrayContaining(["/media/u/3.video", "--include-transcript", "large-v3-turbo"]));
    expect(update).toHaveBeenCalledWith({ screeningReport: { results: [] } });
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
