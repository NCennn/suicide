import type { Request, Response } from "express";
import { User } from "../models/index.js";
import { ok } from "../utils/apiResponse.js";
import {
  adminUpdateUserPassword,
  createStaffAccount,
  deleteUserAccount,
  getUserPasswordForAdmin,
  updateStaffWhatsapp
} from "../services/authService.js";
import { listAllTestResults } from "../services/careService.js";
import { validateAdminPasswordInput, validateStaffInput } from "../validators/authValidators.js";
import { requireId } from "../validators/collaborationValidators.js";
import { parseWhatsappNumber } from "../validators/profileValidators.js";

export async function listUsers(_req: Request, res: Response) {
  const rows = await User.findAll({
    attributes: ["id", "email", "fullName", "role", "status", "whatsapp", "passwordEncrypted", "createdAt"],
    order: [["createdAt", "DESC"]],
    limit: 100
  });
  const users = rows.map((user) => ({
    id: String(user.id),
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    status: user.status,
    whatsapp: user.whatsapp ?? null,
    createdAt: user.createdAt,
    hasStoredPassword: user.role !== "admin" && Boolean(user.passwordEncrypted)
  }));
  res.json(ok({ users }));
}

export async function createUser(req: Request, res: Response) {
  res.status(201).json(ok({ user: await createStaffAccount(req.user!.id, validateStaffInput(req.body)) }));
}

export async function updateUserWhatsapp(req: Request, res: Response) {
  const userId = requireId(req.params.userId, "userId");
  const raw = req.body?.whatsapp;
  const whatsapp = typeof raw === "string" && raw.trim() !== "" ? parseWhatsappNumber(raw, "whatsapp") : null;
  res.json(ok({ user: await updateStaffWhatsapp(req.user!.id, userId, whatsapp) }));
}

export async function getUserPassword(req: Request, res: Response) {
  res.setHeader("Cache-Control", "no-store");
  const userId = requireId(req.params.userId, "userId");
  res.json(ok(await getUserPasswordForAdmin(req.user!.id, userId)));
}

export async function updateUserPassword(req: Request, res: Response) {
  const userId = requireId(req.params.userId, "userId");
  const { newPassword } = validateAdminPasswordInput(req.body);
  res.json(ok(await adminUpdateUserPassword(req.user!.id, userId, newPassword)));
}

export async function deleteUser(req: Request, res: Response) {
  await deleteUserAccount(req.user!.id, requireId(req.params.userId, "userId"));
  res.json(ok({ deleted: true }));
}

export async function listTestResults(req: Request, res: Response) {
  res.json(ok({ results: await listAllTestResults(req.user!.id) }));
}
