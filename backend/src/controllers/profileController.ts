import type { Request, Response } from "express";
import { HttpError } from "../errors/httpError.js";
import { ok } from "../utils/apiResponse.js";
import { validatePasswordChange, validateProfileInput } from "../validators/profileValidators.js";
import { changePassword, getProfile, markTutorialSeen, updateProfile } from "../services/profileService.js";

function requireUser(req: Request) {
  if (!req.user) throw new HttpError(401, "UNAUTHENTICATED", "Authentication is required");
  return req.user;
}

export async function getProfileController(req: Request, res: Response) {
  res.json(ok(await getProfile(requireUser(req).id)));
}

export async function updateProfileController(req: Request, res: Response) {
  res.json(ok(await updateProfile(requireUser(req).id, validateProfileInput(req.body))));
}

export async function changePasswordController(req: Request, res: Response) {
  await changePassword(requireUser(req).id, validatePasswordChange(req.body));
  res.json(ok({ success: true }));
}

export async function markTutorialSeenController(req: Request, res: Response) {
  await markTutorialSeen(requireUser(req).id);
  res.json(ok({ success: true }));
}
