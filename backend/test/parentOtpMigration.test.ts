import { createRequire } from "node:module";
import Sequelize from "sequelize";
import { describe, expect, it, vi } from "vitest";

const migration = createRequire(import.meta.url)("../migrations/20261204000200-add-parent-login-otps.cjs");
function database(legacy: boolean) {
  const columns: Record<string, object> = legacy ? Object.fromEntries([
    "id", "user_id", "challenge_id", "phone", "code_hash", "code_cipher", "expires_at", "requested_at", "attempts", "delivery_attempts", "consumed"
  ].map((field) => [field, {}])) : {};
  const indexes: { fields: { attribute: string }[] }[] = [];
  return {
    showAllTables: vi.fn(async () => legacy ? ["parent_login_otps"] : []),
    describeTable: vi.fn(async () => ({ ...columns })),
    addColumn: vi.fn(async (_table, name, definition) => { columns[name] = definition; }),
    changeColumn: vi.fn(), createTable: vi.fn(),
    showIndex: vi.fn(async () => indexes),
    addIndex: vi.fn(async (_table, fields: string[]) => { indexes.push({ fields: fields.map((attribute) => ({ attribute })) }); })
  };
}

describe("parent OTP migration", () => {
  it("creates the current schema on a fresh database", async () => {
    const db = database(false);
    await migration.up(db, Sequelize);
    expect(db.createTable).toHaveBeenCalledWith("parent_login_otps", expect.objectContaining({
      id: expect.objectContaining({ primaryKey: true, autoIncrement: true }),
      user_id: expect.objectContaining({ unique: true, references: { model: "users", key: "id" } }),
      nonce: expect.objectContaining({ allowNull: true })
    }), expect.objectContaining({ engine: "InnoDB" }));
    expect(db.addColumn).not.toHaveBeenCalled();
    expect(db.addIndex).toHaveBeenCalledWith("parent_login_otps", ["sent_at", "expires_at"]);
  });

  it("upgrades a legacy table without recreating it or changing IDs, preserving existing challenge data", async () => {
    const db = database(true);
    await migration.up(db, Sequelize);
    expect(db.createTable).not.toHaveBeenCalled();
    expect(db.addColumn.mock.calls.map((call) => call[1])).toEqual(["nonce", "locked_until", "sent_at", "created_at", "updated_at"]);
    expect(db.changeColumn.mock.calls.map((call) => call[1])).toEqual(["challenge_id", "code_hash", "consumed"]);
    expect(db.changeColumn).toHaveBeenCalledWith("parent_login_otps", "code_hash", expect.objectContaining({ allowNull: true }));
    expect(db.changeColumn).toHaveBeenCalledWith("parent_login_otps", "consumed", expect.objectContaining({ defaultValue: false }));
    await migration.up(db, Sequelize);
    expect(db.addColumn).toHaveBeenCalledTimes(5);
    expect(db.addIndex).toHaveBeenCalledTimes(1);
    await expect(migration.down(db)).rejects.toThrow("forward-only");
  });
});
