import "dotenv/config";

export type AppEnv = {
  nodeEnv: string;
  port: number;
  databaseUrl: string;
  databaseSsl: boolean;
  mediaStoragePath: string;
  mediaMaxUploadBytes: number;
  jwtSecret: string;
  jwtExpiresIn: string;
  passwordVaultKey: string | null;
  corsOrigin: string;
  googleClientId: string | null;
  whatsappWorkerToken: string | null;
  screeningDir: string | null;
  screeningModelDir: string | null;
  screeningSimulation: boolean;
  smtpHost: string | null;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string | null;
  smtpPass: string | null;
  smtpFrom: string | null;
};

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is required`);
  }
  return value;
}

export function parsePort(value: string | undefined): number {
  const port = Number(value ?? 4000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535");
  }
  return port;
}

function parseBoolean(value: string | undefined): boolean {
  return value === "true";
}

function parsePositiveInteger(value: string | undefined, fallback: number): number {
  const parsed = Number(value ?? fallback);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) throw new Error("MEDIA_MAX_UPLOAD_BYTES must be a positive integer");
  return parsed;
}

export const env: AppEnv = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  port: parsePort(process.env.PORT),
  databaseUrl: requireEnv("DATABASE_URL"),
  databaseSsl: parseBoolean(process.env.DATABASE_SSL),
  mediaStoragePath: process.env.MEDIA_STORAGE_PATH ?? "../private-media",
  mediaMaxUploadBytes: parsePositiveInteger(process.env.MEDIA_MAX_UPLOAD_BYTES, 100 * 1024 * 1024),
  jwtSecret: requireEnv("JWT_SECRET"),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "1h",
  passwordVaultKey: process.env.PASSWORD_VAULT_KEY || null,
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
  // Kosong = login Google nonaktif.
  googleClientId: process.env.GOOGLE_CLIENT_ID || null,
  // Token bersama untuk worker WhatsApp; kosong = endpoint antrean WhatsApp nonaktif.
  whatsappWorkerToken: process.env.WHATSAPP_WORKER_TOKEN || null,
  // Folder worker (screening/, berisi .venv) dan model riset (model.joblib + modul asli + assets/).
  // Skrining menentukan status hasil tes, jadi tanpa ini tes tidak bisa diselesaikan.
  screeningDir: process.env.SCREENING_DIR || null,
  screeningModelDir: process.env.SCREENING_MODEL_DIR || null,
  screeningSimulation: parseBoolean(process.env.SCREENING_SIMULATION),
  smtpHost: process.env.SMTP_HOST || (process.env.SMTP_USER ? "smtp.gmail.com" : null),
  smtpPort: Number(process.env.SMTP_PORT ?? 465),
  smtpSecure: process.env.SMTP_SECURE ? parseBoolean(process.env.SMTP_SECURE) : Number(process.env.SMTP_PORT ?? 465) === 465,
  smtpUser: process.env.SMTP_USER || null,
  smtpPass: process.env.SMTP_PASS || null,
  smtpFrom: process.env.SMTP_FROM || process.env.SMTP_USER || null
};

if (env.screeningSimulation && !["development", "test"].includes(env.nodeEnv)) {
  throw new Error("SCREENING_SIMULATION is only allowed in development/test");
}

if (env.jwtSecret.length < 32) {
  throw new Error("JWT_SECRET must be at least 32 characters");
}

if (env.passwordVaultKey !== null && env.passwordVaultKey.length < 32) {
  throw new Error("PASSWORD_VAULT_KEY must be at least 32 characters");
}

if (env.whatsappWorkerToken !== null && env.whatsappWorkerToken.length < 32) {
  throw new Error("WHATSAPP_WORKER_TOKEN must be at least 32 characters");
}
