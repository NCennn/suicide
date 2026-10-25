import type { FollowUpStatus, Role } from "./types";

export function dashboardTitle(role: Role | undefined): string {
  switch (role) {
    case "admin":
      return "Dashboard Admin";
    case "lecturer":
      return "Dashboard Dosen";
    case "psychologist":
      return "Dashboard Psikolog Internal";
    case "external_psychologist":
      return "Dashboard Psikolog";
    case "psychiatrist":
      return "Dashboard Psikiater";
    default:
      return "Dashboard Pasien";
  }
}

export const roleNames: Record<Role, string> = {
  patient: "Pasien",
  lecturer: "Dosen",
  psychologist: "Psikolog Internal",
  external_psychologist: "Psikolog",
  psychiatrist: "Psikiater",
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
