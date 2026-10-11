"use strict";

const tables = [
  "users",
  "patient_profiles",
  "consents",
  "audit_logs",
  "questionnaire_versions",
  "questionnaire_questions",
  "questionnaire_sessions",
  "questionnaire_answers",
  "questionnaire_reports",
  "video_sessions",
  "conversations",
  "messages",
  "assignments",
  "notifications"
];

const foreignKeyColumns = [
  ["patient_profiles", "user_id", "users"],
  ["consents", "user_id", "users"],
  ["audit_logs", "actor_user_id", "users"],
  ["questionnaire_questions", "version_id", "questionnaire_versions"],
  ["questionnaire_sessions", "user_id", "users"],
  ["questionnaire_sessions", "version_id", "questionnaire_versions"],
  ["questionnaire_answers", "session_id", "questionnaire_sessions"],
  ["questionnaire_answers", "question_id", "questionnaire_questions"],
  ["questionnaire_reports", "session_id", "questionnaire_sessions"],
  ["questionnaire_reports", "user_id", "users"],
  ["questionnaire_reports", "version_id", "questionnaire_versions"],
  ["video_sessions", "user_id", "users"],
  ["conversations", "created_by", "users"],
  ["conversation_members", "conversation_id", "conversations"],
  ["conversation_members", "user_id", "users"],
  ["messages", "conversation_id", "conversations"],
  ["messages", "sender_id", "users"],
  ["assignments", "patient_id", "users"],
  ["assignments", "professional_id", "users"],
  ["assignments", "conversation_id", "conversations"],
  ["assignments", "assigned_by", "users"],
  ["notifications", "user_id", "users"]
];

const auditTargetTables = {
  user: "users",
  patient_profile: "patient_profiles",
  consent: "consents",
  questionnaire_version: "questionnaire_versions",
  questionnaire_question: "questionnaire_questions",
  questionnaire_session: "questionnaire_sessions",
  questionnaire_answer: "questionnaire_answers",
  questionnaire_report: "questionnaire_reports",
  video_session: "video_sessions",
  conversation: "conversations",
  message: "messages",
  assignment: "assignments",
  notification: "notifications"
};

const nullableForeignKeys = new Set(["audit_logs.actor_user_id"]);

function identifier(value) {
  return `\`${value.replaceAll("`", "``")}\``;
}

