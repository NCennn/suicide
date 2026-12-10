"use strict";

const argon2 = require("argon2");

const accounts = [
  { email: "admin@lenntera.id", fullName: "Admin Lenntera", role: "admin", whatsapp: null, password: "AdminLenntera123!" },
  { email: "psikiater@lenntera.id", fullName: "Psikiater Lenntera", role: "psychiatrist", whatsapp: "6289650958359", password: "LennteraStaff123!" },
  { email: "psikolog@lenntera.id", fullName: "Psikolog Lenntera", role: "external_psychologist", whatsapp: "628218144664", password: "LennteraStaff123!" },
  { email: "perawat@lenntera.id", fullName: "Perawat Lenntera", role: "psychiatric_nurse", whatsapp: "6285809230007", password: "LennteraStaff123!" },
  { email: "orangtua@lenntera.id", fullName: "Orang Tua Lenntera", role: "parent", whatsapp: null, password: "LennteraStaff123!" }
];

module.exports = {
  async up(queryInterface) {
    const [existing] = await queryInterface.sequelize.query("SELECT email FROM users WHERE email IN (:emails)", {
      replacements: { emails: accounts.map((a) => a.email) }
    });
    const taken = new Set(existing.map((row) => row.email));
    const missing = accounts.filter((a) => !taken.has(a.email));
    if (missing.length === 0) return;

    const now = new Date();
    const rows = await Promise.all(
      missing.map(async (acc) => ({
        email: acc.email,
        full_name: acc.fullName,
        role: acc.role,
        whatsapp: acc.whatsapp,
        status: "active",
        must_change_password: false,
        password_hash: await argon2.hash(acc.password, { type: argon2.argon2id }),
        created_at: now,
        updated_at: now
      }))
    );

    await queryInterface.bulkInsert("users", rows);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete("users", {
      email: accounts.map((a) => a.email)
    });
  }
};
