"use strict";

function normalizePhone(value) {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  if (!/^\+?[0-9 ()-]+$/.test(trimmed)) return value;
  let phone = trimmed.replace(/[ ()-]/g, "");
  if (phone.startsWith("0")) phone = `62${phone.slice(1)}`;
  else if (phone.startsWith("+62")) phone = phone.slice(1);
  return /^62[1-9][0-9]{7,12}$/.test(phone) ? phone : value;
}

module.exports = {
  async up(queryInterface, Sequelize) {
    const targets = [
      ["users", ["whatsapp"]],
      ["patient_profiles", ["phone", "parent_whatsapp"]],
      ["campus_leader_contacts", ["whatsapp"]],
      ["whatsapp_outbox", ["to_number"]]
    ];
    let counts;
    try {
      counts = await queryInterface.sequelize.transaction(async (transaction) => {
        if ((await queryInterface.showAllTables({ transaction })).includes("parent_login_otps")) {
          targets.push(["parent_login_otps", ["phone"]]);
        }
        const snapshots = [];
        // Lock users first, matching OTP requests, and retain all locks through commit.
        for (const [table, fields] of targets) {
          const columns = ["id", ...fields, ...(table === "users" ? ["role"] : [])];
          const rows = await queryInterface.sequelize.query(
            `SELECT ${columns.map((column) => `\`${column}\``).join(", ")} FROM \`${table}\` ORDER BY \`id\` FOR UPDATE`,
            { type: Sequelize.QueryTypes.SELECT, transaction, logging: false }
          );
          snapshots.push({ table, fields, rows });
        }
        const parentPhones = new Set();
        for (const row of snapshots[0].rows) {
          const phone = normalizePhone(row.whatsapp);
          if (row.role !== "parent" || typeof phone !== "string" || !/^62[1-9][0-9]{7,12}$/.test(phone)) continue;
          if (parentPhones.has(phone)) throw new Error("Parent phone collision");
          parentPhones.add(phone);
        }
        const report = { changed: 0, unchanged: 0, invalid: 0, empty: 0 };
        for (const { table, fields, rows } of snapshots) {
          for (const row of rows) {
            const updates = {};
            for (const field of fields) {
              const value = row[field];
              const phone = normalizePhone(value);
              if (phone !== value) {
                updates[field] = phone;
                report.changed++;
              } else if (value == null || value === "") report.empty++;
              else if (typeof value === "string" && /^62[1-9][0-9]{7,12}$/.test(value)) report.unchanged++;
              else report.invalid++;
            }
            if (Object.keys(updates).length) {
              if (table === "parent_login_otps") updates.nonce = null;
              await queryInterface.bulkUpdate(table, updates, { id: row.id }, { transaction, logging: false });
            }
          }
        }
        return report;
      });
    } catch {
      // Database errors can contain SQL values; never expose them through migration logs.
      throw new Error("Phone normalization failed; check parent number collisions and database availability before retrying.");
    }
    console.info("Phone normalization counts:", counts);
  },

  async down() {
    throw new Error("Phone normalization is forward-only; restore a verified backup if required.");
  }
};
