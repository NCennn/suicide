"use strict";

// Hasil uji coba model skrining dan hitungan ekspresi wajah (overlay) per rekaman video.
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("video_sessions", "expression_summary", { type: Sequelize.JSON, allowNull: true, after: "question_timeline" });
    await queryInterface.addColumn("video_sessions", "screening_report", { type: Sequelize.JSON, allowNull: true, after: "expression_summary" });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn("video_sessions", "screening_report");
    await queryInterface.removeColumn("video_sessions", "expression_summary");
  }
};
