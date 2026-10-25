"use strict";

// Notifikasi WhatsApp ke profesional: pasien baru dan pesan chat yang belum dibaca lebih dari 1 jam.
// Urutan sama dengan ENUM di database (tahap baru selalu ditambahkan di akhir oleh migration sebelumnya).
const statuses = ["with_lecturer", "with_psychologist", "completed", "with_psychiatrist", "with_external_psychologist"];

module.exports = {
  async up(queryInterface, Sequelize) {
    // Nomor WhatsApp profesional (diisi sendiri di profil); kosong = tidak menerima notifikasi WhatsApp.
    await queryInterface.addColumn("users", "whatsapp", { type: Sequelize.STRING(20), allowNull: true, after: "full_name" });

    // Waktu terakhir anggota membuka percakapan. Baris lama diisi NOW() agar riwayat chat lama tidak memicu pengingat sekaligus.
    await queryInterface.addColumn("conversation_members", "last_read_at", { type: Sequelize.DATE, allowNull: true, after: "joined_at" });
    await queryInterface.sequelize.query("UPDATE conversation_members SET last_read_at = NOW()");

    // Pesan ke profesional tidak terkait alur konsultasi.
    await queryInterface.changeColumn("whatsapp_outbox", "flow_id", { type: Sequelize.INTEGER.UNSIGNED, allowNull: true });
    await queryInterface.changeColumn("whatsapp_outbox", "flow_status", { type: Sequelize.ENUM(...statuses), allowNull: true });
    // MySQL menulis ulang seluruh daftar ENUM: nilai lama wajib tetap ada.
    await queryInterface.changeColumn("whatsapp_outbox", "recipient", {
      type: Sequelize.ENUM("parent", "campus_leader", "professional"),
      allowNull: false,
      defaultValue: "parent"
    });
    await queryInterface.addColumn("whatsapp_outbox", "kind", {
      type: Sequelize.ENUM("consultation", "new_patient", "unread_message"),
      allowNull: false,
      defaultValue: "consultation",
      after: "recipient"
    });
    await queryInterface.addColumn("whatsapp_outbox", "user_id", { type: Sequelize.INTEGER.UNSIGNED, allowNull: true, after: "kind" });
    await queryInterface.addColumn("whatsapp_outbox", "conversation_id", { type: Sequelize.INTEGER.UNSIGNED, allowNull: true, after: "user_id" });
    // Untuk cek pengingat yang sudah dikirim per profesional dan percakapan.
    await queryInterface.addIndex("whatsapp_outbox", ["kind", "user_id", "conversation_id"]);
  },

  // Menghapus antrean pesan ke profesional dulu; kolom lain kembali ke bentuk sebelumnya.
  async down(queryInterface, Sequelize) {
    await queryInterface.sequelize.query("DELETE FROM whatsapp_outbox WHERE recipient = 'professional'");
    await queryInterface.removeIndex("whatsapp_outbox", ["kind", "user_id", "conversation_id"]);
    await queryInterface.removeColumn("whatsapp_outbox", "conversation_id");
    await queryInterface.removeColumn("whatsapp_outbox", "user_id");
    await queryInterface.removeColumn("whatsapp_outbox", "kind");
    await queryInterface.changeColumn("whatsapp_outbox", "recipient", { type: Sequelize.ENUM("parent", "campus_leader"), allowNull: false, defaultValue: "parent" });
    await queryInterface.changeColumn("whatsapp_outbox", "flow_status", { type: Sequelize.ENUM(...statuses), allowNull: false });
    await queryInterface.changeColumn("whatsapp_outbox", "flow_id", { type: Sequelize.INTEGER.UNSIGNED, allowNull: false });
    await queryInterface.removeColumn("conversation_members", "last_read_at");
    await queryInterface.removeColumn("users", "whatsapp");
  }
};
