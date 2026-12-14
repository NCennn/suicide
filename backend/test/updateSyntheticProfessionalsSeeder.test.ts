import { createRequire } from "node:module";
import { afterEach, describe, expect, it, vi } from "vitest";

const seeder = createRequire(import.meta.url)("../seeders/20261214000100-update-synthetic-professionals.cjs");

interface MockUser {
  id: number;
  email: string;
  full_name: string;
  role: string;
  status?: string;
  whatsapp: string | null;
  password_hash?: string;
  password_encrypted?: string | null;
  updated_at?: Date;
}

interface MockMessage {
  id: number;
  sender_id: number;
  client_message_id: string;
  body: string;
}

function createMockDb(initialUsers: MockUser[], initialMessages: MockMessage[] = []) {
  const users: MockUser[] = initialUsers.map((u) => ({ status: "active", ...u }));
  const messages = initialMessages.map((m) => ({ ...m }));
  let seq = users.reduce((max, u) => Math.max(max, u.id), 0) + 1;
  const tx = {};

  const query = vi.fn(async (sql: string, options?: { replacements?: Record<string, unknown> }) => {
    const r = options?.replacements ?? {};
    if (sql.includes("FROM users WHERE LOWER(email) IN")) {
      const emails = new Set((r.emails as string[]).map((e) => e.toLowerCase()));
      return [users.filter((u) => emails.has(u.email.toLowerCase()))];
    }
    if (sql.includes("FROM users WHERE whatsapp = :whatsapp AND role = 'parent'")) {
      return [users.filter((u) => u.whatsapp === r.whatsapp && u.role === "parent")];
    }
    if (sql.includes("FROM users WHERE LOWER(email) = :email")) {
      return [users.filter((u) => u.email.toLowerCase() === String(r.email).toLowerCase())];
    }
    if (sql.startsWith("UPDATE users SET email =")) {
      const target = users.find((u) => u.id === Number(r.id));
      if (target) {
        target.email = String(r.newEmail ?? r.oldEmail);
        target.full_name = String(r.newFullName ?? r.oldFullName);
        target.updated_at = r.now as Date;
      }
      return [{ affectedRows: target ? 1 : 0 }];
    }
    if (sql.startsWith("UPDATE users SET full_name = :fullName, status = 'active'")) {
      const target = users.find((u) => u.id === Number(r.id));
      if (target) {
        target.full_name = String(r.fullName);
        target.status = "active";
        target.updated_at = r.now as Date;
      }
      return [{ affectedRows: target ? 1 : 0 }];
    }
    if (sql.startsWith("UPDATE users SET full_name =")) {
      const target = users.find((u) => u.id === Number(r.id));
      if (target) {
        target.full_name = String(r.newFullName);
        target.updated_at = r.now as Date;
      }
      return [{ affectedRows: target ? 1 : 0 }];
    }
    if (sql.startsWith("UPDATE messages SET body =")) {
      const senderId = Number(r.senderId);
      const fromName = String(r.fromName);
      const toName = String(r.toName);
      const newIntro = r.newIntro ? String(r.newIntro) : null;
      let count = 0;
      for (const msg of messages) {
        if (msg.sender_id === senderId && msg.client_message_id.startsWith("synth-pro-")) {
          msg.body = msg.body.split(fromName).join(toName);
          if (newIntro) {
            msg.body = msg.body.split("saya undefined.").join(newIntro);
          }
          count++;
        }
      }
      return [{ affectedRows: count }];
    }
    return [[]];
  });

  const bulkInsert = vi.fn(async (table: string, rows: Array<Record<string, unknown>>) => {
    if (table === "users") {
      for (const row of rows) {
        users.push({ id: seq++, ...(row as unknown as Omit<MockUser, "id">) });
      }
    }
  });

  return {
    users,
    messages,
    db: {
      sequelize: {
        transaction: vi.fn(async (work) => work(tx)),
        query
      },
      bulkInsert
    }
  };
}

afterEach(() => vi.unstubAllEnvs());

