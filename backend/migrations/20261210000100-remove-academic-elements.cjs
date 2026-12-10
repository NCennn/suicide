"use strict";

async function dropForeignKeysTo(queryInterface, tableName, referencedTable) {
  const [constraints] = await queryInterface.sequelize.query(
    `SELECT CONSTRAINT_NAME AS name
     FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = :tableName
       AND REFERENCED_TABLE_NAME = :referencedTable`,
    { replacements: { tableName, referencedTable } }
  );
  for (const row of constraints) {
    await queryInterface.sequelize.query(`ALTER TABLE \`${tableName}\` DROP FOREIGN KEY \`${row.name}\``);
  }
}

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const tables = await queryInterface.showAllTables();
    const hasTable = (name) => tables.includes(name);

    // 1. Nonaktifkan akun role 'lecturer' lama agar tidak melanggar ENUM baru sekaligus menjaga integritas FK historis.
    await queryInterface.sequelize.query(
      "UPDATE users SET role = 'psychiatric_nurse', status = 'inactive', updated_at = NOW() WHERE role = 'lecturer'"
    );
    await queryInterface.changeColumn("users", "role", {
      type: Sequelize.ENUM(
        "patient",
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

    // 2. Hapus kolom akademik dari patient_profiles.
    const profileDesc = await queryInterface.describeTable("patient_profiles");
    for (const column of ["student_id", "university", "faculty", "study_program"]) {
      if (profileDesc[column]) {
        await queryInterface.removeColumn("patient_profiles", column);
      }
    }

    // 3. Simpan status risiko langsung di video_sessions.
    const videoDesc = await queryInterface.describeTable("video_sessions");
    if (!videoDesc.depression_status) {
      await queryInterface.addColumn("video_sessions", "depression_status", {
        type: Sequelize.ENUM("tidak_krisis", "krisis", "percobaan_bunuh_diri"),
        allowNull: true,
        after: "screening_report"
      });
    }
    if (hasTable("consultation_flows")) {
      await queryInterface.sequelize.query(
        `UPDATE video_sessions vs
         JOIN consultation_flows cf ON cf.video_session_id = vs.id
         SET vs.depression_status = cf.depression_status
         WHERE vs.depression_status IS NULL AND cf.depression_status IS NOT NULL`
      );
    }

    // 4. Pindahkan relasi depression_status_changes dari flow_id ke video_session_id.
    const changeDesc = await queryInterface.describeTable("depression_status_changes");
    if (!changeDesc.video_session_id) {
      await queryInterface.addColumn("depression_status_changes", "video_session_id", {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: true,
        after: "id"
      });
    }
    if (changeDesc.flow_id && hasTable("consultation_flows")) {
      await queryInterface.sequelize.query(
        `UPDATE depression_status_changes dsc
         JOIN consultation_flows cf ON cf.id = dsc.flow_id
         SET dsc.video_session_id = cf.video_session_id
         WHERE dsc.video_session_id IS NULL`
      );
      await queryInterface.sequelize.query(
        "DELETE FROM depression_status_changes WHERE video_session_id IS NULL"
      );
    }
    await queryInterface.changeColumn("depression_status_changes", "video_session_id", {
      type: Sequelize.INTEGER.UNSIGNED,
      allowNull: false
    });
    await dropForeignKeysTo(queryInterface, "depression_status_changes", "consultation_flows");
    if (changeDesc.flow_id) {
      await queryInterface.removeColumn("depression_status_changes", "flow_id");
    }
    await queryInterface.sequelize.query(
      `ALTER TABLE depression_status_changes
       ADD CONSTRAINT depression_status_changes_video_session_id_fk
       FOREIGN KEY (video_session_id) REFERENCES video_sessions (id) ON DELETE RESTRICT ON UPDATE CASCADE`
    );
    await queryInterface.addIndex("depression_status_changes", ["video_session_id", "created_at"], {
      name: "depression_status_changes_video_session_id_created_at"
    });

    // 5. Bersihkan whatsapp_outbox dari campus_leader dan flow_id/flow_status.
    await queryInterface.sequelize.query("DELETE FROM whatsapp_outbox WHERE recipient = 'campus_leader'");
    const outboxDesc = await queryInterface.describeTable("whatsapp_outbox");
    if (!outboxDesc.video_session_id) {
      await queryInterface.addColumn("whatsapp_outbox", "video_session_id", {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: true,
        after: "id"
      });
    }
    if (outboxDesc.flow_id && hasTable("consultation_flows")) {
      await queryInterface.sequelize.query(
        `UPDATE whatsapp_outbox wo
         JOIN consultation_flows cf ON cf.id = wo.flow_id
         SET wo.video_session_id = cf.video_session_id
         WHERE wo.video_session_id IS NULL`
      );
    }
    await dropForeignKeysTo(queryInterface, "whatsapp_outbox", "consultation_flows");
    if (outboxDesc.flow_id) {
      await queryInterface.removeColumn("whatsapp_outbox", "flow_id");
    }
    if (outboxDesc.flow_status) {
      await queryInterface.removeColumn("whatsapp_outbox", "flow_status");
    }
    await queryInterface.sequelize.query(
      `ALTER TABLE whatsapp_outbox
       ADD CONSTRAINT whatsapp_outbox_video_session_id_fk
       FOREIGN KEY (video_session_id) REFERENCES video_sessions (id) ON DELETE RESTRICT ON UPDATE CASCADE`
    );
    await queryInterface.changeColumn("whatsapp_outbox", "recipient", {
      type: Sequelize.ENUM("parent", "professional"),
      allowNull: false,
      defaultValue: "parent"
    });
    await queryInterface.changeColumn("whatsapp_outbox", "kind", {
      type: Sequelize.ENUM("consultation", "screening", "new_patient", "unread_message"),
      allowNull: false,
      defaultValue: "screening"
    });
    await queryInterface.sequelize.query(
      "UPDATE whatsapp_outbox SET kind = 'screening' WHERE kind = 'consultation'"
    );
    await queryInterface.changeColumn("whatsapp_outbox", "kind", {
      type: Sequelize.ENUM("screening", "new_patient", "unread_message"),
      allowNull: false,
      defaultValue: "screening"
    });

    // 6. Hapus tabel alur konsultasi dan kontak pimpinan kampus.
    await queryInterface.dropTable("consultation_flows");
    await queryInterface.dropTable("campus_leader_contacts");
  },

  async down() {
    throw new Error("Removal of academic tables and columns is forward-only; restore from backup if needed.");
  }
};
