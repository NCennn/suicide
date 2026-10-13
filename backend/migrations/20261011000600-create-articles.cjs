"use strict";

// Tipe FK mengikuti tipe aktual kolom induk (INT UNSIGNED pada instalasi baru;
// database lama bisa berbeda), agar constraint selalu kompatibel.
async function referencedIdType(queryInterface, Sequelize, table) {
  const [[column]] = await queryInterface.sequelize.query(
    "SELECT DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :table AND COLUMN_NAME = 'id'",
    { replacements: { table } }
  );
  return column && column.DATA_TYPE === "bigint" ? Sequelize.BIGINT.UNSIGNED : Sequelize.INTEGER.UNSIGNED;
}

module.exports = {
  async up(queryInterface, Sequelize) {
    const userIdType = await referencedIdType(queryInterface, Sequelize, "users");
    await queryInterface.createTable("articles", {
      id: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, autoIncrement: true, primaryKey: true },
      author_id: {
        type: userIdType,
        allowNull: false,
        references: { model: "users", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT"
      },
      title: { type: Sequelize.STRING(180), allowNull: false },
      slug: { type: Sequelize.STRING(200), allowNull: false, unique: true },
      excerpt: { type: Sequelize.TEXT, allowNull: false },
      body: { type: Sequelize.TEXT, allowNull: false },
      status: { type: Sequelize.ENUM("draft", "published"), allowNull: false, defaultValue: "draft" },
      published_at: { type: Sequelize.DATE, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("NOW") },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("NOW") }
    }, { engine: "InnoDB", charset: "utf8mb4", collate: "utf8mb4_unicode_ci" });
    await queryInterface.addIndex("articles", ["status", "published_at"]);
    await queryInterface.addIndex("articles", ["author_id", "updated_at"]);
  },

  async down(queryInterface) {
    await queryInterface.dropTable("articles");
  }
};
