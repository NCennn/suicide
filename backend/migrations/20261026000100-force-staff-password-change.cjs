"use strict";

// Akun profesional dibuat admin dengan password dari admin; pemilik akun wajib menggantinya saat pertama masuk.
const staffRoles = "'lecturer', 'psychologist', 'external_psychologist', 'psychiatrist'";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("users", "must_change_password", { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false, after: "password_hash" });
    // Profesional yang sudah ada tapi belum pernah masuk diperlakukan sama dengan akun baru.
    await queryInterface.sequelize.query(
      `UPDATE users SET must_change_password = 1 WHERE role IN (${staffRoles})
       AND id NOT IN (SELECT actor_user_id FROM audit_logs WHERE action = 'auth.login' AND actor_user_id IS NOT NULL)`
    );
  },

  async down(queryInterface) {
    await queryInterface.removeColumn("users", "must_change_password");
  }
};
