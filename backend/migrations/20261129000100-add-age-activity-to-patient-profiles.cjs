"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("patient_profiles", "age", { type: Sequelize.TINYINT.UNSIGNED, allowNull: true });
    await queryInterface.addColumn("patient_profiles", "activity", { type: Sequelize.STRING(255), allowNull: true });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn("patient_profiles", "activity");
    await queryInterface.removeColumn("patient_profiles", "age");
  }
};
