import type { Contact, ConversationSummary } from "./types";

export type ContactGroup = { id: string; fullName: string; contacts: Contact[] };

const matcher = (search: string) => {
  const term = search.trim().toLocaleLowerCase("id-ID");
  return (name: string) => name.toLocaleLowerCase("id-ID").includes(term);
};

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
  const matches = matcher(search);
  return [...groups.values()]
    .filter((group) => matches(group.fullName) || group.contacts.some((contact) => matches(contact.fullName)))
    .sort((a, b) => a.fullName.localeCompare(b.fullName, "id-ID"));
}

// Lawan bicara yang tidak ada di kontak: pasien yang menghubungi dosen yang tidak ditugaskan kepadanya, rekan setelah kasus selesai,
// atau penugasan yang ditutup. Tanpa menu riwayat chat, percakapan itu hanya bisa dibuka lewat daftar ini (terbaru dulu).
export function outsideContacts(contacts: Contact[], conversations: ConversationSummary[], search = ""): Contact[] {
  const known = new Set(contacts.map((contact) => String(contact.id)));
  const matches = matcher(search);
  return conversations.flatMap(({ id, participants: [person] }) =>
    person && !known.has(String(person.id)) && matches(person.fullName) ? [{ ...person, conversationId: String(id), inConsultation: false }] : []
  );
}
