"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("questionnaire_versions", {
      id: { type: Sequelize.UUID, allowNull: false, primaryKey: true },
      code: { type: Sequelize.STRING(80), allowNull: false },
      title: { type: Sequelize.STRING(160), allowNull: false },
      status: { type: Sequelize.ENUM("draft", "active", "retired"), allowNull: false, defaultValue: "draft" },
      instrument_version: { type: Sequelize.STRING(80), allowNull: false },
      scoring_version: { type: Sequelize.STRING(80), allowNull: false },
      scoring_config: { type: Sequelize.JSON, allowNull: false },
      disclaimer: { type: Sequelize.TEXT, allowNull: false },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("NOW") },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("NOW") }
    });
    await queryInterface.addIndex("questionnaire_versions", ["code", "status"]);

    await queryInterface.createTable("questionnaire_questions", {
      id: { type: Sequelize.UUID, allowNull: false, primaryKey: true },
      version_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: "questionnaire_versions", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT"
      },
      item_number: { type: Sequelize.INTEGER, allowNull: false },
      prompt: { type: Sequelize.TEXT, allowNull: false },
      subscale: { type: Sequelize.STRING(40), allowNull: false },
      min_score: { type: Sequelize.INTEGER, allowNull: false },
      max_score: { type: Sequelize.INTEGER, allowNull: false },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("NOW") },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("NOW") }
    });
    await queryInterface.addIndex("questionnaire_questions", ["version_id", "item_number"], { unique: true });

    await queryInterface.createTable("questionnaire_sessions", {
      id: { type: Sequelize.UUID, allowNull: false, primaryKey: true },
      user_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: "users", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT"
      },
      version_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: "questionnaire_versions", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT"
      },
      status: { type: Sequelize.ENUM("in_progress", "completed"), allowNull: false, defaultValue: "in_progress" },
      started_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("NOW") },
      submitted_at: { type: Sequelize.DATE, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("NOW") },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("NOW") }
    });
    await queryInterface.addIndex("questionnaire_sessions", ["user_id", "status"]);

    await queryInterface.createTable("questionnaire_answers", {
      id: { type: Sequelize.UUID, allowNull: false, primaryKey: true },
      session_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: "questionnaire_sessions", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "CASCADE"
      },
      question_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: "questionnaire_questions", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT"
      },
      value: { type: Sequelize.INTEGER, allowNull: false },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("NOW") },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("NOW") }
    });
    await queryInterface.addIndex("questionnaire_answers", ["session_id", "question_id"], { unique: true });

    await queryInterface.createTable("questionnaire_reports", {
      id: { type: Sequelize.UUID, allowNull: false, primaryKey: true },
      session_id: {
        type: Sequelize.UUID,
        allowNull: false,
        unique: true,
        references: { model: "questionnaire_sessions", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT"
      },
      user_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: "users", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT"
      },
      version_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: "questionnaire_versions", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT"
      },
      status: { type: Sequelize.ENUM("completed"), allowNull: false, defaultValue: "completed" },
      scoring_version: { type: Sequelize.STRING(80), allowNull: false },
      scores: { type: Sequelize.JSON, allowNull: false },
      limitations: { type: Sequelize.TEXT, allowNull: false },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("NOW") },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("NOW") }
    });
    await queryInterface.addIndex("questionnaire_reports", ["user_id", "created_at"]);
  },

  async down(queryInterface) {
    await queryInterface.dropTable("questionnaire_reports");
    await queryInterface.dropTable("questionnaire_answers");
    await queryInterface.dropTable("questionnaire_sessions");
    await queryInterface.dropTable("questionnaire_questions");
    await queryInterface.dropTable("questionnaire_versions");
  }
};
