import type { FollowUpStatus, Role } from "./types";

export function dashboardTitle(role: Role | undefined): string {
  switch (role) {
    case "parent":
      return "Dashboard Orang Tua";
    case "admin":
      return "Dashboard Admin";
    case "psychologist":
      return "Dashboard Psikolog";
    case "psychiatrist":
      return "Dashboard Psikiater";
    case "psychiatric_nurse":
      return "Dashboard Perawat Spesialis Jiwa";
    case "adolescent_cancer":
      return "Dashboard Remaja dengan Kanker";
    default:
      return "Dashboard Remaja";
  }
}

export const roleNames: Record<Role, string> = {
  adolescent: "Remaja",
  adolescent_cancer: "Remaja dengan Kanker",
  psychologist: "Psikolog",
  psychiatrist: "Psikiater",
  psychiatric_nurse: "Perawat Spesialis Jiwa",
  parent: "Orang Tua",
  admin: "Admin"
};

export const followUpStatusLabels: Record<FollowUpStatus, string> = {
  no_action: "Belum ada tindakan",
  periodic_monitoring: "Pemantauan berkala",
  psychologist_referral: "Pendampingan psikolog",
  psychiatrist_referral: "Pendampingan psikiater",
  completed: "Selesai"
};

// Tag di kartu catatan, tanpa kata "Pendampingan"; pilihan status di formulir catatan tetap memakai label lengkap di atas.
export const followUpTagLabels: Record<FollowUpStatus, string> = {
  ...followUpStatusLabels,
  psychologist_referral: "Psikolog",
  psychiatrist_referral: "Psikiater"
};
