"use strict";

// Alur menjadi dosen -> psikolog internal (role "psychologist") -> psikolog (role baru "external_psychologist") -> psikiater.
const roles = ["patient", "lecturer", "psychologist", "admin", "psychiatrist"];
const statuses = ["with_lecturer", "with_psychologist", "completed", "with_psychiatrist"];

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
    await queryInterface.changeColumn("users", "role", { type: Sequelize.ENUM(...roles, "external_psychologist"), allowNull: false });
    await queryInterface.changeColumn("consultation_flows", "status", {
      type: Sequelize.ENUM(...statuses, "with_external_psychologist"),
      allowNull: false,
      defaultValue: "with_lecturer"
    });
    await queryInterface.changeColumn("whatsapp_outbox", "flow_status", { type: Sequelize.ENUM(...statuses, "with_external_psychologist"), allowNull: false });
    await queryInterface.addColumn("consultation_flows", "external_psychologist_recommended_by", {
      type: userIdType,
      allowNull: true,
      after: "recommended_at"
    });
    // Nama FK bawaan Sequelize untuk kolom ini melebihi batas 64 karakter MySQL.
    await queryInterface.addConstraint("consultation_flows", {
      fields: ["external_psychologist_recommended_by"],
      type: "foreign key",
      name: "consultation_flows_external_psychologist_by_fk",
      references: { table: "users", field: "id" },
      onUpdate: "CASCADE",
      onDelete: "RESTRICT"
    });
    await queryInterface.addColumn("consultation_flows", "external_psychologist_recommended_at", {
      type: Sequelize.DATE,
      allowNull: true,
      after: "external_psychologist_recommended_by"
    });
  },

  // Hanya aman jika belum ada baris yang memakai "external_psychologist" / "with_external_psychologist".
  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn("consultation_flows", "external_psychologist_recommended_at");
    await queryInterface.removeConstraint("consultation_flows", "consultation_flows_external_psychologist_by_fk");
    await queryInterface.removeColumn("consultation_flows", "external_psychologist_recommended_by");
    await queryInterface.changeColumn("whatsapp_outbox", "flow_status", { type: Sequelize.ENUM(...statuses), allowNull: false });
    await queryInterface.changeColumn("consultation_flows", "status", { type: Sequelize.ENUM(...statuses), allowNull: false, defaultValue: "with_lecturer" });
    await queryInterface.changeColumn("users", "role", { type: Sequelize.ENUM(...roles), allowNull: false });
  }
};
