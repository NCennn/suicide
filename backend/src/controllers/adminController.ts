import type { Request, Response } from "express";
import { User } from "../models/index.js";
import { ok } from "../utils/apiResponse.js";
import { createStaffAccount } from "../services/authService.js";
import { validateStaffInput } from "../validators/authValidators.js";

export async function listUsers(_req: Request, res: Response) {
  const users = await User.findAll({
    attributes: ["id", "email", "fullName", "role", "status", "createdAt"],
    order: [["createdAt", "DESC"]],
    limit: 100
  });
  res.json(ok({ users }));
}

export async function createUser(req: Request, res: Response) {
  res.status(201).json(ok({ user: await createStaffAccount(req.user!.id, validateStaffInput(req.body)) }));
}
