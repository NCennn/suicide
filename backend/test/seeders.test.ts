import { createRequire } from "node:module";
import argon2 from "argon2";
import { afterEach, describe, expect, it, vi } from "vitest";

const require = createRequire(import.meta.url);
const team = require("../seeders/20261204000100-care-team.cjs");
const demo = require("../seeders/20261009000100-demo-users.cjs");
const accounts = ["psychiatrist", "external_psychologist", "psychiatric_nurse"].map((role) => ({
  email: `${role}@example.test`, fullName: `Test ${role}`, whatsapp: "6281234567890", role
}));
function database(existing: { email: string }[] = []) {
  const transaction = {};
  return {
    sequelize: {
      transaction: vi.fn(async (work) => work(transaction)),
      query: vi.fn().mockResolvedValue([existing])
    },
    bulkInsert: vi.fn(), bulkDelete: vi.fn()
  };
}
afterEach(() => vi.unstubAllEnvs());

describe("account seeders (mock database)", () => {
  it("skips unconfigured team and rejects invalid accounts/password before writes", async () => {
    const db = database();
    vi.stubEnv("CARE_TEAM_ACCOUNTS", "");
    await team.up(db);
    expect(db.sequelize.transaction).not.toHaveBeenCalled();
    for (const value of ["invalid", "[]", JSON.stringify([...accounts.slice(0, 2), accounts[0]]),
      JSON.stringify(accounts.map((user) => ({ ...user, whatsapp: "+14155552671" })))]) {
      vi.stubEnv("CARE_TEAM_ACCOUNTS", value);
      await expect(team.up(db)).rejects.toThrow();
    }
    vi.stubEnv("CARE_TEAM_ACCOUNTS", JSON.stringify(accounts));
    vi.stubEnv("PROFESSIONAL_INITIAL_PASSWORD", "short");
    await expect(team.up(db)).rejects.toThrow("PROFESSIONAL_INITIAL_PASSWORD");
    expect(db.bulkInsert).not.toHaveBeenCalled();
  });

  it("inserts only missing accounts with Argon2id and mandatory password change in a transaction", async () => {
    vi.stubEnv("CARE_TEAM_ACCOUNTS", JSON.stringify(accounts.map((user, index) => ({ ...user, whatsapp: index === 1 ? "0812-3456-7890" : "+62 812-3456-7890" }))));
    vi.stubEnv("PROFESSIONAL_INITIAL_PASSWORD", "Test-only-password!");
    const db = database([{ email: accounts[0].email.toUpperCase() }]);
    await team.up(db);
    const [table, rows, options] = db.bulkInsert.mock.calls[0];
    expect(table).toBe("users");
    expect(rows).toHaveLength(2);
    expect(rows.map((row: { role: string }) => row.role)).toEqual(["external_psychologist", "psychiatric_nurse"]);
    expect(rows[0]).toMatchObject({ must_change_password: true, status: "active", whatsapp: "6281234567890" });
    expect(rows[0].password_hash).toMatch(/^\$argon2id\$/);
    expect(await argon2.verify(rows[0].password_hash, "Test-only-password!")).toBe(true);
    expect(options).toEqual({ transaction: {} });
    expect(db.sequelize.query.mock.calls[0][1].transaction).toBe(options.transaction);
    const rerun = database(accounts);
    await team.up(rerun);
    expect(rerun.bulkInsert).not.toHaveBeenCalled();
    await expect(team.down(db)).rejects.toThrow("tidak dapat di-undo");
    expect(db.bulkDelete).not.toHaveBeenCalled();
  });

  it("provides exactly one demo per current role without real WhatsApp numbers", async () => {
    const db = database();
    await demo.up(db);
    const rows = db.bulkInsert.mock.calls[0][1];
    expect(rows.map((row: { role: string }) => row.role).sort()).toEqual([
      "admin", "external_psychologist", "lecturer", "parent", "patient", "psychiatric_nurse", "psychiatrist", "psychologist"
    ]);
    expect(rows.every((row: { email: string; whatsapp?: string }) => row.email.endsWith("@kalbu.test") && !row.whatsapp)).toBe(true);
  });
});
