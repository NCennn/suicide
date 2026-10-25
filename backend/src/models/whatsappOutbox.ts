import { DataTypes, Model, type CreationOptional, type InferAttributes, type InferCreationAttributes } from "sequelize";
import { sequelize } from "../config/database.js";
import { ConsultationFlow, consultationStatuses, depressionStatuses, type ConsultationStatus, type DepressionStatus } from "./consultationFlow.js";

export type WhatsappOutboxStatus = "pending" | "sent" | "failed";
export type WhatsappRecipient = "parent" | "campus_leader" | "professional";
// consultation = perubahan alur ke orang tua/pimpinan; new_patient dan unread_message = notifikasi ke profesional (tanpa alur).
export type WhatsappOutboxKind = "consultation" | "new_patient" | "unread_message";

// Antrean pesan WhatsApp ke orang tua, pimpinan kampus, dan profesional; isi pesan disusun saat dikirim dari snapshot tahap/status (bukan teks bebas).
export class WhatsappOutbox extends Model<InferAttributes<WhatsappOutbox>, InferCreationAttributes<WhatsappOutbox>> {
  declare id: CreationOptional<number>;
  declare flowId: CreationOptional<number | null>;
  declare toNumber: string;
  declare recipient: CreationOptional<WhatsappRecipient>;
  declare kind: CreationOptional<WhatsappOutboxKind>;
  // Profesional penerima dan percakapan yang belum dibaca (hanya pesan ke profesional).
  declare userId: CreationOptional<number | null>;
  declare conversationId: CreationOptional<number | null>;
  declare flowStatus: CreationOptional<ConsultationStatus | null>;
  declare depressionStatus: CreationOptional<DepressionStatus | null>;
  declare withReport: CreationOptional<boolean>;
  // Pesan perubahan status depresi: laporan peninjauan perubahan ini (Docs/06 keputusan P).
  declare statusChangeId: CreationOptional<number | null>;
  declare status: CreationOptional<WhatsappOutboxStatus>;
  declare attempts: CreationOptional<number>;
  declare lastError: CreationOptional<string | null>;
  declare sentAt: CreationOptional<Date | null>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

WhatsappOutbox.init(
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    flowId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true, field: "flow_id" },
    toNumber: { type: DataTypes.STRING(20), allowNull: false, field: "to_number" },
    recipient: { type: DataTypes.ENUM("parent", "campus_leader", "professional"), allowNull: false, defaultValue: "parent" },
    kind: { type: DataTypes.ENUM("consultation", "new_patient", "unread_message"), allowNull: false, defaultValue: "consultation" },
    userId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true, field: "user_id" },
    conversationId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true, field: "conversation_id" },
    flowStatus: { type: DataTypes.ENUM(...consultationStatuses), allowNull: true, field: "flow_status" },
    depressionStatus: { type: DataTypes.ENUM(...depressionStatuses), allowNull: true, field: "depression_status" },
    withReport: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false, field: "with_report" },
    statusChangeId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true, field: "status_change_id" },
    status: { type: DataTypes.ENUM("pending", "sent", "failed"), allowNull: false, defaultValue: "pending" },
    attempts: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
    lastError: { type: DataTypes.STRING(255), allowNull: true, field: "last_error" },
    sentAt: { type: DataTypes.DATE, allowNull: true, field: "sent_at" },
    createdAt: { type: DataTypes.DATE, field: "created_at" },
    updatedAt: { type: DataTypes.DATE, field: "updated_at" }
  },
  { sequelize, tableName: "whatsapp_outbox", underscored: true }
);

WhatsappOutbox.belongsTo(ConsultationFlow, { foreignKey: "flowId" });
