import type { Role } from "./types";

export function dashboardTitle(role: Role | undefined): string {
  switch (role) {
    case "admin":
      return "Dashboard Admin";
    case "lecturer":
      return "Dashboard Dosen";
    case "psychologist":
      return "Dashboard Psikolog";
    default:
      return "Dashboard Pasien";
  }
}
