import type { NextFunction, Request, Response } from "express";
import { HttpError } from "../errors/httpError.js";
import type { Role } from "../models/index.js";

export function authorize(allowedRoles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      next(new HttpError(403, "FORBIDDEN", "You are not allowed to access this resource"));
      return;
    }
    next();
  };
}
