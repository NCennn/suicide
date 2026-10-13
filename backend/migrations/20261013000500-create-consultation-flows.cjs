"use strict";

// Alur konsultasi berurutan per laporan DASS-21 (dosen dulu, psikolog setelah rekomendasi dosen)
// + antrean WhatsApp ke orang tua yang dikirim oleh worker terpisah.
async function referencedIdType(queryInterface, Sequelize, table) {
  const [[column]] = await queryInterface.sequelize.query(
    "SELECT DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :table AND COLUMN_NAME = 'id'",
    { replacements: { table } }
  );
  return column && column.DATA_TYPE === "bigint" ? Sequelize.BIGINT.UNSIGNED : Sequelize.INTEGER.UNSIGNED;
}

const tableOptions = { engine: "InnoDB", charset: "utf8mb4", collate: "utf8mb4_unicode_ci" };

module.exports = {
  async up(queryInterface, Sequelize) {
    const userIdType = await referencedIdType(queryInterface, Sequelize, "users");
    const reportIdType = await referencedIdType(queryInterface, Sequelize, "questionnaire_reports");
    const userRef = { references: { model: "users", key: "id" }, onUpdate: "CASCADE", onDelete: "RESTRICT" };

    // Nomor WhatsApp orang tua, hanya digit berawalan kode negara (mis. 6281234567890).
    await queryInterface.addColumn("patient_profiles", "parent_whatsapp", { type: Sequelize.STRING(20), allowNull: true, after: "phone" });

    await queryInterface.createTable(
      "consultation_flows",
      {
        id: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, autoIncrement: true, primaryKey: true },
        report_id: {
          type: reportIdType,
          allowNull: false,
          unique: true,
          references: { model: "questionnaire_reports", key: "id" },
          onUpdate: "CASCADE",
          onDelete: "RESTRICT"
        },
        patient_id: { type: userIdType, allowNull: false, ...userRef },
        track: { type: Sequelize.ENUM("lecturer_only", "lecturer_then_psychologist"), allowNull: false },
        status: { type: Sequelize.ENUM("with_lecturer", "with_psychologist", "completed"), allowNull: false, defaultValue: "with_lecturer" },
        recommended_by: { type: userIdType, allowNull: true, ...userRef },
        recommended_at: { type: Sequelize.DATE, allowNull: true },
        completed_by: { type: userIdType, allowNull: true, ...userRef },
        completed_at: { type: Sequelize.DATE, allowNull: true },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("NOW") },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("NOW") }
      },
      tableOptions
    );
    await queryInterface.addIndex("consultation_flows", ["patient_id", "status"]);

    await queryInterface.createTable(
      "whatsapp_outbox",
      {
        id: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, autoIncrement: true, primaryKey: true },
        flow_id: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: false,
          references: { model: "consultation_flows", key: "id" },
          onUpdate: "CASCADE",
          onDelete: "RESTRICT"
        },
        to_number: { type: Sequelize.STRING(20), allowNull: false },
        flow_status: { type: Sequelize.ENUM("with_lecturer", "with_psychologist", "completed"), allowNull: false },
        status: { type: Sequelize.ENUM("pending", "sent", "failed"), allowNull: false, defaultValue: "pending" },
        attempts: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
        last_error: { type: Sequelize.STRING(255), allowNull: true },
        sent_at: { type: Sequelize.DATE, allowNull: true },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("NOW") },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("NOW") }
      },
      tableOptions
    );
    await queryInterface.addIndex("whatsapp_outbox", ["status", "id"]);
    await queryInterface.addIndex("whatsapp_outbox", ["flow_id"]);
  },

  async down(queryInterface) {
    await queryInterface.dropTable("whatsapp_outbox");
    await queryInterface.dropTable("consultation_flows");
    await queryInterface.removeColumn("patient_profiles", "parent_whatsapp");
  }
};