module.exports = {
  async up(queryInterface) {
    const sequelize = queryInterface.sequelize;
    const [foreignKeys] = await sequelize.query(
      `SELECT k.TABLE_NAME, k.CONSTRAINT_NAME, k.COLUMN_NAME, k.REFERENCED_TABLE_NAME, k.REFERENCED_COLUMN_NAME, r.UPDATE_RULE, r.DELETE_RULE
       FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE k
       JOIN INFORMATION_SCHEMA.REFERENTIAL_CONSTRAINTS r
         ON r.CONSTRAINT_SCHEMA = k.CONSTRAINT_SCHEMA AND r.CONSTRAINT_NAME = k.CONSTRAINT_NAME
       WHERE k.CONSTRAINT_SCHEMA = DATABASE() AND k.REFERENCED_TABLE_NAME IS NOT NULL`
    );

    await sequelize.query("SET FOREIGN_KEY_CHECKS = 0");
    try {
      for (const table of tables) {
        await sequelize.query(
          `ALTER TABLE ${identifier(table)} ADD COLUMN ${identifier("id_new")} INT UNSIGNED NOT NULL AUTO_INCREMENT UNIQUE`
        );
      }
      await sequelize.query(
        `ALTER TABLE ${identifier("conversation_members")} ADD COLUMN ${identifier("id")} INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY`
      );

      for (const table of [...tables, "conversation_members"]) {
        await sequelize.query(
          `CREATE TEMPORARY TABLE ${identifier(`kalbu_id_map_${table}`)} AS
           SELECT ${identifier("id")} AS ${identifier("old_id")}, ${identifier(table === "conversation_members" ? "id" : "id_new")} AS ${identifier("new_id")}
           FROM ${identifier(table)}`
        );
      }

      for (const [table, column, parent] of foreignKeyColumns) {
        const newColumn = `${column}_new`;
        await sequelize.query(`ALTER TABLE ${identifier(table)} ADD COLUMN ${identifier(newColumn)} INT UNSIGNED NULL`);
        await sequelize.query(
          `UPDATE ${identifier(table)} child
           JOIN ${identifier(`kalbu_id_map_${parent}`)} parent ON child.${identifier(column)} = parent.${identifier("old_id")}
           SET child.${identifier(newColumn)} = parent.${identifier("new_id")}`
        );
        const [[unresolved]] = await sequelize.query(
          `SELECT COUNT(*) AS count FROM ${identifier(table)}
           WHERE ${identifier(column)} IS NOT NULL AND ${identifier(newColumn)} IS NULL`
        );
        if (Number(unresolved.count) !== 0) {
          throw new Error(`Cannot map ${table}.${column}: ${unresolved.count} row(s) unresolved`);
        }
      }

      await sequelize.query(`ALTER TABLE ${identifier("audit_logs")} ADD COLUMN ${identifier("target_id_new")} INT UNSIGNED NULL`);
      for (const [targetType, table] of Object.entries(auditTargetTables)) {
        await sequelize.query(
          `UPDATE ${identifier("audit_logs")} audit
           JOIN ${identifier(`kalbu_id_map_${table}`)} target ON audit.${identifier("target_id")} = target.${identifier("old_id")}
           SET audit.${identifier("target_id_new")} = target.${identifier("new_id")}
           WHERE audit.${identifier("target_type")} = :targetType`,
          { replacements: { targetType } }
        );
      }
      const [[unresolvedAudit]] = await sequelize.query(
        `SELECT COUNT(*) AS count FROM ${identifier("audit_logs")}
         WHERE ${identifier("target_id")} IS NOT NULL AND ${identifier("target_id_new")} IS NULL`
      );
      if (Number(unresolvedAudit.count) !== 0) {
        throw new Error(`Cannot map audit_logs.target_id: ${unresolvedAudit.count} row(s) unresolved`);
      }

      for (const foreignKey of foreignKeys) {
        await sequelize.query(
          `ALTER TABLE ${identifier(foreignKey.TABLE_NAME)} DROP FOREIGN KEY ${identifier(foreignKey.CONSTRAINT_NAME)}`
        );
      }

      for (const table of tables) {
        await sequelize.query(`ALTER TABLE ${identifier(table)} DROP PRIMARY KEY, DROP COLUMN ${identifier("id")}`);
        await sequelize.query(
          `ALTER TABLE ${identifier(table)} CHANGE COLUMN ${identifier("id_new")} ${identifier("id")} INT UNSIGNED NOT NULL AUTO_INCREMENT, ADD PRIMARY KEY (${identifier("id")})`
        );
      }

      for (const [table, column] of foreignKeyColumns) {
        await sequelize.query(`ALTER TABLE ${identifier(table)} DROP COLUMN ${identifier(column)}`);
        await sequelize.query(
          `ALTER TABLE ${identifier(table)} CHANGE COLUMN ${identifier(`${column}_new`)} ${identifier(column)} INT UNSIGNED NULL`
        );
        const nullability = nullableForeignKeys.has(`${table}.${column}`) ? "NULL" : "NOT NULL";
        await sequelize.query(`ALTER TABLE ${identifier(table)} MODIFY COLUMN ${identifier(column)} INT UNSIGNED ${nullability}`);
      }

      await sequelize.query(`ALTER TABLE ${identifier("audit_logs")} DROP COLUMN ${identifier("target_id")}`);
      await sequelize.query(
        `ALTER TABLE ${identifier("audit_logs")} CHANGE COLUMN ${identifier("target_id_new")} ${identifier("target_id")} INT UNSIGNED NULL`
      );

      for (const foreignKey of foreignKeys) {
        await sequelize.query(
          `ALTER TABLE ${identifier(foreignKey.TABLE_NAME)} ADD CONSTRAINT ${identifier(foreignKey.CONSTRAINT_NAME)}
           FOREIGN KEY (${identifier(foreignKey.COLUMN_NAME)}) REFERENCES ${identifier(foreignKey.REFERENCED_TABLE_NAME)} (${identifier("id")})
           ON UPDATE ${foreignKey.UPDATE_RULE} ON DELETE ${foreignKey.DELETE_RULE}`
        );
      }
    } finally {
      await sequelize.query("SET FOREIGN_KEY_CHECKS = 1");
    }
  },

  async down() {
    throw new Error("This ID conversion is intentionally irreversible; restore the database backup to roll back.");
  }
};
