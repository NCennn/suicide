import jwt from "jsonwebtoken";
import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env.js";
import { HttpError } from "../errors/httpError.js";
import { User, type Role } from "../models/index.js";

// Selama password awal belum diganti hanya rute ini yang terbuka: cek sesi, logout, dan ganti password.
const passwordChangeRoutes = ["/api/v1/auth/me", "/api/v1/auth/logout", "/api/v1/profile/password"];

type JwtPayload = {
  sub: string;
  role: Role;
};

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        role: Role;
      };
    }
  }
}

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.header("authorization");
    const token = header?.startsWith("Bearer ") ? header.slice("Bearer ".length) : null;
    if (!token) {
      throw new HttpError(401, "UNAUTHENTICATED", "Authentication is required");
    }

    const payload = jwt.verify(token, env.jwtSecret) as JwtPayload;
    const user = await User.findByPk(payload.sub, { attributes: ["id", "role", "status", "mustChangePassword"] });
    if (!user || user.status !== "active") {
      throw new HttpError(401, "UNAUTHENTICATED", "Authentication is required");
    }
    if (user.mustChangePassword && !passwordChangeRoutes.includes(req.baseUrl + req.path)) {
      throw new HttpError(403, "PASSWORD_CHANGE_REQUIRED", "Password must be changed before using the platform");
    }

    req.user = { id: user.id, role: user.role };
    next();
  } catch (error) {
    next(error instanceof HttpError ? error : new HttpError(401, "UNAUTHENTICATED", "Authentication is required"));
  }
}
