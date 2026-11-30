import type { Request, Response } from "express";
import { ok } from "../utils/apiResponse.js";
import { validateForgotPasswordInput, validateLoginInput, validateRegisterInput, validateResetPasswordInput } from "../validators/authValidators.js";
import { getSafeUserById, login, loginWithGoogle, registerPatient, requestPasswordReset, resetPassword } from "../services/authService.js";
import { writeAudit } from "../services/auditService.js";
import { HttpError } from "../errors/httpError.js";

export async function register(req: Request, res: Response) {
  const result = await registerPatient(validateRegisterInput(req.body));
  res.status(201).json(ok(result));
}

export async function loginUser(req: Request, res: Response) {
  const result = await login(validateLoginInput(req.body));
  res.json(ok(result));
}

export async function googleLogin(req: Request, res: Response) {
  const credential = (req.body as { credential?: unknown } | undefined)?.credential;
  if (typeof credential !== "string" || !credential || credential.length > 4096) {
    throw new HttpError(400, "VALIDATION_ERROR", "credential is required");
  }
  const { created, ...result } = await loginWithGoogle(credential);
  res.status(created ? 201 : 200).json(ok(result));
}

export async function logout(req: Request, res: Response) {
  await writeAudit({ actorUserId: req.user?.id ?? null, action: "auth.logout", targetType: "user", targetId: req.user?.id ?? null });
  res.json(ok({ success: true }));
}

export async function me(req: Request, res: Response) {
  if (!req.user) {
    throw new HttpError(401, "UNAUTHENTICATED", "Authentication is required");
  }
  const user = await getSafeUserById(req.user.id);
  if (!user) {
    throw new HttpError(401, "UNAUTHENTICATED", "Authentication is required");
  }
  res.json(ok({ user }));
}

export async function forgotPassword(req: Request, res: Response) {
  const { email } = validateForgotPasswordInput(req.body);
  const result = await requestPasswordReset(email);
  res.json(ok(result));
}

export async function resetPasswordController(req: Request, res: Response) {
  const input = validateResetPasswordInput(req.body);
  const result = await resetPassword(input);
  res.json(ok(result));
}
