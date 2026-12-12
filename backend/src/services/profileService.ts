import argon2 from "argon2";
import { HttpError } from "../errors/httpError.js";
import { PatientProfile, User, sequelize } from "../models/index.js";
import { isPatientRole } from "../models/roles.js";
import type { PasswordChangeInput, ProfileInput } from "../validators/profileValidators.js";
import { writeAudit } from "./auditService.js";
import { encryptPassword } from "./passwordVault.js";

const patientFields = ["sex", "age", "activity", "phone", "parentWhatsapp"] as const;

function present(user: User, profile: PatientProfile | null) {
  return {
    user: { id: String(user.id), email: user.email, fullName: user.fullName, role: user.role, status: user.status, whatsapp: user.whatsapp ?? null },
    profile: profile
      ? {
          sex: profile.sex ?? null,
          age: profile.age ?? null,
          activity: profile.activity ?? null,
          phone: profile.phone ?? null,
          parentWhatsapp: profile.parentWhatsapp ?? null
        }
      : null
  };
}

async function requireActiveUser(userId: string) {
  const user = await User.findByPk(userId);
  if (!user || user.status !== "active") throw new HttpError(401, "UNAUTHENTICATED", "Authentication is required");
  return user;
}

export async function getProfile(userId: string) {
  const user = await requireActiveUser(userId);
  const profile = isPatientRole(user.role) ? await PatientProfile.findOne({ where: { userId } }) : null;
  return present(user, profile);
}

export async function updateProfile(userId: string, input: ProfileInput) {
  const user = await requireActiveUser(userId);
  const touchesPatientFields = patientFields.some((field) => input[field] !== undefined);
  if (touchesPatientFields && !isPatientRole(user.role)) {
    throw new HttpError(403, "FORBIDDEN", "Only patients have a student profile");
  }
  if (input.whatsapp !== undefined && (isPatientRole(user.role) || user.role === "admin" || user.role === "parent")) {
    throw new HttpError(403, "FORBIDDEN", "Only professionals receive WhatsApp notifications");
  }

  const profile = await sequelize.transaction(async (transaction) => {
    if (input.fullName !== undefined) await user.update({ fullName: input.fullName }, { transaction });
    if (input.whatsapp !== undefined) await user.update({ whatsapp: input.whatsapp }, { transaction });
    if (!isPatientRole(user.role)) return null;
    const [record] = await PatientProfile.findOrCreate({ where: { userId }, defaults: { userId }, transaction });
    const changes: Partial<Pick<PatientProfile, (typeof patientFields)[number]>> = {};
    for (const field of patientFields) {
      if (input[field] !== undefined) Object.assign(changes, { [field]: input[field] });
    }
    if (Object.keys(changes).length) await record.update(changes, { transaction });
    return record;
  });
  // Audit hanya mencatat nama kolom yang berubah, bukan nilainya.
  await writeAudit({ actorUserId: userId, action: "profile.updated", targetType: "user", targetId: userId, metadata: { fields: Object.keys(input) } });
  return present(user, profile);
}

export async function changePassword(userId: string, input: PasswordChangeInput) {
  const user = await requireActiveUser(userId);
  if (!(await argon2.verify(user.passwordHash, input.currentPassword))) {
    throw new HttpError(400, "INVALID_CURRENT_PASSWORD", "Current password is incorrect");
  }
  await user.update({
    passwordHash: await argon2.hash(input.newPassword, { type: argon2.argon2id }),
    passwordEncrypted: user.role === "admin" ? null : encryptPassword(input.newPassword),
    mustChangePassword: false
  });
  await writeAudit({ actorUserId: userId, action: "auth.password.changed", targetType: "user", targetId: userId });
}

export async function markTutorialSeen(userId: string) {
  const user = await requireActiveUser(userId);
  await user.update({ tutorialSeen: true });
}
