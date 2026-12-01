import type { Request, Response } from "express";
import { User } from "../models/index.js";
import { ok } from "../utils/apiResponse.js";
import { createStaffAccount, deleteUserAccount, updateStaffWhatsapp } from "../services/authService.js";
import { createCampusLeader, deleteCampusLeader, listCampusLeaders } from "../services/campusLeaderService.js";
import { validateStaffInput } from "../validators/authValidators.js";
import { validateCampusLeaderInput } from "../validators/campusLeaderValidators.js";
import { requireId } from "../validators/collaborationValidators.js";
import { parseWhatsappNumber } from "../validators/profileValidators.js";

export async function listUsers(_req: Request, res: Response) {
  const users = await User.findAll({
    attributes: ["id", "email", "fullName", "role", "status", "whatsapp", "createdAt"],
    order: [["createdAt", "DESC"]],
    limit: 100
  });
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

export async function deleteUser(req: Request, res: Response) {
  await deleteUserAccount(req.user!.id, requireId(req.params.userId, "userId"));
  res.json(ok({ deleted: true }));
}

export async function listCampusLeadersController(_req: Request, res: Response) {
  res.json(ok({ contacts: await listCampusLeaders() }));
}

export async function createCampusLeaderController(req: Request, res: Response) {
  res.status(201).json(ok({ contact: await createCampusLeader(req.user!.id, validateCampusLeaderInput(req.body)) }));
}

export async function deleteCampusLeaderController(req: Request, res: Response) {
  await deleteCampusLeader(req.user!.id, requireId(req.params.contactId, "contactId"));
  res.json(ok({ deleted: true }));
}
