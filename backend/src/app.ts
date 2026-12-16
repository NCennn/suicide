import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { env } from "./config/env.js";
import { apiRoutes } from "./routes/index.js";
import { errorHandler, notFound } from "./middleware/errorHandler.js";
import { fail, ok } from "./utils/apiResponse.js";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  // Di belakang proxy privat (loopback/Docker/LAN): hindari semua klien terbaca sebagai 1 IP proxy.
  app.set("trust proxy", "loopback, linklocal, uniquelocal");
  app.use(helmet());
  app.use(cors({ origin: env.corsOrigin, credentials: false }));
  app.use(express.json({ limit: "1mb" }));

  const rateLimitMessage = fail("RATE_LIMITED", "Terlalu banyak percobaan. Silakan coba lagi beberapa menit lagi.");

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: rateLimitMessage
  });

  app.get("/health", (_req, res) => res.json(ok({ status: "ok" })));
  app.use("/api/v1/auth/parent", authLimiter);
  app.use("/api/v1/auth/login", authLimiter);
  app.use("/api/v1/auth/register", authLimiter);
  app.use("/api/v1/auth/google", authLimiter);
  app.use("/api/v1/profile/password", authLimiter);
  // OTP polling tiap 2 detik (~450/15 menit), ditambah acknowledgement; notifikasi tetap memakai batas lama.
  app.use("/api/v1/whatsapp-outbox/parent-otp", rateLimit({ windowMs: 15 * 60 * 1000, limit: 1200, standardHeaders: true, legacyHeaders: false, message: rateLimitMessage }));
  app.use("/api/v1/whatsapp-outbox", rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false, message: rateLimitMessage, skip: (req) => req.path.startsWith("/parent-otp/") }));
  app.use("/api/v1", apiRoutes);
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
