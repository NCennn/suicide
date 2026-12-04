import argon2 from "argon2";
import { UniqueConstraintError } from "sequelize";
import { HttpError } from "../errors/httpError.js";
import { PatientProfile, User, sequelize } from "../models/index.js";
import type { PasswordChangeInput, ProfileInput } from "../validators/profileValidators.js";
import { writeAudit } from "./auditService.js";

const patientFields = ["studentId", "university", "faculty", "studyProgram", "sex", "age", "activity", "phone", "parentWhatsapp"] as const;

function present(user: User, profile: PatientProfile | null) {
  return {
    user: { id: String(user.id), email: user.email, fullName: user.fullName, role: user.role, status: user.status, whatsapp: user.whatsapp ?? null },
    profile: profile
      ? {
          studentId: profile.studentId,
          university: profile.university ?? null,
          faculty: profile.faculty ?? null,
          studyProgram: profile.studyProgram ?? null,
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
  const profile = user.role === "patient" ? await PatientProfile.findOne({ where: { userId } }) : null;
  return present(user, profile);
}

export async function updateProfile(userId: string, input: ProfileInput) {
  const user = await requireActiveUser(userId);
  const touchesPatientFields = patientFields.some((field) => input[field] !== undefined);
  if (touchesPatientFields && user.role !== "patient") {
    throw new HttpError(403, "FORBIDDEN", "Only patients have a student profile");
  }
  if (input.whatsapp !== undefined && (user.role === "patient" || user.role === "admin" || user.role === "parent")) {
    throw new HttpError(403, "FORBIDDEN", "Only professionals receive WhatsApp notifications");
  }

  try {
    const profile = await sequelize.transaction(async (transaction) => {
      if (input.fullName !== undefined) await user.update({ fullName: input.fullName }, { transaction });
      if (input.whatsapp !== undefined) await user.update({ whatsapp: input.whatsapp }, { transaction });
      if (user.role !== "patient") return null;
      const [record] = await PatientProfile.findOrCreate({ where: { userId }, defaults: { userId, studentId: null }, transaction });
      const age = input.age === undefined ? record.age : input.age;
      const activity = input.activity === undefined ? record.activity : input.activity;
      if (!age || !activity?.trim()) {
        throw new HttpError(400, "VALIDATION_ERROR", "Umur dan aktivitas wajib diisi.");
      }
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
  } catch (error) {
    if (error instanceof UniqueConstraintError) throw new HttpError(409, "STUDENT_ID_ALREADY_USED", "Student ID is already registered");
    throw error;
  }
}

export async function changePassword(userId: string, input: PasswordChangeInput) {
  const user = await requireActiveUser(userId);
  if (!(await argon2.verify(user.passwordHash, input.currentPassword))) {
    throw new HttpError(400, "INVALID_CURRENT_PASSWORD", "Current password is incorrect");
  }
  await user.update({ passwordHash: await argon2.hash(input.newPassword, { type: argon2.argon2id }), mustChangePassword: false });
  await writeAudit({ actorUserId: userId, action: "auth.password.changed", targetType: "user", targetId: userId });
}

export async function markTutorialSeen(userId: string) {
  const user = await requireActiveUser(userId);
  await user.update({ tutorialSeen: true });
}
