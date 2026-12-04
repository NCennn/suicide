"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    const table = "parent_login_otps";
    const exists = (await queryInterface.showAllTables()).includes(table);
    if (exists) {
      const columns = await queryInterface.describeTable(table);
      const additions = {
        nonce: { type: Sequelize.STRING(64), allowNull: true },
        locked_until: { type: Sequelize.DATE, allowNull: true },
        sent_at: { type: Sequelize.DATE, allowNull: true },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP") },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP") }
      };
      for (const [name, definition] of Object.entries(additions)) {
        if (!columns[name]) await queryInterface.addColumn(table, name, definition);
      }
      // Skema OTP lama dipertahankan; kolom yang tidak lagi ditulis tidak boleh menghalangi INSERT baru.
      if (columns.challenge_id) await queryInterface.changeColumn(table, "challenge_id", { type: Sequelize.STRING(36), allowNull: true });
      if (columns.code_hash) await queryInterface.changeColumn(table, "code_hash", { type: Sequelize.STRING(64), allowNull: true });
      if (columns.consumed) await queryInterface.changeColumn(table, "consumed", { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false });
    } else await queryInterface.createTable(table, {
      id: { type: Sequelize.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
      user_id: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, unique: true, references: { model: "users", key: "id" }, onDelete: "CASCADE" },
      phone: { type: Sequelize.STRING(20), allowNull: false },
      nonce: { type: Sequelize.STRING(64), allowNull: true },
      expires_at: { type: Sequelize.DATE, allowNull: false },
      requested_at: { type: Sequelize.DATE, allowNull: false },
      locked_until: { type: Sequelize.DATE, allowNull: true },
      attempts: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
      delivery_attempts: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
      sent_at: { type: Sequelize.DATE, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false }
    }, { engine: "InnoDB", charset: "utf8mb4", collate: "utf8mb4_unicode_ci" });
    const indexes = await queryInterface.showIndex(table);
    if (!indexes.some((index) => index.fields.map((field) => field.attribute).join(",") === "sent_at,expires_at")) {
      await queryInterface.addIndex(table, ["sent_at", "expires_at"]);
    }
  },
  async down() {
    throw new Error("Migration OTP forward-only karena dapat memperbarui tabel lama; pulihkan backup yang telah diverifikasi bila diperlukan");
  }
};
