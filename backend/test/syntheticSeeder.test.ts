import { createRequire } from "node:module";
import argon2 from "argon2";
import { afterEach, describe, expect, it, vi } from "vitest";

const seeder = createRequire(import.meta.url)("../seeders/20261212000100-synthetic-data.cjs");

function createMockDb() {
  const tables: Record<string, Array<Record<string, unknown>>> = {
    users: [],
    patient_profiles: [],
    consents: [],
    video_sessions: [],
    conversations: [],
    conversation_members: [],
    messages: [],
    assignments: [],
    follow_up_notes: [],
    whatsapp_outbox: []
  };
  let seq = 1;
  const tx = {};

  const query = vi.fn(async (sql: string, options?: { replacements?: Record<string, unknown>; transaction?: object }) => {
    const r = options?.replacements ?? {};
    if (sql.includes("FROM users WHERE email IN")) {
      const emails = new Set((r.emails as string[]).map((e) => e.toLowerCase()));
      return [tables.users.filter((u) => emails.has(String(u.email).toLowerCase()))];
    }
    if (sql.includes("FROM patient_profiles WHERE user_id IN")) {
      const ids = new Set((r.teenIds as number[]).map(Number));
      return [tables.patient_profiles.filter((p) => ids.has(Number(p.user_id)))];
    }
    if (sql.includes("FROM consents WHERE user_id IN")) {
      const ids = new Set((r.teenIds as number[]).map(Number));
      return [tables.consents.filter((c) => ids.has(Number(c.user_id)) && c.type === "video")];
    }
    if (sql.includes("FROM video_sessions WHERE user_id IN")) {
      const ids = new Set((r.teenIds as number[]).map(Number));
      return [tables.video_sessions.filter((s) => ids.has(Number(s.user_id))).slice().reverse()];
    }
    if (sql.includes("FROM assignments WHERE patient_id IN")) {
      const ids = new Set((r.teenIds as number[]).map(Number));
      return [tables.assignments.filter((a) => ids.has(Number(a.patient_id)) && a.status === "active")];
    }
    if (sql.includes("FROM follow_up_notes WHERE patient_id IN")) {
      const ids = new Set((r.teenIds as number[]).map(Number));
      return [tables.follow_up_notes.filter((n) => ids.has(Number(n.patient_id)))];
    }
    if (sql.includes("FROM conversation_members cm1")) {
      const a = Number(r.userA);
      const b = Number(r.userB);
      for (const conv of tables.conversations) {
        const mems = tables.conversation_members.filter((m) => Number(m.conversation_id) === Number(conv.id));
        if (mems.length === 2 && mems.some((m) => Number(m.user_id) === a) && mems.some((m) => Number(m.user_id) === b)) {
          return [[{ id: conv.id }]];
        }
      }
      return [[]];
    }
    if (sql.startsWith("SELECT LAST_INSERT_ID()")) {
      return [[{ id: tables.conversations.at(-1)?.id }]];
    }
    if (sql.includes("FROM messages WHERE client_message_id IN")) {
      const ids = new Set(r.clientIds as string[]);
      return [tables.messages.filter((m) => ids.has(String(m.client_message_id)))];
    }
    return [[]];
  });

  const bulkInsert = vi.fn(async (table: string, rows: Array<Record<string, unknown>>) => {
    for (const row of rows) {
      tables[table].push({ id: seq++, ...row });
    }
  });

  return {
    tables,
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

describe("synthetic data seeder", () => {
  it("seeds exact role counts, 1-to-1 parent pairing, valid PHQ-9/profiles, and zero whatsapp outbox rows", async () => {
    vi.stubEnv("JWT_SECRET", "synthetic-test-secret-with-at-least-32-chars");
    const { tables, db } = createMockDb();
    await seeder.up(db);

    const byRole = (role: string) => tables.users.filter((u) => u.role === role);
    expect(tables.users).toHaveLength(90);
    expect(byRole("adolescent_cancer")).toHaveLength(12);
    expect(byRole("adolescent")).toHaveLength(30);
    expect(byRole("parent")).toHaveLength(42);
    expect(byRole("psychologist")).toHaveLength(3);
    expect(byRole("psychiatric_nurse")).toHaveLength(2);
    expect(byRole("psychiatrist")).toHaveLength(1);
    expect(tables.users.every((u) => String(u.email).endsWith("@lenntera.io"))).toBe(true);
    expect(
      tables.users
        .filter((u) => ["psychologist", "psychiatric_nurse", "psychiatrist"].includes(String(u.role)))
        .map((u) => u.email)
    ).toEqual([
      "rimas.maretha@lenntera.io",
      "budi.hartono@lenntera.io",
      "nadia.paramita@lenntera.io",
      "fajar.rinawati@lenntera.io",
      "teguh.prasetyo@lenntera.io",
      "liza.aryani@lenntera.io"
    ]);
    expect(
      tables.users
        .filter((u) => ["rimas.maretha@lenntera.io", "fajar.rinawati@lenntera.io", "liza.aryani@lenntera.io"].includes(String(u.email)))
        .map((u) => u.full_name)
    ).toEqual([
      "Rimas Dian Maretha, M.Psi., Psikolog",
      "Ns. Fajar Rinawati, S.Kep., M.Kep., Sp.Kep.J",
      "dr. Liza Aryani, Sp.KJ"
    ]);
    expect(tables.messages.every((m) => !String(m.body).includes("undefined"))).toBe(true);

    // Password Argon2id dan vault encryption untuk non-parent.
    expect(await argon2.verify(String(tables.users[0].password_hash), "ChangeMe123!")).toBe(true);
    expect(byRole("parent").every((u) => u.password_encrypted === null)).toBe(true);
    expect(tables.users.filter((u) => u.role !== "parent").every((u) => typeof u.password_encrypted === "string" && String(u.password_encrypted).startsWith("v1:"))).toBe(true);

    // 1-to-1 pairing via nomor WA unik Indonesia.
    expect(tables.patient_profiles).toHaveLength(42);
    const parentPhones = byRole("parent").map((p) => String(p.whatsapp));
    const profileParentPhones = tables.patient_profiles.map((p) => String(p.parent_whatsapp));
    expect(new Set(parentPhones).size).toBe(42);
    expect(new Set(profileParentPhones).size).toBe(42);
    expect(new Set(profileParentPhones)).toEqual(new Set(parentPhones));
    for (const profile of tables.patient_profiles) {
      expect(Number(profile.age)).toBeGreaterThanOrEqual(10);
      expect(Number(profile.age)).toBeLessThanOrEqual(18);
      expect(String(profile.phone)).toMatch(/^62[1-9][0-9]{7,12}$/);
      expect(String(profile.parent_whatsapp)).toMatch(/^62[1-9][0-9]{7,12}$/);
    }

    // Validasi sesi skrining, PHQ-9, dan label simulasi/sintetis.
    expect(tables.consents).toHaveLength(42);
    expect(tables.video_sessions).toHaveLength(42);
    for (const session of tables.video_sessions) {
      const phq9 = JSON.parse(String(session.phq9)) as { answers: number[]; totalScore: number };
      expect(phq9.answers).toHaveLength(9);
      expect(phq9.answers.every((v) => Number.isInteger(v) && v >= 0 && v <= 3)).toBe(true);
      expect(phq9.answers.reduce((sum, v) => sum + v, 0)).toBe(phq9.totalScore);
      const report = JSON.parse(String(session.screening_report)) as { disclaimer: string; simulation?: { ruleVersion: string } };
      expect(report.disclaimer).toContain("DATA SINTETIS");
      expect(report.simulation?.ruleVersion).toBe("phq9-model-simulation-v1");
    }

    // Penugasan, catatan pendampingan, percakapan dengan last_read_at terisi, tanpa outbox WhatsApp.
    expect(tables.assignments.length).toBeGreaterThanOrEqual(84);
    expect(tables.follow_up_notes).toHaveLength(42);
    expect(tables.conversations.length).toBeGreaterThanOrEqual(126);
    expect(tables.conversation_members.every((m) => m.last_read_at instanceof Date)).toBe(true);
    expect(tables.messages.length).toBeGreaterThan(200);
    expect(tables.whatsapp_outbox).toHaveLength(0);

    // Idempoten saat dijalankan ulang.
    const countsBefore = Object.fromEntries(Object.entries(tables).map(([k, v]) => [k, v.length]));
    db.bulkInsert.mockClear();
    await seeder.up(db);
    expect(db.bulkInsert).not.toHaveBeenCalled();
    expect(Object.fromEntries(Object.entries(tables).map(([k, v]) => [k, v.length]))).toEqual(countsBefore);
  });
});
