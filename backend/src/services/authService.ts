import argon2 from "argon2";
import jwt, { type SignOptions } from "jsonwebtoken";
import { UniqueConstraintError } from "sequelize";
import { sequelize, PatientProfile, User, type Role } from "../models/index.js";
import { env } from "../config/env.js";
import { HttpError } from "../errors/httpError.js";
import { writeAudit } from "./auditService.js";
import type { LoginInput, RegisterInput } from "../validators/authValidators.js";

export type SafeUser = {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  status: string;
};

function toSafeUser(user: User): SafeUser {
  return {
    id: String(user.id),
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    status: user.status
  };
}

function signToken(user: User): string {
  const options: SignOptions = {
    subject: user.id,
    expiresIn: env.jwtExpiresIn as SignOptions["expiresIn"]
  };
  return jwt.sign({ role: user.role }, env.jwtSecret, { ...options, subject: String(user.id) });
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
      await PatientProfile.create({ userId: created.id, studentId: input.studentId ?? null }, { transaction });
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

export async function login(input: LoginInput): Promise<{ user: SafeUser; token: string }> {
  const user = await User.findOne({ where: { email: input.email } });
  if (!user || !(await argon2.verify(user.passwordHash, input.password))) {
    throw new HttpError(401, "INVALID_CREDENTIALS", "Email or password is incorrect");
  }
  if (user.status !== "active") {
    throw new HttpError(403, "ACCOUNT_INACTIVE", "Account is inactive");
  }

  await writeAudit({ actorUserId: user.id, action: "auth.login", targetType: "user", targetId: user.id });
  return { user: toSafeUser(user), token: signToken(user) };
}

export async function getSafeUserById(id: string): Promise<SafeUser | null> {
  const user = await User.findByPk(id);
  return user ? toSafeUser(user) : null;
}
