"use strict";

// Alur konsultasi juga bisa berasal dari laporan rekaman video: tepat satu dari report_id / video_session_id terisi.
async function referencedIdType(queryInterface, Sequelize, table) {
  const [[column]] = await queryInterface.sequelize.query(
    "SELECT DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :table AND COLUMN_NAME = 'id'",
    { replacements: { table } }
  );
  return column && column.DATA_TYPE === "bigint" ? Sequelize.BIGINT.UNSIGNED : Sequelize.INTEGER.UNSIGNED;
}

module.exports = {
  async up(queryInterface, Sequelize) {
    const reportIdType = await referencedIdType(queryInterface, Sequelize, "questionnaire_reports");
    const videoIdType = await referencedIdType(queryInterface, Sequelize, "video_sessions");
    // MySQL tetap mempertahankan FK dan indeks unik report_id saat hanya NULL-ability yang diubah.
    await queryInterface.changeColumn("consultation_flows", "report_id", { type: reportIdType, allowNull: true });
    await queryInterface.addColumn("consultation_flows", "video_session_id", {
      type: videoIdType,
      allowNull: true,
      unique: true,
      after: "report_id",
      references: { model: "video_sessions", key: "id" },
      onUpdate: "CASCADE",
      onDelete: "RESTRICT"
    });
  },

  // Gagal bila sudah ada alur dari video (report_id NULL); hapus alur tersebut dulu bila memang perlu rollback.
  async down(queryInterface, Sequelize) {
    const reportIdType = await referencedIdType(queryInterface, Sequelize, "questionnaire_reports");
    await queryInterface.removeColumn("consultation_flows", "video_session_id");
    await queryInterface.changeColumn("consultation_flows", "report_id", { type: reportIdType, allowNull: false });
  }
};
