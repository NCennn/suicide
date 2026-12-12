"use strict";

const argon2 = require("argon2");
const users = [
  ["admin@kalbu.test", "Admin Demo", "admin"],
  ["psychologist@kalbu.test", "Psikolog Demo", "psychologist"],
  ["psychiatrist@kalbu.test", "Psikiater Demo", "psychiatrist"],
  ["psychiatric-nurse@kalbu.test", "Perawat Spesialis Jiwa Demo", "psychiatric_nurse"],
  ["parent@kalbu.test", "Orang Tua Demo", "parent"],
  ["patient@kalbu.test", "Remaja Demo", "adolescent"],
  ["adolescent-cancer@kalbu.test", "Remaja dengan Kanker Demo", "adolescent_cancer"]
];

module.exports = {
  // Hanya menambah akun yang belum ada, jadi aman dijalankan ulang di database lama setelah ada peran baru.
  async up(queryInterface) {
    const [existing] = await queryInterface.sequelize.query("SELECT email FROM users WHERE email IN (:emails)", {
      replacements: { emails: users.map(([email]) => email) }
    });
    const taken = new Set(existing.map((row) => row.email));
    const missing = users.filter(([email]) => !taken.has(email));
    if (missing.length === 0) return;

    const passwordHash = await argon2.hash("ChangeMe123!", { type: argon2.argon2id });
    const now = new Date();
    const rows = missing.map(([email, fullName, role]) => ({
      email,
      full_name: fullName,
      role,
      status: "active",
      password_hash: passwordHash,
      created_at: now,
      updated_at: now
    }));

    await queryInterface.bulkInsert("users", rows);
    const patientEmails = ["patient@kalbu.test", "adolescent-cancer@kalbu.test"].filter((email) => !taken.has(email));
    if (patientEmails.length > 0) {
      const [patients] = await queryInterface.sequelize.query("SELECT id FROM users WHERE email IN (:patientEmails)", {
        replacements: { patientEmails }
      });
      if (patients.length > 0) {
        await queryInterface.bulkInsert(
          "patient_profiles",
          patients.map((patient) => ({
            user_id: patient.id,
            created_at: now,
            updated_at: now
          }))
        );
      }
    }
  },

  async down(queryInterface) {
    const [patients] = await queryInterface.sequelize.query(
      "SELECT id FROM users WHERE email IN ('patient@kalbu.test', 'adolescent-cancer@kalbu.test')"
    );
    if (patients.length > 0) {
      await queryInterface.bulkDelete("patient_profiles", { user_id: patients.map((p) => p.id) });
    }
    await queryInterface.bulkDelete("users", { email: users.map(([email]) => email) });
  }
};
