import type { FollowUpStatus, Role } from "./types";

export function dashboardTitle(role: Role | undefined): string {
  switch (role) {
    case "parent":
      return "Dashboard Orang Tua";
    case "admin":
      return "Dashboard Admin";
    case "lecturer":
      return "Dashboard Pendamping";
    case "psychologist":
      return "Dashboard Psikolog Internal";
    case "external_psychologist":
      return "Dashboard Psikolog";
    case "psychiatrist":
      return "Dashboard Psikiater";
    case "psychiatric_nurse":
      return "Dashboard Perawat Spesialis Jiwa";
    default:
      return "Dashboard Pasien";
  }
}

export const roleNames: Record<Role, string> = {
  patient: "Pasien",
  lecturer: "Pendamping",
  psychologist: "Psikolog Internal",
  external_psychologist: "Psikolog",
  psychiatrist: "Psikiater",
  psychiatric_nurse: "Perawat Spesialis Jiwa",
  parent: "Orang Tua",
  admin: "Admin"
};

export const followUpStatusLabels: Record<FollowUpStatus, string> = {
  no_action: "Belum ada tindakan",
  periodic_monitoring: "Pemantauan berkala",
  psychologist_referral: "Pendampingan psikolog internal",
  external_psychologist: "Pendampingan psikolog eksternal",
  psychiatrist_referral: "Pendampingan psikiater",
  completed: "Selesai"
};

// Tag di kartu catatan, tanpa kata "Pendampingan"; pilihan status di formulir catatan tetap memakai label lengkap di atas.
export const followUpTagLabels: Record<FollowUpStatus, string> = {
  ...followUpStatusLabels,
  psychologist_referral: "Psikolog internal",
  external_psychologist: "Psikolog eksternal",
  psychiatrist_referral: "Psikiater"
};
