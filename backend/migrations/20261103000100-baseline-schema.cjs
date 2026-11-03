"use strict";

// Skema awal Deteksi Bunuh Diri: turunan skema akhir Kalbu (25 migration) tanpa tabel DASS-21.
// Semua tabel: id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY; semua foreign key INT UNSIGNED.
// Konsultasi berasal dari rekaman video (kelas model SVM), bukan dari laporan kuesioner.
// Nama kolom/tabel depression_status* dipertahankan agar kode Kalbu tidak perlu diganti nama; isinya kelas risiko.
const riskStatus = "ENUM('tidak_krisis','krisis','percobaan_bunuh_diri')";
const flowStatus = "ENUM('with_lecturer','with_psychologist','with_external_psychologist','with_psychiatrist','completed')";
const timestamps = `
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP`;
const id = "id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY";
const fk = (column, table, onDelete = "RESTRICT") =>
  `FOREIGN KEY (${column}) REFERENCES ${table} (id) ON DELETE ${onDelete} ON UPDATE CASCADE`;

// Urutan = urutan dependensi foreign key; down menghapus dari belakang.
const tables = {
  users: `
    ${id},
    email VARCHAR(254) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    must_change_password TINYINT(1) NOT NULL DEFAULT 0,
    tutorial_seen TINYINT(1) NOT NULL DEFAULT 0,
    full_name VARCHAR(120) NOT NULL,
    whatsapp VARCHAR(20) NULL,
    role ENUM('patient','lecturer','psychologist','external_psychologist','psychiatrist','admin') NOT NULL,
    status ENUM('active','inactive') NOT NULL DEFAULT 'active',
    ${timestamps},
    KEY users_role (role),
    KEY users_status (status)`,

  patient_profiles: `
    ${id},
    user_id INT UNSIGNED NOT NULL UNIQUE,
    student_id VARCHAR(64) NULL UNIQUE,
    university VARCHAR(160) NULL,
    faculty VARCHAR(160) NULL,
    study_program VARCHAR(160) NULL,
    sex ENUM('male','female') NULL,
    phone VARCHAR(32) NULL,
    parent_whatsapp VARCHAR(20) NULL,
    ${timestamps},
    ${fk("user_id", "users", "CASCADE")}`,

  consents: `
    ${id},
    user_id INT UNSIGNED NOT NULL,
    type ENUM('video','communication') NOT NULL,
    policy_version VARCHAR(40) NOT NULL,
    status ENUM('granted','withdrawn') NOT NULL,
    decided_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ${timestamps},
    KEY consents_user_id_type_status (user_id, type, status),
    ${fk("user_id", "users")}`,

  conversations: `
    ${id},
    created_by INT UNSIGNED NOT NULL,
    subject VARCHAR(160) NULL,
    ${timestamps},
    ${fk("created_by", "users")}`,

  conversation_members: `
    ${id},
    conversation_id INT UNSIGNED NOT NULL,
    user_id INT UNSIGNED NOT NULL,
    joined_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_read_at DATETIME NULL,
    UNIQUE KEY conversation_members_conversation_user_unique (conversation_id, user_id),
    ${fk("conversation_id", "conversations", "CASCADE")},
    ${fk("user_id", "users")}`,

  messages: `
    ${id},
    conversation_id INT UNSIGNED NOT NULL,
    sender_id INT UNSIGNED NOT NULL,
    body TEXT NOT NULL,
    media_kind ENUM('voice','video') NULL,
    media_mime VARCHAR(80) NULL,
    media_key VARCHAR(255) NULL,
    client_message_id VARCHAR(80) NULL UNIQUE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY messages_conversation_id_created_at (conversation_id, created_at),
    ${fk("conversation_id", "conversations", "CASCADE")},
    ${fk("sender_id", "users")}`,

  assignments: `
    ${id},
    patient_id INT UNSIGNED NOT NULL,
    professional_id INT UNSIGNED NOT NULL,
    conversation_id INT UNSIGNED NOT NULL,
    assigned_by INT UNSIGNED NULL,
    status ENUM('active','closed') NOT NULL DEFAULT 'active',
    notes TEXT NULL,
    ${timestamps},
    KEY assignments_patient_id_status (patient_id, status),
    KEY assignments_professional_id_status (professional_id, status),
    ${fk("patient_id", "users")},
    ${fk("professional_id", "users")},
    ${fk("conversation_id", "conversations")},
    ${fk("assigned_by", "users")}`,

  audit_logs: `
    ${id},
    actor_user_id INT UNSIGNED NULL,
    action VARCHAR(80) NOT NULL,
    target_type VARCHAR(80) NULL,
    target_id INT UNSIGNED NULL,
    metadata JSON NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY audit_logs_action (action),
    KEY audit_logs_created_at (created_at),
    ${fk("actor_user_id", "users", "SET NULL")}`,

  notifications: `
    ${id},
    user_id INT UNSIGNED NOT NULL,
    type VARCHAR(80) NOT NULL,
    payload JSON NOT NULL,
    read_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY notifications_user_id_read_at_created_at (user_id, read_at, created_at),
    ${fk("user_id", "users", "CASCADE")}`,

  articles: `
    ${id},
    author_id INT UNSIGNED NOT NULL,
    title VARCHAR(180) NOT NULL,
    slug VARCHAR(200) NOT NULL UNIQUE,
    excerpt TEXT NOT NULL,
    cover_image_url VARCHAR(255) NULL,
    source_name VARCHAR(120) NULL,
    body TEXT NOT NULL,
    status ENUM('draft','published') NOT NULL DEFAULT 'draft',
    published_at DATETIME NULL,
    ${timestamps},
    KEY articles_status_published_at (status, published_at),
    KEY articles_author_id_updated_at (author_id, updated_at),
    ${fk("author_id", "users")}`,

  campus_leader_contacts: `
    ${id},
    name VARCHAR(120) NOT NULL,
    level ENUM('rector','dean','head_of_program') NOT NULL,
    faculty VARCHAR(160) NULL,
    study_program VARCHAR(160) NULL,
    whatsapp VARCHAR(20) NOT NULL,
    ${timestamps}`,

  video_sessions: `
    ${id},
    user_id INT UNSIGNED NOT NULL,
    status ENUM('recording','recorded','failed') NOT NULL DEFAULT 'recording',
    consent_policy_version VARCHAR(40) NOT NULL,
    mime_type VARCHAR(80) NULL,
    duration_ms INT UNSIGNED NULL,
    byte_size BIGINT UNSIGNED NULL,
    storage_key VARCHAR(255) NULL,
    transcript MEDIUMTEXT NULL,
    transcript_engine ENUM('on-device','cloud') NULL,
    question_set_version VARCHAR(40) NULL,
    question_timeline JSON NULL,
    expression_summary JSON NULL,
    screening_report JSON NULL,
    started_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    recorded_at DATETIME NULL,
    ${timestamps},
    KEY video_sessions_user_id_status (user_id, status),
    ${fk("user_id", "users")}`,

  // Satu alur per rekaman tes; tanpa report_id karena DASS-21 dihapus.
  consultation_flows: `
    ${id},
    video_session_id INT UNSIGNED NOT NULL UNIQUE,
    patient_id INT UNSIGNED NOT NULL,
    track ENUM('lecturer_only','lecturer_then_psychologist') NOT NULL,
    status ${flowStatus} NOT NULL DEFAULT 'with_lecturer',
    depression_status ${riskStatus} NULL,
    recommended_by INT UNSIGNED NULL,
    recommended_at DATETIME NULL,
    external_psychologist_recommended_by INT UNSIGNED NULL,
    external_psychologist_recommended_at DATETIME NULL,
    psychiatrist_recommended_by INT UNSIGNED NULL,
    psychiatrist_recommended_at DATETIME NULL,
    completed_by INT UNSIGNED NULL,
    completed_at DATETIME NULL,
    ${timestamps},
    KEY consultation_flows_patient_id_status (patient_id, status),
    ${fk("video_session_id", "video_sessions")},
    ${fk("patient_id", "users")},
    ${fk("recommended_by", "users")},
    ${fk("external_psychologist_recommended_by", "users")},
    ${fk("psychiatrist_recommended_by", "users")},
    ${fk("completed_by", "users")}`,

  depression_status_changes: `
    ${id},
    flow_id INT UNSIGNED NOT NULL,
    from_status ${riskStatus} NOT NULL,
    to_status ${riskStatus} NOT NULL,
    note TEXT NULL,
    changed_by INT UNSIGNED NOT NULL,
    ${timestamps},
    KEY depression_status_changes_flow_id_created_at (flow_id, created_at),
    ${fk("flow_id", "consultation_flows")},
    ${fk("changed_by", "users")}`,

  // Catatan pendampingan menempel pada rekaman tes (dulu pada laporan DASS-21).
  follow_up_notes: `
    ${id},
    video_session_id INT UNSIGNED NOT NULL,
    patient_id INT UNSIGNED NOT NULL,
    author_id INT UNSIGNED NOT NULL,
    status ENUM('no_action','periodic_monitoring','psychologist_referral','external_psychologist','psychiatrist_referral','completed') NOT NULL DEFAULT 'no_action',
    note TEXT NOT NULL,
    ${timestamps},
    KEY follow_up_notes_video_session_id_created_at (video_session_id, created_at),
    KEY follow_up_notes_patient_id_created_at (patient_id, created_at),
    ${fk("video_session_id", "video_sessions")},
    ${fk("patient_id", "users")},
    ${fk("author_id", "users")}`,

  // user_id/conversation_id tanpa foreign key, sama seperti Kalbu.
  whatsapp_outbox: `
    ${id},
    flow_id INT UNSIGNED NULL,
    to_number VARCHAR(20) NOT NULL,
    recipient ENUM('parent','campus_leader','professional') NOT NULL DEFAULT 'parent',
    kind ENUM('consultation','new_patient','unread_message') NOT NULL DEFAULT 'consultation',
    user_id INT UNSIGNED NULL,
    conversation_id INT UNSIGNED NULL,
    flow_status ${flowStatus} NULL,
    depression_status ${riskStatus} NULL,
    with_report TINYINT(1) NOT NULL DEFAULT 0,
    status_change_id INT UNSIGNED NULL,
    status ENUM('pending','sent','failed') NOT NULL DEFAULT 'pending',
    attempts INT UNSIGNED NOT NULL DEFAULT 0,
    last_error VARCHAR(255) NULL,
    sent_at DATETIME NULL,
    ${timestamps},
    KEY whatsapp_outbox_status_id (status, id),
    KEY whatsapp_outbox_kind_user_id_conversation_id (kind, user_id, conversation_id),
    ${fk("flow_id", "consultation_flows")},
    ${fk("status_change_id", "depression_status_changes")}`
};

module.exports = {
  async up(queryInterface) {
    for (const [name, columns] of Object.entries(tables)) {
      await queryInterface.sequelize.query(
        `CREATE TABLE ${name} (${columns}\n) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
      );
    }
  },

  async down(queryInterface) {
    for (const name of Object.keys(tables).reverse()) {
      await queryInterface.dropTable(name);
    }
  }
};
