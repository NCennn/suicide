import { Op, type WhereOptions } from "sequelize";
import { HttpError } from "../errors/httpError.js";
import { CampusLeaderContact, type PatientProfile } from "../models/index.js";
import type { CampusLeaderInput } from "../validators/campusLeaderValidators.js";
import { writeAudit } from "./auditService.js";

// Penerima per mahasiswa: rektorat selalu; dekan bila fakultas sama; kaprodi bila fakultas dan prodi sama.
// Klausa dekan/kaprodi hanya dipakai bila profil terisi, agar profil kosong tidak cocok dengan kontak yang kolomnya NULL.
export function leaderScope(profile: Pick<PatientProfile, "faculty" | "studyProgram">): WhereOptions<CampusLeaderContact> {
  const scopes: WhereOptions<CampusLeaderContact>[] = [{ level: "rector" }];
  if (profile.faculty) {
    scopes.push({ level: "dean", faculty: profile.faculty });
    if (profile.studyProgram) scopes.push({ level: "head_of_program", faculty: profile.faculty, studyProgram: profile.studyProgram });
  }
  return { [Op.or]: scopes };
}

export function listCampusLeaders() {
  return CampusLeaderContact.findAll({ order: [["level", "ASC"], ["name", "ASC"]] });
}

export async function createCampusLeader(adminId: string, input: CampusLeaderInput) {
  const contact = await CampusLeaderContact.create(input);
  // Nomor WhatsApp tidak ditulis ke audit log.
  await writeAudit({ actorUserId: adminId, action: "admin.campus_leader.created", targetType: "campus_leader_contact", targetId: String(contact.id), metadata: { level: input.level } });
  return contact;
}

// Pesan yang sudah antre tetap terkirim ke nomor lama; kontak yang dihapus tidak menerima pesan baru.
export async function deleteCampusLeader(adminId: string, contactId: string) {
  const deleted = await CampusLeaderContact.destroy({ where: { id: contactId } });
  if (!deleted) throw new HttpError(404, "CAMPUS_LEADER_NOT_FOUND", "Campus leader contact not found");
  await writeAudit({ actorUserId: adminId, action: "admin.campus_leader.deleted", targetType: "campus_leader_contact", targetId: contactId });
}
