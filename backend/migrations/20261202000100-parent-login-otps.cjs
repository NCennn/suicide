"use strict";
module.exports = {
  async up(q, S) {
    await q.createTable("parent_login_otps", {
      id: { type: S.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true, allowNull: false },
      user_id: { type: S.INTEGER.UNSIGNED, allowNull: false, unique: true, references: { model: "users", key: "id" }, onDelete: "CASCADE" },
      challenge_id: { type: S.STRING(36), allowNull: false, unique: true },
      phone: { type: S.STRING(20), allowNull: false },
      code_hash: { type: S.STRING(64), allowNull: false },
      code_cipher: { type: S.TEXT, allowNull: true },
      expires_at: { type: S.DATE, allowNull: false },
      requested_at: { type: S.DATE, allowNull: false },
      attempts: { type: S.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
      delivery_attempts: { type: S.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
      consumed: { type: S.BOOLEAN, allowNull: false, defaultValue: false }
    }, { engine: "InnoDB", charset: "utf8mb4", collate: "utf8mb4_unicode_ci" });
  },
  async down(q) { await q.dropTable("parent_login_otps"); }
};
