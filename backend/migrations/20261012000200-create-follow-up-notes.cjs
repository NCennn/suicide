"use strict";

// Tipe FK mengikuti tipe aktual kolom induk (INT UNSIGNED pada instalasi baru;
// database lama bisa berbeda), agar constraint selalu kompatibel.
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
    const reportIdType = await referencedIdType(queryInterface, Sequelize, "questionnaire_reports");
    await queryInterface.createTable(
      "follow_up_notes",
      {
        id: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, autoIncrement: true, primaryKey: true },
        report_id: {
          type: reportIdType,
          allowNull: false,
          references: { model: "questionnaire_reports", key: "id" },
          onUpdate: "CASCADE",
          onDelete: "RESTRICT"
        },
        patient_id: {
          type: userIdType,
          allowNull: false,
          references: { model: "users", key: "id" },
          onUpdate: "CASCADE",
          onDelete: "RESTRICT"
        },
        author_id: {
          type: userIdType,
          allowNull: false,
          references: { model: "users", key: "id" },
          onUpdate: "CASCADE",
          onDelete: "RESTRICT"
        },
        status: {
          type: Sequelize.ENUM("no_action", "periodic_monitoring", "external_psychologist", "psychiatrist_referral", "completed"),
          allowNull: false,
          defaultValue: "no_action"
        },
        note: { type: Sequelize.TEXT, allowNull: false },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("NOW") },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("NOW") }
      },
      { engine: "InnoDB", charset: "utf8mb4", collate: "utf8mb4_unicode_ci" }
    );
    await queryInterface.addIndex("follow_up_notes", ["report_id", "created_at"]);
    await queryInterface.addIndex("follow_up_notes", ["patient_id", "created_at"]);
    await queryInterface.addIndex("follow_up_notes", ["author_id"]);
  },

  async down(queryInterface) {
    await queryInterface.dropTable("follow_up_notes");
  }
};
