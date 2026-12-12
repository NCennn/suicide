export const patientRoles = ["adolescent", "adolescent_cancer"] as const;
export type PatientRole = (typeof patientRoles)[number];

export const professionalRoles = ["psychologist", "psychiatrist", "psychiatric_nurse"] as const;
export type ProfessionalRole = (typeof professionalRoles)[number];

export const roles = [...patientRoles, ...professionalRoles, "parent", "admin"] as const;
export type Role = (typeof roles)[number];

export function isPatientRole(role: string | null | undefined): role is PatientRole {
  return role === "adolescent" || role === "adolescent_cancer";
}

export function isProfessionalRole(role: string | null | undefined): role is ProfessionalRole {
  return role === "psychologist" || role === "psychiatrist" || role === "psychiatric_nurse";
}
