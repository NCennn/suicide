"use strict";

/**
 * DASS-21 versi Kalbu v1: redaksi butir, label jawaban, dan tabel kategori diambil dari
 * web lama (kalbu.my.id) dan dinyatakan disetujui oleh pemilik proyek pada 2026-10-12.
 *
 * Urutan butir web lama BERBEDA dari urutan DASS-21 standar, sehingga mapping subskala
 * dan pengali skor disalin dari data web lama (lihat di bawah), bukan ditebak.
 */

// Diambil dari data web lama (kolom `points` hasil tes, 2026-10-13): web lama memetakan per NOMOR butir
// seperti DASS-21 standar, walau redaksinya tidak berurutan standar. Diverifikasi: skor tersimpan = jumlah x 2.
const D = "depression", A = "anxiety", S = "stress";
const SUBSCALE_BY_ITEM = {
  1: S, 2: A, 3: D, 4: A, 5: D, 6: S, 7: A, 8: S, 9: A, 10: D, 11: S,
  12: S, 13: D, 14: S, 15: A, 16: D, 17: D, 18: S, 19: A, 20: A, 21: D
};

const MULTIPLIER = 2;

const CODE = "DASS21";
const INSTRUMENT_VERSION = "kalbu-v1";

const items = [
  "Saya merasa sulit untuk tenang.",
  "Saya merasa mulut saya kering.",
  "Saya sama sekali tidak merasakan hal positif.",
  "Saya mengalami kesulitan bernapas (misalnya: sesak napas, napas pendek-pendek).",
  "Saya mengalami kesulitan dalam memulai hal-hal yang harus saya lakukan.",
  "Saya cenderung bereaksi berlebihan terhadap situasi.",
  "Saya merasa otot-otot saya tegang.",
  "Saya merasa saya tidak punya harapan untuk masa depan.",
  "Saya merasa mudah tersinggung.",
  "Saya merasa berkeringat (misalnya: tangan berkeringat), meskipun tidak panas.",
  "Saya merasa takut tanpa alasan.",
  "Saya merasa hidup tidak berarti.",
  "Saya merasa kesulitan untuk rileks.",
  "Saya merasa cemas",
  "Saya merasa saya tidak memiliki apa pun untuk dinikmati.",
  "Saya merasa marah karena hal-hal kecil.",
  "Saya merasa jantung saya berdebar-debar.",
  "Saya merasa takut terjadi sesuatu yang buruk.",
  "Saya merasa hidup saya tidak berarti.",
  "Saya merasa saya tidak bisa memotivasi diri saya untuk melakukan hal-hal.",
  "Saya merasa gugup."
];

const scoringConfig = {
  multiplier: MULTIPLIER,
  options: [
    { value: 0, label: "Tidak pernah" },
    { value: 1, label: "Kadang-kadang" },
    { value: 2, label: "Sering" },
    { value: 3, label: "Hampir selalu" }
  ],
  subscales: [
    { key: "depression", label: "Depresi" },
    { key: "anxiety", label: "Kecemasan" },
    { key: "stress", label: "Stres" }
  ],
  categories: {
    depression: [
      { label: "Normal", min: 0, max: 9 },
      { label: "Ringan", min: 10, max: 13 },
      { label: "Sedang", min: 14, max: 20 },
      { label: "Berat", min: 21, max: 27 },
      { label: "Sangat berat", min: 28, max: null }
    ],
    anxiety: [
      { label: "Normal", min: 0, max: 7 },
      { label: "Ringan", min: 8, max: 9 },
      { label: "Sedang", min: 10, max: 14 },
      { label: "Berat", min: 15, max: 19 },
      { label: "Sangat berat", min: 20, max: null }
    ],
    stress: [
      { label: "Normal", min: 0, max: 14 },
      { label: "Ringan", min: 15, max: 18 },
      { label: "Sedang", min: 19, max: 25 },
      { label: "Berat", min: 26, max: 33 },
      { label: "Sangat berat", min: 34, max: null }
    ]
  },
  source: "Web lama kalbu.my.id; disetujui pemilik proyek 2026-10-12"
};

function validateMapping() {
  const entries = Object.entries(SUBSCALE_BY_ITEM);
  if (entries.length !== items.length) throw new Error(`SUBSCALE_BY_ITEM harus berisi ${items.length} butir`);
  const counts = { depression: 0, anxiety: 0, stress: 0 };
  for (const [item, subscale] of entries) {
    if (!(subscale in counts)) throw new Error(`Subskala tidak dikenal pada butir ${item}: ${subscale}`);
    counts[subscale] += 1;
  }
  if (Object.values(counts).some((count) => count !== 7)) throw new Error("Setiap subskala DASS-21 harus memiliki 7 butir");
}

module.exports = {
  async up(queryInterface) {
    validateMapping();

    const sequelize = queryInterface.sequelize;
    await sequelize.transaction(async (transaction) => {
      const [existing] = await sequelize.query(
        "SELECT id FROM questionnaire_versions WHERE code = :code AND instrument_version = :version",
        { replacements: { code: CODE, version: INSTRUMENT_VERSION }, transaction }
      );
      if (existing.length) return;

      const now = new Date();
      await sequelize.query("UPDATE questionnaire_versions SET status = 'retired', updated_at = :now WHERE code = :code AND status = 'active'", {
        replacements: { code: CODE, now },
        transaction
      });
      await queryInterface.bulkInsert(
        "questionnaire_versions",
        [
          {
            code: CODE,
            title: "DASS-21",
            status: "active",
            instrument_version: INSTRUMENT_VERSION,
            scoring_version: `${INSTRUMENT_VERSION}-x${MULTIPLIER}`,
            scoring_config: JSON.stringify(scoringConfig),
            disclaimer: "DASS-21 adalah instrumen skrining awal, bukan diagnosis klinis. Jika kamu membutuhkan bantuan segera, hubungi +62 813-8366-8546 (Ns. Yunike, S.Kep., M.Kes., M.Psi), +62 813-8424-1551 (Prof. Dr. Ira Kusumawaty, S.Kp., M.Kes., MPH., MPSI) atau 112.",
            created_at: now,
            updated_at: now
          }
        ],
        { transaction }
      );
      const [[version]] = await sequelize.query(
        "SELECT id FROM questionnaire_versions WHERE code = :code AND instrument_version = :version",
        { replacements: { code: CODE, version: INSTRUMENT_VERSION }, transaction }
      );
      await queryInterface.bulkInsert(
        "questionnaire_questions",
        items.map((prompt, index) => ({
          version_id: version.id,
          item_number: index + 1,
          prompt,
          subscale: SUBSCALE_BY_ITEM[index + 1],
          min_score: 0,
          max_score: 3,
          created_at: now,
          updated_at: now
        })),
        { transaction }
      );
    });
  },

  async down(queryInterface) {
    const sequelize = queryInterface.sequelize;
    const [versions] = await sequelize.query("SELECT id FROM questionnaire_versions WHERE code = :code AND instrument_version = :version", {
      replacements: { code: CODE, version: INSTRUMENT_VERSION }
    });
    for (const version of versions) {
      const [[used]] = await sequelize.query("SELECT COUNT(*) AS count FROM questionnaire_sessions WHERE version_id = :id", {
        replacements: { id: version.id }
      });
      if (Number(used.count) > 0) throw new Error("Versi kalbu-v1 sudah dipakai sesi pasien; pensiunkan versi, jangan hapus.");
      await queryInterface.bulkDelete("questionnaire_questions", { version_id: version.id });
      await queryInterface.bulkDelete("questionnaire_versions", { id: version.id });
    }
  }
};
