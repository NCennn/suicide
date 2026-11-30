"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("patient_profiles", "age", { type: Sequelize.INTEGER.UNSIGNED, allowNull: true });
    await queryInterface.addColumn("patient_profiles", "activity", { type: Sequelize.STRING(160), allowNull: true });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn("patient_profiles", "activity");
    await queryInterface.removeColumn("patient_profiles", "age");
  }
};
