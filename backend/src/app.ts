import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { env } from "./config/env.js";
import { apiRoutes } from "./routes/index.js";
import { errorHandler, notFound } from "./middleware/errorHandler.js";
import { ok } from "./utils/apiResponse.js";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  // Di belakang Nginx (VPS): tanpa ini rate limit melihat semua klien sebagai 127.0.0.1.
  app.set("trust proxy", 1);
  app.use(helmet());
  app.use(cors({ origin: env.corsOrigin, credentials: false }));
  app.use(express.json({ limit: "1mb" }));

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false
  });

  app.get("/health", (_req, res) => res.json(ok({ status: "ok" })));
  app.use("/api/v1/auth/parent", authLimiter);
  app.use("/api/v1/auth/login", authLimiter);
  app.use("/api/v1/auth/register", authLimiter);
  app.use("/api/v1/auth/google", authLimiter);
  app.use("/api/v1/profile/password", authLimiter);
  // Worker polling tiap ~30 detik; batas ini tetap mencegah brute force token worker.
  app.use("/api/v1/whatsapp-outbox", rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false }));
  app.use("/api/v1", apiRoutes);
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
