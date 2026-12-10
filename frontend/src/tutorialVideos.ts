import type { Role } from "./types";

// ID video YouTube panduan per peran (unlisted/public, embed diizinkan).
export const tutorialVideoIds: Record<Role, string> = {
  patient: "m-xMeoswV68",
  psychologist: "Fb_7r-VZipU",
  external_psychologist: "8negeGOWH38",
  psychiatrist: "jMDBiBOyTtk",
  psychiatric_nurse: "iDLyce39TW0",
  parent: "D0N76bLTGmY",
  admin: "BXq3y2GSo6M"
};
