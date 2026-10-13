"use strict";

// Transkrip speech-to-text rekaman video; masukan model prediksi (terpisah dari laporan DASS-21).
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("video_sessions", "transcript", { type: Sequelize.TEXT("medium"), allowNull: true, after: "storage_key" });
    await queryInterface.addColumn("video_sessions", "transcript_engine", {
      type: Sequelize.ENUM("on-device", "cloud"),
      allowNull: true,
      after: "transcript"
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn("video_sessions", "transcript_engine");
    await queryInterface.removeColumn("video_sessions", "transcript");
  }
};
