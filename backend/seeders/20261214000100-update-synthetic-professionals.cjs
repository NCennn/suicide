"use strict";

const { randomBytes } = require("node:crypto");
const argon2 = require("argon2");

const PROFESSIONAL_UPDATES = [
  {
    oldEmail: "ratna.sari@lenntera.io",
    newEmail: "rimas.maretha@lenntera.io",
    oldFullName: "Dr. Ratna Sari, M.Psi., Psikolog",
    newFullName: "Rimas Dian Maretha, M.Psi., Psikolog"
  },
  {
    oldEmail: "sari.dewi@lenntera.io",
    newEmail: "fajar.rinawati@lenntera.io",
    oldFullName: "Ns. Sari Dewi, M.Kep., Sp.Kep.J",
    newFullName: "Ns. Fajar Rinawati, S.Kep., M.Kep., Sp.Kep.J"
  },
  {
    oldEmail: "hendrawan.putra@lenntera.io",
    newEmail: "liza.aryani@lenntera.io",
    oldFullName: "dr. Hendrawan Putra, Sp.KJ",
    newFullName: "dr. Liza Aryani, Sp.KJ"
  }
];

function normalizeIndonesianWhatsapp(raw) {
  if (typeof raw !== "string") {
    throw new Error("EXTRA_PARENT_WHATSAPP tidak valid; gunakan nomor Indonesia format 08…, 628…, atau +628….");
  }
  const trimmed = raw.trim();
  if (!/^\+?[0-9 ()-]+$/.test(trimmed)) {
    throw new Error("EXTRA_PARENT_WHATSAPP tidak valid; gunakan nomor Indonesia format 08…, 628…, atau +628….");
  }
  let digits = trimmed.replace(/\D/g, "");
  if (!trimmed.startsWith("+") && digits.startsWith("0")) {
    digits = `62${digits.slice(1)}`;
  }
  if (!/^62[1-9]\d{7,12}$/.test(digits)) {
    throw new Error("EXTRA_PARENT_WHATSAPP tidak valid; gunakan nomor Indonesia format 08…, 628…, atau +628….");
  }
  return digits;
}

async function updateSyntheticIntroMessages(queryInterface, { senderId, fromName, toName, fixUndefined, transaction }) {
  const newIntro = `saya ${toName}.`;
  if (fixUndefined) {
    await queryInterface.sequelize.query(
      "UPDATE messages SET body = REPLACE(REPLACE(body, :fromName, :toName), 'saya undefined.', :newIntro) WHERE sender_id = :senderId AND client_message_id LIKE 'synth-pro-%'",
      { replacements: { senderId, fromName, toName, newIntro }, transaction, logging: false }
    );
    return;
  }
  await queryInterface.sequelize.query(
    "UPDATE messages SET body = REPLACE(body, :fromName, :toName) WHERE sender_id = :senderId AND client_message_id LIKE 'synth-pro-%'",
    { replacements: { senderId, fromName, toName }, transaction, logging: false }
  );
}

async function ensureExtraParent(queryInterface, now, transaction) {
  const rawParentWa = process.env.EXTRA_PARENT_WHATSAPP?.trim();
  if (!rawParentWa) return;

  const whatsapp = normalizeIndonesianWhatsapp(rawParentWa);
  const rawName = process.env.EXTRA_PARENT_NAME?.trim();
  const fullName = rawName || "Orang Tua";
  if (fullName.length > 120) {
    throw new Error("EXTRA_PARENT_NAME maksimal 120 karakter.");
  }

  const email = (process.env.EXTRA_PARENT_EMAIL?.trim() || `orangtua.${whatsapp}@lenntera.io`).toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("EXTRA_PARENT_EMAIL tidak valid.");
  }

  const [existingParents] = await queryInterface.sequelize.query(
    "SELECT id, email, full_name, role, status, whatsapp FROM users WHERE whatsapp = :whatsapp AND role = 'parent'",
    { replacements: { whatsapp }, transaction, logging: false }
  );
  if (existingParents.length > 1) {
    throw new Error("Konflik data: lebih dari satu akun orang tua memakai nomor WhatsApp tersebut.");
  }

  if (existingParents.length === 1) {
    const existingParent = existingParents[0];
    const shouldUpdateName = Boolean(rawName) && existingParent.full_name !== fullName;
    if (existingParent.status !== "active" || shouldUpdateName) {
      await queryInterface.sequelize.query(
        "UPDATE users SET full_name = :fullName, status = 'active', updated_at = :now WHERE id = :id",
        {
          replacements: {
            id: existingParent.id,
            fullName: shouldUpdateName ? fullName : existingParent.full_name,
            now
          },
          transaction,
          logging: false
        }
      );
    }
    return;
  }

  const [emailCollisions] = await queryInterface.sequelize.query(
    "SELECT id, role FROM users WHERE LOWER(email) = :email",
    { replacements: { email }, transaction, logging: false }
  );
  if (emailCollisions.length > 0) {
    throw new Error(`Konflik data: email akun orang tua (${email}) sudah dipakai akun lain.`);
  }

  const passwordHash = await argon2.hash(randomBytes(24).toString("hex"), { type: argon2.argon2id });
  await queryInterface.bulkInsert(
    "users",
    [
      {
        email,
        full_name: fullName,
        whatsapp,
        role: "parent",
        status: "active",
        must_change_password: false,
        tutorial_seen: false,
        password_hash: passwordHash,
        password_encrypted: null,
        created_at: now,
        updated_at: now
      }
    ],
    { transaction, logging: false }
  );
}

