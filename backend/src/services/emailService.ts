import nodemailer from "nodemailer";
import { env } from "../config/env.js";

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function createTransporter() {
  if (!env.smtpHost || !env.smtpUser || !env.smtpPass) {
    return null;
  }
  return nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpSecure,
    auth: {
      user: env.smtpUser,
      pass: env.smtpPass
    }
  });
}

/**
 * Mengirim email kode verifikasi reset password ke email/Gmail pengguna.
 * Jika SMTP belum dikonfigurasi, kode & tautan dicatat di log server untuk pengembangan lokal.
 */
export async function sendPasswordResetEmail(params: { to: string; fullName: string; code: string; resetUrl: string }) {
  const transporter = createTransporter();
  const subject = "Kode Verifikasi Reset Password - Lenntera";
  const text = [
    `Halo ${params.fullName},`,
    "",
    "Kami menerima permintaan untuk mengatur ulang password akun Lenntera Anda.",
    `Kode verifikasi Anda: ${params.code}`,
    "",
    `Atau buka tautan berikut untuk langsung mengatur password baru:`,
    params.resetUrl,
    "",
    "Kode ini berlaku selama 15 menit. Jika Anda tidak merasa meminta reset password, abaikan email ini."
  ].join("\n");

  const html = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #262626; max-width: 520px;">
      <h2 style="color: #293824; margin-bottom: 12px;">Reset Password Lenntera</h2>
      <p>Halo <strong>${escapeHtml(params.fullName)}</strong>,</p>
      <p>Kami menerima permintaan untuk mengatur ulang password akun Lenntera Anda. Gunakan kode verifikasi berikut:</p>
      <div style="margin: 20px 0; padding: 14px 20px; background: #f3f6f1; border-radius: 8px; text-align: center; font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #293824;">
        ${params.code}
      </div>
      <p>Atau klik tombol di bawah ini untuk langsung mengatur password baru:</p>
      <p style="margin: 20px 0;">
        <a href="${params.resetUrl}" style="display: inline-block; padding: 12px 20px; background: #34452E; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: bold;">
          Atur Ulang Password
        </a>
      </p>
      <p style="font-size: 13px; color: #5d5d5d;">Kode ini berlaku selama 15 menit. Jika Anda tidak meminta pengaturan ulang password, abaikan email ini.</p>
    </div>
  `;

  if (!transporter) {
    console.warn(`[emailService] SMTP_USER / SMTP_PASS belum diatur. Kode reset password untuk ${params.to}: ${params.code} (${params.resetUrl})`);
    return { delivered: false as const };
  }

  await transporter.sendMail({
    from: env.smtpFrom ?? env.smtpUser ?? undefined,
    to: params.to,
    subject,
    text,
    html
  });
  return { delivered: true as const };
}
