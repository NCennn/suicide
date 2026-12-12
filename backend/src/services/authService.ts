import { createHmac, randomBytes } from "node:crypto";
import argon2 from "argon2";
import jwt, { type SignOptions } from "jsonwebtoken";
import { UniqueConstraintError } from "sequelize";
import { sequelize, PatientProfile, User, type Role } from "../models/index.js";
import { isPatientRole } from "../models/roles.js";
import { env } from "../config/env.js";
import { HttpError } from "../errors/httpError.js";
import { writeAudit } from "./auditService.js";
import { verifyGoogleIdToken } from "./googleIdToken.js";
import { decryptPassword, encryptPassword } from "./passwordVault.js";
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

export async function registerPatient(
  input: RegisterInput,
  options?: { storeEncryptedPassword?: boolean }
): Promise<{ user: SafeUser; token: string }> {
  const storeEncryptedPassword = options?.storeEncryptedPassword !== false;
  try {
    const user = await sequelize.transaction(async (transaction) => {
      const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
      const created = await User.create(
        {
          email: input.email,
          passwordHash,
          passwordEncrypted: storeEncryptedPassword ? encryptPassword(input.password) : null,
          fullName: input.fullName,
          role: "adolescent"
        },
        { transaction }
      );
      await PatientProfile.create(
        { userId: created.id, parentWhatsapp: input.parentWhatsapp ?? null },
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
      passwordEncrypted: encryptPassword(input.password),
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
  if (isPatientRole(user.role) || user.role === "admin") {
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
    const result = await registerPatient(
      { email: identity.email, fullName: identity.fullName, password: randomBytes(32).toString("base64url") },
      { storeEncryptedPassword: false }
    );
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

export async function getUserPasswordForAdmin(adminId: string, userId: string): Promise<{ id: string; password: string | null }> {
  const user = await User.findByPk(userId, { attributes: ["id", "role", "passwordEncrypted"] });
  if (!user) {
    throw new HttpError(404, "USER_NOT_FOUND", "User not found");
  }
  if (user.role === "admin") {
    throw new HttpError(403, "FORBIDDEN", "Password akun admin tidak dapat dilihat dari menu ini");
  }
  const password = decryptPassword(user.passwordEncrypted);
  await writeAudit({ actorUserId: adminId, action: "admin.user.password_viewed", targetType: "user", targetId: user.id });
  return { id: String(user.id), password };
}

export async function adminUpdateUserPassword(
  adminId: string,
  userId: string,
  newPassword: string
): Promise<{ id: string; hasStoredPassword: boolean }> {
  const user = await User.findByPk(userId, { attributes: ["id", "role"] });
  if (!user) {
    throw new HttpError(404, "USER_NOT_FOUND", "User not found");
  }
  if (user.role === "admin") {
    throw new HttpError(403, "FORBIDDEN", "Password akun admin tidak dapat diubah dari menu ini");
  }
  const passwordHash = await argon2.hash(newPassword, { type: argon2.argon2id });
  const passwordEncrypted = encryptPassword(newPassword);
  await user.update({ passwordHash, passwordEncrypted, mustChangePassword: false });
  await writeAudit({ actorUserId: adminId, action: "admin.user.password_changed", targetType: "user", targetId: user.id });
  return { id: String(user.id), hasStoredPassword: true };
}
