import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { Op } from "sequelize";
import { env } from "../config/env.js";
import { HttpError } from "../errors/httpError.js";
import { ParentLoginOtp, User, sequelize } from "../models/index.js";
import { signToken, toSafeUser } from "./authService.js";
import { writeAudit } from "./auditService.js";

const key = () => createHash("sha256").update(`parent-otp:${env.jwtSecret}`).digest();
const hash = (challengeId: string, code: string) => createHmac("sha256", key()).update(`${challengeId}:${code}`).digest("hex");
function encrypt(code: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const encrypted = Buffer.concat([cipher.update(code, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64");
}
function decrypt(value: string) {
  const data = Buffer.from(value, "base64");
  const cipher = createDecipheriv("aes-256-gcm", key(), data.subarray(0, 12));
  cipher.setAuthTag(data.subarray(12, 28));
  return Buffer.concat([cipher.update(data.subarray(28)), cipher.final()]).toString("utf8");
}

export async function requestParentOtp(phone: string) {
  if (!env.whatsappWorkerToken) throw new HttpError(503, "OTP_UNAVAILABLE", "Login WhatsApp belum tersedia. Hubungi admin.");
  // Respons dan challenge acak tetap sama untuk nomor tidak terdaftar atau ambigu.
  const challengeId = randomUUID();
  await sequelize.transaction(async (transaction) => {
    const users = await User.findAll({ where: { whatsapp: phone, role: "parent", status: "active" }, limit: 2, transaction, lock: transaction.LOCK.UPDATE });
    if (users.length !== 1) return;
    const user = users[0];
    const previous = await ParentLoginOtp.findOne({ where: { userId: user.id }, transaction, lock: transaction.LOCK.UPDATE });
    const now = new Date();
    if (previous && now.getTime() - previous.requestedAt.getTime() < 60000) return;
    const code = String(randomInt(0, 1000000)).padStart(6, "0");
    const values = { userId: user.id, challengeId, phone, codeHash: hash(challengeId, code), codeCipher: encrypt(code), requestedAt: now, expiresAt: new Date(now.getTime() + 5 * 60000), attempts: 0, deliveryAttempts: 0, consumed: false };
    if (previous) await previous.update(values, { transaction });
    else await ParentLoginOtp.create(values, { transaction });
  });
  return { challengeId, message: "Jika nomor terdaftar sebagai akun orang tua aktif, kode akan dikirim melalui WhatsApp. Tunggu 60 detik sebelum meminta kode baru." };
}

export async function verifyParentOtp(challengeId: string, code: string) {
  const user = await sequelize.transaction(async (transaction) => {
    // Lock akun dulu agar urutan lock konsisten dengan permintaan kirim ulang.
    const candidate = await ParentLoginOtp.findOne({ where: { challengeId }, transaction });
    if (!candidate) return null;
    const account = await User.findByPk(candidate.userId, { transaction, lock: transaction.LOCK.UPDATE });
    const otp = await ParentLoginOtp.findOne({ where: { userId: candidate.userId }, transaction, lock: transaction.LOCK.UPDATE });
    if (!account || account.role !== "parent" || account.status !== "active" || !otp || otp.challengeId !== challengeId || account.whatsapp !== otp.phone || otp.consumed || otp.attempts >= 5 || otp.expiresAt.getTime() <= Date.now()) return null;
    if (!timingSafeEqual(Buffer.from(hash(challengeId, code), "hex"), Buffer.from(otp.codeHash, "hex"))) {
      await otp.update({ attempts: otp.attempts + 1, ...(otp.attempts + 1 >= 5 ? { codeCipher: null } : {}) }, { transaction });
      return null;
    }
    await otp.update({ consumed: true, codeCipher: null }, { transaction });
    // OTP menggantikan password awal; cabut password sementara agar tidak bisa dipakai login lain.
    if (account.mustChangePassword) {
      const { default: argon2 } = await import("argon2");
      await account.update({ mustChangePassword: false, passwordHash: await argon2.hash(randomBytes(32).toString("base64url"), { type: argon2.argon2id }) }, { transaction });
    }
    return account;
  });
  if (!user) throw new HttpError(401, "INVALID_OTP", "Kode tidak valid atau kedaluwarsa. Silakan minta kode baru.");
  await writeAudit({ actorUserId: user.id, action: "auth.login.parent_otp", targetType: "user", targetId: user.id });
  return { user: toSafeUser(user), token: signToken(user) };
}

export async function pendingParentOtps() {
  // Hanya worker terautentikasi yang boleh menerima OTP terdekripsi. Jangan log payload.
  await ParentLoginOtp.update({ codeCipher: null }, { where: { codeCipher: { [Op.ne]: null }, [Op.or]: [{ expiresAt: { [Op.lte]: new Date() } }, { deliveryAttempts: { [Op.gte]: 5 } }] } });
  const rows = await ParentLoginOtp.findAll({ where: { consumed: false, codeCipher: { [Op.ne]: null }, expiresAt: { [Op.gt]: new Date() }, attempts: { [Op.lt]: 5 }, deliveryAttempts: { [Op.lt]: 5 } }, limit: 10, order: [["id", "ASC"]] });
  const messages = [];
  for (const row of rows) {
    const account = await User.findByPk(row.userId);
    if (!account || account.role !== "parent" || account.status !== "active" || account.whatsapp !== row.phone) continue;
    messages.push({ id: row.challengeId, to: row.phone, body: `Kode masuk Lenntera Anda: ${decrypt(row.codeCipher!)}. Berlaku 5 menit sejak diminta. Jangan berikan kode ini kepada siapa pun. Abaikan jika Anda tidak meminta kode.`, withReport: false, fullReport: false });
  }
  return messages;
}
export async function parentOtpDelivery(challengeId: string, sent: boolean) {
  if (sent) await ParentLoginOtp.update({ codeCipher: null }, { where: { challengeId } });
  else await ParentLoginOtp.increment("deliveryAttempts", { where: { challengeId, consumed: false } });
}
