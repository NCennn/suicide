"use strict";

module.exports = {
  async up(queryInterface) {
    const now = new Date();
    await queryInterface.bulkInsert("questionnaire_versions", [
      {
        code: "DASS21",
        title: "DASS-21 Draft - Menunggu Validasi Institusi",
        status: "draft",
        instrument_version: "OPEN_QUESTION",
        scoring_version: "OPEN_QUESTION",
        scoring_config: JSON.stringify({ multiplier: 2, note: "OPEN QUESTION: mapping, wording, kategori, dan test vector klinis belum disahkan." }),
        disclaimer: "DASS-21 adalah instrumen skrining, bukan diagnosis. Versi ini belum aktif karena redaksi dan aturan skoring harus disahkan terlebih dahulu.",
        created_at: now,
        updated_at: now
      }
    ]);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete("questionnaire_versions", { code: "DASS21", status: "draft" });
  }
};
