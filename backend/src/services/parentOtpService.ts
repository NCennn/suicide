import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { Op } from "sequelize";
import { env } from "../config/env.js";
import { HttpError } from "../errors/httpError.js";
import { ParentLoginOtp, User, sequelize } from "../models/index.js";
import { signToken, toSafeUser } from "./authService.js";
import { writeAudit } from "./auditService.js";

const ttlMs = 5 * 60 * 1000;
const cooldownMs = 60 * 1000;
const lockMs = 15 * 60 * 1000;
const maxAttempts = 5;
const requestResponse = {
  message: "Permintaan kode OTP telah diproses. Periksa WhatsApp Anda.",
  retryAfterSeconds: 60, expiresInSeconds: 300
};

// Nonce acak dan HMAC berkunci membuat kode tidak tersimpan dan tidak dapat ditebak dari dump database.
function otpCode(row: ParentLoginOtp): string {
  return String(createHmac("sha256", env.jwtSecret).update(`parent-login-otp:v1:${row.userId}:${row.phone}:${row.nonce}`).digest().readUInt32BE(0) % 1000000).padStart(6, "0");
}
function invalidCode() {
  return new HttpError(400, "INVALID_OTP", "Kode OTP tidak valid atau kedaluwarsa. Silakan minta kode baru.");
}
async function findParent(phone: string) {
  const users = await User.findAll({ where: { whatsapp: phone, role: "parent" }, limit: 2 });
  return users.length === 1 && users[0].status === "active" ? users[0] : null;
}
function unregisteredParent() {
  return new HttpError(400, "PARENT_PHONE_NOT_REGISTERED", "Nomor WhatsApp tidak terdaftar sebagai orang tua.");
}

export async function requestParentOtp(phone: string) {
  if (!env.whatsappWorkerToken) throw new HttpError(503, "WHATSAPP_UNAVAILABLE", "Login WhatsApp belum tersedia. Hubungi administrator.");
  const parent = await findParent(phone);
  if (!parent) throw unregisteredParent();
  await sequelize.transaction(async (transaction) => {
    const user = await User.findByPk(parent.id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!user || user.role !== "parent" || user.status !== "active" || user.whatsapp !== phone) throw unregisteredParent();
    const row = await ParentLoginOtp.findOne({ where: { userId: Number(user.id) }, transaction, lock: transaction.LOCK.UPDATE });
    const now = new Date();
    if (row && ((row.lockedUntil && row.lockedUntil > now) || now.getTime() - row.requestedAt.getTime() < cooldownMs)) return;
    const values = {
      userId: Number(user.id), phone, nonce: randomBytes(32).toString("hex"), requestedAt: now,
      expiresAt: new Date(now.getTime() + ttlMs), sentAt: null, deliveryAttempts: 0,
      // Kirim ulang tidak menghapus percobaan salah; buka kembali hanya setelah masa penguncian lewat.
      attempts: row?.lockedUntil ? 0 : row?.attempts ?? 0, lockedUntil: null
    };
    if (row) await row.update(values, { transaction });
    else await ParentLoginOtp.create(values, { transaction });
  });
  return requestResponse;
}

export async function verifyParentOtp(phone: string, code: string) {
  if (code.length !== 6 || !/^\d{6}$/.test(code)) throw invalidCode();
  const parent = await findParent(phone);
  if (!parent) throw invalidCode();
  const user = await sequelize.transaction(async (transaction) => {
    const current = await User.findByPk(parent.id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!current || current.role !== "parent" || current.status !== "active" || current.whatsapp !== phone) return null;
    const row = await ParentLoginOtp.findOne({ where: { userId: Number(current.id) }, transaction, lock: transaction.LOCK.UPDATE });
    const now = new Date();
    if (!row?.nonce || row.phone !== phone || row.expiresAt <= now || row.attempts >= maxAttempts || (row.lockedUntil && row.lockedUntil > now)) return null;
    if (!timingSafeEqual(Buffer.from(otpCode(row)), Buffer.from(code))) {
      const attempts = row.attempts + 1;
      await row.update({ attempts, ...(attempts >= maxAttempts ? { nonce: null, lockedUntil: new Date(now.getTime() + lockMs) } : {}) }, { transaction });
      return null;
    }
    await row.update({ nonce: null, attempts: 0, lockedUntil: null }, { transaction });
    await current.update({ mustChangePassword: false }, { transaction });
    return current;
  });
  // Kesalahan dilempar setelah commit agar hitungan percobaan salah tidak di-rollback.
  if (!user) throw invalidCode();
  await writeAudit({ actorUserId: user.id, action: "auth.login.parent_otp", targetType: "user", targetId: user.id });
  return { user: toSafeUser(user), token: signToken(user) };
}

export async function pendingParentOtps() {
  const rows = await ParentLoginOtp.findAll({
    where: { nonce: { [Op.ne]: null }, sentAt: null, expiresAt: { [Op.gt]: new Date() }, deliveryAttempts: { [Op.lt]: maxAttempts } },
    order: [["requestedAt", "ASC"]], limit: 10
  });
  const messages = [];
  for (const row of rows) {
    const user = await findParent(row.phone);
    if (!user || Number(user.id) !== row.userId) continue;
    messages.push({ id: row.id, generation: row.nonce, to: row.phone, expiresAt: row.expiresAt,
      body: `Kode OTP masuk Lenntera Anda: ${otpCode(row)}. Berlaku 5 menit sejak permintaan. Jangan bagikan kode ini kepada siapa pun.` });
  }
  return messages;
}

export async function recordParentOtpDelivery(id: number, generation: string, sent: boolean) {
  await sequelize.transaction(async (transaction) => {
    const row = await ParentLoginOtp.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!row || row.nonce !== generation || row.sentAt || row.expiresAt <= new Date()) return;
    await row.update(sent ? { sentAt: new Date() } : { deliveryAttempts: row.deliveryAttempts + 1 }, { transaction });
  });
}
