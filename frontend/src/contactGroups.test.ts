import { describe, expect, it } from "vitest";
import { contactGroups, outsideContacts } from "./contactGroups";
import type { Contact } from "./types";

const patient = (id: string, fullName: string) => ({ id, fullName, role: "patient", conversationId: null, inConsultation: false }) as Contact;
const colleague = (id: string, fullName: string, role: Contact["role"], patients: string[][]) =>
  ({ id, fullName, role, conversationId: null, inConsultation: false, patients: patients.map(([patientId, name]) => ({ id: patientId, fullName: name })) }) as Contact;

// Urutan dari server: menurut nama, pasien dan rekan bercampur.
const contacts = [
  colleague("10", "Bu Dosen", "lecturer", [["1", "Budi"], ["2", "Ani"]]),
  patient("1", "Budi"),
  patient("2", "Ani"),
  colleague("11", "Psikolog Rina", "psychologist", [["1", "Budi"]])
];

describe("contactGroups", () => {
  it("puts each patient first in their own group, followed by the colleagues treating them", () => {
    expect(contactGroups(contacts).map((group) => [group.fullName, group.contacts.map((contact) => contact.fullName)])).toEqual([
      ["Ani", ["Ani", "Bu Dosen"]],
      ["Budi", ["Budi", "Bu Dosen", "Psikolog Rina"]]
    ]);
  });

  it("finds a whole group by the patient's or a member's name", () => {
    expect(contactGroups(contacts, "budi").map((group) => group.contacts.length)).toEqual([3]);
    expect(contactGroups(contacts, " rina ").map((group) => group.fullName)).toEqual(["Budi"]);
    expect(contactGroups(contacts, "dosen").map((group) => group.fullName)).toEqual(["Ani", "Budi"]);
  });
});

describe("outsideContacts", () => {
  const conversation = (id: string, { id: personId, fullName, role }: Contact) =>
    ({ id, subject: null, participants: [{ id: personId, fullName, role }], lastMessage: null, lastActivityAt: "2026-10-25T09:00:00Z", unread: true });

  it("keeps conversations with people outside the contact list reachable, filtered by name", () => {
    const conversations = [conversation("70", patient("5", "Sari")), conversation("71", contacts[1])];
    expect(outsideContacts(contacts, conversations)).toEqual([{ id: "5", fullName: "Sari", role: "patient", conversationId: "70", inConsultation: false }]);
    expect(outsideContacts(contacts, conversations, "budi")).toEqual([]);
  });
});
