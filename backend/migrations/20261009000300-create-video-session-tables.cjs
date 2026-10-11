"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("video_sessions", {
      id: { type: Sequelize.UUID, allowNull: false, primaryKey: true },
      user_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: "users", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT"
      },
      status: { type: Sequelize.ENUM("recording", "recorded", "failed"), allowNull: false, defaultValue: "recording" },
      consent_policy_version: { type: Sequelize.STRING(40), allowNull: false },
      mime_type: { type: Sequelize.STRING(80), allowNull: true },
      duration_ms: { type: Sequelize.INTEGER.UNSIGNED, allowNull: true },
      byte_size: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true },
      storage_key: { type: Sequelize.STRING(255), allowNull: true },
      started_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("NOW") },
      recorded_at: { type: Sequelize.DATE, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("NOW") },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("NOW") }
    });
    await queryInterface.addIndex("video_sessions", ["user_id", "status"]);
  },

  async down(queryInterface) {
    await queryInterface.dropTable("video_sessions");
  }
};
