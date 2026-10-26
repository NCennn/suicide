"use strict";

const argon2 = require("argon2");
const { ForeignKeyConstraintError } = require("sequelize");
const previous = require("./20261025000100-poltekkes-professionals.cjs");

// Sumber: Data Dosen Pembimbing Akademik Prodi D3 Keperawatan Kampus Kota Baturaja, TA 2026/2027.
const users = [
  ["lisdahayati@poltekkespalembang.ac.id", "Lisdahayati, SKM, MPH", "6281239237501"],
  ["suparno@poltekkespalembang.ac.id", "Suparno, SST, M.Kes", "6281278813815"],
  ["niketutsujati@poltekkespalembang.ac.id", "Ni Ketut Sujati, M.Kes", "6281273869128"],
  ["suryanda@poltekkespalembang.ac.id", "Suryanda, S.Pd., M.Kes", "6281367010872"],
  ["aisyah@poltekkespalembang.ac.id", "Ns. Aisyah, S.Kep., M.Kep", "6281389967790"],
  ["meilinaestiani@poltekkespalembang.ac.id", "Meilina Estiani, SKM, M.Kes", "6285279781504"],
  ["saprianto@poltekkespalembang.ac.id", "Saprianto, SKM., M.Kes", "6282175871941"],
  ["igustiayuputudesyrohana@poltekkespalembang.ac.id", "Ns. I Gusti Ayu Putu Desy Rohana, M.Kep., Sp.Kep.Kom", "6281296338920"],
  ["enifolendrarosa@poltekkespalembang.ac.id", "Eni Folendra Rosa, SKM., MPH.", "6281273709411"],
  ["dekaharsanto@poltekkespalembang.ac.id", "D. Eka Harsanto, S.Kp., M.Kes", "6281278533937"],
  ["gunardipome@poltekkespalembang.ac.id", "Gunardi Pome, S.Ag., M.Kes", "6285268631488"],
  ["nellyrustiati@poltekkespalembang.ac.id", "Nelly Rustiati, SKM, M.Kes", "6281367612548"]
];

module.exports = {
  // Mengganti dosen dari seeder 20261025000100 dengan dosen PA Baturaja; psikolog internal di seeder itu tidak disentuh.
  async up(queryInterface) {
    const password = process.env.PROFESSIONAL_INITIAL_PASSWORD;
    if (!password || password.length < 8) throw new Error("Set PROFESSIONAL_INITIAL_PASSWORD (min 8 karakter) sebelum menjalankan seeder ini");

    const oldLecturers = previous.users.filter(([, , , role]) => role === "lecturer").map(([email]) => email);
    for (const email of oldLecturers) {
      try {
        await queryInterface.bulkDelete("users", { email, role: "lecturer" });
      } catch (error) {
        if (!(error instanceof ForeignKeyConstraintError)) throw error;
        // Sudah dipakai (konsultasi, penugasan, chat): riwayat dipertahankan, akun dinonaktifkan agar tidak bisa login.
        await queryInterface.bulkUpdate("users", { status: "inactive", updated_at: new Date() }, { email, role: "lecturer" });
        console.log(`Dinonaktifkan (masih dirujuk data lain): ${email}`);
      }
    }

    const [existing] = await queryInterface.sequelize.query("SELECT email FROM users WHERE email IN (:emails)", {
      replacements: { emails: users.map(([email]) => email) }
    });
    const taken = new Set(existing.map((row) => row.email));
    const missing = users.filter(([email]) => !taken.has(email));
    if (missing.length === 0) return;

    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    const now = new Date();
    await queryInterface.bulkInsert(
      "users",
      missing.map(([email, fullName, whatsapp]) => ({
        email,
        full_name: fullName,
        whatsapp,
        role: "lecturer",
        status: "active",
        must_change_password: true,
        password_hash: passwordHash,
        created_at: now,
        updated_at: now
      }))
    );
  },

  // Dosen lama yang sudah terhapus tidak dikembalikan; jalankan ulang seeder 20261025000100 bila perlu.
  async down(queryInterface) {
    await queryInterface.bulkDelete("users", { email: users.map(([email]) => email) });
  }
};
