"use strict";

// Kapan tiap pertanyaan video ditampilkan (ms sejak rekaman mulai), untuk memotong rekaman per pertanyaan.
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("video_sessions", "question_set_version", { type: Sequelize.STRING(40), allowNull: true, after: "transcript_engine" });
    await queryInterface.addColumn("video_sessions", "question_timeline", { type: Sequelize.JSON, allowNull: true, after: "question_set_version" });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn("video_sessions", "question_timeline");
    await queryInterface.removeColumn("video_sessions", "question_set_version");
  }
};
