"use strict";

const argon2 = require("argon2");
const users = [
  ["admin@kalbu.test", "Admin Demo", "admin"],
  ["lecturer@kalbu.test", "Dosen Demo", "lecturer"],
  ["psychologist@kalbu.test", "Psikolog Demo", "psychologist"],
  ["psychiatrist@kalbu.test", "Psikiater Demo", "psychiatrist"],
  ["patient@kalbu.test", "Pasien Demo", "patient"]
];

module.exports = {
  async up(queryInterface) {
    const passwordHash = await argon2.hash("ChangeMe123!", { type: argon2.argon2id });
    const now = new Date();
    const rows = users.map(([email, fullName, role]) => ({
      email,
      full_name: fullName,
      role,
      status: "active",
      password_hash: passwordHash,
      created_at: now,
      updated_at: now
    }));

    await queryInterface.bulkInsert("users", rows);
    const [patients] = await queryInterface.sequelize.query("SELECT id FROM users WHERE email = 'patient@kalbu.test'");
    if (patients[0]) {
      await queryInterface.bulkInsert("patient_profiles", [
        {
          user_id: patients[0].id,
          student_id: "DEMO-PATIENT-001",
          created_at: now,
          updated_at: now
        }
      ]);
    }
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete("patient_profiles", { student_id: "DEMO-PATIENT-001" });
    await queryInterface.bulkDelete("users", { email: users.map(([email]) => email) });
  }
};
