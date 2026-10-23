"use strict";

// Tes terpadu (rekaman video lalu kuesioner dalam satu sesi), status depresi yang dapat diubah profesional,
// kontak pimpinan kampus penerima WhatsApp, dan voice/video note di chat.
async function referencedIdType(queryInterface, Sequelize, table) {
  const [[column]] = await queryInterface.sequelize.query(
    "SELECT DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :table AND COLUMN_NAME = 'id'",
    { replacements: { table } }
  );
  return column && column.DATA_TYPE === "bigint" ? Sequelize.BIGINT.UNSIGNED : Sequelize.INTEGER.UNSIGNED;
}

const tableOptions = { engine: "InnoDB", charset: "utf8mb4", collate: "utf8mb4_unicode_ci" };
const depressionStatuses = ["tidak_depresi", "ringan", "sedang_berat"];

module.exports = {
  async up(queryInterface, Sequelize) {
    const videoIdType = await referencedIdType(queryInterface, Sequelize, "video_sessions");
    // Kuesioner adalah tahap 2 dari rekaman video yang sama; satu rekaman hanya untuk satu kuesioner.
    await queryInterface.addColumn("questionnaire_sessions", "video_session_id", {
      type: videoIdType,
      allowNull: true,
      unique: true,
      after: "version_id",
      references: { model: "video_sessions", key: "id" },
      onUpdate: "CASCADE",
      onDelete: "RESTRICT"
    });
    // NULL = alur lama sebelum tes terpadu (tanpa consent pengiriman status ke orang tua/pimpinan kampus).
    await queryInterface.addColumn("consultation_flows", "depression_status", { type: Sequelize.ENUM(...depressionStatuses), allowNull: true, after: "status" });
    await queryInterface.addColumn("patient_profiles", "faculty", { type: Sequelize.STRING(160), allowNull: true, after: "university" });
    await queryInterface.addColumn("patient_profiles", "study_program", { type: Sequelize.STRING(160), allowNull: true, after: "faculty" });

    await queryInterface.createTable(
      "campus_leader_contacts",
      {
        id: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, autoIncrement: true, primaryKey: true },
        name: { type: Sequelize.STRING(120), allowNull: false },
        level: { type: Sequelize.ENUM("rector", "dean", "head_of_program"), allowNull: false },
        faculty: { type: Sequelize.STRING(160), allowNull: true },
        study_program: { type: Sequelize.STRING(160), allowNull: true },
        whatsapp: { type: Sequelize.STRING(20), allowNull: false },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("NOW") },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("NOW") }
      },
      tableOptions
    );

    await queryInterface.addColumn("whatsapp_outbox", "recipient", { type: Sequelize.ENUM("parent", "campus_leader"), allowNull: false, defaultValue: "parent", after: "to_number" });
    await queryInterface.addColumn("whatsapp_outbox", "depression_status", { type: Sequelize.ENUM(...depressionStatuses), allowNull: true, after: "flow_status" });

    // Berkas di storage privat; media_key (path di server) tidak pernah dikirim ke klien.
    await queryInterface.addColumn("messages", "media_kind", { type: Sequelize.ENUM("voice", "video"), allowNull: true, after: "body" });
    await queryInterface.addColumn("messages", "media_mime", { type: Sequelize.STRING(80), allowNull: true, after: "media_kind" });
    await queryInterface.addColumn("messages", "media_key", { type: Sequelize.STRING(255), allowNull: true, after: "media_mime" });
  },

  // Menghapus data kolom baru (status depresi, kontak pimpinan, lampiran chat); backup dulu bila perlu rollback.
  async down(queryInterface) {
    await queryInterface.removeColumn("messages", "media_key");
    await queryInterface.removeColumn("messages", "media_mime");
    await queryInterface.removeColumn("messages", "media_kind");
    await queryInterface.removeColumn("whatsapp_outbox", "depression_status");
    await queryInterface.removeColumn("whatsapp_outbox", "recipient");
    await queryInterface.dropTable("campus_leader_contacts");
    await queryInterface.removeColumn("patient_profiles", "study_program");
    await queryInterface.removeColumn("patient_profiles", "faculty");
    await queryInterface.removeColumn("consultation_flows", "depression_status");
    await queryInterface.removeColumn("questionnaire_sessions", "video_session_id");
  }
};
