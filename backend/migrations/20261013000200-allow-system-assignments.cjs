"use strict";

// assigned_by NULL = penugasan otomatis oleh sistem (dari hasil DASS-21). Tipe kolom dipertahankan apa adanya.
async function columnType(queryInterface) {
  const [[column]] = await queryInterface.sequelize.query(
    "SELECT COLUMN_TYPE AS type FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'assignments' AND COLUMN_NAME = 'assigned_by'"
  );
  return column.type;
}

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(`ALTER TABLE assignments MODIFY assigned_by ${await columnType(queryInterface)} NULL`);
  },

  async down(queryInterface) {
    const [[row]] = await queryInterface.sequelize.query("SELECT COUNT(*) AS n FROM assignments WHERE assigned_by IS NULL");
    if (Number(row.n) > 0) throw new Error("Ada penugasan otomatis (assigned_by NULL); tetapkan admin sebelum rollback.");
    await queryInterface.sequelize.query(`ALTER TABLE assignments MODIFY assigned_by ${await columnType(queryInterface)} NOT NULL`);
  }
};
