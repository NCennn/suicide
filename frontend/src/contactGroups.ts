import type { Contact } from "./types";

export type ContactGroup = { id: string; fullName: string; contacts: Contact[] };

// Kontak profesional per pasien: pasien itu lebih dulu, lalu rekan yang mendampinginya (Contact.patients).
// Pencarian mencocokkan nama pasien atau anggota grup, lalu menampilkan grupnya utuh.
export function contactGroups(contacts: Contact[], search = ""): ContactGroup[] {
  const groups = new Map<string, ContactGroup>();
  for (const contact of contacts) {
    for (const patient of contact.role === "patient" ? [contact] : (contact.patients ?? [])) {
      const group = groups.get(String(patient.id)) ?? { id: String(patient.id), fullName: patient.fullName, contacts: [] };
      if (contact.role === "patient") group.contacts.unshift(contact);
      else group.contacts.push(contact);
      groups.set(group.id, group);
    }
  }
  const term = search.trim().toLocaleLowerCase("id-ID");
  const matches = (name: string) => name.toLocaleLowerCase("id-ID").includes(term);
  return [...groups.values()]
    .filter((group) => matches(group.fullName) || group.contacts.some((contact) => matches(contact.fullName)))
    .sort((a, b) => a.fullName.localeCompare(b.fullName, "id-ID"));
}
