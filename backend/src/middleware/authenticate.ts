import jwt from "jsonwebtoken";
import { createHmac } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env.js";
import { HttpError } from "../errors/httpError.js";
import { User, type Role } from "../models/index.js";

// Selama password awal belum diganti hanya rute ini yang terbuka: cek sesi, logout, dan ganti password.
const passwordChangeRoutes = ["/api/v1/auth/me", "/api/v1/auth/logout", "/api/v1/profile/password"];

type JwtPayload = {
  sub: string;
  role: Role;
  parentPhone?: string;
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
    const user = await User.findByPk(payload.sub, { attributes: ["id", "role", "status", "mustChangePassword", "whatsapp"] });
    if (!user || user.status !== "active") {
      throw new HttpError(401, "UNAUTHENTICATED", "Authentication is required");
    }
    // Mengganti nomor login membatalkan sesi orang tua lama, termasuk sesi password sebelum OTP diterapkan.
    if (user.role === "parent" && (!user.whatsapp || payload.parentPhone !== createHmac("sha256", env.jwtSecret).update(`parent-session:v1:${user.whatsapp}`).digest("hex"))) {
      throw new HttpError(401, "UNAUTHENTICATED", "Silakan masuk kembali menggunakan OTP WhatsApp");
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
