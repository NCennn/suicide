import { Op, type Transaction } from "sequelize";
import {
  Assignment,
  PatientProfile,
  User,
  VideoSession,
  WhatsappOutbox,
  depressionClasses,
  type DepressionStatus,
  type WhatsappRecipient
} from "../models/index.js";

// Data dari aplikasi ditulis per baris agar mudah dibaca: nama, peninjau (bila ada), dan status hasil skrining; skor tidak pernah dikirim.
export function whatsappMessage(
  patientName: string,
  depressionStatus: DepressionStatus | null = null,
  recipient: WhatsappRecipient = "parent",
  professionalName: string | null = null
): string {
  const rows = [
    `Nama: ${recipient === "parent" ? "ananda " : ""}${patientName}`,
    professionalName ? `Profesional peninjau: ${professionalName}` : null,
    depressionStatus ? `Status hasil skrining: ${depressionClasses[depressionStatus].label} (skrining awal, bukan diagnosis)` : null
  ];
  return [
    "Yth. Bapak/Ibu, kami informasikan bahwa skrining remaja di aplikasi Lenntera atas nama:",
    rows.filter(Boolean).join("\n"),
    "Pesan ini bersifat rahasia dan dikirim otomatis, mohon tidak dibalas."
  ].join("\n\n");
}

// Orang tua selalu (jika nomor diisi); psikolog yang ditugaskan dan perawat spesialis jiwa aktif menerima notifikasi tanpa data pasien.
export async function enqueueScreeningWhatsapp(
  session: VideoSession,
  status: DepressionStatus,
  transaction: Transaction,
  withReport = true,
  statusChangeId?: number
) {
  const profile = await PatientProfile.findOne({
    where: { userId: session.userId },
    attributes: ["parentWhatsapp"],
    transaction
  });
  const targets: Array<{ toNumber: string; recipient: WhatsappRecipient }> = profile?.parentWhatsapp
    ? [{ toNumber: profile.parentWhatsapp, recipient: "parent" }]
    : [];

  const assignedPsychologists = await Assignment.findAll({
    where: { patientId: session.userId, status: "active" },
    include: [
      {
        model: User,
        as: "professional",
        attributes: ["whatsapp", "role"],
        where: { role: ["psychologist", "external_psychologist"], status: "active", whatsapp: { [Op.ne]: null } }
      }
    ],
    transaction
  });
  for (const a of assignedPsychologists) {
    const prof = (a as Assignment & { professional?: User }).professional;
    if (prof?.whatsapp) targets.push({ toNumber: prof.whatsapp, recipient: "professional" as const });
  }

  const nurses = await User.findAll({
    where: { role: "psychiatric_nurse", status: "active", whatsapp: { [Op.ne]: null } },
    attributes: ["whatsapp"],
    transaction
  });
  for (const nurse of nurses) {
    if (nurse.whatsapp) targets.push({ toNumber: nurse.whatsapp, recipient: "professional" as const });
  }

  if (targets.length === 0) return;
  await WhatsappOutbox.bulkCreate(
    targets.map((target) => ({
      ...target,
      videoSessionId: Number(session.id),
      depressionStatus: status,
      withReport: target.recipient === "professional" ? false : withReport,
      ...(target.recipient === "professional"
        ? { kind: "new_patient" as const }
        : statusChangeId !== undefined
          ? { statusChangeId }
          : {})
    })),
    { transaction }
  );
}
