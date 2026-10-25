import type { Request, Response } from "express";
import { HttpError } from "../errors/httpError.js";
import { ok } from "../utils/apiResponse.js";
import { validateConsultationNote, validateDepressionStatusInput, validateFollowUpInput } from "../validators/careValidators.js";
import { requireId } from "../validators/collaborationValidators.js";
import { createFollowUp, getPatientRecord, getPatientReport, getPatientVideoMedia, getPatientVideoReport, listMyPatients, updateFollowUp } from "../services/careService.js";
import {
  completeConsultation,
  recommendExternalPsychologist,
  recommendPsychiatrist,
  recommendPsychologist,
  updateDepressionStatus
} from "../services/consultationFlowService.js";

function requireUser(req: Request) {
  if (!req.user) throw new HttpError(401, "UNAUTHENTICATED", "Authentication is required");
  return req.user;
}

export async function listMyPatientsController(req: Request, res: Response) {
  res.json(ok({ patients: await listMyPatients(requireUser(req)) }));
}

export async function patientRecordController(req: Request, res: Response) {
  res.json(ok(await getPatientRecord(requireUser(req), requireId(req.params.patientId, "patientId"))));
}

export async function patientReportController(req: Request, res: Response) {
  const report = await getPatientReport(requireUser(req), requireId(req.params.patientId, "patientId"), requireId(req.params.reportId, "reportId"));
  res.json(ok({ report }));
}

export async function patientVideoReportController(req: Request, res: Response) {
  const session = await getPatientVideoReport(requireUser(req), requireId(req.params.patientId, "patientId"), requireId(req.params.sessionId, "sessionId"));
  res.json(ok({ session }));
}

export async function patientVideoMediaController(req: Request, res: Response) {
  const { file, mimeType } = await getPatientVideoMedia(requireUser(req), requireId(req.params.sessionId, "sessionId"));
  res.type(mimeType).sendFile(file);
}

export async function createFollowUpController(req: Request, res: Response) {
  const followUp = await createFollowUp(requireUser(req), requireId(req.params.reportId, "reportId"), validateFollowUpInput(req.body));
  res.status(201).json(ok({ followUp }));
}

export async function updateFollowUpController(req: Request, res: Response) {
  const followUp = await updateFollowUp(requireUser(req), requireId(req.params.followUpId, "followUpId"), validateFollowUpInput(req.body));
  res.json(ok({ followUp }));
}

export async function recommendPsychologistController(req: Request, res: Response) {
  res.json(ok({ consultation: await recommendPsychologist(requireUser(req), requireId(req.params.flowId, "flowId"), validateConsultationNote(req.body)) }));
}

export async function recommendExternalPsychologistController(req: Request, res: Response) {
  res.json(ok({ consultation: await recommendExternalPsychologist(requireUser(req), requireId(req.params.flowId, "flowId"), validateConsultationNote(req.body)) }));
}

export async function recommendPsychiatristController(req: Request, res: Response) {
  res.json(ok({ consultation: await recommendPsychiatrist(requireUser(req), requireId(req.params.flowId, "flowId"), validateConsultationNote(req.body)) }));
}

export async function completeConsultationController(req: Request, res: Response) {
  res.json(ok({ consultation: await completeConsultation(requireUser(req), requireId(req.params.flowId, "flowId"), validateConsultationNote(req.body)) }));
}

export async function updateDepressionStatusController(req: Request, res: Response) {
  const { status, note } = validateDepressionStatusInput(req.body);
  const consultation = await updateDepressionStatus(requireUser(req), requireId(req.params.flowId, "flowId"), status, note);
  res.json(ok({ consultation }));
}
