"use strict";

// Catatan wajib saat merujuk atau menyelesaikan alur disimpan sebagai catatan pendampingan;
// rujukan dosen ke psikolog internal butuh status baru. Ditambahkan di akhir ENUM agar urutan nilai lama tidak berubah.
const statuses = ["no_action", "periodic_monitoring", "external_psychologist", "psychiatrist_referral", "completed"];

module.exports = {
  async up(queryInterface, Sequelize) {
    // MySQL menulis ulang seluruh daftar ENUM: nilai lama wajib tetap ada.
    await queryInterface.changeColumn("follow_up_notes", "status", {
      type: Sequelize.ENUM(...statuses, "psychologist_referral"),
      allowNull: false,
      defaultValue: "no_action"
    });
  },

  // Hanya aman jika belum ada baris yang memakai "psychologist_referral".
  async down(queryInterface, Sequelize) {
    await queryInterface.changeColumn("follow_up_notes", "status", { type: Sequelize.ENUM(...statuses), allowNull: false, defaultValue: "no_action" });
  }
};
