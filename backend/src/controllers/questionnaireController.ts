import type { Request, Response } from "express";
import { HttpError } from "../errors/httpError.js";
import { ok } from "../utils/apiResponse.js";
import { validateSubmitAnswers } from "../validators/questionnaireValidators.js";
import {
  getActiveQuestionnaire,
  getMyQuestionnaireReport,
  grantQuestionnaireConsent,
  listMyQuestionnaireReports,
  listMyQuestionnaireSessions,
  startQuestionnaireSession,
  submitQuestionnaireSession
} from "../services/questionnaireService.js";

function requireUser(req: Request) {
  if (!req.user) {
    throw new HttpError(401, "UNAUTHENTICATED", "Authentication is required");
  }
  return req.user;
}

export async function activeQuestionnaire(_req: Request, res: Response) {
  const version = await getActiveQuestionnaire();
  res.json(
    ok({
      questionnaire: version,
      openQuestions: version
        ? []
        : ["OPEN QUESTION: versi/redaksi DASS-21 aktif, mapping subskala, kategori, dan test vector klinis belum disahkan."]
    })
  );
}

export async function consentQuestionnaire(req: Request, res: Response) {
  const user = requireUser(req);
  const consent = await grantQuestionnaireConsent(user.id);
  res.status(201).json(ok({ consent }));
}

export async function createSession(req: Request, res: Response) {
  const user = requireUser(req);
  if (user.role !== "patient") {
    throw new HttpError(403, "FORBIDDEN", "Only patients can start questionnaires");
  }
  const session = await startQuestionnaireSession(user.id);
  res.status(201).json(ok({ session }));
}

export async function submitSession(req: Request, res: Response) {
  const user = requireUser(req);
  const input = validateSubmitAnswers(req.body);
  const report = await submitQuestionnaireSession(user.id, req.params.sessionId, input.answers);
  res.status(201).json(ok({ report }));
}

export async function myReports(req: Request, res: Response) {
  const user = requireUser(req);
  res.json(ok({ reports: await listMyQuestionnaireReports(user.id) }));
}

export async function myReportDetail(req: Request, res: Response) {
  const user = requireUser(req);
  res.json(ok({ report: await getMyQuestionnaireReport(user.id, req.params.reportId) }));
}

export async function mySessions(req: Request, res: Response) {
  const user = requireUser(req);
  res.json(ok({ sessions: await listMyQuestionnaireSessions(user.id) }));
}
