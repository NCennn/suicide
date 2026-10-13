"use strict";

// Migration konversi ID (20261010000500) men-drop kolom FK lama, sehingga MySQL ikut menghapus
// kolom itu dari indeks unik. Migration ini memulihkan indeks unik yang dimaksud skema awal.
const indexes = [
  ["questionnaire_questions", ["version_id", "item_number"], "questionnaire_questions_version_item_unique"],
  ["questionnaire_answers", ["session_id", "question_id"], "questionnaire_answers_session_question_unique"],
  ["questionnaire_reports", ["session_id"], "questionnaire_reports_session_unique"],
  ["patient_profiles", ["user_id"], "patient_profiles_user_unique"],
  ["conversation_members", ["conversation_id", "user_id"], "conversation_members_conversation_user_unique"]
];

async function indexNames(queryInterface, table) {
  const [rows] = await queryInterface.sequelize.query(
    "SELECT DISTINCT INDEX_NAME AS name FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :table",
    { replacements: { table } }
  );
  return new Set(rows.map((row) => row.name));
}

module.exports = {
  async up(queryInterface) {
    // Indeks lama yang menyusut menjadi unik pada item_number saja (memblokir versi kuesioner kedua).
    if ((await indexNames(queryInterface, "questionnaire_questions")).has("questionnaire_questions_version_id_item_number")) {
      await queryInterface.removeIndex("questionnaire_questions", "questionnaire_questions_version_id_item_number");
    }
    for (const [table, fields, name] of indexes) {
      if (!(await indexNames(queryInterface, table)).has(name)) {
        await queryInterface.addIndex(table, fields, { unique: true, name });
      }
    }
  },

  async down(queryInterface) {
    for (const [table, fields, name] of indexes) {
      if (!(await indexNames(queryInterface, table)).has(name)) continue;
      // MySQL melepas indeks FK otomatis saat indeks unik bisa menggantikannya; sediakan pengganti dulu.
      await queryInterface.addIndex(table, [fields[0]], { name: `${name}_fk` });
      await queryInterface.removeIndex(table, name);
    }
  }
};
