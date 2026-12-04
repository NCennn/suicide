import { createRequire } from "node:module";
import Sequelize from "sequelize";
import { afterEach, describe, expect, it, vi } from "vitest";

const migration = createRequire(import.meta.url)("../migrations/20261204000300-normalize-phone-numbers.cjs");
type Row = { id: number; [column: string]: unknown };

// In-memory queryInterface mock: no database connection or live migration.
function database(tables: Record<string, Row[]>) {
  const transaction = {};
  let committed = false;
  const db = {
    showAllTables: vi.fn(async () => Object.keys(tables)),
    sequelize: {
      transaction: vi.fn(async (work: (tx: object) => Promise<unknown>) => {
        const backup = structuredClone(tables);
        try {
          const result = await work(transaction);
          committed = true;
          return result;
        } catch (error) {
          for (const table of Object.keys(tables)) tables[table] = backup[table];
          throw error;
        }
      }),
      query: vi.fn(async (sql: string) => {
        const table = /FROM `([^`]+)`/.exec(sql)?.[1];
        if (!table || !tables[table]) throw new Error("Unexpected table");
        return structuredClone(tables[table]);
      })
    },
    bulkUpdate: vi.fn(async (table: string, values: object, where: { id: number }, _options: object) => {
      Object.assign(tables[table].find((row) => row.id === where.id)!, values);
    })
  };
  return { db, transaction, committed: () => committed };
}

function fixtures(): Record<string, Row[]> {
  return {
    users: [{ id: 1, role: "parent", whatsapp: " 08(123) 456-7890 " }],
    patient_profiles: [{ id: 2, phone: "+62 812-3456-7890", parent_whatsapp: "081234567891" }],
    campus_leader_contacts: [{ id: 3, whatsapp: "(021) 1234-5678" }],
    whatsapp_outbox: [{ id: 4, to_number: "08 123 456 7890" }],
    parent_login_otps: [{ id: 5, phone: "081234567890", nonce: "existing-nonce", attempts: 2 }]
  };
}

afterEach(() => vi.restoreAllMocks());

describe("phone normalization migration", () => {
  it("normalizes every target under locks, invalidates changed OTPs and is idempotent", async () => {
    const tables = fixtures();
    const { db, transaction, committed } = database(tables);
    const log = vi.spyOn(console, "info").mockImplementation(() => { expect(committed()).toBe(true); });
    await migration.up(db, Sequelize);
    expect(tables.users[0]).toEqual({ id: 1, role: "parent", whatsapp: "6281234567890" });
    expect(tables.patient_profiles[0]).toEqual({ id: 2, phone: "6281234567890", parent_whatsapp: "6281234567891" });
    expect(tables.campus_leader_contacts[0].whatsapp).toBe("622112345678");
    expect(tables.whatsapp_outbox[0].to_number).toBe("6281234567890");
    expect(tables.parent_login_otps[0]).toEqual({ id: 5, phone: "6281234567890", nonce: null, attempts: 2 });
    expect(db.bulkUpdate).toHaveBeenCalledTimes(5);
    for (const [table, updates, where, options] of db.bulkUpdate.mock.calls) {
      expect(where).toEqual({ id: tables[table][0].id });
      expect(updates).not.toHaveProperty("id");
      expect(options).toEqual({ transaction, logging: false });
    }
    for (const [sql, options] of db.sequelize.query.mock.calls as unknown as [string, object][]) {
      expect(sql).toMatch(/ORDER BY `id` FOR UPDATE$/);
      expect(options).toEqual({ type: Sequelize.QueryTypes.SELECT, transaction, logging: false });
    }
    expect(Math.max(...db.sequelize.query.mock.invocationCallOrder)).toBeLessThan(db.bulkUpdate.mock.invocationCallOrder[0]);
    expect(log).toHaveBeenLastCalledWith("Phone normalization counts:", { changed: 6, unchanged: 0, invalid: 0, empty: 0 });
    await migration.up(db, Sequelize);
    expect(db.bulkUpdate).toHaveBeenCalledTimes(5);
    expect(log).toHaveBeenLastCalledWith("Phone normalization counts:", { changed: 0, unchanged: 6, invalid: 0, empty: 0 });
  });

  it("preserves foreign/invalid/null values, accepts only the specified characters and length", async () => {
    const tables = fixtures();
    const preserved = [null, "", "   ", "+1 (202) 555-0123", "006281234567890", "628012345", "620123456789", "6281234567890123", "08\t1234567890", "08\n1234567890", "08\u00a01234567890", "08123.4567890", "++6281234567890"];
    tables.users = preserved.map((whatsapp, index) => ({ id: index + 1, role: "patient", whatsapp }));
    tables.patient_profiles = [
      { id: 1, phone: "6212345678", parent_whatsapp: "621234567890123" },
      { id: 2, phone: "  +62 (812) 3456-7890\n", parent_whatsapp: null }
    ];
    tables.parent_login_otps = [{ id: 1, phone: "6281234567890", nonce: "keep-nonce" }];
    const { db } = database(tables);
    vi.spyOn(console, "info").mockImplementation(() => {});
    await migration.up(db, Sequelize);
    expect(tables.users.map((row) => row.whatsapp)).toEqual(preserved);
    expect(tables.patient_profiles[0]).toEqual({ id: 1, phone: "6212345678", parent_whatsapp: "621234567890123" });
    expect(tables.patient_profiles[1].phone).toBe("6281234567890");
    expect(tables.parent_login_otps[0].nonce).toBe("keep-nonce");
  });

  it.each(["6281234567890", "+62 (812) 3456-7890", "08 123 456 7890"])("rejects canonical parent collisions before any writes (%s)", async (whatsapp) => {
    const tables = fixtures();
    tables.users.push({ id: 2, role: "parent", whatsapp });
    const before = structuredClone(tables);
    const { db, committed } = database(tables);
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    await expect(migration.up(db, Sequelize)).rejects.toThrow(/^Phone normalization failed; check parent number collisions and database availability before retrying\.$/);
    expect(db.bulkUpdate).not.toHaveBeenCalled();
    expect(tables).toEqual(before);
    expect(committed()).toBe(false);
    expect(log).not.toHaveBeenCalled();
  });

  it("supports empty tables and an absent optional OTP table", async () => {
    const tables = fixtures();
    delete tables.parent_login_otps;
    for (const table of Object.keys(tables)) tables[table] = [];
    const { db } = database(tables);
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    await migration.up(db, Sequelize);
    expect(db.sequelize.query).toHaveBeenCalledTimes(4);
    expect(db.bulkUpdate).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledWith("Phone normalization counts:", { changed: 0, unchanged: 0, invalid: 0, empty: 0 });
  });

  it("rolls back write failures without leaking SQL, numbers or IDs", async () => {
    const tables = fixtures();
    const before = structuredClone(tables);
    const { db, committed } = database(tables);
    db.bulkUpdate.mockImplementationOnce(async (table, values, where) => {
      Object.assign(tables[table].find((row) => row.id === where.id)!, values);
    }).mockRejectedValueOnce(new Error("SQL phone=081234567890 id=999 secret"));
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    await expect(migration.up(db, Sequelize)).rejects.toThrow(/^Phone normalization failed; check parent number collisions and database availability before retrying\.$/);
    expect(tables).toEqual(before);
    expect(committed()).toBe(false);
    expect(log).not.toHaveBeenCalled();
    await expect(migration.down()).rejects.toThrow("forward-only");
  });
});