describe("update synthetic professionals seeder", () => {
  const baseUsers: MockUser[] = [
    { id: 10, email: "ratna.sari@lenntera.io", full_name: "Dr. Ratna Sari, M.Psi., Psikolog", role: "psychologist", whatsapp: "628100003001" },
    { id: 11, email: "budi.hartono@lenntera.io", full_name: "Budi Hartono, M.Psi., Psikolog", role: "psychologist", whatsapp: "628100003002" },
    { id: 12, email: "nadia.paramita@lenntera.io", full_name: "Nadia Paramita, M.Psi., Psikolog", role: "psychologist", whatsapp: "628100003003" },
    { id: 13, email: "sari.dewi@lenntera.io", full_name: "Ns. Sari Dewi, M.Kep., Sp.Kep.J", role: "psychiatric_nurse", whatsapp: "628100003004" },
    { id: 14, email: "teguh.prasetyo@lenntera.io", full_name: "Ns. Teguh Prasetyo, M.Kep., Sp.Kep.J", role: "psychiatric_nurse", whatsapp: "628100003005" },
    { id: 15, email: "hendrawan.putra@lenntera.io", full_name: "dr. Hendrawan Putra, Sp.KJ", role: "psychiatrist", whatsapp: "628100003006" }
  ];

  it("updates the 3 target professionals in-place, preserves IDs/roles/others, fixes greeting messages, and is idempotent", async () => {
    const baseMessages: MockMessage[] = [
      {
        id: 1,
        sender_id: 10,
        client_message_id: "synth-pro-1-psychologist-1",
        body: "Halo Alya, saya undefined. Terima kasih sudah mengikuti skrining awal."
      },
      {
        id: 2,
        sender_id: 13,
        client_message_id: "synth-pro-1-psychiatric_nurse-1",
        body: "Halo Alya, saya Ns. Sari Dewi, M.Kep., Sp.Kep.J. Terima kasih sudah mengikuti skrining awal."
      },
      {
        id: 3,
        sender_id: 15,
        client_message_id: "synth-pro-3-psychiatrist-1",
        body: "Halo Citra, saya dr. Hendrawan Putra, Sp.KJ. Terima kasih sudah mengikuti skrining awal."
      }
    ];
    const { users, messages, db } = createMockDb(baseUsers, baseMessages);

    await seeder.up(db);

    expect(users.find((u) => u.id === 10)).toMatchObject({
      id: 10,
      email: "rimas.maretha@lenntera.io",
      full_name: "Rimas Dian Maretha, M.Psi., Psikolog",
      role: "psychologist",
      whatsapp: "628100003001"
    });
    expect(users.find((u) => u.id === 13)).toMatchObject({
      id: 13,
      email: "fajar.rinawati@lenntera.io",
      full_name: "Ns. Fajar Rinawati, S.Kep., M.Kep., Sp.Kep.J",
      role: "psychiatric_nurse",
      whatsapp: "628100003004"
    });
    expect(users.find((u) => u.id === 15)).toMatchObject({
      id: 15,
      email: "liza.aryani@lenntera.io",
      full_name: "dr. Liza Aryani, Sp.KJ",
      role: "psychiatrist",
      whatsapp: "628100003006"
    });
    expect(users.find((u) => u.id === 11)?.email).toBe("budi.hartono@lenntera.io");
    expect(users.find((u) => u.id === 12)?.email).toBe("nadia.paramita@lenntera.io");
    expect(users.find((u) => u.id === 14)?.email).toBe("teguh.prasetyo@lenntera.io");

    expect(messages[0].body).toContain("saya Rimas Dian Maretha, M.Psi., Psikolog.");
    expect(messages[1].body).toContain("saya Ns. Fajar Rinawati, S.Kep., M.Kep., Sp.Kep.J.");
    expect(messages[2].body).toContain("saya dr. Liza Aryani, Sp.KJ.");

    // Idempoten saat dijalankan ulang.
    const snapshotUsers = structuredClone(users);
    const snapshotMsgs = structuredClone(messages);
    await seeder.up(db);
    expect(users.map((u) => ({ ...u, updated_at: undefined }))).toEqual(
      snapshotUsers.map((u) => ({ ...u, updated_at: undefined }))
    );
    expect(messages).toEqual(snapshotMsgs);

    // Rollback lewat down().
    await seeder.down(db);
    expect(users.find((u) => u.id === 10)).toMatchObject({
      email: "ratna.sari@lenntera.io",
      full_name: "Dr. Ratna Sari, M.Psi., Psikolog"
    });
    expect(messages[1].body).toContain("Ns. Sari Dewi, M.Kep., Sp.Kep.J");
  });

  it("is a no-op when none of the target accounts exist", async () => {
    const { users, db } = createMockDb([]);
    await seeder.up(db);
    expect(users).toEqual([]);
    expect(db.sequelize.query).toHaveBeenCalledTimes(3);
  });

  it("throws a conflict error when both old and new email already exist", async () => {
    const { db } = createMockDb([
      baseUsers[0],
      { id: 99, email: "rimas.maretha@lenntera.io", full_name: "Duplicate", role: "psychologist", whatsapp: "628100003099" }
    ]);
    await expect(seeder.up(db)).rejects.toThrow("Konflik data");
  });

  it("creates an extra parent account from EXTRA_PARENT_WHATSAPP and is idempotent", async () => {
    vi.stubEnv("EXTRA_PARENT_WHATSAPP", "+62 812-3456-7890");
    const { users, db } = createMockDb(baseUsers);

    await seeder.up(db);

    const parent = users.find((u) => u.role === "parent");
    expect(parent).toBeDefined();
    expect(parent).toMatchObject({
      email: "orangtua.6281234567890@lenntera.io",
      full_name: "Orang Tua",
      whatsapp: "6281234567890",
      role: "parent",
      status: "active",
      password_encrypted: null
    });
    expect(String(parent?.password_hash)).toMatch(/^\$argon2id\$/);

    db.bulkInsert.mockClear();
    await seeder.up(db);
    expect(db.bulkInsert).not.toHaveBeenCalled();
    expect(users.filter((u) => u.role === "parent")).toHaveLength(1);
  });

  it("rejects invalid EXTRA_PARENT_WHATSAPP, duplicate parent phones, and email collisions", async () => {
    vi.stubEnv("EXTRA_PARENT_WHATSAPP", "+14155550100");
    await expect(seeder.up(createMockDb([]).db)).rejects.toThrow("EXTRA_PARENT_WHATSAPP tidak valid");

    vi.stubEnv("EXTRA_PARENT_WHATSAPP", "0812-3456-7890");
    const dupDb = createMockDb([
      { id: 50, email: "p1@lenntera.io", full_name: "P1", role: "parent", whatsapp: "6281234567890" },
      { id: 51, email: "p2@lenntera.io", full_name: "P2", role: "parent", whatsapp: "6281234567890" }
    ]).db;
    await expect(seeder.up(dupDb)).rejects.toThrow("lebih dari satu akun orang tua");

    vi.stubEnv("EXTRA_PARENT_WHATSAPP", "0812-3456-7890");
    vi.stubEnv("EXTRA_PARENT_EMAIL", "rimas.maretha@lenntera.io");
    const collisionDb = createMockDb(baseUsers).db;
    await expect(seeder.up(collisionDb)).rejects.toThrow("sudah dipakai akun lain");
  });
});
