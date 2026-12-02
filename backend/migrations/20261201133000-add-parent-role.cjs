"use strict";

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn("users", "role", {
      type: Sequelize.ENUM(
        "patient",
        "lecturer",
        "psychologist",
        "external_psychologist",
        "psychiatrist",
        "psychiatric_nurse",
        "parent",
        "admin"
      ),
      allowNull: false,
      defaultValue: "patient"
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.changeColumn("users", "role", {
      type: Sequelize.ENUM(
        "patient",
        "lecturer",
        "psychologist",
        "external_psychologist",
        "psychiatrist",
        "psychiatric_nurse",
        "admin"
      ),
      allowNull: false,
      defaultValue: "patient"
    });
  }
};
