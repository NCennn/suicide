"use strict";

// Perubahan status depresi oleh profesional beserta alasan wajibnya (Docs/06 keputusan P): satu baris = satu laporan peninjauan,
// ditulis di transaksi yang sama dengan perubahannya. Perubahan lama dipindahkan dari audit_logs tanpa alasan (saat itu belum wajib).
// whatsapp_outbox.status_change_id: pesan perubahan status membawa laporan peninjauan perubahan itu.
async function referencedIdType(queryInterface, Sequelize, table) {
  const [[column]] = await queryInterface.sequelize.query(
    "SELECT DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :table AND COLUMN_NAME = 'id'",
    { replacements: { table } }
  );
  return column && column.DATA_TYPE === "bigint" ? Sequelize.BIGINT.UNSIGNED : Sequelize.INTEGER.UNSIGNED;
}

const depressionStatuses = ["tidak_depresi", "ringan", "sedang_berat"];

module.exports = {
  async up(queryInterface, Sequelize) {
    const userIdType = await referencedIdType(queryInterface, Sequelize, "users");
    await queryInterface.createTable(
      "depression_status_changes",
      {
        id: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, autoIncrement: true, primaryKey: true },
        flow_id: {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: false,
          references: { model: "consultation_flows", key: "id" },
          onUpdate: "CASCADE",
          onDelete: "RESTRICT"
        },
        from_status: { type: Sequelize.ENUM(...depressionStatuses), allowNull: false },
        to_status: { type: Sequelize.ENUM(...depressionStatuses), allowNull: false },
        // NULL hanya untuk perubahan yang dipindahkan dari audit_logs.
        note: { type: Sequelize.TEXT, allowNull: true },
        changed_by: { type: userIdType, allowNull: false, references: { model: "users", key: "id" }, onUpdate: "CASCADE", onDelete: "RESTRICT" },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("NOW") },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("NOW") }
      },
      { engine: "InnoDB", charset: "utf8mb4", collate: "utf8mb4_unicode_ci" }
    );
    await queryInterface.addIndex("depression_status_changes", ["flow_id", "created_at"]);
    // JOIN: hanya baris log yang alur dan profesionalnya masih ada, agar constraint di atas tidak menggagalkan migration di tengah jalan.
    await queryInterface.sequelize.query(
      `INSERT INTO depression_status_changes (flow_id, from_status, to_status, changed_by, created_at, updated_at)
       SELECT a.target_id, JSON_UNQUOTE(JSON_EXTRACT(a.metadata, '$.from')), JSON_UNQUOTE(JSON_EXTRACT(a.metadata, '$.to')), a.actor_user_id, a.created_at, a.created_at
       FROM audit_logs a
       JOIN consultation_flows f ON f.id = a.target_id
       JOIN users u ON u.id = a.actor_user_id
       WHERE a.action = 'consultation.depression_status_changed' AND a.target_type = 'consultation_flow'
       ORDER BY a.id`
    );
    await queryInterface.addColumn("whatsapp_outbox", "status_change_id", {
      type: Sequelize.INTEGER.UNSIGNED,
      allowNull: true,
      references: { model: "depression_status_changes", key: "id" },
      onUpdate: "CASCADE",
      onDelete: "RESTRICT",
      after: "with_report"
    });
  },

  // Riwayat perubahan tetap ada di audit_logs, tetapi alasan yang ditulis profesional ikut terhapus: backup dulu sebelum rollback.
  async down(queryInterface) {
    await queryInterface.removeColumn("whatsapp_outbox", "status_change_id");
    await queryInterface.dropTable("depression_status_changes");
  }
};
