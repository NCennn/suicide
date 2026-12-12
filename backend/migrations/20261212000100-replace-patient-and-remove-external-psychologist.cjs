"use strict";

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // 1. Perluas ENUM terlebih dahulu agar nilai lama dan baru sama-sama valid saat migrasi data.
    await queryInterface.changeColumn("users", "role", {
      type: Sequelize.ENUM(
        "patient",
        "adolescent",
        "adolescent_cancer",
        "psychologist",
        "external_psychologist",
        "psychiatrist",
        "psychiatric_nurse",
        "parent",
        "admin"
      ),
      allowNull: false,
      defaultValue: "adolescent"
    });

    // 2. Migrasikan akun lama ke role pengganti.
    await queryInterface.sequelize.query(
      "UPDATE users SET role = 'adolescent', updated_at = NOW() WHERE role = 'patient'"
    );
    await queryInterface.sequelize.query(
      "UPDATE users SET role = 'psychologist', updated_at = NOW() WHERE role = 'external_psychologist'"
    );

    // 3. Persempit ENUM users.role ke daftar final.
    await queryInterface.changeColumn("users", "role", {
      type: Sequelize.ENUM(
        "adolescent",
        "adolescent_cancer",
        "psychologist",
        "psychiatrist",
        "psychiatric_nurse",
        "parent",
        "admin"
      ),
      allowNull: false,
      defaultValue: "adolescent"
    });

    // 4. Migrasikan status catatan pendampingan dan hapus nilai external_psychologist.
    await queryInterface.sequelize.query(
      "UPDATE follow_up_notes SET status = 'psychologist_referral', updated_at = NOW() WHERE status = 'external_psychologist'"
    );
    await queryInterface.changeColumn("follow_up_notes", "status", {
      type: Sequelize.ENUM(
        "no_action",
        "periodic_monitoring",
        "psychiatrist_referral",
        "completed",
        "psychologist_referral"
      ),
      allowNull: false,
      defaultValue: "no_action"
    });
  },

  async down() {
    throw new Error("Migrasi penghapusan role patient/external_psychologist bersifat forward-only; pulihkan dari backup bila diperlukan.");
  }
};
