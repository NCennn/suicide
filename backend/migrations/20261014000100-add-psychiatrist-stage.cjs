"use strict";

// Tahap ketiga alur konsultasi: psikolog internal dapat merujuk ke psikiater (role baru).
// Track "lecturer_then_psychologist" sengaja tidak di-rename; kini mencakup tahap psikiater.
const roles = ["patient", "lecturer", "psychologist", "admin"];
const statuses = ["with_lecturer", "with_psychologist", "completed"];

async function referencedIdType(queryInterface, Sequelize, table) {
  const [[column]] = await queryInterface.sequelize.query(
    "SELECT DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :table AND COLUMN_NAME = 'id'",
    { replacements: { table } }
  );
  return column && column.DATA_TYPE === "bigint" ? Sequelize.BIGINT.UNSIGNED : Sequelize.INTEGER.UNSIGNED;
}

module.exports = {
  async up(queryInterface, Sequelize) {
    const userIdType = await referencedIdType(queryInterface, Sequelize, "users");
    // MySQL menulis ulang seluruh daftar ENUM: nilai lama wajib tetap ada.
    await queryInterface.changeColumn("users", "role", { type: Sequelize.ENUM(...roles, "psychiatrist"), allowNull: false });
    await queryInterface.changeColumn("consultation_flows", "status", {
      type: Sequelize.ENUM(...statuses, "with_psychiatrist"),
      allowNull: false,
      defaultValue: "with_lecturer"
    });
    await queryInterface.changeColumn("whatsapp_outbox", "flow_status", { type: Sequelize.ENUM(...statuses, "with_psychiatrist"), allowNull: false });
    await queryInterface.addColumn("consultation_flows", "psychiatrist_recommended_by", {
      type: userIdType,
      allowNull: true,
      references: { model: "users", key: "id" },
      onUpdate: "CASCADE",
      onDelete: "RESTRICT",
      after: "recommended_at"
    });
    await queryInterface.addColumn("consultation_flows", "psychiatrist_recommended_at", {
      type: Sequelize.DATE,
      allowNull: true,
      after: "psychiatrist_recommended_by"
    });
  },

  // Hanya aman jika belum ada baris yang memakai "psychiatrist" / "with_psychiatrist".
  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn("consultation_flows", "psychiatrist_recommended_at");
    await queryInterface.removeColumn("consultation_flows", "psychiatrist_recommended_by");
    await queryInterface.changeColumn("whatsapp_outbox", "flow_status", { type: Sequelize.ENUM(...statuses), allowNull: false });
    await queryInterface.changeColumn("consultation_flows", "status", { type: Sequelize.ENUM(...statuses), allowNull: false, defaultValue: "with_lecturer" });
    await queryInterface.changeColumn("users", "role", { type: Sequelize.ENUM(...roles), allowNull: false });
  }
};
