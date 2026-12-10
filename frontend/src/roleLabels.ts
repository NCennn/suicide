import type { FollowUpStatus, Role } from "./types";

export function dashboardTitle(role: Role | undefined): string {
  switch (role) {
    case "admin":
      return "Dashboard Admin";
    case "lecturer":
      return "Dashboard Pendamping";
    case "psychologist":
      return "Dashboard Psikolog";
    case "external_psychologist":
      return "Dashboard Psikolog Mitra";
    case "psychiatrist":
      return "Dashboard Psikiater";
    case "psychiatric_nurse":
      return "Dashboard Perawat Spesialis Jiwa";
    case "parent":
      return "Dashboard Orang Tua";
    default:
      return "Dashboard Remaja";
  }
}

export const roleNames: Record<Role, string> = {
  patient: "Remaja",
  lecturer: "Pendamping",
  psychologist: "Psikolog",
  external_psychologist: "Psikolog Mitra",
  psychiatrist: "Psikiater",
  psychiatric_nurse: "Perawat Spesialis Jiwa",
  parent: "Orang Tua",
  admin: "Admin"
};

export const followUpStatusLabels: Record<FollowUpStatus, string> = {
  no_action: "Belum ada tindakan",
  periodic_monitoring: "Pemantauan berkala",
  psychologist_referral: "Pendampingan psikolog",
  external_psychologist: "Pendampingan psikolog mitra",
  psychiatrist_referral: "Pendampingan psikiater",
  completed: "Selesai"
};

// Tag di kartu catatan, tanpa kata "Pendampingan"; pilihan status di formulir catatan tetap memakai label lengkap di atas.
export const followUpTagLabels: Record<FollowUpStatus, string> = {
  ...followUpStatusLabels,
  psychologist_referral: "Psikolog",
  external_psychologist: "Psikolog mitra",
  psychiatrist_referral: "Psikiater"
};
