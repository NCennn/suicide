"use strict";

const argon2 = require("argon2");

// Sumber: Keputusan Direktur Poltekkes Kemenkes Palembang KH.06.01/F.XXXII/7478/2025 (31 Oktober 2025).
// Satu akun satu peran: Ira Kusumawaty dan Yunike tercantum sebagai Dosen PA sekaligus Psikolog Internal, jadi dibuat sebagai psikolog.
const users = [
  ["devimediarti@poltekkespalembang.ac.id", "Devi Mediarti, S.Pd., S.Kep., Ns., M.Kes", "628127829232", "lecturer"],
  ["rehana@poltekkespalembang.ac.id", "Rehana, S.Pd., S.Kep., M.Kes", "6281367241001", "lecturer"],
  ["jawiah@poltekkespalembang.ac.id", "Jawiah, S.Pd., S.Kep., M.Kes", "6281367652587", "lecturer"],
  ["srimartini@poltekkespalembang.ac.id", "Sri Martini, S.Pd., S.Kp., M.Kes", "6281278166885", "lecturer"],
  ["irakusumawaty@poltekkespalembang.ac.id", "Prof. Dr. Ira Kusumawaty, S.Kp., M.Kes., MPH., MPSI", "6281384241551", "psychologist"],
  ["muliyadi@poltekkespalembang.ac.id", "Dr. Muliyadi, S.Kep., M.Kep", "6289662115214", "lecturer"],
  ["rosnani@poltekkespalembang.ac.id", "Dr. Rosnani, S.Kep., M.Kep., Sp.Kep.Mat", "6282178070107", "lecturer"],
  ["aguscik@poltekkespalembang.ac.id", "Aguscik, S.Kep., Ns., M.Kes", "6281373680072", "lecturer"],
  ["indrafebriani@poltekkespalembang.ac.id", "Indra Febriani, S.Pd., M.Kes", "628127343151", "lecturer"],
  ["lukman@poltekkespalembang.ac.id", "Lukman, S.Kep., Ns., MM, M.Kep", "6282178669992", "lecturer"],
  ["sumitroadiputra@poltekkespalembang.ac.id", "Ns. Sumitro Adi Putra, S.Kep., M.Kes", "6281373412343", "lecturer"],
  ["ratnaningsih@poltekkespalembang.ac.id", "Ratnaningsih, S.Kep., Ns., M.Kep., Sp.Kep.Mat", "62895332389011", "lecturer"],
  ["yunike@poltekkespalembang.ac.id", "Ns. Yunike, S.Kep., M.Kes., M.Psi", "6281383667546", "psychologist"],
  ["herawatyjaya@poltekkespalembang.ac.id", "Herawaty Jaya, S.Kep., Ns., M.Kes", "6281271313409", "lecturer"],
  ["azwaldi@poltekkespalembang.ac.id", "Azwaldi, APP., M.Kes", "6281373100075", "lecturer"],
  ["rumentalia@poltekkespalembang.ac.id", "Rumentalia, S.Kep., M.Kep", "628127898471", "lecturer"],
  ["prahardianputri@poltekkespalembang.ac.id", "Prahardian Putri, S.Kp., M.Kes", "628127318670", "lecturer"],
  ["imeldaerman@poltekkespalembang.ac.id", "Imelda Erman, S.Kep., M.Kes", "6281373548100", "lecturer"],
  ["syokumawena@poltekkespalembang.ac.id", "Syokumawena, S.Kep., M.Kes", "6282182293246", "lecturer"],
  ["evaoktaviani@poltekkespalembang.ac.id", "Eva Oktaviani, S.Kep., Ns., M.Kep., Sp.Anak", "62819683505", "lecturer"],
  ["martapastari@poltekkespalembang.ac.id", "Marta Pastari, S.Kep., Ns., M.Kes", "628127831911", "lecturer"],
  ["ariathiutama@poltekkespalembang.ac.id", "Ns. Ari Athiutama, S.Kep., M.Kep", "6282297094592", "lecturer"],
  ["meilina@poltekkespalembang.ac.id", "Meilina, S.Pd., SIP, M.Pd", "6281632149534", "lecturer"],
  ["rizkisriharyati@poltekkespalembang.ac.id", "Rizki Sri Haryati, S.Kep., Ns., M.Epid", "628978550304", "lecturer"],
  ["rahmadaswin@poltekkespalembang.ac.id", "Rahmad Aswin, SSt., M.Kes", "6285609032394", "lecturer"]
];

module.exports = {
  users,
  // Hanya menambah akun yang belum ada; akun yang sudah ada (mis. sudah login Google) tidak diubah.
  async up(queryInterface) {
    const password = process.env.PROFESSIONAL_INITIAL_PASSWORD;
    if (!password || password.length < 8) throw new Error("Set PROFESSIONAL_INITIAL_PASSWORD (min 8 karakter) sebelum menjalankan seeder ini");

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
      missing.map(([email, fullName, whatsapp, role]) => ({
        email,
        full_name: fullName,
        whatsapp,
        role,
        status: "active",
        password_hash: passwordHash,
        created_at: now,
        updated_at: now
      }))
    );
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete("users", { email: users.map(([email]) => email) });
  }
};
