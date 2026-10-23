"use strict";

// Pesan WhatsApp pertama setelah tes terpadu membawa lampiran PDF ringkasan hasil; pesan perubahan tahap berikutnya hanya teks.
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("whatsapp_outbox", "with_report", { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false, after: "depression_status" });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn("whatsapp_outbox", "with_report");
  }
};
