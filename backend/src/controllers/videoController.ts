import type { Request, Response } from "express";
import { HttpError } from "../errors/httpError.js";
import { ok } from "../utils/apiResponse.js";
import { validateBrowserScreeningResult, validatePhq9Input, validateRecordedVideoInput } from "../validators/videoValidators.js";
import { listDepressionStatusChanges } from "../services/consultationFlowService.js";
import { getMyVideoMediaPath, getMyVideoSession, grantVideoConsent, listMyVideoSessions, listVideoReportsForPatient, prepareScreening, recordVideoSession, runScreening, startVideoSession, storeVideoChunk, storeVideoMedia, submitVideoPhq9 } from "../services/videoService.js";

function requirePatient(req: Request) {
  if (!req.user) {
    throw new HttpError(401, "UNAUTHENTICATED", "Authentication is required");
  }
  if (req.user.role !== "patient") {
    throw new HttpError(403, "FORBIDDEN", "Only patients can record video");
  }
  return req.user;
}

export async function consentVideo(req: Request, res: Response) {
  const user = requirePatient(req);
  res.status(201).json(ok({ consent: await grantVideoConsent(user.id) }));
}

export async function createVideoSession(req: Request, res: Response) {
  const user = requirePatient(req);
  res.status(201).json(ok({ session: await startVideoSession(user.id) }));
}

export async function recordVideo(req: Request, res: Response) {
  const user = requirePatient(req);
  const input = validateRecordedVideoInput(req.body);
  res.json(ok({ session: await recordVideoSession(user.id, req.params.sessionId, input) }));
}

export async function uploadVideoMedia(req: Request, res: Response) {
  const user = requirePatient(req);
  const contentLength = req.header("content-length") ? Number(req.header("content-length")) : undefined;
  if (contentLength !== undefined && (!Number.isSafeInteger(contentLength) || contentLength < 1)) {
    throw new HttpError(400, "INVALID_VIDEO_MEDIA", "Content length is invalid");
  }
  const session = await storeVideoMedia(user.id, req.params.sessionId, req.header("content-type") ?? "", req, contentLength);
  res.status(201).json(ok({ session: { id: session.id, status: session.status, byteSize: session.byteSize } }));
}

export async function uploadVideoChunk(req: Request, res: Response) {
  const user = requirePatient(req);
  const contentLength = req.header("content-length") ? Number(req.header("content-length")) : undefined;
  if (contentLength !== undefined && (!Number.isSafeInteger(contentLength) || contentLength < 1)) {
    throw new HttpError(400, "INVALID_VIDEO_MEDIA", "Content length is invalid");
  }
  await storeVideoChunk(user.id, req.params.sessionId, req.header("content-type") ?? "", req, contentLength);
  res.json(ok({}));
}

export async function myVideoSessions(req: Request, res: Response) {
  const user = requirePatient(req);
  res.json(ok({ sessions: await listMyVideoSessions(user.id) }));
}

export async function submitVideoPhq9Controller(req: Request, res: Response) {
  const user = requirePatient(req);
  const input = validatePhq9Input(req.body);
  res.set("Cache-Control", "no-store");
  res.json(ok({ phq9: await submitVideoPhq9(user.id, req.params.sessionId, input) }));
}

// Riwayat tes pasien sendiri: satu laporan per rekaman yang sudah diskrining, beserta perubahan statusnya.
export async function myVideoReports(req: Request, res: Response) {
  const user = requirePatient(req);
  const [videos, statusChanges] = await Promise.all([listVideoReportsForPatient(user.id), listDepressionStatusChanges(user.id)]);
  res.json(ok({ videos, statusChanges }));
}

export async function screenVideo(req: Request, res: Response) {
  const user = requirePatient(req);
  res.json(ok({ screening: await runScreening(user.id, req.params.sessionId, validateBrowserScreeningResult(req.body)) }));
}

export async function prepareVideoScreening(req: Request, res: Response) {
  const user = requirePatient(req);
  res.set("Cache-Control", "no-store");
  res.json(ok(await prepareScreening(user.id, req.params.sessionId)));
}

export async function myVideoSession(req: Request, res: Response) {
  const user = requirePatient(req);
  res.json(ok({ session: await getMyVideoSession(user.id, req.params.sessionId) }));
}

export async function myVideoMedia(req: Request, res: Response) {
  const user = requirePatient(req);
  const { file, mimeType } = await getMyVideoMediaPath(user.id, req.params.sessionId);
  res.type(mimeType).sendFile(file);
}
