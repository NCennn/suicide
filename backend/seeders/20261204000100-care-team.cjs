"use strict";

const argon2 = require("argon2");
const demoUsers = [
  ["admin@kalbu.test", "Admin Demo", "admin"],
  ["psychologist@kalbu.test", "Psikolog Demo", "psychologist"],
  ["psychiatrist@kalbu.test", "Psikiater Demo", "psychiatrist"],
  ["psychiatric-nurse@kalbu.test", "Perawat Spesialis Jiwa Demo", "psychiatric_nurse"],
  ["parent@kalbu.test", "Orang Tua Demo", "parent"],
  ["patient@kalbu.test", "Remaja Demo", "adolescent"],
  ["adolescent-cancer@kalbu.test", "Remaja dengan Kanker Demo", "adolescent_cancer"]
].map(([email, fullName, role]) => ({ email, fullName, role, whatsapp: null }));
const demoEmails = new Set(demoUsers.map((user) => user.email));
const patientRoles = new Set(["adolescent", "adolescent_cancer"]);


module.exports = {
  async up(queryInterface) {
    // Identitas pribadi hanya di environment server, bukan repository.
    if (!process.env.CARE_TEAM_ACCOUNTS) {
      throw new Error("Set CARE_TEAM_ACCOUNTS sebelum menjalankan seeder akun");
    }
    let users;
    try {
      users = JSON.parse(process.env.CARE_TEAM_ACCOUNTS);
    } catch {
      throw new Error("CARE_TEAM_ACCOUNTS harus berupa JSON array yang valid");
    }
    if (Array.isArray(users)) {
      for (const user of users) {
        if (user && typeof user === "object" && user.role === "external_psychologist") {
          user.role = "psychologist";
        }
      }
    }
    const roles = ["psychiatrist", "psychologist", "psychiatric_nurse"];
    if (!Array.isArray(users) || users.length !== 3 || roles.some((role) => users.filter((user) => user?.role === role).length !== 1)) {
      throw new Error("CARE_TEAM_ACCOUNTS membutuhkan satu psikiater, psikolog, dan perawat jiwa");
    }
    const emails = new Set(demoEmails);
    for (const user of users) {
      if (typeof user.whatsapp === "string" && /^\+?[0-9 ()-]+$/.test(user.whatsapp.trim())) {
        const raw = user.whatsapp.trim();
        user.whatsapp = raw.replace(/\D/g, "");
        if (!raw.startsWith("+") && user.whatsapp.startsWith("0")) user.whatsapp = `62${user.whatsapp.slice(1)}`;
      }
      if (typeof user.email !== "string" || user.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(user.email)
        || typeof user.fullName !== "string" || !user.fullName.trim() || user.fullName.length > 120
        || typeof user.whatsapp !== "string" || !/^62[1-9]\d{7,12}$/.test(user.whatsapp)) {
        throw new Error("Setiap akun membutuhkan email valid, fullName (1–120 karakter), dan whatsapp format 628…");
      }
      user.email = user.email.trim().toLowerCase();
      if (emails.has(user.email)) throw new Error("Email akun tim tidak boleh sama");
      emails.add(user.email);
    }
    users = [...users, ...demoUsers];

    await queryInterface.sequelize.transaction(async (transaction) => {
      const [existing] = await queryInterface.sequelize.query("SELECT email FROM users WHERE email IN (:emails)", {
        replacements: { emails: [...emails] }, transaction, logging: false
      });
      const taken = new Set(existing.map((row) => row.email.toLowerCase()));
      const missing = users.filter((user) => !taken.has(user.email));
      if (!missing.length) return;
      const passwordHash = await argon2.hash("ChangeMe123!", { type: argon2.argon2id });
      const now = new Date();
      await queryInterface.bulkInsert("users", missing.map((user) => ({
        email: user.email, full_name: user.fullName.trim(), whatsapp: user.whatsapp,
        role: user.role, status: "active", must_change_password: !demoEmails.has(user.email),
        password_hash: passwordHash, created_at: now, updated_at: now
      })), { transaction, logging: false });
      const missingPatients = missing.filter((user) => patientRoles.has(user.role));
      if (missingPatients.length > 0) {
        const patientEmails = missingPatients.map((user) => user.email);
        const [patients] = await queryInterface.sequelize.query("SELECT id FROM users WHERE email IN (:patientEmails)", {
          replacements: { patientEmails }, transaction, logging: false
        });
        if (patients.length !== missingPatients.length) throw new Error("Akun pasien uji tidak ditemukan setelah insert");
        await queryInterface.bulkInsert(
          "patient_profiles",
          patients.map((patient) => ({ user_id: patient.id, created_at: now, updated_at: now })),
          { transaction, logging: false }
        );
      }
    });
  },

  async down() {
    throw new Error("Seeder akun tidak dapat di-undo otomatis; nonaktifkan akun melalui admin untuk menjaga riwayat");
  }
};
