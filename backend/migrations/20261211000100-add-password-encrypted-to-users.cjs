"use strict";

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const table = await queryInterface.describeTable("users");
    if (!table.password_encrypted) {
      await queryInterface.addColumn("users", "password_encrypted", {
        type: Sequelize.TEXT,
        allowNull: true
      });
    }
  },

  async down(queryInterface) {
    const table = await queryInterface.describeTable("users");
    if (table.password_encrypted) {
      await queryInterface.removeColumn("users", "password_encrypted");
    }
  }
};
