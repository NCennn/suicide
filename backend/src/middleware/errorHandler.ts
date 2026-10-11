import type { NextFunction, Request, Response } from "express";
import { HttpError } from "../errors/httpError.js";
import { fail } from "../utils/apiResponse.js";

export function notFound(_req: Request, _res: Response, next: NextFunction) {
  next(new HttpError(404, "NOT_FOUND", "Resource not found"));
}

export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (error instanceof HttpError) {
    res.status(error.status).json(fail(error.code, error.message));
    return;
  }

  console.error("Unhandled server error");
  res.status(500).json(fail("INTERNAL_ERROR", "Something went wrong"));
}
