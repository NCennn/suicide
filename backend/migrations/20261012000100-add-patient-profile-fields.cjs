"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("patient_profiles", "university", { type: Sequelize.STRING(160), allowNull: true });
    await queryInterface.addColumn("patient_profiles", "sex", { type: Sequelize.ENUM("male", "female"), allowNull: true });
    await queryInterface.addColumn("patient_profiles", "phone", { type: Sequelize.STRING(32), allowNull: true });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn("patient_profiles", "phone");
    await queryInterface.removeColumn("patient_profiles", "sex");
    await queryInterface.removeColumn("patient_profiles", "university");
  }
};
