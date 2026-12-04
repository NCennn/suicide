import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import argon2 from "argon2";
import jwt, { type SignOptions } from "jsonwebtoken";
import { Op, UniqueConstraintError } from "sequelize";
import { sequelize, PasswordResetToken, PatientProfile, User, type Role } from "../models/index.js";
import { env } from "../config/env.js";
import { HttpError } from "../errors/httpError.js";
import { writeAudit } from "./auditService.js";
import { sendPasswordResetEmail } from "./emailService.js";
import { verifyGoogleIdToken } from "./googleIdToken.js";
import type { LoginInput, RegisterInput, StaffInput } from "../validators/authValidators.js";

export type SafeUser = {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  status: string;
  mustChangePassword: boolean;
  tutorialSeen: boolean;
};

export function toSafeUser(user: User): SafeUser {
  return {
    id: String(user.id),
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    status: user.status,
    mustChangePassword: user.mustChangePassword,
    tutorialSeen: user.tutorialSeen
  };
}

export function signToken(user: User): string {
  const options: SignOptions = {
    subject: user.id,
    expiresIn: env.jwtExpiresIn as SignOptions["expiresIn"]
  };
  const parentPhone = user.role === "parent"
    ? createHmac("sha256", env.jwtSecret).update(`parent-session:v1:${user.whatsapp}`).digest("hex")
    : undefined;
  return jwt.sign({ role: user.role, parentPhone }, env.jwtSecret, { ...options, subject: String(user.id) });
}

export async function registerPatient(input: RegisterInput): Promise<{ user: SafeUser; token: string }> {
  try {
    const user = await sequelize.transaction(async (transaction) => {
      const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
      const created = await User.create(
        {
          email: input.email,
          passwordHash,
          fullName: input.fullName,
          role: "patient"
        },
        { transaction }
      );
      await PatientProfile.create(
        { userId: created.id, studentId: input.studentId ?? null, parentWhatsapp: input.parentWhatsapp ?? null },
        { transaction }
      );
      return created;
    });

    await writeAudit({ actorUserId: user.id, action: "auth.register", targetType: "user", targetId: user.id });
    return { user: toSafeUser(user), token: signToken(user) };
  } catch (error) {
    if (error instanceof UniqueConstraintError) {
      throw new HttpError(409, "EMAIL_ALREADY_USED", "Email is already registered");
    }
    throw error;
  }
}

export async function createStaffAccount(adminId: string, input: StaffInput): Promise<SafeUser> {
  try {
    const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
    const user = await User.create({
      email: input.email,
      passwordHash,
      fullName: input.fullName,
      role: input.role,
      whatsapp: input.whatsapp ?? null,
      mustChangePassword: true
    });
    await writeAudit({ actorUserId: adminId, action: "admin.user.created", targetType: "user", targetId: user.id, metadata: { role: input.role } });
    return toSafeUser(user);
  } catch (error) {
    if (error instanceof UniqueConstraintError) {
      throw new HttpError(409, "EMAIL_ALREADY_USED", "Email is already registered");
    }
    throw error;
  }
}

export async function updateStaffWhatsapp(adminId: string, userId: string, whatsapp: string | null): Promise<{ id: string; whatsapp: string | null }> {
  const user = await User.findByPk(userId);
  if (!user) {
    throw new HttpError(404, "USER_NOT_FOUND", "User not found");
  }
  if (user.role === "patient" || user.role === "admin") {
    throw new HttpError(400, "INVALID_ROLE", "WhatsApp number can only be set for staff roles");
  }
  await user.update({ whatsapp });
  await writeAudit({ actorUserId: adminId, action: "admin.user.whatsapp_updated", targetType: "user", targetId: user.id });
  return { id: String(user.id), whatsapp: user.whatsapp ?? null };
}

export async function deleteUserAccount(adminId: string, userId: string): Promise<void> {
  if (String(adminId) === String(userId)) {
    throw new HttpError(400, "CANNOT_DELETE_SELF", "Cannot delete your own account");
  }
  const user = await User.findByPk(userId);
  if (!user) {
    throw new HttpError(404, "USER_NOT_FOUND", "User not found");
  }
  await writeAudit({ actorUserId: adminId, action: "admin.user.deleted", targetType: "user", targetId: user.id, metadata: { email: user.email, role: user.role } });
  await sequelize.transaction(async (transaction) => {
    await sequelize.query("SET FOREIGN_KEY_CHECKS = 0", { transaction });
    try {
      await user.destroy({ transaction });
    } finally {
      await sequelize.query("SET FOREIGN_KEY_CHECKS = 1", { transaction });
    }
  });
}

