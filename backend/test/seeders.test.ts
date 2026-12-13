import { createRequire } from "node:module";
import argon2 from "argon2";
import { afterEach, describe, expect, it, vi } from "vitest";

const seed = createRequire(import.meta.url)("../seeders/20261204000100-care-team.cjs");
const accounts = ["psychiatrist", "psychologist", "psychiatric_nurse"].map((role, index) => ({
  email: `${role}@example.test`, fullName: `Test ${role}`, whatsapp: index === 1 ? "0812-3456-7890" : "+62 812-3456-7890", role
}));
function database(existing: { email: string }[] = []) {
  const transaction = {};
  return {
    sequelize: {
      transaction: vi.fn(async (work) => work(transaction)),
      query: vi.fn(async (sql: string, _options: { transaction: object; logging: boolean }) =>
        sql.startsWith("SELECT id") ? [[{ id: 42 }, { id: 43 }]] : [existing]
      )
    },
    bulkInsert: vi.fn(), bulkDelete: vi.fn(), bulkUpdate: vi.fn()
  };
}
afterEach(() => vi.unstubAllEnvs());

describe("combined account seeder (mock database)", () => {
  it.each(["development", "production"])("requires professional identities before any writes in %s", async (environment) => {
    vi.stubEnv("NODE_ENV", environment);
    vi.stubEnv("CARE_TEAM_ACCOUNTS", "");
    const db = database();
    await expect(seed.up(db)).rejects.toThrow("CARE_TEAM_ACCOUNTS");
    expect(db.bulkInsert).not.toHaveBeenCalled();
  });

  it("rejects invalid identities and demo-email collisions before writes", async () => {
    const db = database();
    for (const value of ["invalid", "[]", JSON.stringify([...accounts.slice(0, 2), accounts[0]]),
      JSON.stringify(accounts.map((user) => ({ ...user, whatsapp: "+14155552671" }))),
      JSON.stringify(accounts.map((user, index) => ({ ...user, email: index === 0 ? "admin@kalbu.test" : user.email })))]) {
      vi.stubEnv("CARE_TEAM_ACCOUNTS", value);
      await expect(seed.up(db)).rejects.toThrow();
    }
    expect(db.bulkInsert).not.toHaveBeenCalled();
  });

  it("creates three professionals and seven role demos with the same Argon2id password and a patient profile atomically", async () => {
    vi.stubEnv("CARE_TEAM_ACCOUNTS", JSON.stringify(accounts));
    vi.stubEnv("PROFESSIONAL_INITIAL_PASSWORD", "ignored-legacy-value");
    const db = database();
    await seed.up(db);
    const [table, rows, options] = db.bulkInsert.mock.calls[0];
    expect(table).toBe("users");
    expect(rows).toHaveLength(10);
    const professionals = rows.filter((row: { email: string }) => row.email.endsWith("@example.test"));
    const demos = rows.filter((row: { email: string }) => row.email.endsWith("@kalbu.test"));
    expect(professionals).toHaveLength(3);
    expect(professionals.every((row: { must_change_password: boolean; whatsapp: string }) => row.must_change_password && row.whatsapp === "6281234567890")).toBe(true);
    expect(demos.map((row: { role: string }) => row.role).sort()).toEqual([
      "admin", "adolescent", "adolescent_cancer", "parent", "psychiatric_nurse", "psychiatrist", "psychologist"
    ]);
    expect(demos.every((row: { whatsapp: string | null }) => row.whatsapp === null)).toBe(true);
    expect(new Set(rows.map((row: { password_hash: string }) => row.password_hash)).size).toBe(1);
    expect(rows[0].password_hash).toMatch(/^\$argon2id\$/);
    expect(await argon2.verify(rows[0].password_hash, "ChangeMe123!")).toBe(true);
    expect(options).toEqual({ transaction: {}, logging: false });
    expect(db.bulkInsert.mock.calls[1]).toEqual([
      "patient_profiles",
      [expect.objectContaining({ user_id: 42 }), expect.objectContaining({ user_id: 43 })],
      options
    ]);
    expect(db.sequelize.query.mock.calls.every((call) => call[1].transaction === options.transaction && call[1].logging === false)).toBe(true);
    const rerun = database(rows);
    await seed.up(rerun);
    expect(rerun.bulkInsert).not.toHaveBeenCalled();
    expect(rerun.bulkUpdate).not.toHaveBeenCalled();
    await expect(seed.down(db)).rejects.toThrow("tidak dapat di-undo");
    expect(db.bulkDelete).not.toHaveBeenCalled();
  });

  it("does not reset existing professional accounts or duplicate existing demos and profiles", async () => {
    vi.stubEnv("CARE_TEAM_ACCOUNTS", JSON.stringify(accounts));
    const first = database();
    await seed.up(first);
    const rows = first.bulkInsert.mock.calls[0][1];
    const existing = rows.filter((row: { email: string }) => row.email !== accounts[1].email && row.email !== accounts[2].email)
      .map((row: { email: string }) => ({ email: row.email.toUpperCase() }));
    const db = database(existing);
    await seed.up(db);
    expect(db.bulkInsert).toHaveBeenCalledTimes(1);
    expect(db.bulkInsert.mock.calls[0][1]).toHaveLength(2);
    expect(db.bulkUpdate).not.toHaveBeenCalled();
  });

  it("normalizes legacy external_psychologist role in CARE_TEAM_ACCOUNTS to psychologist", async () => {
    const legacyAccounts = accounts.map((account) =>
      account.role === "psychologist" ? { ...account, role: "external_psychologist" } : account
    );
    vi.stubEnv("CARE_TEAM_ACCOUNTS", JSON.stringify(legacyAccounts));
    const db = database();
    await seed.up(db);
    const rows = db.bulkInsert.mock.calls[0][1];
    expect(rows.find((row: { email: string }) => row.email === "psychologist@example.test")?.role).toBe("psychologist");
  });

  it("fails within the transaction if the new patient cannot be read back", async () => {
    vi.stubEnv("CARE_TEAM_ACCOUNTS", JSON.stringify(accounts));
    const db = database();
    db.sequelize.query = vi.fn(async (sql: string) => sql.startsWith("SELECT id") ? [[]] : [[]]);
    await expect(seed.up(db)).rejects.toThrow("Akun pasien uji tidak ditemukan");
  });
});
