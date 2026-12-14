"use strict";

const { createCipheriv, createHmac, randomBytes } = require("node:crypto");
const argon2 = require("argon2");

const DEFAULT_PASSWORD = "ChangeMe123!";
const CONSENT_VERSION = "kalbu-video-consent-v0.9";
const QUESTION_SET_VERSION = "lenntera-remaja-kanker-a-v1";
const PHQ9_VERSION = "phq9-id-v1";

function encryptVaultPassword(plaintext) {
  const secret = process.env.PASSWORD_VAULT_KEY || process.env.JWT_SECRET;
  if (!secret || typeof secret !== "string" || secret.trim() === "") return null;
  const key = createHmac("sha256", secret).update("kalbu:admin-password-vault:v1").digest();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv, { authTagLength: 16 });
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString("base64url")}:${tag.toString("base64url")}:${ciphertext.toString("base64url")}`;
}

const CANCER_ADOLESCENTS = [
  { fullName: "Alya Putri Maharani", sex: "female", age: 15, activity: "Pelajar SMA kelas 10 (menjalani kemoterapi rawat jalan)" },
  { fullName: "Bagas Pratama Wijaya", sex: "male", age: 16, activity: "Pelajar SMA kelas 11 (pemulihan pasca operasi tulang)" },
  { fullName: "Citra Dewi Lestari", sex: "female", age: 14, activity: "Pelajar SMP kelas 9 (kontrol rutin poli onkologi anak)" },
  { fullName: "Dimas Arya Saputra", sex: "male", age: 17, activity: "Pelajar SMK kelas 12 (menjalani radioterapi berkala)" },
  { fullName: "Eka Rahmawati", sex: "female", age: 13, activity: "Pelajar SMP kelas 8 (belajar dari rumah selama terapi)" },
  { fullName: "Fajar Nugroho", sex: "male", age: 15, activity: "Pelajar SMA kelas 10 (perawatan leukemia fase rumatan)" },
  { fullName: "Gita Nurhaliza", sex: "female", age: 16, activity: "Pelajar SMA kelas 11 (pemulihan pasca kemoterapi)" },
  { fullName: "Hendra Kusuma", sex: "male", age: 12, activity: "Pelajar SMP kelas 7 (menjalani terapi limfoma)" },
  { fullName: "Intan Permatasari", sex: "female", age: 17, activity: "Pelajar SMA kelas 12 (persiapan ujian sambil kontrol onkologi)" },
  { fullName: "Jihan Aulia Zahra", sex: "female", age: 14, activity: "Pelajar SMP kelas 9 (rawat jalan poli hematologi-onkologi)" },
  { fullName: "Kevin Mahendra", sex: "male", age: 18, activity: "Siswa gap year (pemulihan pasca terapi tumor)" },
  { fullName: "Larasati Wulandari", sex: "female", age: 15, activity: "Pelajar SMA kelas 10 (kontrol berkala pasca kemoterapi)" }
];

const REGULAR_ADOLESCENTS = [
  { fullName: "Mikael Aditya", sex: "male", age: 15, activity: "Pelajar SMA kelas 10" },
  { fullName: "Nadia Safitri", sex: "female", age: 16, activity: "Pelajar SMA kelas 11" },
  { fullName: "Oki Setiawan", sex: "male", age: 14, activity: "Pelajar SMP kelas 9" },
  { fullName: "Putri Amalia", sex: "female", age: 17, activity: "Pelajar SMA kelas 12" },
  { fullName: "Qori Annisa", sex: "female", age: 13, activity: "Pelajar SMP kelas 8" },
  { fullName: "Rafi Ramadhan", sex: "male", age: 16, activity: "Pelajar SMK kelas 11" },
  { fullName: "Salsa Nabila", sex: "female", age: 15, activity: "Pelajar SMA kelas 10" },
  { fullName: "Taufik Hidayat", sex: "male", age: 17, activity: "Pelajar SMA kelas 12" },
  { fullName: "Ulya Khairunnisa", sex: "female", age: 14, activity: "Pelajar SMP kelas 9" },
  { fullName: "Vino Sebastian", sex: "male", age: 12, activity: "Pelajar SMP kelas 7" },
  { fullName: "Winda Puspita", sex: "female", age: 16, activity: "Pelajar SMA kelas 11" },
  { fullName: "Xavier Rahman", sex: "male", age: 15, activity: "Pelajar SMA kelas 10" },
  { fullName: "Yasmine Azzahra", sex: "female", age: 18, activity: "Siswa tingkat akhir SMK" },
  { fullName: "Zaki Mubarak", sex: "male", age: 13, activity: "Pelajar SMP kelas 8" },
  { fullName: "Anisa Fitriani", sex: "female", age: 15, activity: "Pelajar SMA kelas 10" },
  { fullName: "Bintang Pamungkas", sex: "male", age: 16, activity: "Pelajar SMA kelas 11" },
  { fullName: "Clara Sinta", sex: "female", age: 14, activity: "Pelajar SMP kelas 9" },
  { fullName: "Daffa Alfarizi", sex: "male", age: 17, activity: "Pelajar SMA kelas 12" },
  { fullName: "Elsa Kartika", sex: "female", age: 12, activity: "Pelajar SMP kelas 7" },
  { fullName: "Farhan Maulana", sex: "male", age: 16, activity: "Pelajar SMK kelas 11" },
  { fullName: "Ghina Salsabila", sex: "female", age: 15, activity: "Pelajar SMA kelas 10" },
  { fullName: "Hafizuddin Akbar", sex: "male", age: 18, activity: "Pelajar SMA kelas 12" },
  { fullName: "Indira Kusuma", sex: "female", age: 13, activity: "Pelajar SMP kelas 8" },
  { fullName: "Joko Santoso", sex: "male", age: 14, activity: "Pelajar SMP kelas 9" },
  { fullName: "Kayla Oktaviani", sex: "female", age: 16, activity: "Pelajar SMA kelas 11" },
  { fullName: "Lutfi Hakim", sex: "male", age: 15, activity: "Pelajar SMA kelas 10" },
  { fullName: "Melati Anggraini", sex: "female", age: 17, activity: "Pelajar SMA kelas 12" },
  { fullName: "Naufal Rizky", sex: "male", age: 13, activity: "Pelajar SMP kelas 8" },
  { fullName: "Olivia Handayani", sex: "female", age: 15, activity: "Pelajar SMA kelas 10" },
  { fullName: "Pandu Winata", sex: "male", age: 16, activity: "Pelajar SMK kelas 11" }
];

const PARENT_SURNAMES = [
  "Maharani", "Wijaya", "Lestari", "Saputra", "Rahmawati", "Nugroho",
  "Nurhaliza", "Kusuma", "Permatasari", "Zahra", "Mahendra", "Wulandari",
  "Aditya", "Safitri", "Setiawan", "Amalia", "Annisa", "Ramadhan",
  "Nabila", "Hidayat", "Khairunnisa", "Sebastian", "Puspita", "Rahman",
  "Azzahra", "Mubarak", "Fitriani", "Pamungkas", "Sinta", "Alfarizi",
  "Kartika", "Maulana", "Salsabila", "Akbar", "Kusuma Putri", "Santoso",
  "Oktaviani", "Hakim", "Anggraini", "Rizky", "Handayani", "Winata"
];

const PROFESSIONALS = [
  { email: "rimas.maretha@lenntera.io", fullName: "Rimas Dian Maretha, M.Psi., Psikolog", role: "psychologist", whatsapp: "628100003001" },
  { email: "budi.hartono@lenntera.io", fullName: "Budi Hartono, M.Psi., Psikolog", role: "psychologist", whatsapp: "628100003002" },
  { email: "nadia.paramita@lenntera.io", fullName: "Nadia Paramita, M.Psi., Psikolog", role: "psychologist", whatsapp: "628100003003" },
  { email: "fajar.rinawati@lenntera.io", fullName: "Ns. Fajar Rinawati, S.Kep., M.Kep., Sp.Kep.J", role: "psychiatric_nurse", whatsapp: "628100003004" },
  { email: "teguh.prasetyo@lenntera.io", fullName: "Ns. Teguh Prasetyo, M.Kep., Sp.Kep.J", role: "psychiatric_nurse", whatsapp: "628100003005" },
  { email: "liza.aryani@lenntera.io", fullName: "dr. Liza Aryani, Sp.KJ", role: "psychiatrist", whatsapp: "628100003006" }
];

const pad2 = (n) => String(n).padStart(2, "0");
const pad4 = (n) => String(n).padStart(4, "0");

function buildSyntheticRecords() {
  const adolescents = [
    ...CANCER_ADOLESCENTS.map((item, idx) => ({
      ...item,
      index: idx + 1,
      role: "adolescent_cancer",
      email: `remaja.kanker.${pad2(idx + 1)}@lenntera.io`,
      phone: `62810000${pad4(1001 + idx)}`,
      parentWhatsapp: `62810000${pad4(2001 + idx)}`
    })),
    ...REGULAR_ADOLESCENTS.map((item, idx) => ({
      ...item,
      index: 12 + idx + 1,
      role: "adolescent",
      email: `remaja.${pad2(idx + 1)}@lenntera.io`,
      phone: `62810000${pad4(1013 + idx)}`,
      parentWhatsapp: `62810000${pad4(2013 + idx)}`
    }))
  ];

  const parents = adolescents.map((teen, idx) => ({
    email: `orangtua.${pad2(idx + 1)}@lenntera.io`,
    fullName: `${idx % 2 === 0 ? "Ibu" : "Bapak"} Wali ${PARENT_SURNAMES[idx]}`,
    role: "parent",
    whatsapp: teen.parentWhatsapp,
    pairedPatientEmail: teen.email
  }));

  return { adolescents, parents, professionals: PROFESSIONALS };
}

// Pola jawaban PHQ-9 (9 angka 0-3) untuk distribusi tingkat risiko yang realistis.
const PHQ9_PRESETS = [
  { answers: [0, 1, 0, 1, 0, 0, 1, 0, 0], status: "tidak_krisis" },          // 3
  { answers: [1, 1, 1, 1, 0, 1, 1, 0, 0], status: "tidak_krisis" },          // 6
  { answers: [1, 1, 2, 1, 1, 1, 1, 1, 0], status: "tidak_krisis" },          // 9
  { answers: [2, 1, 2, 2, 1, 1, 1, 1, 0], status: "tidak_krisis" },          // 11
  { answers: [2, 2, 2, 2, 1, 1, 2, 1, 0], status: "tidak_krisis" },          // 13
  { answers: [2, 2, 2, 2, 2, 2, 2, 1, 1], status: "krisis" },                // 16
  { answers: [2, 3, 2, 2, 2, 2, 2, 2, 1], status: "krisis" },                // 18
  { answers: [3, 3, 2, 3, 2, 2, 2, 2, 1], status: "krisis" },                // 20
  { answers: [3, 3, 3, 2, 3, 2, 2, 2, 2], status: "percobaan_bunuh_diri" },  // 22
  { answers: [3, 3, 3, 3, 3, 3, 2, 2, 2], status: "percobaan_bunuh_diri" }   // 24
];

function buildPhq9(preset, submittedAt) {
  const totalScore = preset.answers.reduce((sum, val) => sum + val, 0);
  return {
    version: PHQ9_VERSION,
    answers: preset.answers,
    totalScore,
    submittedAt: submittedAt.toISOString()
  };
}

function buildScreeningReport(phq9, status) {
  return {
    modelId: "synthetic-placeholder-v1",
    results: [{ model: "Simulasi", prediction: status, model_test_scores: null }],
    disclaimer: "DATA SINTETIS / SIMULASI — bukan hasil klinis, hanya untuk pengujian aplikasi.",
    simulation: {
      ruleVersion: "phq9-model-simulation-v1",
      phq9Score: phq9.totalScore,
      modelPrediction: status,
      prediction: status
    }
  };
}

function buildTranscript(teen, status) {
  if (teen.role === "adolescent_cancer") {
    if (status === "tidak_krisis") {
      return `Hari ini saya menjalani kontrol rutin dengan ditemani orang tua. Rasa lelah setelah pengobatan masih terasa, tetapi tidur mulai membaik dan keluarga selalu mendukung saya untuk tetap semangat.`;
    }
    if (status === "krisis") {
      return `Minggu ini efek terapi terasa cukup berat sehingga sulit tidur dan sering merasa cemas memikirkan sekolah yang tertinggal. Saya butuh teman cerita agar tidak merasa sendirian.`;
    }
    return `Beberapa hari terakhir badan terasa sangat lelah akibat pengobatan dan saya sering merasa putus asa saat tidak bisa tidur. Saya berharap ada pendamping yang bisa mendengarkan kondisi saya.`;
  }
  if (status === "tidak_krisis") {
    return `Kegiatan sekolah minggu ini cukup padat tetapi masih bisa saya jalani. Tidur cukup teratur dan saya masih sempat mengobrol dengan teman serta keluarga di rumah.`;
  }
  if (status === "krisis") {
    return `Belakangan ini tugas sekolah terasa menumpuk dan membuat saya sulit tidur. Saya sering merasa tertekan dan khawatir tidak bisa memenuhi harapan orang tua.`;
  }
  return `Akhir-akhir ini saya merasa sangat kewalahan, tidur tidak nyenyak, dan sulit melihat jalan keluar dari tekanan yang saya rasakan. Saya ingin berbicara dengan psikolog.`;
}

function buildFollowUpNote(status) {
  if (status === "percobaan_bunuh_diri") {
    return {
      status: "psychiatrist_referral",
      note: "[Data Sintetis] Peninjauan awal menemukan risiko tinggi dan indikasi item 9 PHQ-9 positif. Dijadwalkan pendampingan psikiater dan komunikasi dengan orang tua/wali."
    };
  }
  if (status === "krisis") {
    return {
      status: "psychologist_referral",
      note: "[Data Sintetis] Remaja melaporkan tekanan emosional sedang-berat dan gangguan tidur. Dilakukan sesi konseling lanjutan oleh psikolog dan pemantauan berkala."
    };
  }
  return {
    status: "periodic_monitoring",
    note: "[Data Sintetis] Kondisi emosional relatif stabil; dianjurkan menjaga rutinitas istirahat dan mengikuti skrining ulang secara berkala."
  };
}

function choosePreset(teen) {
  if (teen.role === "adolescent_cancer") {
    // Variasi realistis: 6 tidak_krisis, 4 krisis, 2 percobaan_bunuh_diri
    const map = [0, 2, 5, 1, 6, 8, 3, 5, 4, 7, 9, 2];
    return PHQ9_PRESETS[map[(teen.index - 1) % map.length]];
  }
  // 30 remaja biasa: mayoritas tidak_krisis, sebagian krisis, 2 percobaan_bunuh_diri
  const idx = teen.index - 13;
  if (idx === 5 || idx === 19) return PHQ9_PRESETS[8];
  if (idx % 5 === 3) return PHQ9_PRESETS[5 + (idx % 3)];
  return PHQ9_PRESETS[idx % 5];
}

async function findExistingDirectConversation(queryInterface, userA, userB, transaction) {
  const [rows] = await queryInterface.sequelize.query(
    `SELECT cm1.conversation_id AS id
     FROM conversation_members cm1
     JOIN conversation_members cm2 ON cm2.conversation_id = cm1.conversation_id AND cm2.user_id = :userB
     WHERE cm1.user_id = :userA
       AND (SELECT COUNT(*) FROM conversation_members cm3 WHERE cm3.conversation_id = cm1.conversation_id) = 2
     LIMIT 1`,
    { replacements: { userA, userB }, transaction, logging: false }
  );
  return rows[0]?.id ?? null;
}

async function ensureDirectConversationWithMessages(queryInterface, { creatorId, userA, userB, messages, now, transaction }) {
  let conversationId = await findExistingDirectConversation(queryInterface, userA, userB, transaction);
  if (!conversationId) {
    await queryInterface.bulkInsert(
      "conversations",
      [{ created_by: creatorId, subject: null, created_at: now, updated_at: now }],
      { transaction, logging: false }
    );
    const [inserted] = await queryInterface.sequelize.query("SELECT LAST_INSERT_ID() AS id", { transaction, logging: false });
    conversationId = inserted[0]?.id;
    if (!conversationId) throw new Error("Gagal membaca ID percakapan sintetis");
    // last_read_at diisi setelah pesan terakhir agar pengingat WhatsApp belum dibaca tidak ikut terkirim.
    const readAt = new Date(now.getTime() + 60_000);
    await queryInterface.bulkInsert(
      "conversation_members",
      [
        { conversation_id: conversationId, user_id: userA, joined_at: now, last_read_at: readAt },
        { conversation_id: conversationId, user_id: userB, joined_at: now, last_read_at: readAt }
      ],
      { transaction, logging: false }
    );
  }

  const clientIds = messages.map((m) => m.clientMessageId);
  const [existingMsgs] = await queryInterface.sequelize.query(
    "SELECT client_message_id FROM messages WHERE client_message_id IN (:clientIds)",
    { replacements: { clientIds }, transaction, logging: false }
  );
  const seenMsgIds = new Set(existingMsgs.map((r) => r.client_message_id));
  const missingMsgs = messages.filter((m) => !seenMsgIds.has(m.clientMessageId));
  if (missingMsgs.length > 0) {
    await queryInterface.bulkInsert(
      "messages",
      missingMsgs.map((m) => ({
        conversation_id: conversationId,
        sender_id: m.senderId,
        body: m.body,
        client_message_id: m.clientMessageId,
        created_at: m.createdAt
      })),
      { transaction, logging: false }
    );
  }
  return conversationId;
}

module.exports = {
  buildSyntheticRecords,

  async up(queryInterface) {
    const { adolescents, parents, professionals } = buildSyntheticRecords();
    const allUsers = [
      ...adolescents.map((a) => ({ email: a.email, fullName: a.fullName, role: a.role, whatsapp: null })),
      ...parents.map((p) => ({ email: p.email, fullName: p.fullName, role: p.role, whatsapp: p.whatsapp })),
      ...professionals
    ];
    const allEmails = allUsers.map((u) => u.email);

    await queryInterface.sequelize.transaction(async (transaction) => {
      const now = new Date();
      const [existingUsers] = await queryInterface.sequelize.query(
        "SELECT id, email, role, whatsapp FROM users WHERE email IN (:emails)",
        { replacements: { emails: allEmails }, transaction, logging: false }
      );
      const userByEmail = new Map(existingUsers.map((u) => [u.email.toLowerCase(), u]));
      const missingUsers = allUsers.filter((u) => !userByEmail.has(u.email));

      if (missingUsers.length > 0) {
        const passwordHash = await argon2.hash(DEFAULT_PASSWORD, { type: argon2.argon2id });
        const encrypted = encryptVaultPassword(DEFAULT_PASSWORD);
        await queryInterface.bulkInsert(
          "users",
          missingUsers.map((u) => ({
            email: u.email,
            full_name: u.fullName,
            whatsapp: u.whatsapp,
            role: u.role,
            status: "active",
            must_change_password: false,
            tutorial_seen: false,
            password_hash: passwordHash,
            password_encrypted: u.role === "parent" ? null : encrypted,
            created_at: now,
            updated_at: now
          })),
          { transaction, logging: false }
        );
        const [reloaded] = await queryInterface.sequelize.query(
          "SELECT id, email, role, whatsapp FROM users WHERE email IN (:emails)",
          { replacements: { emails: allEmails }, transaction, logging: false }
        );
        for (const row of reloaded) {
          userByEmail.set(row.email.toLowerCase(), row);
        }
      }

      const teenIds = adolescents.map((a) => userByEmail.get(a.email)?.id).filter(Boolean);
      if (teenIds.length !== adolescents.length) {
        throw new Error("Sebagian akun remaja sintetis tidak ditemukan setelah insert");
      }

      // 1. Profil pasien (100% 1-ke-1 dengan nomor WA orang tua masing-masing).
      const [existingProfiles] = await queryInterface.sequelize.query(
        "SELECT user_id FROM patient_profiles WHERE user_id IN (:teenIds)",
        { replacements: { teenIds }, transaction, logging: false }
      );
      const profiledIds = new Set(existingProfiles.map((p) => Number(p.user_id)));
      const missingProfiles = adolescents.filter((a) => !profiledIds.has(Number(userByEmail.get(a.email).id)));
      if (missingProfiles.length > 0) {
        await queryInterface.bulkInsert(
          "patient_profiles",
          missingProfiles.map((a) => ({
            user_id: userByEmail.get(a.email).id,
            sex: a.sex,
            age: a.age,
            activity: a.activity,
            phone: a.phone,
            parent_whatsapp: a.parentWhatsapp,
            created_at: now,
            updated_at: now
          })),
          { transaction, logging: false }
        );
      }

      // 2. Consent video.
      const [existingConsents] = await queryInterface.sequelize.query(
        "SELECT user_id FROM consents WHERE user_id IN (:teenIds) AND type = 'video'",
        { replacements: { teenIds }, transaction, logging: false }
      );
      const consentedIds = new Set(existingConsents.map((c) => Number(c.user_id)));
      const missingConsents = adolescents.filter((a) => !consentedIds.has(Number(userByEmail.get(a.email).id)));
      if (missingConsents.length > 0) {
        await queryInterface.bulkInsert(
          "consents",
          missingConsents.map((a) => {
            const decidedAt = new Date(now.getTime() - ((a.index % 10) + 2) * 86_400_000);
            return {
              user_id: userByEmail.get(a.email).id,
              type: "video",
              policy_version: CONSENT_VERSION,
              status: "granted",
              decided_at: decidedAt,
              created_at: decidedAt,
              updated_at: decidedAt
            };
          }),
          { transaction, logging: false }
        );
      }

      // 3. Video sessions + PHQ-9 + laporan simulasi sintetis.
      const [existingSessions] = await queryInterface.sequelize.query(
        "SELECT id, user_id, depression_status FROM video_sessions WHERE user_id IN (:teenIds) ORDER BY id DESC",
        { replacements: { teenIds }, transaction, logging: false }
      );
      const sessionByUserId = new Map();
      for (const s of existingSessions) {
        if (!sessionByUserId.has(Number(s.user_id))) sessionByUserId.set(Number(s.user_id), s);
      }
      const teensNeedingSession = adolescents.filter((a) => !sessionByUserId.has(Number(userByEmail.get(a.email).id)));
      if (teensNeedingSession.length > 0) {
        const sessionRows = [];
        for (const a of teensNeedingSession) {
          const userId = userByEmail.get(a.email).id;
          const preset = choosePreset(a);
          const recordedAt = new Date(now.getTime() - ((a.index % 6) + 1) * 86_400_000);
          const startedAt = new Date(recordedAt.getTime() - 330_000);
          const phq9 = buildPhq9(preset, recordedAt);
          sessionRows.push({
            user_id: userId,
            status: "recorded",
            consent_policy_version: CONSENT_VERSION,
            mime_type: "video/webm",
            duration_ms: 315_000 + (a.index % 5) * 15_000,
            byte_size: null,
            storage_key: null,
            transcript: buildTranscript(a, preset.status),
            transcript_engine: "on-device",
            question_set_version: QUESTION_SET_VERSION,
            question_timeline: JSON.stringify([
              { index: 0, shownAtMs: 0 },
              { index: 1, shownAtMs: 30_000 },
              { index: 2, shownAtMs: 95_000 },
              { index: 3, shownAtMs: 165_000 },
              { index: 4, shownAtMs: 240_000 }
            ]),
            expression_summary: JSON.stringify(
              preset.status === "tidak_krisis"
                ? { Senang: 320, Netral: 950, Sedih: 140, Marah: 40, "Tidak terdeteksi": 50 }
                : preset.status === "krisis"
                  ? { Senang: 120, Netral: 740, Sedih: 480, Marah: 110, "Tidak terdeteksi": 50 }
                  : { Senang: 60, Netral: 580, Sedih: 670, Marah: 140, "Tidak terdeteksi": 50 }
            ),
            screening_report: JSON.stringify(buildScreeningReport(phq9, preset.status)),
            depression_status: preset.status,
            phq9: JSON.stringify(phq9),
            started_at: startedAt,
            recorded_at: recordedAt,
            created_at: startedAt,
            updated_at: recordedAt
          });
        }
        await queryInterface.bulkInsert("video_sessions", sessionRows, { transaction, logging: false });
        const [reloadedSessions] = await queryInterface.sequelize.query(
          "SELECT id, user_id, depression_status FROM video_sessions WHERE user_id IN (:teenIds) ORDER BY id DESC",
          { replacements: { teenIds }, transaction, logging: false }
        );
        for (const s of reloadedSessions) {
          if (!sessionByUserId.has(Number(s.user_id))) sessionByUserId.set(Number(s.user_id), s);
        }
      }

      // 4. Penugasan aktif & percakapan langsung (profesional <-> remaja, dan orang tua <-> remaja).
      const psychologists = professionals.filter((p) => p.role === "psychologist").map((p) => ({ ...p, ...userByEmail.get(p.email) }));
      const nurses = professionals.filter((p) => p.role === "psychiatric_nurse").map((p) => ({ ...p, ...userByEmail.get(p.email) }));
      const psychiatristDef = professionals.find((p) => p.role === "psychiatrist");
      const psychiatrist = { ...psychiatristDef, ...userByEmail.get(psychiatristDef.email) };

      const [existingAssignments] = await queryInterface.sequelize.query(
        "SELECT patient_id, professional_id FROM assignments WHERE patient_id IN (:teenIds) AND status = 'active'",
        { replacements: { teenIds }, transaction, logging: false }
      );
      const assignedPairs = new Set(existingAssignments.map((a) => `${a.patient_id}:${a.professional_id}`));

      const [existingNotes] = await queryInterface.sequelize.query(
        "SELECT video_session_id FROM follow_up_notes WHERE patient_id IN (:teenIds)",
        { replacements: { teenIds }, transaction, logging: false }
      );
      const notedSessionIds = new Set(existingNotes.map((n) => Number(n.video_session_id)));

      const newAssignments = [];
      const newFollowUps = [];

      for (const a of adolescents) {
        const teenUser = userByEmail.get(a.email);
        const parentUser = userByEmail.get(parents[a.index - 1].email);
        const session = sessionByUserId.get(Number(teenUser.id));
        const status = session?.depression_status || "tidak_krisis";

        const assignedPsychologist = psychologists[(a.index - 1) % psychologists.length];
        const assignedNurse = nurses[(a.index - 1) % nurses.length];
        const team = [assignedPsychologist, assignedNurse];
        if (status === "krisis" || status === "percobaan_bunuh_diri") {
          team.push(psychiatrist);
        }

        for (const prof of team) {
          const msgTime1 = new Date(now.getTime() - 3_600_000);
          const msgTime2 = new Date(now.getTime() - 1_800_000);
          const conversationId = await ensureDirectConversationWithMessages(queryInterface, {
            creatorId: prof.id,
            userA: teenUser.id,
            userB: prof.id,
            now,
            transaction,
            messages: [
              {
                senderId: prof.id,
                body: `Halo ${a.fullName.split(" ")[0]}, saya ${prof.fullName}. Terima kasih sudah mengikuti skrining awal. Bagaimana perasaanmu hari ini?`,
                clientMessageId: `synth-pro-${a.index}-${prof.role}-1`,
                createdAt: msgTime1
              },
              {
                senderId: teenUser.id,
                body: `Halo Dok/Kak, terima kasih sudah menghubungi. Saya siap bercerita dan menjadwalkan sesi pendampingan.`,
                clientMessageId: `synth-pro-${a.index}-${prof.role}-2`,
                createdAt: msgTime2
              }
            ]
          });

          const pairKey = `${teenUser.id}:${prof.id}`;
          if (!assignedPairs.has(pairKey)) {
            assignedPairs.add(pairKey);
            newAssignments.push({
              patient_id: teenUser.id,
              professional_id: prof.id,
              conversation_id: conversationId,
              assigned_by: null,
              status: "active",
              notes: "[Data Sintetis] Penugasan otomatis seeder data sintetis.",
              created_at: now,
              updated_at: now
            });
          }
        }

        // Chat 1-to-1 remaja dengan orang tuanya masing-masing.
        await ensureDirectConversationWithMessages(queryInterface, {
          creatorId: teenUser.id,
          userA: teenUser.id,
          userB: parentUser.id,
          now,
          transaction,
          messages: [
            {
              senderId: teenUser.id,
              body: `Ma/Pa, aku sudah selesai mengisi skrining di aplikasi Lenntera.`,
              clientMessageId: `synth-par-${a.index}-1`,
              createdAt: new Date(now.getTime() - 7_200_000)
            },
            {
              senderId: parentUser.id,
              body: `Terima kasih ya nak sudah terbuka. Nanti kita temani komunikasi dengan psikolognya bersama-sama.`,
              clientMessageId: `synth-par-${a.index}-2`,
              createdAt: new Date(now.getTime() - 5_400_000)
            }
          ]
        });

        // Catatan tindak lanjut pada sesi video terbaru.
        if (session && !notedSessionIds.has(Number(session.id))) {
          notedSessionIds.add(Number(session.id));
          const followUp = buildFollowUpNote(status);
          const noteAuthor = status === "percobaan_bunuh_diri" ? psychiatrist : assignedPsychologist;
          newFollowUps.push({
            video_session_id: session.id,
            patient_id: teenUser.id,
            author_id: noteAuthor.id,
            status: followUp.status,
            note: followUp.note,
            created_at: now,
            updated_at: now
          });
        }
      }

      if (newAssignments.length > 0) {
        await queryInterface.bulkInsert("assignments", newAssignments, { transaction, logging: false });
      }
      if (newFollowUps.length > 0) {
        await queryInterface.bulkInsert("follow_up_notes", newFollowUps, { transaction, logging: false });
      }
    });
  },

  async down(queryInterface) {
    const { adolescents, parents, professionals } = buildSyntheticRecords();
    const emails = [
      ...adolescents.map((a) => a.email),
      ...parents.map((p) => p.email),
      ...professionals.map((p) => p.email)
    ];

    await queryInterface.sequelize.transaction(async (transaction) => {
      const [users] = await queryInterface.sequelize.query(
        "SELECT id FROM users WHERE email IN (:emails)",
        { replacements: { emails }, transaction, logging: false }
      );
      if (users.length === 0) return;
      const userIds = users.map((u) => u.id);

      const [convs] = await queryInterface.sequelize.query(
        "SELECT DISTINCT conversation_id AS id FROM conversation_members WHERE user_id IN (:userIds)",
        { replacements: { userIds }, transaction, logging: false }
      );
      const convIds = convs.map((c) => c.id);

      await queryInterface.sequelize.query(
        "DELETE FROM follow_up_notes WHERE patient_id IN (:userIds) OR author_id IN (:userIds)",
        { replacements: { userIds }, transaction, logging: false }
      );
      await queryInterface.sequelize.query(
        "DELETE FROM assignments WHERE patient_id IN (:userIds) OR professional_id IN (:userIds)",
        { replacements: { userIds }, transaction, logging: false }
      );
      if (convIds.length > 0) {
        await queryInterface.sequelize.query(
          "DELETE FROM messages WHERE conversation_id IN (:convIds)",
          { replacements: { convIds }, transaction, logging: false }
        );
        await queryInterface.sequelize.query(
          "DELETE FROM conversation_members WHERE conversation_id IN (:convIds)",
          { replacements: { convIds }, transaction, logging: false }
        );
        await queryInterface.sequelize.query(
          "DELETE FROM conversations WHERE id IN (:convIds)",
          { replacements: { convIds }, transaction, logging: false }
        );
      }
      await queryInterface.sequelize.query(
        "DELETE FROM video_sessions WHERE user_id IN (:userIds)",
        { replacements: { userIds }, transaction, logging: false }
      );
      await queryInterface.sequelize.query(
        "DELETE FROM consents WHERE user_id IN (:userIds)",
        { replacements: { userIds }, transaction, logging: false }
      );
      await queryInterface.sequelize.query(
        "DELETE FROM patient_profiles WHERE user_id IN (:userIds)",
        { replacements: { userIds }, transaction, logging: false }
      );
      await queryInterface.sequelize.query(
        "DELETE FROM users WHERE id IN (:userIds)",
        { replacements: { userIds }, transaction, logging: false }
      );
    });
  }
};