export async function login(input: LoginInput): Promise<{ user: SafeUser; token: string }> {
  const user = await User.findOne({ where: { email: input.email } });
  if (!user || user.role === "parent" || !(await argon2.verify(user.passwordHash, input.password))) {
    throw new HttpError(401, "INVALID_CREDENTIALS", "Email or password is incorrect");
  }
  if (user.status !== "active") {
    throw new HttpError(403, "ACCOUNT_INACTIVE", "Account is inactive");
  }

  await writeAudit({ actorUserId: user.id, action: "auth.login", targetType: "user", targetId: user.id });
  return { user: toSafeUser(user), token: signToken(user) };
}

/** Login/daftar dengan Google: email terverifikasi Google dicocokkan ke akun yang ada, atau dibuat akun pasien baru. */
export async function loginWithGoogle(credential: string): Promise<{ user: SafeUser; token: string; created: boolean }> {
  if (!env.googleClientId) throw new HttpError(404, "GOOGLE_LOGIN_DISABLED", "Google sign-in is not enabled");
  const identity = await verifyGoogleIdToken(credential, env.googleClientId);
  let user = await User.findOne({ where: { email: identity.email } });
  const created = !user;
  if (!user) {
    // Akun Google tidak punya password; hash dari rahasia acak membuat login password tidak mungkin sampai user menyetelnya.
    const result = await registerPatient({ email: identity.email, fullName: identity.fullName, password: randomBytes(32).toString("base64url") });
    user = await User.findByPk(result.user.id);
    if (!user) throw new HttpError(500, "REGISTRATION_FAILED", "Registration failed");
  }
  if (user.status !== "active") throw new HttpError(403, "ACCOUNT_INACTIVE", "Account is inactive");
  if (user.role === "parent") throw new HttpError(403, "PARENT_OTP_REQUIRED", "Orang tua harus masuk menggunakan OTP WhatsApp");

  await writeAudit({ actorUserId: user.id, action: "auth.login.google", targetType: "user", targetId: user.id });
  return { user: toSafeUser(user), token: signToken(user), created };
}

export async function getSafeUserById(id: string): Promise<SafeUser | null> {
  const user = await User.findByPk(id);
  return user ? toSafeUser(user) : null;
}

function hashResetCode(code: string): string {
  return createHash("sha256").update(code).digest("hex");
}

const resetTtlMs = 15 * 60 * 1000;
const maxResetAttempts = 5;

export async function requestPasswordReset(email: string): Promise<{ sent: boolean; message: string }> {
  const user = await User.findOne({ where: { email } });
  if (user && user.role !== "parent" && user.status === "active") {
    const code = String(randomInt(100000, 1000000));
    const expiresAt = new Date(Date.now() + resetTtlMs);
    await sequelize.transaction(async (transaction) => {
      await PasswordResetToken.update({ usedAt: new Date() }, { where: { userId: user.id, usedAt: null }, transaction });
      await PasswordResetToken.create({ userId: Number(user.id), codeHash: hashResetCode(code), expiresAt }, { transaction });
    });
    const baseUrl = env.corsOrigin.split(",")[0]?.trim() || "http://localhost:5173";
    const resetUrl = `${baseUrl}/reset-password?email=${encodeURIComponent(email)}&code=${encodeURIComponent(code)}`;
    await sendPasswordResetEmail({ to: user.email, fullName: user.fullName, code, resetUrl });
    await writeAudit({ actorUserId: user.id, action: "auth.password_reset.requested", targetType: "user", targetId: user.id });
  }
  return {
    sent: true,
    message: "Jika email terdaftar, kode verifikasi reset password telah dikirim ke email Anda."
  };
}

export async function resetPassword(input: { email: string; code: string; newPassword: string }): Promise<{ success: boolean }> {
  const user = await User.findOne({ where: { email: input.email } });
  if (!user || user.role === "parent" || user.status !== "active") {
    throw new HttpError(400, "INVALID_RESET_CODE", "Kode verifikasi tidak valid atau sudah kedaluwarsa");
  }
  const token = await PasswordResetToken.findOne({
    where: { userId: user.id, usedAt: null, expiresAt: { [Op.gt]: new Date() } },
    order: [["id", "DESC"]]
  });
  if (!token || token.attempts >= maxResetAttempts) {
    throw new HttpError(400, "INVALID_RESET_CODE", "Kode verifikasi tidak valid atau sudah kedaluwarsa");
  }
  const expected = Buffer.from(token.codeHash, "hex");
  const actual = Buffer.from(hashResetCode(input.code), "hex");
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    await token.update({ attempts: token.attempts + 1 });
    throw new HttpError(400, "INVALID_RESET_CODE", "Kode verifikasi tidak valid atau sudah kedaluwarsa");
  }

  const passwordHash = await argon2.hash(input.newPassword, { type: argon2.argon2id });
  await sequelize.transaction(async (transaction) => {
    await user.update({ passwordHash, mustChangePassword: false }, { transaction });
    await token.update({ usedAt: new Date() }, { transaction });
  });
  await writeAudit({ actorUserId: user.id, action: "auth.password_reset.completed", targetType: "user", targetId: user.id });
  return { success: true };
}
