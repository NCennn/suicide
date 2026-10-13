"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("articles", "cover_image_url", { type: Sequelize.STRING(255), allowNull: true, after: "excerpt" });
    await queryInterface.addColumn("articles", "source_name", { type: Sequelize.STRING(120), allowNull: true, after: "cover_image_url" });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn("articles", "source_name");
    await queryInterface.removeColumn("articles", "cover_image_url");
  }
};
