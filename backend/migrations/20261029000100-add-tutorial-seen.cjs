"use strict";

// Video panduan per peran tampil sekali saat dashboard pertama dibuka; semua akun lama juga belum pernah melihatnya.
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("users", "tutorial_seen", { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false, after: "must_change_password" });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn("users", "tutorial_seen");
  }
};