module.exports = {
  PROFESSIONAL_UPDATES,
  normalizeIndonesianWhatsapp,

  async up(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const now = new Date();
      for (const entry of PROFESSIONAL_UPDATES) {
        const oldEmail = entry.oldEmail.toLowerCase();
        const newEmail = entry.newEmail.toLowerCase();
        const [rows] = await queryInterface.sequelize.query(
          "SELECT id, email, full_name, role FROM users WHERE LOWER(email) IN (:emails)",
          { replacements: { emails: [oldEmail, newEmail] }, transaction, logging: false }
        );
        const oldRow = rows.find((r) => String(r.email).toLowerCase() === oldEmail);
        const newRow = rows.find((r) => String(r.email).toLowerCase() === newEmail);

        if (oldRow && newRow) {
          throw new Error(`Konflik data: akun lama (${entry.oldEmail}) dan akun baru (${entry.newEmail}) sama-sama sudah ada.`);
        }

        if (oldRow) {
          await queryInterface.sequelize.query(
            "UPDATE users SET email = :newEmail, full_name = :newFullName, updated_at = :now WHERE id = :id",
            { replacements: { id: oldRow.id, newEmail, newFullName: entry.newFullName, now }, transaction, logging: false }
          );
          await updateSyntheticIntroMessages(queryInterface, {
            senderId: oldRow.id,
            fromName: entry.oldFullName,
            toName: entry.newFullName,
            fixUndefined: true,
            transaction
          });
        } else if (newRow) {
          if (newRow.full_name !== entry.newFullName) {
            await queryInterface.sequelize.query(
              "UPDATE users SET full_name = :newFullName, updated_at = :now WHERE id = :id",
              { replacements: { id: newRow.id, newFullName: entry.newFullName, now }, transaction, logging: false }
            );
          }
          await updateSyntheticIntroMessages(queryInterface, {
            senderId: newRow.id,
            fromName: entry.oldFullName,
            toName: entry.newFullName,
            fixUndefined: true,
            transaction
          });
        }
      }

      await ensureExtraParent(queryInterface, now, transaction);
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const now = new Date();
      for (const entry of PROFESSIONAL_UPDATES) {
        const oldEmail = entry.oldEmail.toLowerCase();
        const newEmail = entry.newEmail.toLowerCase();
        const [rows] = await queryInterface.sequelize.query(
          "SELECT id, email, full_name, role FROM users WHERE LOWER(email) IN (:emails)",
          { replacements: { emails: [oldEmail, newEmail] }, transaction, logging: false }
        );
        const oldRow = rows.find((r) => String(r.email).toLowerCase() === oldEmail);
        const newRow = rows.find((r) => String(r.email).toLowerCase() === newEmail);

        if (oldRow && newRow) {
          throw new Error(`Konflik data: akun lama (${entry.oldEmail}) dan akun baru (${entry.newEmail}) sama-sama sudah ada.`);
        }

        if (newRow) {
          await queryInterface.sequelize.query(
            "UPDATE users SET email = :oldEmail, full_name = :oldFullName, updated_at = :now WHERE id = :id",
            { replacements: { id: newRow.id, oldEmail, oldFullName: entry.oldFullName, now }, transaction, logging: false }
          );
          await updateSyntheticIntroMessages(queryInterface, {
            senderId: newRow.id,
            fromName: entry.newFullName,
            toName: entry.oldFullName,
            fixUndefined: false,
            transaction
          });
        }
      }
    });
  }
};
