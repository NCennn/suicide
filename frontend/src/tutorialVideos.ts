import type { Role } from "./types";

// ID video YouTube panduan per peran (unlisted/public, embed diizinkan).
export const tutorialVideoIds: Record<Role, string> = {
  patient: "m-xMeoswV68",
  lecturer: "rA99BuxtVfs",
  psychologist: "Fb_7r-VZipU",
  external_psychologist: "gTEqpd80xDY",
  psychiatrist: "l24kgSQf2IY",
  psychiatric_nurse: "Fb_7r-VZipU",
  parent: "m-xMeoswV68",
  admin: "llvV0_KPUVc"
};
